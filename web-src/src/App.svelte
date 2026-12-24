<script>
  import { onMount } from 'svelte'
  import FullApp from './components/FullApp.svelte'
  import MiniPlayer from './components/MiniPlayer.svelte'
  import ProgressDialog from './components/ProgressDialog.svelte'
  import Toast from './components/Toast.svelte'
  import { ui, loadLibrary } from './lib/ui.svelte.js'
  import { player, initPlayer, restoreVolume, togglePlay, pause, resume, next, prev, setVolume, setDebug, debugLog } from './lib/player.svelte.js'
  import { parseYouTubeUrl, thumbnailUrl } from './lib/youtube.js'

  function handleMessage(event) {
    const data = event.data || {}
    if (data.action === 'setOpen') {
      ui.open = !!data.open
      if (typeof data.playerName === 'string' && data.playerName) ui.playerName = data.playerName
      return
    }
    if (data.action === 'setConfig') {
      const config = data.config || {}
      ui.playlists = config.playlists || []
      ui.playerName = config.playerName || 'Player'
      ui.ready = true
      setDebug(config.debug === true)
      debugLog('setConfig: playlists=' + ui.playlists.length + ' debug=' + (config.debug === true))
      restoreVolume(typeof config.defaultVolume === 'number' ? config.defaultVolume : 0.5)
      for (const pl of ui.playlists) {
        const first = pl.tracks && pl.tracks[0]
        const firstUrl = first && (first.url || first.id)
        const parsed = firstUrl ? parseYouTubeUrl(firstUrl) : null
        if (parsed) ui.covers[pl.id] = thumbnailUrl(parsed.id)
      }
      loadLibrary()
      return
    }
    if (data.action === 'control') {
      if (data.control === 'togglePlay') togglePlay()
      if (data.control === 'next') next()
      if (data.control === 'prev') prev()
      if (data.control === 'pause') pause()
      if (data.control === 'resume') resume()
    }
  }

  $effect(() => {
    const playing = player.playing
    fetch(`https://${window.GetParentResourceName ? window.GetParentResourceName() : 'satanic_music'}/playerState`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ playing }),
    }).catch(() => {})
  })

  function closeApp() {
    fetch(`https://${window.GetParentResourceName ? window.GetParentResourceName() : 'satanic_music'}/closeUI`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({}),
    }).catch(() => {})
  }

  function onKeydown(event) {
    if (event.key === 'Escape' && ui.open) {
      event.preventDefault()
      closeApp()
    }
  }

  onMount(async () => {
    window.addEventListener('message', handleMessage)
    window.addEventListener('keydown', onKeydown)
    await initPlayer()
    setVolume(player.volume)
    fetch(`https://${window.GetParentResourceName ? window.GetParentResourceName() : 'satanic_music'}/nuiReady`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({}),
    }).catch(() => {})
  })
</script>

<div class="root">
  <div id="yt-player-host" aria-hidden="true"></div>

  <div class="full-wrapper" class:full-closed={!ui.open}>
    <FullApp {closeApp} />
  </div>

  <MiniPlayer visible={!ui.open && player.index >= 0} />

  <Toast message={ui.toast} />

  <ProgressDialog />
</div>

<style>
  .root {
    width: 100%;
    height: 100%;
    position: relative;
  }

  #yt-player-host {
    position: absolute;
    left: -10000px;
    top: -10000px;
    width: 1px;
    height: 1px;
    overflow: hidden;
    pointer-events: none;
  }

  .full-wrapper {
    position: fixed;
    inset: 0;
    z-index: 40;
  }

  .full-closed {
    opacity: 0;
    pointer-events: none;
    transform: scale(0.96) translateY(10px);
  }
</style>
