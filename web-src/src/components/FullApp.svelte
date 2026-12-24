<script>
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'
  import Sidebar from './Sidebar.svelte'
  import TrackList from './TrackList.svelte'
  import QueueView from './QueueView.svelte'
  import PlayerBar from './PlayerBar.svelte'
  import {
    ui,
    showToast,
    pushRecent,
    greetingFor,
    createPlaylist,
    deletePlaylist,
    addPlaylistTrack,
    addPlaylistTracks,
    removePlaylistTrack,
    updatePlaylist,
    addFavorite,
    errorText,
    hideProgress,
    pushProgressItem,
    showProgress,
    sortPlaylists,
    updateProgress,
  } from '../lib/ui.svelte.js'
  import { loadPlaylist, loadPlaylistPreview, player, startQueue, syncPlaylistQueue, clearQueue, probeEmbed, probeEmbedMany, removeFromQueue } from '../lib/player.svelte.js'
  import { fetchMeta, fetchPlaylist, parseYouTubeUrl, thumbnailUrl } from '../lib/youtube.js'

  let { closeApp } = $props()

  const heroImages = [
    'https://i.vgy.me/We259Z.jpg',
    'https://i.vgy.me/uQ2E9R.jpg',
    'https://i.vgy.me/VuHWmB.jpg',
    'https://i.vgy.me/97FAMc.jpg',
    'https://i.vgy.me/pM04bx.jpg',
    'https://i.vgy.me/xbcqDK.jpg',
    'https://i.vgy.me/eKKNNm.jpg',
    'https://i.vgy.me/MJ1NMr.jpg',
    'https://i.vgy.me/CvfU6k.jpg',
    'https://i.vgy.me/Azo2fb.jpg',
  ]

  const heroCopy = [
    { eyebrow: 'Malam Ini', title: 'Nada yang pas untuk malam.', subtitle: 'Pilih suasana, biar playlist menemanimu.' },
    { eyebrow: 'Fokus Santai', title: 'Kerja pelan, pikiran tenang.', subtitle: 'Lo-fi dan instrumental untuk menemani tugas.' },
    { eyebrow: 'Energi Penuh', title: 'Putar keras, rasakan bass-nya.', subtitle: 'Beat kencang untuk bikin hari lebih hidup.' },
    { eyebrow: 'Jelajah Rasa', title: 'Ada lagu baru di setiap sudut.', subtitle: 'Koleksi pilihan dari berbagai genre dan suasana.' },
    { eyebrow: 'Indie & Alternatif', title: 'Gitar janggal, melodi jujur.', subtitle: 'Lagu-lagu yang mungkin belum pernah kamu dengar.' },
    { eyebrow: 'K-Pop', title: 'Dari pagi sampai sore, tetap seru.', subtitle: 'Choreo di kepala, vokal di hati.' },
    { eyebrow: 'Phonk & Bass', title: 'Gas terus, jangan rem.', subtitle: 'Beat berat untuk perjalanan tanpa tujuan.' },
    { eyebrow: 'Chill', title: 'Waktunya turun tempo.', subtitle: 'Ambient dan lo-fi untuk jeda sebentar.' },
    { eyebrow: 'Lagu Pilihan', title: 'Yang kelewat, yang bikin kangen.', subtitle: 'Beberapa lagu favorit dari playlist pilihan.' },
    { eyebrow: 'Sepuluh dari Sepuluh', title: 'Setiap suasana punya lagu.', subtitle: 'Geser atau tunggu sebentar, semuanya ada di sini.' },
  ]

  let previewTracks = $state([])
  let previewHandle = null
  let previewSeq = 0
  let hour = $state(new Date().getHours())
  let createOpen = $state(false)
  let createMode = $state('blank')
  let newPlaylistName = $state('')
  let newPlaylistDescription = $state('')
  let creating = $state(false)
  let queueDraft = $state([])
  let trackUrl = $state('')
  let addingTrack = $state(false)
  let confirmAction = $state('')
  let confirmBusy = $state(false)
  let contextMenu = $state(null)
  let pickPlaylistOpen = $state(false)
  let pickPlaylistTrack = $state(null)
  let pickPlaylistSourceId = $state(null)
  let pickPlaylistBusy = $state(false)
  let favoriteBusy = $state(false)
  let renameOpen = $state(false)
  let renameTargetId = $state(null)
  let renameName = $state('')
  let renameDescription = $state('')
  let renaming = $state(false)
  let heroIndex = $state(0)
  let heroPaused = $state(false)
  let heroText = $derived(heroCopy[heroIndex] || heroCopy[0])

  let greeting = $derived(greetingFor(ui.playerName, hour))
  let ownPlaylists = $derived(sortPlaylists(ui.playlists.filter((p) => p.custom)))
  let curatedPlaylists = $derived(ui.playlists.filter((p) => !p.custom))
  let sections = $derived([
    { title: 'Playlist Saya', playlists: ownPlaylists, own: true },
    { title: 'Playlist Pilihan', playlists: curatedPlaylists, own: false },
  ])

  let selectedPlaylist = $derived(
    ui.playlists.find((p) => p.id === ui.selectedPlaylistId) || ui.playlists[0],
  )

  let favoritePlaylist = $derived(ui.playlists.find((p) => p.favorite))
  let pickablePlaylists = $derived(
    ui.playlists.filter((p) => p.custom && !p.favorite && p.id !== pickPlaylistSourceId),
  )

  let playlistTracks = $derived(
    selectedPlaylist && player.playlistId === selectedPlaylist.id && player.queue.length > 0
      ? player.queue
      : previewTracks,
  )

  let playlistActiveIndex = $derived(
    selectedPlaylist && player.playlistId === selectedPlaylist.id ? player.index : -1,
  )

  onMount(() => {
    const timer = setInterval(() => {
      hour = new Date().getHours()
    }, 60000)
    const heroTimer = setInterval(() => {
      if (!heroPaused && ui.tab === 'home') {
        heroIndex = (heroIndex + 1) % heroImages.length
      }
    }, 6000)
    const onPointerDown = (event) => {
      const target = event.target
      if (contextMenu && !(target instanceof Element && target.closest('.context-menu'))) {
        closeContextMenu()
      }
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      closeContextMenu()
      if (renameOpen && !renaming) closeRenameModal()
      if (pickPlaylistOpen && !pickPlaylistBusy) closePickPlaylist()
      if (confirmAction && !confirmBusy) closeConfirm()
      if (createOpen && !creating) closeCreateModal()
    }
    const onLayoutChange = () => closeContextMenu()
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onLayoutChange)
    window.addEventListener('scroll', onLayoutChange, true)
    return () => {
      clearInterval(timer)
      clearInterval(heroTimer)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onLayoutChange)
      window.removeEventListener('scroll', onLayoutChange, true)
    }
  })

  function viewPlaylist(pl) {
    if (!pl) return
    previewHandle?.cancel()
    previewHandle = null
    trackUrl = ''
    const seq = ++previewSeq
    ui.selectedPlaylistId = pl.id
    ui.tab = 'playlist'
    if (player.playlistId === pl.id && player.queue.length > 0) {
      previewTracks = []
      return
    }
    previewHandle = loadPlaylistPreview(pl, (tracks) => {
      if (seq === previewSeq) previewTracks = tracks
    })
    previewTracks = previewHandle.tracks
  }

  async function ensurePlaylist(pl) {
    if (!pl) return false
    if (!pl.tracks || pl.tracks.length === 0) {
      showToast('Playlist masih kosong')
      return false
    }
    if (player.playlistId === pl.id && player.queue.length > 0) return true
    ui.loadingPlaylistId = pl.id
    const ok = await loadPlaylist(pl)
    ui.loadingPlaylistId = null
    if (ok && player.queue[0]) ui.covers[pl.id] = player.queue[0].thumb
    if (ok) pushRecent(pl)
    else showToast('Playlist gagal dimuat')
    return ok
  }

  async function openPlaylist(pl) {
    if (!pl) return
    ui.selectedPlaylistId = pl.id
    ui.tab = 'playlist'
    if (await ensurePlaylist(pl)) startQueue(0)
  }

  async function playPlaylistAt(pl, index) {
    if (!pl) return
    if (await ensurePlaylist(pl)) startQueue(index)
  }

  function showQueue() {
    ui.tab = 'queue'
  }

  function applyPlaylistUpdate(updated) {
    if (!updated) return
    const selected = ui.selectedPlaylistId === updated.id
    if (player.playlistId === updated.id) {
      syncPlaylistQueue(updated)
      player.queueName = updated.name
    }
    if (selected) viewPlaylist(updated)
  }

  function resetCreateForm() {
    newPlaylistName = ''
    newPlaylistDescription = ''
    queueDraft = []
  }

  function closeCreateModal() {
    if (creating) return
    createOpen = false
    createMode = 'blank'
    resetCreateForm()
  }

  function openCreatePlaylist() {
    createMode = 'blank'
    resetCreateForm()
    createOpen = true
  }

  function openQueuePlaylist() {
    if (!player.queue.length) {
      showToast('Antrean masih kosong')
      return
    }
    createMode = 'queue'
    resetCreateForm()
    queueDraft = player.queue.map((track) => ({
      id: track.id,
      title: track.title,
      artist: track.artist,
      duration: track.duration || 0,
    }))
    createOpen = true
  }

  async function submitCreatePlaylist(event) {
    event.preventDefault()
    if (creating) return
    const name = newPlaylistName.trim()
    const description = newPlaylistDescription.trim()
    if (!name) {
      showToast('Nama playlist belum diisi')
      return
    }
    const fromQueue = createMode === 'queue'
    creating = true
    const result = await createPlaylist(name, description, fromQueue ? queueDraft : [])
    creating = false
    if (!result.ok) {
      showToast(result.error)
      return
    }
    createOpen = false
    createMode = 'blank'
    resetCreateForm()
    viewPlaylist(result.playlist)
    showToast(fromQueue ? 'Playlist dibuat dari antrean' : 'Playlist dibuat')
  }

  async function addTrack(event) {
    event.preventDefault()
    const target = selectedPlaylist
    if (!target || !target.custom || addingTrack) return
    const parsed = parseYouTubeUrl(trackUrl)
    if (!parsed) {
      showToast('Tempel tautan lagu atau playlist YouTube yang valid')
      return
    }

    if (parsed.type === 'playlist') {
      addingTrack = true
      showProgress({
        stage: 'fetching-playlist',
        title: 'Menambahkan playlist',
        subtitle: target.name || 'Playlist saya',
        total: 0,
        current: null,
        recent: [],
      })
      const playlist = await fetchPlaylist(parsed.id).catch(() => ({ ok: false, error: 'playlist_fetch_failed' }))
      if (!playlist.ok) {
        addingTrack = false
        hideProgress()
        showToast(errorText(playlist.error || 'playlist_fetch_failed'))
        return
      }
      const existing = new Set((target.tracks || []).map((item) => item.id))
      const fresh = playlist.tracks.filter((track) => !existing.has(track.id))
      if (fresh.length === 0) {
        addingTrack = false
        hideProgress()
        showToast('Semua lagu playlist sudah ada di playlist ini')
        return
      }
      let processed = 0
      let okCount = 0
      let skipCount = 0
      const byId = new Map(fresh.map((track) => [track.id, track]))
      updateProgress({
        stage: 'checking',
        title: 'Menambahkan playlist',
        subtitle: playlist.title || 'Playlist YouTube',
        total: fresh.length,
        processed: 0,
        okCount: 0,
        skipCount: 0,
        current: fresh[0] ? { ...fresh[0], status: 'checking' } : null,
        recent: fresh[0] ? [{ ...fresh[0], status: 'checking' }] : [],
      })
      const playable = await probeEmbedMany(
        fresh.map((track) => track.id),
        (id, ok) => {
          processed++
          if (ok) okCount++
          else skipCount++
          const track = byId.get(id)
          if (track) pushProgressItem(track, ok ? 'ok' : 'skip')
          updateProgress({ processed, okCount, skipCount })
        },
        (id) => {
          const track = byId.get(id)
          if (track) pushProgressItem(track, 'checking')
        },
      ).catch(() => new Set(fresh.map((track) => track.id)))
      const kept = fresh.filter((track) => playable.has(track.id))
      updateProgress({ stage: 'saving', processed: fresh.length })
      if (kept.length === 0) {
        addingTrack = false
        hideProgress()
        showToast('Tidak ada lagu playlist yang bisa diputar')
        return
      }
      const result = await addPlaylistTracks(target, kept)
      addingTrack = false
      hideProgress()
      if (!result.ok) {
        showToast(result.error)
        return
      }
      if (ui.selectedPlaylistId === target.id) trackUrl = ''
      applyPlaylistUpdate(result.playlist)
      const skipped = fresh.length - kept.length
      showToast(
        skipped > 0
          ? `${result.added || kept.length} lagu ditambahkan, ${skipped} dilewati karena tidak bisa diputar`
          : `${result.added || kept.length} lagu playlist ditambahkan`,
      )
      return
    }

    const duplicate = target.tracks && target.tracks.some((item) => item.id === parsed.id)
    if (duplicate) {
      showToast('Lagu sudah ada di playlist ini')
      return
    }
    addingTrack = true
    showProgress({
      stage: 'checking',
      title: 'Menambahkan lagu',
      subtitle: target.name || 'Playlist saya',
      total: 1,
      current: {
        id: parsed.id,
        title: 'Memuat judul...',
        artist: 'YouTube',
        thumb: thumbnailUrl(parsed.id),
        status: 'checking',
      },
      recent: [
        {
          id: parsed.id,
          title: 'Memuat judul...',
          artist: 'YouTube',
          thumb: thumbnailUrl(parsed.id),
          status: 'checking',
        },
      ],
    })
    const probe = await probeEmbed(parsed.id).catch(() => ({ ok: false, error: 'check_failed' }))
    if (!probe.ok) {
      addingTrack = false
      hideProgress()
      showToast(errorText(probe.error || 'not_embeddable'))
      return
    }
    updateProgress({ stage: 'fetching-meta' })
    const meta = await fetchMeta(parsed.id)
    updateProgress({
      stage: 'saving',
      processed: 1,
      okCount: 1,
      current: {
        id: parsed.id,
        title: meta.title,
        artist: meta.author,
        thumb: thumbnailUrl(parsed.id),
        status: 'ok',
      },
    })
    const result = await addPlaylistTrack(target, {
      id: parsed.id,
      title: meta.title,
      artist: meta.author,
      duration: 0,
    })
    addingTrack = false
    hideProgress()
    if (!result.ok) {
      showToast(result.error)
      return
    }
    if (ui.selectedPlaylistId === target.id) trackUrl = ''
    applyPlaylistUpdate(result.playlist)
    showToast('Lagu ditambahkan')
  }

  function isFavorite(track) {
    return !!favoritePlaylist && favoritePlaylist.tracks.some((item) => item.id === track?.id)
  }

  async function removeTrackFrom(target, videoId) {
    if (!target || !target.custom) return
    const wasSelected = ui.selectedPlaylistId === target.id
    const result = await removePlaylistTrack(target, videoId)
    if (!result.ok) {
      showToast(result.error)
      return
    }
    if (result.deleted) {
      if (player.playlistId === target.id) clearQueue()
      previewHandle?.cancel()
      previewHandle = null
      previewSeq++
      previewTracks = []
      if (wasSelected) {
        ui.selectedPlaylistId = null
        if (ui.tab === 'playlist') ui.tab = 'home'
      }
      showToast(target.favorite ? 'Playlist Favorit dihapus' : 'Playlist dihapus karena tidak ada lagu tersisa')
      return
    }
    applyPlaylistUpdate(result.playlist)
    showToast('Lagu dihapus dari playlist')
  }

  function removeTrack(videoId) {
    return removeTrackFrom(selectedPlaylist, videoId)
  }

  function closeContextMenu() {
    contextMenu = null
  }

  function openTrackContext(event, track, source, playlist = null, index = -1) {
    event.preventDefault()
    event.stopPropagation()
    if (!track) return
    const height = source === 'queue' ? 188 : 154
    contextMenu = {
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - 244)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8)),
      track: { ...track },
      source,
      playlistId: playlist ? playlist.id : null,
      index,
    }
  }

  function openQueueContext(event, track, index) {
    openTrackContext(event, track, 'queue', null, index)
  }

  function openPlaylistContext(event, track, index) {
    openTrackContext(event, track, 'playlist', selectedPlaylist, index)
  }

  function isContextPlaylistRemovable(playlistId) {
    const playlist = ui.playlists.find((p) => p.id === playlistId)
    return !!(playlist && playlist.custom && !playlist.favorite)
  }

  async function removeContextFromPlaylist() {
    const menu = contextMenu
    if (!menu || menu.source !== 'playlist' || !menu.playlistId) return
    const target = ui.playlists.find((p) => p.id === menu.playlistId)
    closeContextMenu()
    if (!target || !target.custom) return
    await removeTrackFrom(target, menu.track.id)
  }

  function removeContextFromQueue() {
    const menu = contextMenu
    if (!menu || menu.source !== 'queue') return
    const index = menu.index
    closeContextMenu()
    removeFromQueue(index)
    showToast('Lagu dihapus dari antrean')
  }

  async function toggleFavorite(track) {
    if (!track || favoriteBusy) return
    closeContextMenu()
    favoriteBusy = true
    const existing = favoritePlaylist
    if (existing && existing.tracks.some((item) => item.id === track.id)) {
      const result = await removePlaylistTrack(existing, track.id)
      favoriteBusy = false
      if (!result.ok) {
        showToast(result.error)
        return
      }
      if (result.deleted) {
        if (player.playlistId === existing.id) clearQueue()
        previewHandle?.cancel()
        previewHandle = null
        previewSeq++
        previewTracks = []
        if (ui.selectedPlaylistId === existing.id) {
          ui.selectedPlaylistId = null
          if (ui.tab === 'playlist') ui.tab = 'home'
        }
      } else {
        applyPlaylistUpdate(result.playlist)
      }
      showToast('Dihapus dari Favorit')
      return
    }
    const result = await addFavorite(track)
    favoriteBusy = false
    if (!result.ok) {
      showToast(result.error)
      return
    }
    applyPlaylistUpdate(result.playlist)
    showToast('Ditambahkan ke Favorit')
  }

  function openPickPlaylist(track, sourcePlaylistId = null) {
    closeContextMenu()
    if (!track) return
    pickPlaylistTrack = { ...track }
    pickPlaylistSourceId = sourcePlaylistId
    pickPlaylistOpen = true
  }

  function closePickPlaylist() {
    if (pickPlaylistBusy) return
    pickPlaylistOpen = false
    pickPlaylistTrack = null
    pickPlaylistSourceId = null
  }

  async function addToPickedPlaylist(playlist) {
    if (!pickPlaylistTrack || pickPlaylistBusy) return
    const track = pickPlaylistTrack
    pickPlaylistBusy = true
    const result = await addPlaylistTrack(playlist, {
      id: track.id,
      title: track.title,
      artist: track.artist,
      duration: Number(track.duration) || 0,
    })
    pickPlaylistBusy = false
    if (!result.ok) {
      showToast(result.error)
      return
    }
    applyPlaylistUpdate(result.playlist)
    pickPlaylistOpen = false
    pickPlaylistTrack = null
    pickPlaylistSourceId = null
    showToast(`Ditambahkan ke ${playlist.name}`)
  }

  function openRenamePlaylist() {
    if (!selectedPlaylist || !selectedPlaylist.custom || selectedPlaylist.favorite) return
    renameTargetId = selectedPlaylist.id
    renameName = selectedPlaylist.name || ''
    const description = selectedPlaylist.description || ''
    renameDescription = /^\d+\s+lagu$/.test(description) ? '' : description
    renameOpen = true
  }

  function closeRenameModal() {
    if (renaming) return
    renameOpen = false
    renameTargetId = null
    renameName = ''
    renameDescription = ''
  }

  async function submitRenamePlaylist(event) {
    event.preventDefault()
    if (renaming) return
    const target = ui.playlists.find((p) => p.id === renameTargetId)
    if (!target || target.favorite) {
      if (target && target.favorite) showToast('Playlist Favorit tidak bisa diubah')
      closeRenameModal()
      return
    }
    const name = renameName.trim()
    if (!name) {
      showToast('Nama playlist belum diisi')
      return
    }
    const description = renameDescription.trim()
    renaming = true
    const result = await updatePlaylist(target, name, description)
    renaming = false
    if (!result.ok) {
      showToast(result.error)
      return
    }
    renameOpen = false
    renameTargetId = null
    renameName = ''
    renameDescription = ''
    applyPlaylistUpdate(result.playlist)
    showToast('Playlist diperbarui')
  }

  function askClearQueue() {
    if (!player.queue.length) return
    confirmAction = 'clearQueue'
  }

  function askDeletePlaylist() {
    if (!selectedPlaylist || !selectedPlaylist.custom) return
    confirmAction = 'deletePlaylist'
  }

  function closeConfirm() {
    if (confirmBusy) return
    confirmAction = ''
  }

  async function runConfirm() {
    if (confirmBusy) return
    if (confirmAction === 'clearQueue') {
      clearQueue()
      confirmAction = ''
      showToast('Antrean dikosongkan')
      return
    }
    if (confirmAction !== 'deletePlaylist') return
    const target = selectedPlaylist
    if (!target || !target.custom) {
      confirmAction = ''
      return
    }
    confirmBusy = true
    const result = await deletePlaylist(target)
    confirmBusy = false
    confirmAction = ''
    if (!result.ok) {
      showToast(result.error)
      return
    }
    if (player.playlistId === target.id) clearQueue()
    previewHandle?.cancel()
    previewHandle = null
    previewSeq++
    previewTracks = []
    ui.selectedPlaylistId = null
    ui.tab = 'home'
    showToast('Playlist dihapus')
  }
