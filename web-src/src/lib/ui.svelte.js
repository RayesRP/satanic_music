import { thumbnailUrl } from './youtube.js'

export const ui = $state({
  open: false,
  ready: false,
  tab: 'home',
  selectedPlaylistId: null,
  playlists: [],
  covers: {},
  recent: [],
  toast: '',
  loadingPlaylistId: null,
  playerName: 'Player',
  progress: null,
})

/**
 * @param {object} data
 */
export function showProgress(data) {
  ui.progress = {
    stage: 'fetching-entry',
    title: 'Menambahkan lagu',
    subtitle: '',
    message: '',
    processed: 0,
    total: 0,
    okCount: 0,
    skipCount: 0,
    errorCount: 0,
    current: null,
    recent: [],
    ...data,
  }
}

/**
 * @param {object} data
 */
export function updateProgress(data) {
  if (!ui.progress) return
  ui.progress = {
    ...ui.progress,
    ...data,
    recent:
      data && data.current
        ? [...(data.recent || ui.progress.recent || [])].slice(-30)
        : ui.progress.recent,
  }
}

/**
 * @param {object} item
 * @param {string} status
 */
export function pushProgressItem(item, status) {
  if (!ui.progress) return
  const entry = { ...item, status }
  ui.progress = {
    ...ui.progress,
    current: entry,
    recent: [...(ui.progress.recent || []), entry].slice(-30),
  }
}

export function hideProgress() {
  ui.progress = null
}

const ERROR_TEXT = {
  unauthorized: 'Data pemain tidak ditemukan',
  invalid_name: 'Nama playlist tidak valid',
  limit_reached: 'Jumlah playlist sudah mencapai batas',
  invalid_playlist: 'Playlist tidak ditemukan',
  favorite_locked: 'Playlist Favorit tidak bisa diubah',
  invalid_track: 'Tautan lagu tidak valid',
  track_limit: 'Playlist sudah mencapai batas lagu',
  duplicate_track: 'Lagu sudah ada di playlist ini',
  not_embeddable: 'Video tidak bisa ditambahkan: tidak mendukung embed atau dibatasi usia',
  check_failed: 'Gagal memeriksa video YouTube, coba lagi',
  playlist_fetch_failed: 'Gagal mengambil isi playlist YouTube',
  playlist_empty: 'Playlist YouTube tidak memiliki lagu yang bisa diputar',
  track_not_found: 'Lagu tidak ditemukan di playlist',
  db_error: 'Gagal menyimpan perubahan',
  server_error: 'Server tidak merespons',
  network: 'Tidak dapat terhubung ke server',
}

/**
 * @param {object[]} playlists
 * @returns {object[]}
 */
export function sortPlaylists(playlists) {
  return [...playlists].sort((a, b) => Number(b.favorite === true) - Number(a.favorite === true))
}

let toastTimer = null

/**
 * @param {string} message
 */
export function showToast(message) {
  ui.toast = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    ui.toast = ''
  }, 2600)
}

/**
 * @param {string} code
 * @returns {string}
 */
export function errorText(code) {
  return ERROR_TEXT[code] || 'Terjadi kesalahan'
}

/**
 * @param {object} playlist
 */
export function pushRecent(playlist) {
  ui.recent = [playlist, ...ui.recent.filter((p) => p.id !== playlist.id)].slice(0, 6)
}

export const PROGRESS_STAGE_TEXT = {
  'fetching-entry': 'Memuat info tautan...',
  'fetching-playlist': 'Mengambil isi playlist...',
  'fetching-meta': 'Memuat judul dan artis...',
  checking: 'Memeriksa apakah lagu bisa diputar...',
  saving: 'Menyimpan...',
  done: 'Selesai',
}

/**
 * @param {string} name
 * @param {number} hour
 * @returns {string}
 */
export function greetingFor(name, hour) {
  let prefix = 'Good night'
  if (hour >= 5 && hour < 12) prefix = 'Good morning'
  else if (hour >= 12 && hour < 17) prefix = 'Good afternoon'
  else if (hour >= 17 && hour < 21) prefix = 'Good evening'
  return `${prefix}, ${name || 'Player'}`
}

/**
 * @param {string} endpoint
 * @param {object} data
 * @returns {Promise<object>}
 */
