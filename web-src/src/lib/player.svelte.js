import { fetchMeta, parseYouTubeUrl, thumbnailUrl } from './youtube.js'
import { showToast } from './ui.svelte.js'

const YT_STATES = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }
const YT_ERROR_TEXT = {
  2: 'Parameter lagu tidak valid',
  5: 'Lagu tidak dapat diputar di player ini',
  100: 'Video tidak ditemukan atau sudah dihapus',
  101: 'Video tidak mengizinkan embed',
  150: 'Video dibatasi usia atau tidak mengizinkan embed',
  153: 'YouTube menolak permintaan player',
}

let debugEnabled = false

/**
 * @param {boolean} enabled
 */
export function setDebug(enabled) {
  debugEnabled = !!enabled
}

/**
 * @param {string} message
 */
export function debugLog(message) {
  if (!debugEnabled) return
  const text = String(message)
  console.log('[satanic_music]', text)
  fetch(`https://${window.GetParentResourceName ? window.GetParentResourceName() : 'satanic_music'}/debugLog`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ message: text }),
  }).catch(() => {})
}

/**
 * @returns {Promise<void>}
 */
function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve()
  if (window.__ytReady) return window.__ytReady
  return new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev()
      resolve()
    }
    if (!document.getElementById('yt-iframe-api')) {
      const tag = document.createElement('script')
      tag.id = 'yt-iframe-api'
      tag.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(tag)
    }
  })
}

/**
 * @param {string} videoId
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function probeEmbed(videoId) {
  try {
    await loadYouTubeApi()
  } catch {
    return { ok: false, error: 'check_failed' }
  }
  if (!window.YT || !window.YT.Player) return { ok: false, error: 'check_failed' }

  return new Promise((resolve) => {
    const host = document.createElement('div')
    host.style.position = 'fixed'
    host.style.left = '-10000px'
    host.style.top = '-10000px'
    host.style.width = '2px'
    host.style.height = '2px'
    host.style.overflow = 'hidden'
    host.style.pointerEvents = 'none'
    host.setAttribute('aria-hidden', 'true')
    document.body.appendChild(host)

    const iframe = document.createElement('iframe')
    iframe.setAttribute('allow', 'autoplay; encrypted-media')
    iframe.setAttribute('tabindex', '-1')
    const origin = window.location.origin
    iframe.src = `https://www.youtube.com/embed/${videoId}?enablejsapi=1&autoplay=0&controls=0&playsinline=1&disablekb=1&rel=0&fs=0&iv_load_policy=3&modestbranding=1&origin=${encodeURIComponent(origin)}`
    host.appendChild(iframe)

    let probe = null
    let settled = false
    let graceTimer = null

    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearTimeout(graceTimer)
      try {
        if (probe && typeof probe.destroy === 'function') probe.destroy()
      } catch {
        // ignore
      }
      host.remove()
      resolve(result)
    }

    const scheduleOk = () => {
      if (graceTimer || settled) return
      graceTimer = setTimeout(() => finish({ ok: true }), 2500)
    }

    const timer = setTimeout(() => finish({ ok: false, error: 'check_failed' }), 8000)

    try {
      probe = new window.YT.Player(iframe, {
        events: {
          onAutoplayBlocked: () => scheduleOk(),
          onReady: (event) => {
            try {
              event.target.mute()
              event.target.playVideo()
            } catch {
              finish({ ok: false, error: 'check_failed' })
            }
          },
          onStateChange: (event) => {
            if (event.data === YT_STATES.PLAYING) finish({ ok: true })
            else if (
              event.data === YT_STATES.PAUSED ||
              event.data === YT_STATES.BUFFERING ||
              event.data === YT_STATES.CUED
            ) {
              scheduleOk()
            }
          },
          onError: () => finish({ ok: false, error: 'not_embeddable' }),
        },
      })
    } catch {
      finish({ ok: false, error: 'check_failed' })
    }
  })
}

/**
 * @param {number} sec
 * @returns {string}
 */