</script>

<div class="wrapper">
  <div class="shell">
    <div class="workspace">
      <Sidebar onSelect={viewPlaylist} onCreate={openCreatePlaylist} />

      <main class="main">
        <header class="topbar">
          <button class="close-btn" onclick={closeApp} title="Tutup tampilan" aria-label="Tutup tampilan">
            <Icon name="x" size={14} />
          </button>
        </header>

        <div class="scroll">
          {#if ui.tab === 'home'}
            <section class="view">
              <div>
                <h2>{greeting}</h2>
                <p class="subtitle">Pilih playlist pilihan atau buat playlist pribadimu sendiri.</p>
              </div>

              <div
                class="hero"
                onmouseenter={() => (heroPaused = true)}
                onmouseleave={() => (heroPaused = false)}
              >
                {#each heroImages as src, index (src)}
                  <img
                    class="hero-slide"
                    class:active={index === heroIndex}
                    src={src}
                    alt=""
                    loading={index === 0 ? 'eager' : 'lazy'}
                  />
                {/each}
                <div class="hero-shade"></div>
                <div class="hero-copy">
                  <span class="hero-eyebrow">{heroText.eyebrow}</span>
                  <h3>{heroText.title}</h3>
                  <p>{heroText.subtitle}</p>
                </div>
                <div class="hero-dots">
                  {#each heroImages as src, index (src)}
                    <button
                      class:active={index === heroIndex}
                      onclick={() => (heroIndex = index)}
                      aria-label={`Tampilkan gambar ${index + 1}`}
                    ></button>
                  {/each}
                </div>
              </div>

              {#each sections as section (section.title)}
                <div>
                  <div class="section-head">
                    <h3>{section.title}</h3>
                    {#if section.own}
                      <button class="btn-ghost" onclick={openCreatePlaylist}>
                        <Icon name="plus" size={14} />
                        Buat Playlist
                      </button>
                    {/if}
                  </div>
                  <div class="grid">
                    {#each section.playlists as pl (pl.id)}
                      <div class="card" onclick={() => viewPlaylist(pl)} role="button" tabindex="0">
                        <div class="card-art">
                          {#if ui.covers[pl.id]}
                            <img class="cover-img" src={ui.covers[pl.id]} alt="" />
                          {:else}
                            <Icon name="disc" size={36} />
                          {/if}
                          {#if ui.loadingPlaylistId === pl.id}
                            <div class="card-loading">Memuat...</div>
                          {/if}
                          <div class="card-play"><Icon name="play" size={16} /></div>
                        </div>
                        <h4>{pl.name}</h4>
                        <p>{pl.description}</p>
                      </div>
                    {:else}
                      <p class="empty">
                        {section.own ? 'Belum ada playlist pribadi. Buat playlist pertamamu.' : 'Belum ada playlist pilihan.'}
                      </p>
                    {/each}
                  </div>
                </div>
              {/each}

              <div>
                <h3>Baru Diputar</h3>
                <div class="recent">
                  {#each ui.recent as item (item.id)}
                    <button class="recent-row" onclick={() => openPlaylist(ui.playlists.find((p) => p.id === item.id))}>
                      <span class="recent-icon"><Icon name="music" size={16} /></span>
                      <span class="recent-meta">
                        <strong>{item.name}</strong>
                        <small>{item.description}</small>
                      </span>
                    </button>
                  {:else}
                    <div class="recent-empty">
                      <span class="recent-empty-icon"><Icon name="clock" size={18} /></span>
                      <span class="recent-empty-copy">
                        <strong>Belum ada riwayat putar</strong>
                        <small>Playlist yang kamu buka akan muncul di sini.</small>
                      </span>
                    </div>
                  {/each}
                </div>
              </div>
            </section>
          {/if}

          {#if ui.tab === 'queue'}
            <QueueView
              onSelectPlaylist={() => (ui.tab = 'playlist')}
              onClearQueue={askClearQueue}
              onCreatePlaylist={openQueuePlaylist}
              onTrackContext={openQueueContext}
            />
          {/if}

          {#if ui.tab === 'playlist'}
            <section class="view">
              {#if selectedPlaylist}
                <div class="pl-header">
                  <div class="pl-info">
                    <div class="pl-cover">
                      {#if ui.covers[selectedPlaylist.id]}
                        <img class="cover-img" src={ui.covers[selectedPlaylist.id]} alt="" />
                      {:else}
                        <Icon name="disc" size={44} />
                      {/if}
                    </div>
                    <div>
                      <span class="pl-label">{selectedPlaylist.custom ? 'Playlist Saya' : 'Playlist Pilihan'}</span>
                      <div class="pl-title-row">
                        <h2>{selectedPlaylist.name}</h2>
                        {#if selectedPlaylist.custom && !selectedPlaylist.favorite}
                          <button
                            class="edit-btn"
                            type="button"
                            onclick={openRenamePlaylist}
                            title="Ubah nama dan deskripsi playlist"
                            aria-label="Ubah playlist"
                          >
                            <Icon name="pencil" size={15} />
                          </button>
                        {/if}
                      </div>
                      <p class="pl-desc">{selectedPlaylist.description}</p>
                      <p class="pl-meta">
                        {#if playlistTracks.length > 0}
                          {playlistTracks.length} lagu
                        {:else if selectedPlaylist.custom}
                          Belum ada lagu di playlist ini
                        {:else}
                          Playlist siap diputar
                        {/if}
                      </p>
                    </div>
                  </div>
                  <div class="pl-actions">
                    <button class="btn-primary" onclick={() => openPlaylist(selectedPlaylist)}>
                      <Icon name="play" size={14} />
                      Play All
                    </button>
                    {#if selectedPlaylist.custom}
                      <button class="btn-ghost danger" onclick={askDeletePlaylist}>
                        <Icon name="trash" size={14} />
                        Hapus Playlist
                      </button>
                    {/if}
                  </div>
                </div>

                {#if selectedPlaylist.custom}
                  <form class="add-track" onsubmit={addTrack}>
                    <div class="track-input-wrap">
                      <span class="yt-icon"><Icon name="youtube" size={16} /></span>
                      <input
                        bind:value={trackUrl}
                        type="text"
                        placeholder="Tempel tautan lagu atau playlist YouTube..."
                        aria-label="Tautan lagu atau playlist YouTube"
                      />
                    </div>
                    <button class="btn-primary" type="submit" disabled={addingTrack}>
                      <Icon name="plus" size={14} />
                      {addingTrack ? 'Menambahkan...' : 'Tambah Lagu'}
                    </button>
                  </form>
                {/if}

                {#if ui.loadingPlaylistId === selectedPlaylist.id}
                  <p class="loading">Memuat playlist...</p>
                {:else if playlistTracks.length > 0}
                  <TrackList
                    tracks={playlistTracks}
                    activeIndex={playlistActiveIndex}
                    onPlay={(index) => playPlaylistAt(selectedPlaylist, index)}
                    removable={selectedPlaylist.custom}
                    onRemove={removeTrack}
                    onContext={openPlaylistContext}
                  />
                {:else}
                  <div class="empty-state">
                    <Icon name="music" size={28} />
                    <p>{selectedPlaylist.custom ? 'Playlist masih kosong. Tambahkan lagu satu per satu atau tempel tautan playlist lewat kolom di atas.' : 'Belum ada lagu di playlist ini.'}</p>
                  </div>
                {/if}
              {:else}
                <p class="empty">Pilih playlist dari sidebar</p>
              {/if}
            </section>
          {/if}
        </div>
      </main>
    </div>

    <PlayerBar onQueue={showQueue} />
  </div>
</div>

{#if createOpen}
  <div class="modal-backdrop" role="presentation" onclick={(event) => (event.target === event.currentTarget ? closeCreateModal() : null)}>
    <form class="modal" onsubmit={submitCreatePlaylist}>
      <h3>{createMode === 'queue' ? 'Buat Playlist dari Queue' : 'Buat Playlist Baru'}</h3>
      <p class="subtitle">
        {createMode === 'queue'
          ? `${queueDraft.length} lagu dari antrean akan disimpan sebagai playlist.`
          : 'Beri nama dan deskripsi untuk playlist pribadimu.'}
      </p>
      <input bind:value={newPlaylistName} maxlength="40" placeholder="Nama playlist" autofocus />
      <input bind:value={newPlaylistDescription} maxlength="120" placeholder="Deskripsi playlist (opsional)" />
      <div class="modal-actions">
        <button class="btn-ghost" type="button" onclick={closeCreateModal} disabled={creating}>Batal</button>
        <button class="btn-primary" type="submit" disabled={creating}>
          {creating ? 'Menyimpan...' : createMode === 'queue' ? 'Simpan' : 'Buat'}
        </button>
      </div>
    </form>
  </div>
{/if}

{#if confirmAction}
  <div class="modal-backdrop" role="presentation" onclick={(event) => (event.target === event.currentTarget ? closeConfirm() : null)}>
    <div class="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <h3 id="confirm-title">{confirmAction === 'clearQueue' ? 'Kosongkan antrean?' : 'Hapus playlist?'}</h3>
      <p class="subtitle">
        {confirmAction === 'clearQueue'
          ? 'Semua lagu di antrean akan dihapus. Playlist yang tersimpan tidak ikut terhapus.'
          : 'Playlist ini akan dihapus permanen beserta daftar lagunya.'}
      </p>
      <div class="modal-actions">
        <button class="btn-ghost" type="button" onclick={closeConfirm} disabled={confirmBusy}>Batal</button>
        <button class="btn-primary" type="button" onclick={runConfirm} disabled={confirmBusy}>
          {confirmBusy ? 'Memproses...' : confirmAction === 'clearQueue' ? 'Kosongkan' : 'Hapus'}
        </button>
      </div>
    </div>
  </div>
{/if}

{#if contextMenu}
  <div class="context-menu" role="menu" style={`left: ${contextMenu.x}px; top: ${contextMenu.y}px`}>
    <button
      class="menu-item"
      type="button"
      role="menuitem"
      onclick={() => {
        const menu = contextMenu
        if (menu) openPickPlaylist(menu.track, menu.playlistId)
      }}
    >
      <Icon name="plus" size={15} />
      Tambahkan Ke Playlist
    </button>
    <button
      class="menu-item"
      type="button"
      role="menuitem"
      onclick={() => {
        const menu = contextMenu
        if (menu) toggleFavorite(menu.track)
      }}
    >
      <Icon name="heart" size={15} />
      {isFavorite(contextMenu.track) ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit'}
    </button>
    {#if contextMenu.source === 'queue'}
      <div class="menu-sep"></div>
      <button class="menu-item danger" type="button" role="menuitem" onclick={removeContextFromQueue}>
        <Icon name="trash" size={15} />
        Hapus
      </button>
    {:else if contextMenu.source === 'playlist' && contextMenu.playlistId && isContextPlaylistRemovable(contextMenu.playlistId)}
      <div class="menu-sep"></div>
      <button class="menu-item danger" type="button" role="menuitem" onclick={removeContextFromPlaylist}>
        <Icon name="trash" size={15} />
        Hapus dari Playlist
      </button>
    {/if}
  </div>
{/if}

{#if pickPlaylistOpen}
  <div class="modal-backdrop" role="presentation" onclick={(event) => (event.target === event.currentTarget ? closePickPlaylist() : null)}>
    <div class="modal picker-modal" role="dialog" aria-modal="true" aria-labelledby="pick-title">
      <h3 id="pick-title">Tambahkan Ke Playlist</h3>
      <p class="subtitle">
        Pilih tujuan untuk "{pickPlaylistTrack?.title || 'lagu ini'}".
      </p>
      <div class="playlist-picker">
        {#each pickablePlaylists as playlist (playlist.id)}
          <button
            class="picker-row"
            type="button"
            onclick={() => addToPickedPlaylist(playlist)}
            disabled={pickPlaylistBusy}
          >
            <span class="picker-art">
              {#if ui.covers[playlist.id]}
                <img src={ui.covers[playlist.id]} alt="" />
              {:else}
                <Icon name="music" size={16} />
              {/if}
            </span>
            <span class="picker-meta">
              <strong>{playlist.name}</strong>
              <small>{playlist.tracks.length} lagu</small>
            </span>
            <span class="picker-add"><Icon name="plus" size={14} /></span>
          </button>
        {:else}
          <div class="picker-empty">
            <Icon name="music" size={18} />
            <span>Belum ada playlist pribadi lain.</span>
          </div>
        {/each}
      </div>
      <div class="modal-actions">
        <button class="btn-ghost" type="button" onclick={closePickPlaylist} disabled={pickPlaylistBusy}>Tutup</button>
      </div>
    </div>
  </div>
{/if}

{#if renameOpen}
  <div class="modal-backdrop" role="presentation" onclick={(event) => (event.target === event.currentTarget ? closeRenameModal() : null)}>
    <form class="modal" onsubmit={submitRenamePlaylist}>
      <h3>Ubah Playlist</h3>
      <p class="subtitle">Perbarui nama dan deskripsi playlist ini.</p>
      <input bind:value={renameName} maxlength="40" placeholder="Nama playlist" autofocus />
      <input bind:value={renameDescription} maxlength="120" placeholder="Deskripsi playlist (opsional)" />
      <div class="modal-actions">
        <button class="btn-ghost" type="button" onclick={closeRenameModal} disabled={renaming}>Batal</button>
        <button class="btn-primary" type="submit" disabled={renaming}>
          {renaming ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
  </div>
{/if}

<style>
  .wrapper {
    position: fixed;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }

  .shell {
    width: 100%;
    max-width: 1160px;
    height: 86vh;
    max-height: 760px;
    background: linear-gradient(
      180deg,
      rgba(255, 0, 0, 0.62) 0%,
      rgba(96, 0, 0, 0.72) 34%,
      rgba(10, 0, 0, 0.9) 100%
    );
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border-radius: 16px;
    border: none;
    box-shadow: 0 30px 90px rgba(0, 0, 0, 0.65);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .workspace {
    flex: 1;
    display: flex;
    overflow: hidden;
    min-height: 0;
  }

  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: transparent;
    overflow: hidden;
  }

  .topbar {
    height: 56px;
    flex-shrink: 0;
    padding: 0 20px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
    background: transparent;
  }

  .close-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: none;
    background: #e02424;
    color: #ffffff;
    border-radius: 50%;
    cursor: pointer;
    transition: background 0.15s ease, transform 0.15s ease;
    flex-shrink: 0;
  }

  .close-btn:hover {
    background: #f03232;
    transform: scale(1.06);
  }

  .scroll {
    flex: 1;
    overflow-y: auto;
    padding: 24px;
    min-height: 0;
  }

  .view {
    display: flex;
    flex-direction: column;
    gap: 28px;
  }

  h2 {
    margin: 0;
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  h3 {
    margin: 0 0 12px;
    font-size: 18px;
    font-weight: 700;
  }

  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
  }

  .section-head h3 {
    margin: 0;
  }

  .subtitle {
    margin: 4px 0 0;
    font-size: 14px;
    color: #ffffff;
  }

  .hero {
    position: relative;
    height: clamp(190px, 30vh, 270px);
    border-radius: 16px;
    overflow: hidden;
    background: #140000;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
    flex-shrink: 0;
  }

  .hero-slide {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transform: scale(1.04);
    transition: opacity 0.8s ease, transform 6s linear;
  }

  .hero-slide.active {
    opacity: 1;
    transform: scale(1);
  }

  .hero-shade {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.16) 58%, rgba(0, 0, 0, 0.04)),
      linear-gradient(0deg, rgba(0, 0, 0, 0.5), transparent 50%);
    pointer-events: none;
  }

  .hero-copy {
    position: absolute;
    left: 24px;
    bottom: 26px;
    z-index: 1;
    max-width: min(560px, 70%);
    pointer-events: none;
  }

  .hero-eyebrow {
    display: block;
    margin-bottom: 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #ffffff;
    opacity: 0.78;
  }

  .hero-copy h3 {
    margin: 0 0 4px;
    font-size: clamp(20px, 2.4vw, 30px);
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #ffffff;
    text-shadow: 0 2px 18px rgba(0, 0, 0, 0.45);
  }

  .hero-copy p {
    margin: 0;
    font-size: 13px;
    color: #ffffff;
    opacity: 0.84;
  }

  .hero-dots {
    position: absolute;
    right: 20px;
    bottom: 20px;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .hero-dots button {
    width: 6px;
    height: 6px;
    padding: 0;
    border: none;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.45);
    cursor: pointer;
    transition: width 0.25s ease, background 0.25s ease;
  }

  .hero-dots button:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  .hero-dots button.active {
    width: 20px;
    background: #ffffff;
  }

  @media (max-width: 760px) {
    .hero {
      height: 180px;
      border-radius: 12px;
    }

    .hero-copy {
      left: 16px;
      bottom: 22px;
    }

    .hero-dots {
      right: 14px;
      bottom: 16px;
    }
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 16px;
  }

  .grid > .empty {
    grid-column: 1 / -1;
    margin: 0;
  }

  .card {
    background: var(--spotify-elevated);
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-radius: 12px;
    padding: 16px;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .card:hover {
    background: var(--spotify-highlight);
  }

  .card-art {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 8px;
    background: linear-gradient(135deg, #7f1d1d, #ff000033);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 12px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
    overflow: hidden;
  }

  .cover-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .card-loading {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.55);
    font-size: 12px;
    color: #ffffff;
  }

  .card-play {
    position: absolute;
    bottom: 8px;
    right: 8px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--accent);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transform: translateY(8px);
    transition: opacity 0.15s ease, transform 0.15s ease;
  }

  .card:hover .card-play {
    opacity: 1;
    transform: translateY(0);
  }

  .card h4 {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .card p {
    margin: 4px 0 0;
    font-size: 12px;
    color: #ffffff;
  }

  .recent {
    background: rgba(24, 24, 24, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-radius: 12px;
    overflow: hidden;
  }

  .recent-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    background: transparent;
    color: #ffffff;
    cursor: pointer;
    text-align: left;
    transition: background 0.15s ease;
  }

  .recent-row:hover {
    background: rgba(255, 255, 255, 0.05);
  }

  .recent-icon {
    width: 40px;
    height: 40px;
    border-radius: 6px;
    background: #2a1414;
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .recent-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .recent-meta strong {
    font-size: 14px;
  }

  .recent-meta small {
    font-size: 12px;
    color: #ffffff;
  }

  .btn-primary {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: none;
    background: var(--accent);
    color: #ffffff;
    font-weight: 700;
    font-size: 14px;
    padding: 12px 20px;
    border-radius: 12px;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.15s ease;
  }

  .btn-primary:hover {
    background: var(--accent-hover);
  }

  .btn-primary:disabled {
    opacity: 0.65;
    cursor: default;
  }

  .btn-ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: transparent;
    color: #ffffff;
    font-weight: 600;
    font-size: 13px;
    padding: 9px 14px;
    border-radius: 10px;
    cursor: pointer;
    flex-shrink: 0;
    white-space: nowrap;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .btn-ghost:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  .btn-ghost.danger:hover {
    background: rgba(239, 68, 68, 0.16);
    border-color: rgba(239, 68, 68, 0.5);
  }

  .pl-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20px;
    padding: 20px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: linear-gradient(to right, rgba(255, 0, 0, 0.2), transparent);
  }

  .pl-info {
    display: flex;
    align-items: flex-end;
    gap: 20px;
    min-width: 0;
  }

  .pl-cover {
    width: 144px;
    height: 144px;
    border-radius: 12px;
    background: linear-gradient(135deg, #7f1d1d, #ff000033);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: 0 20px 45px rgba(0, 0, 0, 0.5);
    flex-shrink: 0;
    overflow: hidden;
  }

  .pl-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: #ffffff;
  }

  .pl-desc {
    margin: 6px 0 0;
    font-size: 14px;
    color: #ffffff;
  }

  .pl-meta {
    margin: 6px 0 0;
    font-size: 12px;
    color: #ffffff;
  }

  .pl-actions {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    flex-shrink: 0;
  }

  .add-track {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(24, 24, 24, 0.45);
  }

  .track-input-wrap {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .track-input-wrap input {
    width: 100%;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    padding: 12px 14px 12px 38px;
    font-size: 14px;
    color: #ffffff;
    outline: none;
    transition: border-color 0.15s ease;
  }

  .track-input-wrap input:focus {
    border-color: var(--accent);
  }

  .track-input-wrap input::placeholder {
    color: #ffffff;
    opacity: 0.7;
  }

  .yt-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #ef4444;
    display: inline-flex;
  }

  .add-track .btn-primary {
    padding: 12px 16px;
  }

  .loading {
    font-size: 14px;
    color: #ffffff;
  }

  .empty-state {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 24px;
    border-radius: 12px;
    background: rgba(24, 24, 24, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.05);
    color: #ffffff;
    font-size: 14px;
  }

  .empty {
    color: #ffffff;
    font-size: 13px;
  }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
  }

  .modal {
    width: min(400px, 100%);
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
    border-radius: 16px;
    border: 1px solid rgba(255, 0, 0, 0.25);
    background: rgba(30, 4, 4, 0.96);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
  }

  .modal h3 {
    margin: 0;
    font-size: 20px;
  }

  .modal .subtitle {
    margin: 0;
  }

  .modal input {
    width: 100%;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    padding: 12px 14px;
    font-size: 14px;
    color: #ffffff;
    outline: none;
    transition: border-color 0.15s ease;
  }

  .modal input:focus {
    border-color: var(--accent);
  }

  .modal input::placeholder {
    color: #ffffff;
    opacity: 0.65;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 4px;
  }
  .pl-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .pl-title-row h2 {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .edit-btn {
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.06);
    color: #ffffff;
    opacity: 0.72;
    cursor: pointer;
    transition: opacity 0.15s ease, background 0.15s ease, border-color 0.15s ease;
  }

  .edit-btn:hover {
    opacity: 1;
    background: rgba(255, 0, 0, 0.16);
    border-color: rgba(255, 0, 0, 0.45);
  }

  .edit-btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .recent-empty {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 18px 16px;
  }

  .recent-empty-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    border: 1px solid rgba(255, 0, 0, 0.25);
    background: rgba(255, 0, 0, 0.14);
    color: var(--accent);
  }

  .recent-empty-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .recent-empty-copy strong {
    font-size: 14px;
    color: #ffffff;
  }

  .recent-empty-copy small {
    font-size: 12px;
    color: #ffffff;
    opacity: 0.78;
  }

  .context-menu {
    position: fixed;
    z-index: 90;
    min-width: 220px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px;
    border-radius: 12px;
    border: 1px solid rgba(255, 0, 0, 0.28);
    background: rgba(28, 4, 4, 0.98);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.62);
    user-select: none;
  }

  .menu-item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #ffffff;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s ease;
    white-space: nowrap;
  }

  .menu-item:hover,
  .menu-item:focus-visible {
    background: rgba(255, 0, 0, 0.16);
    outline: none;
  }

  .menu-item.danger {
    color: #ff9c9c;
  }

  .menu-item.danger:hover,
  .menu-item.danger:focus-visible {
    background: rgba(239, 68, 68, 0.16);
  }

  .menu-sep {
    height: 1px;
    margin: 4px 0;
    background: rgba(255, 255, 255, 0.08);
  }

  .picker-modal {
    width: min(420px, 100%);
  }

  .playlist-picker {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 264px;
    overflow-y: auto;
  }

  .picker-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border: 1px solid transparent;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.05);
    color: #ffffff;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .picker-row:hover:not(:disabled) {
    background: rgba(255, 0, 0, 0.12);
    border-color: rgba(255, 0, 0, 0.24);
  }

  .picker-row:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .picker-art {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 8px;
    background: #2a1414;
    color: var(--accent);
  }

  .picker-art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .picker-meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .picker-meta strong {
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .picker-meta small {
    font-size: 11px;
    color: #ffffff;
    opacity: 0.72;
  }

  .picker-add {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: #ffffff;
    opacity: 0.72;
  }

  .picker-empty {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px;
    border-radius: 10px;
    border: 1px dashed rgba(255, 255, 255, 0.16);
    color: #ffffff;
    font-size: 13px;
    opacity: 0.9;
  }
</style>
