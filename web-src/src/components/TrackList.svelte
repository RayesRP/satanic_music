<script>
  import Icon from './Icon.svelte'
  import { formatTime, player, playTrack } from '../lib/player.svelte.js'

  let { tracks = [], activeIndex = -1, onPlay = null, removable = false, onRemove = null, onContext = null } = $props()

  function handlePlay(index) {
    if (onPlay) onPlay(index)
    else playTrack(index)
  }

  function handleRemove(event, id) {
    event.stopPropagation()
    if (onRemove) onRemove(id)
  }

  function handleContext(event, track, index) {
    if (!onContext) return
    event.preventDefault()
    onContext(event, track, index)
  }
</script>

<div class="list">
  <div class="head">
    <span class="col-index">#</span>
    <span class="col-title">Title</span>
    <span class="col-artist">Channel</span>
    <span class="col-duration">Durasi</span>
  </div>
  {#each tracks as track, idx (track.id + '-' + idx)}
    {@const isActive = activeIndex === idx}
    <div class="row" class:active={isActive} oncontextmenu={(event) => handleContext(event, track, idx)}>
      <button class="row-main" onclick={() => handlePlay(idx)}>
        <span class="col-index">
          {#if isActive && player.playing}
            <span class="eq"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></span>
          {:else}
            {idx + 1}
          {/if}
        </span>
        <span class="col-title">
          <img src={track.thumb} alt="" class="thumb" />
          <span class="title-text">{track.title}</span>
        </span>
        <span class="col-artist">{track.artist}</span>
        <span class="col-duration">{track.duration ? formatTime(track.duration) : '--:--'}</span>
      </button>
      {#if removable}
        <button
          class="remove-btn"
          type="button"
          onclick={(event) => handleRemove(event, track.id)}
          title="Hapus dari playlist"
          aria-label="Hapus dari playlist"
        >
          <Icon name="trash" size={14} />
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .list {
    background: rgba(24, 24, 24, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-radius: 12px;
    overflow: hidden;
  }

  .head,
  .row-main {
    display: grid;
    grid-template-columns: 44px 2fr 1fr 70px;
    gap: 12px;
    align-items: center;
  }

  .head {
    padding: 10px 16px;
    width: 100%;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #ffffff;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  }

  .row {
    display: flex;
    align-items: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.03);
    transition: background 0.12s ease;
  }

  .row:last-child {
    border-bottom: none;
  }

  .row:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  .row.active {
    background: rgba(255, 255, 255, 0.05);
  }

  .row-main {
    flex: 1;
    min-width: 0;
    padding: 10px 16px;
    border: none;
    background: transparent;
    color: #ffffff;
    text-align: left;
    cursor: pointer;
  }

  .col-index {
    text-align: center;
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
    display: flex;
    justify-content: center;
  }

  .row.active .col-index {
    color: #ffffff;
    font-weight: 700;
  }

  .col-title {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .thumb {
    width: 40px;
    height: 40px;
    border-radius: 6px;
    object-fit: cover;
    flex-shrink: 0;
    background: #2a1414;
  }

  .title-text {
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .row.active .title-text {
    color: #ffffff;
  }

  .col-artist {
    font-size: 12px;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .col-duration {
    text-align: right;
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
  }

  .remove-btn {
    width: 30px;
    height: 30px;
    margin-right: 10px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.04);
    color: #ffffff;
    opacity: 0.65;
    cursor: pointer;
    transition: opacity 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .row:hover .remove-btn {
    opacity: 1;
  }

  .remove-btn:hover {
    background: rgba(239, 68, 68, 0.18);
    border-color: rgba(239, 68, 68, 0.3);
    color: #ffffff;
    opacity: 1;
  }

  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 14px;
  }
</style>