export function formatTime(sec) {
  const total = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export const player = $state({
  ready: false,
  queue: [],
  queueName: '',
  playlistId: null,
  index: -1,
  playing: false,
  position: 0,
  duration: 0,
  volume: 0.5,
  muted: false,
  shuffle: false,
  repeat: false,
  loading: false,
})

let yt = null
let ticker = null
let pendingIndex = -1
let errorStreak = 0
/** @type {Map<string, { title: string, author: string }>} */
const metaCache = new Map()
/** @type {Map<string, Promise<{ title: string, author: string }>>} */
const metaInFlight = new Map()
const META_CONCURRENCY = 6

/**
 * @param {string} id
 * @returns {Promise<{ title: string, author: string }>}
 */
function getMeta(id) {
  const cached = metaCache.get(id)
  if (cached) return Promise.resolve(cached)
  const pending = metaInFlight.get(id)
  if (pending) return pending
  const request = fetchMeta(id)
    .catch(() => ({ title: 'YouTube Video', author: 'YouTube' }))
    .then((meta) => {
      metaCache.set(id, meta)
      return meta
    })
    .finally(() => metaInFlight.delete(id))
  metaInFlight.set(id, request)
  return request
}

/**
 * @param {string} id
 * @returns {Promise<void>}
 */
async function ensureMeta(id) {
  const meta = metaCache.get(id) || (await getMeta(id))
  let changed = false
  for (const track of player.queue) {
    if (track.id !== id) continue
    track.title = meta.title
    track.artist = meta.author
    changed = true
  }
  if (changed) player.queue = [...player.queue]
}

async function hydrateQueue() {
  for (const track of player.queue) applyCachedMeta(track)
  if (player.queue.length) player.queue = [...player.queue]
  const pending = player.queue.filter((track) => !metaCache.has(track.id))
  let cursor = 0
  const worker = async () => {
    while (cursor < pending.length) {
      const track = pending[cursor++]
      if (!player.queue.some((item) => item.id === track.id)) continue
      await ensureMeta(track.id)
    }
  }
  await Promise.all(Array.from({ length: Math.min(META_CONCURRENCY, pending.length) }, () => worker()))
}

/**
 * @param {number} volume
 */
function applyVolume(volume) {
  if (!yt || !yt.setVolume) return
  if (player.muted) {
    yt.setVolume(0)
    return
  }
  yt.setVolume(Math.round(volume * 100))
}

/**
 * @returns {string}
 */
function pageOrigin() {
  const { protocol, origin } = window.location
  if (protocol === 'http:' || protocol === 'https:') return origin
  const resource = window.GetParentResourceName ? window.GetParentResourceName() : 'satanic_music'
  return `https://cfx-nui-${resource}`
}

async function init() {
  await loadYouTubeApi()
  const host = document.getElementById('yt-player-host')
  const origin = pageOrigin()
  const iframe = document.createElement('iframe')
  iframe.id = 'yt-player-frame'
  iframe.title = 'YouTube player'
  iframe.width = '1'
  iframe.height = '1'
  iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen')
  iframe.setAttribute('allowfullscreen', '')
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
  iframe.src = 'https://www.youtube.com/embed/?enablejsapi=1&autoplay=0&controls=0&playsinline=1&disablekb=1&rel=0&fs=0&iv_load_policy=3&modestbranding=1&origin=' + encodeURIComponent(origin)
  host.replaceChildren(iframe)
  debugLog('init: iframe allow=' + iframe.getAttribute('allow') + ' origin=' + origin)
  yt = new window.YT.Player(iframe, {
    events: {
      onAutoplayBlocked: () => {
        debugLog('onAutoplayBlocked: browser blocked scripted playback')
      },
      onReady: () => {
        player.ready = true
        debugLog('onReady: player ready, pendingIndex=' + pendingIndex)
        applyVolume(player.volume)
        if (pendingIndex >= 0) {
          const target = pendingIndex
          pendingIndex = -1
          playIndex(target)
        }
      },
      onStateChange: (event) => {
        const state = event.data
        debugLog('onStateChange: state=' + state + ' index=' + player.index)
        if (state === YT_STATES.PLAYING || state === YT_STATES.BUFFERING) {
          applyVolume(player.volume)
        }
        if (state === YT_STATES.PLAYING) {
          errorStreak = 0
          player.playing = true
          player.loading = false
          syncTrackMeta()
        } else if (state === YT_STATES.PAUSED) {
          player.playing = false
        } else if (state === YT_STATES.ENDED) {
          player.playing = false
          handleEnded()
        }
      },
      onError: (event) => {
        const code = event && event.data
        debugLog('onError: code=' + code + ' index=' + player.index + ' video=' + (player.queue[player.index] && player.queue[player.index].id))
        player.loading = false
        const message = YT_ERROR_TEXT[code]
        if (message) showToast(message)
        errorStreak++
        if (errorStreak >= player.queue.length) {
          debugLog('onError: all tracks failed (' + errorStreak + '), stopping')
          player.playing = false
          errorStreak = 0
          return
        }
        next()
      },
    },
  })
  startTicker()
}

function syncTrackMeta() {
  if (!yt || !yt.getVideoData) return
  const data = yt.getVideoData()
  if (!data || !data.video_id) return
  const track = player.queue.find((t) => t.id === data.video_id)
  if (!track) return
  if (data.title && data.title !== track.title) track.title = data.title
  if (data.author && track.artist === 'YouTube') track.artist = data.author
  const dur = yt.getDuration ? yt.getDuration() : 0
  if (dur > 0) {
    track.duration = Math.floor(dur)
    if (player.index !== player.queue.indexOf(track)) player.index = player.queue.indexOf(track)
  }
}

function startTicker() {
  if (ticker) return
  ticker = setInterval(() => {
    if (!yt || !player.playing) return
    if (yt.getCurrentTime) player.position = yt.getCurrentTime() || 0
    if (yt.getDuration) {
      const d = yt.getDuration() || 0
      if (d > 0) player.duration = d
    }
  }, 500)
}

function handleEnded() {
  if (player.repeat) {
    seek(0)
    resume()
    return
  }
  next()
}

/**
 * @param {number} target
 */
async function playIndex(target) {
  if (target < 0 || target >= player.queue.length) return
  player.index = target
  player.position = 0
  player.duration = player.queue[target].duration || 0
  player.loading = true
  ensureMeta(player.queue[target].id)
  if (!yt || !player.ready || !yt.loadVideoById) {
    pendingIndex = target
    debugLog('playIndex: player not ready, deferring target=' + target)
    return
  }
  debugLog('playIndex: loadVideoById target=' + target + ' video=' + player.queue[target].id)
  yt.loadVideoById(player.queue[target].id)
}

/**
 * @param {{ id: string, title?: string, artist?: string, duration?: number }} track
 */
function applyCachedMeta(track) {
  const meta = metaCache.get(track.id)
  if (!meta) return
  track.title = meta.title
  track.artist = meta.author
}

/**
 * @param {object} playlist
 * @returns {object[]}
 */
export function buildPlaylistTracks(playlist) {
  if (!Array.isArray(playlist.tracks)) return []
  return playlist.tracks.map((t) => {
    const parsedTrack = parseYouTubeUrl(t.url || t.id || '')
    const vid = parsedTrack ? parsedTrack.id : t.id
    const track = {
      id: vid,
      title: t.title || 'Memuat judul...',
      artist: t.artist || 'YouTube',
      thumb: vid ? thumbnailUrl(vid) : '',
      duration: t.duration || 0,
    }
    applyCachedMeta(track)
    return track
  }).filter((t) => t.id)
}

/**
 * @param {object} playlist
 * @param {(tracks: object[]) => void} onTracks
 * @returns {{ tracks: object[], cancel: () => void }}
 */
export function loadPlaylistPreview(playlist, onTracks) {
  const tracks = buildPlaylistTracks(playlist)
  let cancelled = false
  onTracks([...tracks])
  const pending = tracks.filter((track) => !metaCache.has(track.id))
  let cursor = 0
  const worker = async () => {
    while (!cancelled && cursor < pending.length) {
      const track = pending[cursor++]
      const meta = await getMeta(track.id)
      if (cancelled) return
      track.title = meta.title
      track.artist = meta.author
      onTracks([...tracks])
    }
  }
  for (let i = 0; i < Math.min(META_CONCURRENCY, pending.length); i++) worker()
  return { tracks, cancel: () => { cancelled = true } }
}

/**
 * @param {object} playlist
 * @returns {Promise<boolean>}
 */
export async function loadPlaylist(playlist) {
  if (!playlist) return false
  const tracks = buildPlaylistTracks(playlist)
  if (!tracks.length) return false
  player.queue = tracks
  player.queueName = playlist.name || 'Playlist'
  player.playlistId = playlist.id
  player.index = -1
  player.playing = false
  player.loading = false
  player.position = 0
  player.duration = 0
  hydrateQueue()
  return true
}

/**
 * @param {number} target
 */
export function startQueue(target = -1) {
  if (!player.queue.length) return
  const index =
    Number.isInteger(target) && target >= 0 && target < player.queue.length
      ? target
      : player.index >= 0
        ? player.index
        : 0
  playIndex(index)
}

/**
 * @param {number} index
 */
export function removeFromQueue(index) {
  if (index < 0 || index >= player.queue.length) return
  player.queue = player.queue.filter((_, i) => i !== index)
  if (index === player.index) {
    player.index = -1
    player.playing = false
    pendingIndex = -1
    if (yt && yt.stopVideo) yt.stopVideo()
  } else if (index < player.index) {
    player.index -= 1
  }
  if (pendingIndex === index) pendingIndex = -1
  else if (pendingIndex > index) pendingIndex -= 1
}

/**
 * @param {object} track
 */
export function addQueueTrack(track) {
  if (!track || !track.id) return
  player.queue = [...player.queue, track]
  player.queueName = 'Antrean'
  player.playlistId = null
}

/**
 * @param {object[]} tracks
 * @param {string} [queueName]
 * @returns {number}
 */
export function addQueueTracks(tracks, queueName = 'Antrean') {
  if (!Array.isArray(tracks) || tracks.length === 0) return 0
  const seen = new Set(player.queue.map((track) => track.id))
  const fresh = []
  for (const track of tracks) {
    if (!track || !track.id || seen.has(track.id)) continue
    seen.add(track.id)
    fresh.push(track)
  }
  if (fresh.length === 0) return 0
  player.queue = [...player.queue, ...fresh]
  player.queueName = queueName
  player.playlistId = null
  return fresh.length
}

/**
 * @param {string[]} ids
 * @param {(id: string, ok: boolean) => void} [onResult]
 * @param {(id: string) => void} [onStart]
 * @returns {Promise<Set<string>>}
 */
export async function probeEmbedMany(ids, onResult, onStart) {
  const playable = new Set()
  const list = Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string' && id))] : []
  if (list.length === 0) return playable
  try {
    await loadYouTubeApi()
  } catch {
    for (const id of list) {
      playable.add(id)
      if (onStart) onStart(id)
      if (onResult) onResult(id, true)
    }
    return playable
  }
  if (!window.YT || !window.YT.Player) {
    for (const id of list) {
      playable.add(id)
      if (onStart) onStart(id)
      if (onResult) onResult(id, true)
    }
    return playable
  }

  const probeOne = (videoId) =>
    new Promise((resolve) => {
      const host = document.createElement('div')
      host.style.position = 'fixed'
      host.style.left = '-10000px'
      host.style.top = '-10000px'
      host.style.width = '2px'
      host.style.height = '2px'
      host.style.overflow = 'hidden'
      host.style.pointerEvents = 'none'
      host.setAttribute('aria-hidden', 'true')
      document.body.appendChild(host)

      const iframe = document.createElement('iframe')
      iframe.setAttribute('allow', 'autoplay; encrypted-media')
      iframe.setAttribute('tabindex', '-1')
      iframe.src = `https://www.youtube.com/embed/${videoId}?enablejsapi=1&autoplay=0&controls=0&playsinline=1&disablekb=1&rel=0&fs=0&iv_load_policy=3&modestbranding=1&origin=${encodeURIComponent(window.location.origin)}`
      host.appendChild(iframe)

      let settled = false
      let probe = null
      const finish = (ok) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        try {
          if (probe && typeof probe.destroy === 'function') probe.destroy()
        } catch {
          // ignore
        }
        host.remove()
        resolve(ok)
      }

      const timer = setTimeout(() => finish(true), 3000)

      try {
        probe = new window.YT.Player(iframe, {
          events: {
            onReady: (event) => {
              try {
                event.target.mute()
                event.target.playVideo()
              } catch {
                finish(true)
              }
            },
            onStateChange: (event) => {
              if (event.data === YT_STATES.PLAYING || event.data === YT_STATES.PAUSED) finish(true)
            },
            onError: () => finish(false),
          },
        })
      } catch {
        finish(true)
      }
    })

  let cursor = 0
  const worker = async () => {
    while (cursor < list.length) {
      const id = list[cursor++]
      if (onStart) onStart(id)
      const ok = await probeOne(id).catch(() => true)
      if (ok) playable.add(id)
      if (onResult) onResult(id, ok)
    }
  }
  const workers = []
  for (let i = 0; i < Math.min(6, list.length); i++) workers.push(worker())
  await Promise.all(workers)
  return playable
}

