<script>
  import Icon from './Icon.svelte'
  import { ui, sortPlaylists } from '../lib/ui.svelte.js'
  import { player } from '../lib/player.svelte.js'

  let { onSelect, onCreate } = $props()
  let ownPlaylists = $derived(sortPlaylists(ui.playlists.filter((pl) => pl.custom === true)))

  function switchTab(tab) {
    ui.tab = tab
  }
</script>

<aside class="sidebar">
  <div class="brand">
    <div class="logo"><Icon name="ytmusic" size={22} /></div>
    <div class="brand-text">
      <h1>Satanic Music</h1>
      <p>Music Player</p>
    </div>
  </div>

  <nav class="nav">
    <button class="nav-btn" class:active={ui.tab === 'home'} onclick={() => switchTab('home')}>
      <Icon name="home" size={16} />
      Home
    </button>
    <button class="nav-btn" class:active={ui.tab === 'queue'} onclick={() => switchTab('queue')}>
      <Icon name="list" size={16} />
      Queue
      {#if player.queue.length > 0}
        <span class="queue-count">{player.queue.length}</span>
      {/if}
    </button>
  </nav>

  <div class="panel">
    <div class="panel-head">
      <Icon name="list" size={14} />
      <span>Playlist Saya</span>
      <button class="panel-add" onclick={() => onCreate && onCreate()} title="Buat playlist baru" aria-label="Buat playlist baru">
        <Icon name="plus" size={14} />
      </button>
    </div>
    <div class="playlist-list">
      {#each ownPlaylists as pl (pl.id)}
        <button
          class="playlist-item"
          class:selected={ui.selectedPlaylistId === pl.id}
          onclick={() => onSelect && onSelect(pl)}
        >
          <div class="playlist-thumb">
            {#if pl.favorite}
              <Icon name="heart" size={16} />
            {:else if ui.covers[pl.id]}
              <img src={ui.covers[pl.id]} alt="" />
            {:else}
              <Icon name="music" size={16} />
            {/if}
          </div>
          <div class="playlist-meta">
            <p class="playlist-name">{pl.name}</p>
            <p class="playlist-sub">{pl.favorite ? 'Favorit' : 'Playlist pribadi'}</p>
          </div>
        </button>
      {:else}
        <div class="empty">
          <Icon name="music" size={16} />
          <span>Belum ada playlist</span>
        </div>
      {/each}
    </div>
  </div>
</aside>

<style>
  .sidebar {
    width: 16rem;
    flex-shrink: 0;
    background: transparent;
    border-right: 1px solid rgba(255, 0, 0, 0.16);
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
  }

  .logo {
    width: 36px;
    height: 36px;
    border-radius: 12px;
    background: var(--accent);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
  }

  .brand-text h1 {
    margin: 0;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .brand-text p {
    margin: 0;
    font-size: 11px;
    color: #ffffff;
  }

  .nav {
    background: rgba(20, 0, 0, 0.58);
    border-radius: 12px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .nav-btn {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #ffffff;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
    text-align: left;
  }

  .nav-btn:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.05);
  }

  .nav-btn.active {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.1);
  }

  .queue-count {
    margin-left: auto;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: 9999px;
    background: var(--accent);
    color: #ffffff;
    font-size: 11px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .panel {
    background: rgba(20, 0, 0, 0.58);
    border-radius: 12px;
    padding: 8px;
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;
  }

  .panel-head {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #ffffff;
    margin-bottom: 4px;
  }

  .panel-add {
    margin-left: auto;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .panel-add:hover {
    background: var(--accent);
  }

  .playlist-list {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-right: 4px;
  }

  .playlist-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px;
    border: none;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
    text-align: left;
    transition: background 0.15s ease;
  }

  .playlist-item:hover,
  .playlist-item.selected {
    background: rgba(255, 255, 255, 0.1);
  }

  .playlist-thumb {
    width: 36px;
    height: 36px;
    border-radius: 6px;
    background: #2a1414;
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
  }

  .playlist-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .playlist-meta {
    min-width: 0;
  }

  .playlist-name {
    margin: 0;
    font-size: 12px;
    font-weight: 600;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .playlist-sub {
    margin: 0;
    font-size: 11px;
    color: #ffffff;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    margin: 12px 6px;
    padding: 20px 12px;
    border: 1px dashed rgba(255, 255, 255, 0.12);
    border-radius: 10px;
    font-size: 12px;
    color: #ffffff;
    text-align: center;
  }

  .empty span {
    opacity: 0.75;
  }
</style>
