<script>
  import Icon from './Icon.svelte'
  import {
    formatTime,
    next,
    player,
    prev,
    seek,
    setVolume,
    toggleMute,
    togglePlay,
    toggleRepeat,
    toggleShuffle,
  } from '../lib/player.svelte.js'

  let { onQueue } = $props()
  let current = $derived(player.queue[player.index])
  let progressPct = $derived(player.duration > 0 ? Math.min(100, (player.position / player.duration) * 100) : 0)

  function onVolumeInput(event) {
    setVolume(Number(event.currentTarget.value) / 100)
  }

  function onSeekInput(event) {
    const pct = Number(event.currentTarget.value)
    seek((pct / 100) * (player.duration || 0))
  }

  function onNowKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onQueue()
  }
</script>

<footer class="player-bar">
  <div
    class="now"
    role="button"
    tabindex="0"
    title="Buka Queue"
    onclick={onQueue}
    onkeydown={onNowKeydown}
  >
    {#if current}
      <img src={current.thumb} alt="" class="now-thumb" />
      <div class="now-meta">
        <p class="now-title">{current.title}</p>
        <p class="now-artist">{current.artist}</p>
      </div>
    {:else}
      <div class="now-thumb placeholder"><Icon name="music" size={18} /></div>
      <div class="now-meta">
        <p class="now-title">Pilih lagu</p>
        <p class="now-artist">Satanic Music</p>
      </div>
    {/if}
  </div>

  <div class="center">
    <div class="controls">
      <button class="icon-btn" class:on={player.shuffle} onclick={toggleShuffle} title="Shuffle">
        <Icon name="shuffle" size={16} />
      </button>
      <button class="icon-btn" onclick={prev} title="Previous">
        <Icon name="prev" size={16} />
      </button>
      <button class="play-btn" onclick={togglePlay} title="Play / Pause">
        <Icon name={player.playing ? 'pause' : 'play'} size={16} />
      </button>
      <button class="icon-btn" onclick={next} title="Next">
        <Icon name="next" size={16} />
      </button>
      <button class="icon-btn" class:on={player.repeat} onclick={toggleRepeat} title="Repeat">
        <Icon name="repeat" size={16} />
      </button>
    </div>
    <div class="progress">
      <span class="time">{formatTime(player.position)}</span>
      <input
        class="spotify-slider"
        type="range"
        min="0"
        max="100"
        step="0.1"
        value={progressPct}
        disabled={!current}
        oninput={onSeekInput}
      />
      <span class="time">{formatTime(player.duration)}</span>
    </div>
  </div>

  <div class="volume">
    <button class="icon-btn" onclick={toggleMute} title="Mute">
      <Icon name={player.muted || player.volume === 0 ? 'volumeMute' : player.volume < 0.5 ? 'volumeLow' : 'volume'} size={16} />
    </button>
    <input
      class="spotify-slider"
      type="range"
      min="0"
      max="100"
      value={Math.round((player.muted ? 0 : player.volume) * 100)}
      oninput={onVolumeInput}
    />
    <button class="queue-btn" onclick={onQueue} title="Queue" aria-label="Queue">
      <Icon name="list" size={18} />
      {#if player.queue.length > 0}
        <span class="badge">{player.queue.length}</span>
      {/if}
    </button>
  </div>
</footer>

<style>
  .player-bar {
    height: 80px;
    flex-shrink: 0;
    background: rgba(12, 0, 0, 0.82);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-top: 1px solid rgba(255, 0, 0, 0.18);
    padding: 0 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .now {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 32%;
    min-width: 0;
    cursor: pointer;
    border-radius: 10px;
    transition: background 0.15s ease;
  }

  .now:hover,
  .now:focus-visible {
    background: rgba(255, 255, 255, 0.06);
  }

  .now-thumb {
    width: 48px;
    height: 48px;
    border-radius: 8px;
    object-fit: cover;
    border: 1px solid rgba(255, 255, 255, 0.1);
    flex-shrink: 0;
    background: #2a1414;
  }

  .now-thumb.placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent);
  }

  .now-meta {
    min-width: 0;
  }

  .now-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .now-artist {
    margin: 0;
    font-size: 12px;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .center {
    flex: 1;
    max-width: 512px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .controls {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .icon-btn {
    border: none;
    background: transparent;
    color: #ffffff;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    transition: color 0.15s ease;
  }

  .icon-btn:hover {
    color: #ffffff;
  }

  .icon-btn.on {
    color: var(--accent);
  }

  .play-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: none;
    background: var(--accent);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
    transition: transform 0.15s ease;
  }

  .play-btn:hover {
    transform: scale(1.05);
  }

  .progress {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
  }

  .progress input {
    flex: 1;
  }

  .time {
    width: 36px;
    text-align: right;
  }

  .progress .time:last-child {
    text-align: left;
  }

  .volume {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 28%;
    justify-content: flex-end;
  }

  .volume input {
    width: 128px;
  }

  .queue-btn {
    position: relative;
    border: none;
    background: transparent;
    color: #ffffff;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 6px;
    border-radius: 8px;
    transition: color 0.15s ease, background 0.15s ease;
    flex-shrink: 0;
  }

  .queue-btn:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.08);
  }

  .badge {
    position: absolute;
    top: -4px;
    right: -6px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 9999px;
    background: var(--accent);
    color: #ffffff;
    font-size: 10px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
</style>