async function nui(endpoint, data = {}) {
  const resource = window.GetParentResourceName ? window.GetParentResourceName() : 'satanic_music'
  try {
    const res = await fetch(`https://${resource}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(data),
    })
    if (!res.ok) return { ok: false, error: 'network' }
    return await res.json()
  } catch {
    return { ok: false, error: 'network' }
  }
}

/**
 * @param {object} playlist
 * @returns {object}
 */
function decoratePlaylist(playlist) {
  const tracks = Array.isArray(playlist.tracks) ? playlist.tracks : []
  const first = tracks[0]
  if (first && first.id) ui.covers[playlist.id] = thumbnailUrl(first.id)
  else delete ui.covers[playlist.id]
  return {
    ...playlist,
    tracks,
    custom: playlist.custom === true,
    favorite: playlist.favorite === true,
  }
}

/**
 * @param {object} playlist
 */
function refreshRecent(playlist) {
  ui.recent = ui.recent.map((item) => (item.id === playlist.id ? playlist : item))
}

/**
 * @param {string} name
 * @param {string} [description]
 * @param {object[]} [tracks]
 * @returns {{ ok: boolean, error?: string, playlist?: object }}
 */
export async function createPlaylist(name, description = '', tracks = []) {
  const result = await nui('createPlaylist', { name, description, tracks })
  if (!result || result.ok !== true || !result.playlist) {
    return { ok: false, error: errorText(result && result.error) }
  }
  const playlist = decoratePlaylist(result.playlist)
  ui.playlists = sortPlaylists([playlist, ...ui.playlists.filter((p) => p.id !== playlist.id)])
  return { ok: true, playlist }
}

/**
 * @returns {Promise<boolean>}
 */
export async function loadLibrary() {
  const result = await nui('getPlaylists')
  if (!result || result.ok !== true) {
    showToast(errorText(result && result.error))
    return false
  }
  const custom = (Array.isArray(result.playlists) ? result.playlists : []).map(decoratePlaylist)
  ui.playlists = sortPlaylists([...custom, ...ui.playlists.filter((p) => !p.custom)])
  return true
}

/**
 * @param {object} playlist
 * @returns {{ ok: boolean, error?: string }}
 */
export async function deletePlaylist(playlist) {
  const result = await nui('deletePlaylist', { id: playlist.dbId })
  if (!result || result.ok !== true) {
    return { ok: false, error: errorText(result && result.error) }
  }
  ui.playlists = sortPlaylists(ui.playlists.filter((p) => p.id !== playlist.id))
  ui.recent = ui.recent.filter((p) => p.id !== playlist.id)
  delete ui.covers[playlist.id]
  if (ui.selectedPlaylistId === playlist.id) ui.selectedPlaylistId = null
  if (ui.loadingPlaylistId === playlist.id) ui.loadingPlaylistId = null
  return { ok: true }
}

/**
 * @param {object} playlist
 * @param {string} name
 * @param {string} [description]
 * @returns {{ ok: boolean, error?: string, playlist?: object }}
 */
export async function updatePlaylist(playlist, name, description = '') {
  if (!playlist || !playlist.dbId || playlist.favorite) {
    return {
      ok: false,
      error: errorText(playlist && playlist.favorite ? 'favorite_locked' : 'invalid_playlist'),
    }
  }
  const result = await nui('updatePlaylist', { id: playlist.dbId, name, description })
  if (!result || result.ok !== true || !result.playlist) {
    return { ok: false, error: errorText(result && result.error) }
  }
  const updated = decoratePlaylist(result.playlist)
  ui.playlists = sortPlaylists(ui.playlists.map((p) => (p.id === updated.id ? updated : p)))
  refreshRecent(updated)
  return { ok: true, playlist: updated }
}

/**
 * @param {object} playlist
 * @param {object} track
 * @returns {{ ok: boolean, error?: string, playlist?: object }}
 */
export async function addPlaylistTrack(playlist, track) {
  const result = await nui('addPlaylistTrack', { id: playlist.dbId, track })
  if (!result || result.ok !== true || !result.playlist) {
    return { ok: false, error: errorText(result && result.error) }
  }
  const updated = decoratePlaylist(result.playlist)
  ui.playlists = sortPlaylists(ui.playlists.map((p) => (p.id === updated.id ? updated : p)))
  refreshRecent(updated)
  return { ok: true, playlist: updated }
}

/**
 * @param {object} playlist
 * @param {object[]} tracks
 * @returns {{ ok: boolean, error?: string, playlist?: object, added?: number }}
 */
export async function addPlaylistTracks(playlist, tracks) {
  if (!playlist || !playlist.dbId || !Array.isArray(tracks) || tracks.length === 0) {
    return {
      ok: false,
      error: errorText(!playlist || !playlist.dbId ? 'invalid_playlist' : 'invalid_track'),
    }
  }
  const result = await nui('addPlaylistTracks', { id: playlist.dbId, tracks })
  if (!result || result.ok !== true || !result.playlist) {
    return { ok: false, error: errorText(result && result.error) }
  }
  const updated = decoratePlaylist(result.playlist)
  ui.playlists = sortPlaylists(ui.playlists.map((p) => (p.id === updated.id ? updated : p)))
  refreshRecent(updated)
  return { ok: true, playlist: updated, added: Number(result.added) || 0 }
}

/**
 * @param {object} track
 * @returns {{ ok: boolean, error?: string, playlist?: object }}
 */
export async function addFavorite(track) {
  const result = await nui('addFavorite', { track })
  if (!result || result.ok !== true || !result.playlist) {
    return { ok: false, error: errorText(result && result.error) }
  }
  const playlist = decoratePlaylist(result.playlist)
  const exists = ui.playlists.some((p) => p.id === playlist.id)
  ui.playlists = sortPlaylists(
    exists
      ? ui.playlists.map((p) => (p.id === playlist.id ? playlist : p))
      : [playlist, ...ui.playlists],
  )
  refreshRecent(playlist)
  return { ok: true, playlist }
}

/**
 * @param {object} playlist
 * @param {string} videoId
 * @returns {{ ok: boolean, error?: string, playlist?: object, deleted?: boolean }}
 */
export async function removePlaylistTrack(playlist, videoId) {
  const result = await nui('removePlaylistTrack', { id: playlist.dbId, videoId })
  if (!result || result.ok !== true) {
    return { ok: false, error: errorText(result && result.error) }
  }
  if (result.deleted) {
    ui.playlists = sortPlaylists(ui.playlists.filter((p) => p.id !== playlist.id))
    ui.recent = ui.recent.filter((p) => p.id !== playlist.id)
    delete ui.covers[playlist.id]
    if (ui.selectedPlaylistId === playlist.id) ui.selectedPlaylistId = null
    if (ui.loadingPlaylistId === playlist.id) ui.loadingPlaylistId = null
    return { ok: true, deleted: true }
  }
  if (!result.playlist) {
    return { ok: false, error: errorText('db_error') }
  }
  const updated = decoratePlaylist(result.playlist)
  ui.playlists = sortPlaylists(ui.playlists.map((p) => (p.id === updated.id ? updated : p)))
  refreshRecent(updated)
  return { ok: true, playlist: updated }
}