export function clearQueue() {
  player.queue = []
  player.queueName = ''
  player.playlistId = null
  player.index = -1
  player.playing = false
  player.loading = false
  player.position = 0
  player.duration = 0
  pendingIndex = -1
  if (yt && yt.stopVideo) yt.stopVideo()
}

/**
 * @param {object} playlist
 */
export function syncPlaylistQueue(playlist) {
  if (!playlist || player.playlistId !== playlist.id) return
  const tracks = buildPlaylistTracks(playlist)
  if (!tracks.length) {
    clearQueue()
    return
  }
  const currentId = player.queue[player.index] && player.queue[player.index].id
  const nextIndex = currentId ? tracks.findIndex((track) => track.id === currentId) : -1
  player.queue = tracks
  if (nextIndex >= 0) {
    player.index = nextIndex
    player.duration = tracks[nextIndex].duration || player.duration
    hydrateQueue()
    return
  }
  player.index = -1
  player.playing = false
  player.loading = false
  player.position = 0
  player.duration = 0
  pendingIndex = -1
  if (yt && yt.stopVideo) yt.stopVideo()
  hydrateQueue()
}

/**
 * @param {number} index
 */
export function playTrack(index) {
  if (index === player.index) {
    togglePlay()
    return
  }
  playIndex(index)
}

