<script>
  import Icon from './Icon.svelte'
  import { addQueueTrack, addQueueTracks, formatTime, player, playTrack, probeEmbed, probeEmbedMany, removeFromQueue } from '../lib/player.svelte.js'
  import { errorText, hideProgress, pushProgressItem, showProgress, showToast, updateProgress } from '../lib/ui.svelte.js'
  import { fetchMeta, fetchPlaylist, parseYouTubeUrl, thumbnailUrl } from '../lib/youtube.js'

  let { onSelectPlaylist, onClearQueue = null, onCreatePlaylist = null, onTrackContext = null } = $props()
  let current = $derived(player.queue[player.index])
  let queueUrl = $state('')
  let addingQueueTrack = $state(false)

  async function submitQueueUrl(event) {
    event.preventDefault()
    if (addingQueueTrack) return
    const parsed = parseYouTubeUrl(queueUrl)
    if (!parsed) {
      showToast('Tempel tautan lagu atau playlist YouTube yang valid')
      return
    }

    if (parsed.type === 'playlist') {
      addingQueueTrack = true
      showProgress({
        stage: 'fetching-playlist',
        title: 'Menambahkan playlist',
        subtitle: 'Playlist YouTube',
        total: 0,
        current: null,
        recent: [],
      })
      const playlist = await fetchPlaylist(parsed.id).catch(() => ({ ok: false, error: 'playlist_fetch_failed' }))
      if (!playlist.ok) {
        addingQueueTrack = false
        hideProgress()
        showToast(errorText(playlist.error || 'playlist_fetch_failed'))
        return
      }
      const fresh = playlist.tracks.filter((track) => !player.queue.some((item) => item.id === track.id))
      if (fresh.length === 0) {
        addingQueueTrack = false
        hideProgress()
        showToast('Semua lagu playlist sudah ada di antrean')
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
      const added = kept.length > 0 ? addQueueTracks(kept, playlist.title || 'Antrean') : 0
      addingQueueTrack = false
      hideProgress()
      if (kept.length === 0) {
        showToast('Tidak ada lagu playlist yang bisa diputar')
        return
      }
      queueUrl = ''
      const skipped = fresh.length - kept.length
      showToast(
        skipped > 0
          ? `${added} lagu ditambahkan ke antrean, ${skipped} dilewati karena tidak bisa diputar`
          : `${added} lagu playlist ditambahkan ke antrean`,
      )
      return
    }

    if (player.queue.some((item) => item.id === parsed.id)) {
      showToast('Lagu sudah ada di antrean')
      return
    }
    addingQueueTrack = true
    showProgress({
      stage: 'checking',
      title: 'Menambahkan lagu',
      subtitle: 'Antrean',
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
      addingQueueTrack = false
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
    addQueueTrack({
      id: parsed.id,
      title: meta.title,
      artist: meta.author,
      thumb: thumbnailUrl(parsed.id),
      duration: 0,
    })
    addingQueueTrack = false
    hideProgress()
    queueUrl = ''
    showToast('Lagu ditambahkan ke antrean')
  }

  function openTrackContext(event, track, index) {
    if (!onTrackContext) return
    event.preventDefault()
    onTrackContext(event, track, index)
  }
</script>

<section class="view">
  {#if current}
    <div class="now-playing">
      <div class="np-art">
        {#if current.thumb}
          <img src={current.thumb} alt="" />
        {:else}
          <Icon name="music" size={56} />
        {/if}
      </div>
      <div class="np-info">
        <span class="np-label">Now Playing</span>
        <h1 class="np-title">{current.title}</h1>
        <p class="np-artist">{current.artist}</p>
        <p class="np-meta">
          {player.queueName || 'Queue'} - {formatTime(player.duration || current.duration)}
        </p>
        <span class="np-state" class:live={player.playing}>
          <Icon name={player.playing ? 'pause' : 'play'} size={13} />
          {player.playing ? 'Sedang diputar' : 'Dijeda'}
        </span>
      </div>
    </div>
  {/if}

  <div class="header">
    <div>
      <h2>Queue</h2>
      <p class="subtitle">
        {#if player.queueName}
          {player.queueName} - {player.queue.length} lagu
        {:else}
          Antrean putar saat ini
        {/if}
      </p>
    </div>
    {#if player.queue.length > 0}
      <div class="queue-actions">
        <button class="save-btn" onclick={() => onCreatePlaylist && onCreatePlaylist()}>Buat Playlist</button>
        <button class="clear-btn" onclick={() => onClearQueue && onClearQueue()}>Clear Queue</button>
      </div>
    {/if}
  </div>

  <form class="queue-add" onsubmit={submitQueueUrl}>
    <div class="track-input-wrap">
      <span class="yt-icon"><Icon name="youtube" size={16} /></span>
      <input
        bind:value={queueUrl}
        type="text"
        placeholder="Tempel tautan lagu atau playlist YouTube..."
        aria-label="Tautan lagu atau playlist YouTube untuk antrean"
      />
    </div>
    <button class="btn-primary" type="submit" disabled={addingQueueTrack}>
      <Icon name="plus" size={14} />
      {addingQueueTrack ? 'Menambahkan...' : 'Tambah ke Antrean'}
    </button>
  </form>

  {#if player.queue.length === 0}
    <div class="empty-state">
      <Icon name="music" size={28} />
      <p>Antrean kosong. Tambahkan URL di atas atau pilih lagu dari playlist.</p>
      {#if onSelectPlaylist}
        <button class="btn-primary" onclick={() => onSelectPlaylist('playlist')}>Lihat Playlist</button>
      {/if}
    </div>
  {:else}
    <div class="queue-list">
      <div class="head">
        <span>#</span><span>Title</span><span>Channel</span><span>Durasi</span><span></span>
      </div>
      {#each player.queue as track, idx (track.id + '-' + idx)}
        <div class="queue-row" class:active={player.index === idx} oncontextmenu={(event) => openTrackContext(event, track, idx)}>
          <button class="track" onclick={() => playTrack(idx)}>
            <span class="number">
              {#if player.index === idx && player.playing}
                <Icon name="play" size={12} />
              {:else}
                {idx + 1}
              {/if}
            </span>
            <span class="track-title">
              <img src={track.thumb} alt="" />
              <span>{track.title}</span>
            </span>
            <span class="artist">{track.artist}</span>
            <span class="duration">{formatTime(track.duration)}</span>
          </button>
          <button
            class="remove-btn"
            type="button"
            onclick={() => removeFromQueue(idx)}
            title="Hapus dari antrean"
            aria-label="Hapus dari antrean"
          >
            <Icon name="trash" size={14} />
          </button>
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  .view {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .now-playing {
    display: flex;
    align-items: flex-end;
    gap: 22px;
    padding: 22px;
    border-radius: 18px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: linear-gradient(135deg, rgba(255, 0, 0, 0.3), rgba(255, 0, 0, 0.04) 70%, transparent);
  }

  .np-art {
    width: 176px;
    height: 176px;
    border-radius: 16px;
    background: #2a1414;
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
    box-shadow: 0 20px 45px rgba(0, 0, 0, 0.45);
  }

  .np-art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .np-info {
    min-width: 0;
  }

  .np-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: #ffffff;
  }

  .np-title {
    margin: 8px 0 0;
    font-size: clamp(30px, 5vw, 56px);
    line-height: 1.05;
    font-weight: 800;
    letter-spacing: -0.04em;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .np-artist {
    margin: 10px 0 0;
    font-size: 15px;
    color: #ffffff;
  }

  .np-meta {
    margin: 4px 0 0;
    font-size: 12px;
    color: #ffffff;
  }

  .np-state {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 12px;
    font-size: 11px;
    font-weight: 600;
    color: #ffffff;
  }

  .np-state.live {
    color: #ffffff;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
  }

  .queue-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .save-btn {
    border: none;
    background: var(--accent);
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
    padding: 9px 14px;
    border-radius: 9999px;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.15s ease;
  }

  .save-btn:hover {
    background: var(--accent-hover);
  }

  h2 {
    margin: 0;
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .subtitle {
    margin: 4px 0 0;
    font-size: 14px;
    color: #ffffff;
  }

  .clear-btn {
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: transparent;
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
    padding: 8px 14px;
    border-radius: 9999px;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.15s ease;
  }

  .clear-btn:hover {
    background: rgba(239, 68, 68, 0.15);
  }

  .queue-add {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px;
    border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(24, 24, 24, 0.45);
  }

  .track-input-wrap {
    position: relative;
    flex: 1 1 280px;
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

  .queue-add .btn-primary {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 12px 16px;
    flex-shrink: 0;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 40px 24px;
    border-radius: 12px;
    background: rgba(24, 24, 24, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.05);
    color: #ffffff;
    font-size: 14px;
    text-align: center;
  }

  .btn-primary {
    border: none;
    background: var(--accent);
    color: #ffffff;
    font-weight: 700;
    font-size: 13px;
    padding: 10px 18px;
    border-radius: 9999px;
    cursor: pointer;
  }

  .queue-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .head,
  .track {
    display: grid;
    grid-template-columns: 44px 2fr 1fr 70px;
    gap: 12px;
    align-items: center;
  }

  .head {
    padding: 10px 16px;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #ffffff;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  }

  .queue-row {
    display: flex;
    align-items: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.03);
    background: rgba(18, 0, 0, 0.55);
  }

  .queue-row:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .queue-row.active {
    background: rgba(255, 255, 255, 0.08);
  }

  .track {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    color: #ffffff;
    text-align: left;
    padding: 10px 16px;
    cursor: pointer;
  }

  .number {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
  }

  .queue-row.active .number {
    color: #ffffff;
  }

  .track-title {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .queue-row.active .track-title {
    color: #ffffff;
  }

  .track-title img {
    width: 40px;
    height: 40px;
    border-radius: 6px;
    object-fit: cover;
    flex-shrink: 0;
  }

  .artist {
    font-size: 12px;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .duration {
    text-align: right;
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
  }

  .remove-btn {
    width: 32px;
    height: 32px;
    margin-right: 10px;
    flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.04);
    color: #ffffff;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.65;
    transition: opacity 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    border-radius: 50%;
  }

  .queue-row:hover .remove-btn {
    opacity: 1;
  }

  .remove-btn:hover {
    opacity: 1;
    background: rgba(239, 68, 68, 0.18);
    border-color: rgba(239, 68, 68, 0.3);
  }

  @media (max-width: 860px) {
    .now-playing {
      flex-direction: column;
      align-items: flex-start;
    }

    .np-art {
      width: 140px;
      height: 140px;
    }
  }
</style>
