const VIDEO_ID = /^([A-Za-z0-9_-]{11})$/
const PLAYLIST_ID = /^([A-Za-z0-9_-]{12,})$/
const PLAYLIST_HOSTS = ['https://inv.nadeko.net', 'https://yt.chocolatemoo53.com']
const UNAVAILABLE_TITLE = /^\[(?:private|deleted|unavailable) video\]/i

/**
 * @param {string} url
 * @returns {{ type: 'video', id: string } | { type: 'playlist', id: string } | null}
 */
export function parseYouTubeUrl(url) {
  if (typeof url !== 'string') return null
  const text = url.trim()
  if (!text) return null

  if (VIDEO_ID.test(text)) return { type: 'video', id: text }

  let parsed
  try {
    parsed = new URL(text.startsWith('http') ? text : `https://${text}`)
  } catch {
    return null
  }

  const host = parsed.hostname.toLowerCase().replace(/^(?:www|m|music)\./, '')

  if (host !== 'youtu.be' && host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null

  const list = parsed.searchParams.get('list')
  if (list && PLAYLIST_ID.test(list)) return { type: 'playlist', id: list }

  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1).split('/')[0]
    if (VIDEO_ID.test(id)) return { type: 'video', id }
    return null
  }

  const video = parsed.searchParams.get('v')
  if (video && VIDEO_ID.test(video)) return { type: 'video', id: video }

  const shorts = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)
  if (shorts) return { type: 'video', id: shorts[1] }

  return null
}

/**
 * @param {string} id
 * @returns {string}
 */
export function thumbnailUrl(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
}

/**
 * @param {string} host
 * @param {string} playlistId
 * @returns {Promise<object>}
 */
async function requestPlaylist(host, playlistId) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(`${host}/api/v1/playlists/${encodeURIComponent(playlistId)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error('playlist_fetch_failed')
    const data = await res.json()
    if (!data || !Array.isArray(data.videos)) throw new Error('playlist_fetch_failed')
    return data
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * @param {string} playlistId
 * @returns {Promise<{ ok: boolean, error?: string, title?: string, author?: string, tracks?: object[] }>}
 */
export async function fetchPlaylist(playlistId) {
  if (!PLAYLIST_ID.test(playlistId || '')) return { ok: false, error: 'invalid_playlist' }

  let data
  try {
    data = await Promise.any(PLAYLIST_HOSTS.map((host) => requestPlaylist(host, playlistId)))
  } catch {
    return { ok: false, error: 'playlist_fetch_failed' }
  }

  const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Playlist YouTube'
  const author = typeof data.author === 'string' ? data.author : 'YouTube'
  const tracks = []
  const seen = new Set()

  for (const video of data.videos) {
    if (!video || typeof video.videoId !== 'string' || !VIDEO_ID.test(video.videoId)) continue
    const videoTitle = typeof video.title === 'string' ? video.title.trim() : ''
    if (!videoTitle || UNAVAILABLE_TITLE.test(videoTitle)) continue
    if (seen.has(video.videoId)) continue
    seen.add(video.videoId)
    tracks.push({
      id: video.videoId,
      title: videoTitle,
      artist: typeof video.author === 'string' && video.author ? video.author : author,
      thumb: thumbnailUrl(video.videoId),
      duration: Number(video.lengthSeconds) || 0,
    })
  }

  return { ok: true, title, author, tracks }
}

/**
 * @param {string} id
 * @returns {Promise<{ title: string, author: string }>}
 */
export async function fetchMeta(id) {
  const fallback = { title: 'YouTube Video', author: 'YouTube' }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=https://youtu.be/${id}&format=json`, {
      signal: controller.signal,
    })
    if (!res.ok) return fallback
    const data = await res.json()
    return {
      title: data.title || fallback.title,
      author: data.author_name || fallback.author,
    }
  } catch {
    return fallback
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * @param {string} id
 * @returns {object}
 */
export function videoTrack(id) {
  return {
    id,
    title: 'Memuat judul...',
    artist: 'YouTube',
    thumb: thumbnailUrl(id),
    duration: 0,
  }
}