export function togglePlay() {
  debugLog('togglePlay: ready=' + player.ready + ' index=' + player.index + ' playing=' + player.playing)
  if (!yt || player.index < 0) return
  if (player.playing) {
    yt.pauseVideo()
    return
  }
  if (yt.getPlayerState && yt.getPlayerState() === YT_STATES.PAUSED) {
    yt.playVideo()
    return
  }
  playIndex(player.index)
}

export function pause() {
  if (!yt || player.index < 0) return
  if (yt.pauseVideo) yt.pauseVideo()
}

export function resume() {
  if (yt && player.index >= 0) yt.playVideo()
}

export function next() {
  if (!player.queue.length) return
  debugLog('next: index=' + player.index + ' queue=' + player.queue.length + ' shuffle=' + player.shuffle)
  if (player.shuffle && player.queue.length > 1) {
    let pick = player.index
    while (pick === player.index) pick = Math.floor(Math.random() * player.queue.length)
    playIndex(pick)
    return
  }
  const target = (player.index + 1) % player.queue.length
  playIndex(target)
}

export function prev() {
  if (!player.queue.length) return
  if (player.position > 3) {
    seek(0)
    return
  }
  const target = (player.index - 1 + player.queue.length) % player.queue.length
  playIndex(target)
}

/**
 * @param {number} sec
 */
export function seek(sec) {
  if (!yt || !yt.seekTo) return
  const value = Math.max(0, Math.min(sec, player.duration || sec))
  yt.seekTo(value, true)
  player.position = value
}

/**
 * @param {number} value 0..1
 */
export function setVolume(value) {
  player.volume = value
  player.muted = value === 0
  applyVolume(value)
  try {
    localStorage.setItem('satanic_music_volume', String(value))
  } catch {
    // localStorage may be unavailable in CEF
  }
}

export function toggleMute() {
  player.muted = !player.muted
  applyVolume(player.volume)
}

export function toggleShuffle() {
  player.shuffle = !player.shuffle
}

export function toggleRepeat() {
  player.repeat = !player.repeat
}

/**
 * @param {number} volume
 */
export function restoreVolume(volume) {
  let stored = volume
  try {
    const saved = localStorage.getItem('satanic_music_volume')
    if (saved !== null) stored = Number(saved)
  } catch {
    // ignore
  }
  player.volume = Number.isFinite(stored) ? Math.min(Math.max(stored, 0), 1) : volume
}

export { init as initPlayer, thumbnailUrl }
