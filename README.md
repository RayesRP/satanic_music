# satanic_music

FiveM music player resource with YouTube playback and per-player playlists stored in the database.

Built for RayesRP. Stack: `ox_lib`, `oxmysql`, `ns_bridge` (server identifier), Svelte + Vite NUI.

## Features

- Built-in playlists ship in `config.lua` (Trend Song, Phonk, Indonesia Populer, K-Pop, Jakarta Dutch, Lo-Fi Study, Jawa Koplo, UK Gang RAP)
- Per-player custom playlists persisted in MySQL (`satanic_music_playlists`)
- Favorite playlist: first favorited track auto-creates a locked `Favorite` playlist
- Queue, shuffle, repeat, volume, search filter, track context actions
- In-game toggle with `F7` by default, or `/music`
- Client exports: `exports.satanic_music:isPlaying()`, `:pause()`, `:resume()`

## Requirements

- [`ox_lib`](https://github.com/overextended/ox_lib)
- [`oxmysql`](https://github.com/overextended/oxmysql)
- [`ns_bridge`](https://github.com/RayesRP/ns_bridge)
- MySQL database configured in `oxmysql`

Server start order (in `server.cfg`):

```cfg
ensure ox_lib
ensure oxmysql
ensure ns_bridge
ensure satanic_music
```

## Install

1. Drop the `satanic_music` folder into `resources/[standalone]/`.
2. Add the ensures above to `server.cfg`.
3. Restart the server. The playlist table is created automatically on first start.

## Config

All tunable values live in `config.lua`:

| Key | Default | Purpose |
|---|---|---|
| `Config.DefaultVolume` | `0.5` | Initial playback volume |
| `Config.OpenKey` | `'F7'` | Toggle key |
| `Config.Debug` | `true` | Forward NUI debug logs to console |
| `Config.DatabaseTable` | `'satanic_music_playlists'` | Playlist table name |
| `Config.MaxPlaylists` | `20` | Max custom playlists per player |
| `Config.MaxTracks` | `500` | Max tracks per playlist |
| `Config.FavoriteName` | `'Favorite'` | Auto-created favorite playlist name |
| `Config.FavoriteDescription` | `'Lagu favoritmu'` | Auto-created favorite playlist description |
| `Config.Playlists` | built-in list | Curated playlists shown to every player |

## NUI build

Source lives in `web-src/` (Svelte 5 + Vite). Built output goes to `web/`, which is what FiveM serves.

```bash
cd web-src
npm install
npm run build
```

## Credits

- Original resource by Satanic, cleaned up and released by RayesRP.
- Playlist curation and UI polish by RayesRP.
