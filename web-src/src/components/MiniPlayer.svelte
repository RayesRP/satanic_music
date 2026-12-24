<script>
  import { formatTime, player } from '../lib/player.svelte.js'

  let { visible = false } = $props()

  let current = $derived(player.queue[player.index])
  let pct = $derived(player.duration > 0 ? Math.min(100, (player.position / player.duration) * 100) : 0)
  let titleViewport = $state(null)
  let titleSource = $state(null)
  let titleOverflow = $state(false)

  $effect(() => {
    const title = current?.title
    if (!title || !titleViewport || !titleSource) return
    const measure = () => {
      titleOverflow = titleSource.scrollWidth > titleViewport.clientWidth + 1
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(titleViewport)
    observer.observe(titleSource)
    return () => observer.disconnect()
  })
</script>

{#if visible && current}
  <div class="mini glass-mini">
    <div class="thumb-wrap">
      <img src={current.thumb} alt="" class="thumb" />
      {#if player.playing}
        <div class="eq"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>
      {/if}
    </div>
    <div class="info">
      <div class="title-row">
        <div class="title-viewport" bind:this={titleViewport}>
          {#key current.id}
            <div class="title-track" class:running={titleOverflow}>
              <span class="title" bind:this={titleSource}>{current.title}</span>
              {#if titleOverflow}
                <span class="title" aria-hidden="true">{current.title}</span>
              {/if}
            </div>
          {/key}
        </div>
        <span class="hint">{player.playing ? 'Now Playing' : 'Paused'}</span>
      </div>
      <p class="artist">{current.artist}</p>
      <div class="progress">
        <div class="progress-track">
          <div class="progress-fill" style="width:{pct}%"></div>
        </div>
        <div class="times">
          <span>{formatTime(player.position)}</span>
          <span>{formatTime(player.duration || current.duration)}</span>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .mini {
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 40;
    width: 340px;
    max-width: calc(100vw - 2rem);
    border-radius: 16px;
    padding: 14px;
    pointer-events: none;
    user-select: none;
  }

  .thumb-wrap {
    position: relative;
    flex-shrink: 0;
  }

  .thumb {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    object-fit: cover;
    border: 1px solid rgba(255, 255, 255, 0.1);
    display: block;
    background: #2a1414;
  }

  .eq {
    position: absolute;
    bottom: 4px;
    right: 4px;
    background: rgba(0, 0, 0, 0.8);
    border-radius: 4px;
    padding: 2px 4px;
    height: 16px;
    display: flex;
    align-items: flex-end;
    gap: 2px;
  }

  .info {
    flex: 1;
    min-width: 0;
  }

  .mini {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .title-viewport {
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  .title-track {
    display: flex;
    align-items: center;
    gap: 32px;
    width: max-content;
    white-space: nowrap;
  }

  .title-track.running {
    animation: title-marquee 14s linear infinite;
  }

  .title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: #ffffff;
    white-space: nowrap;
  }

  @keyframes title-marquee {
    0%, 12% {
      transform: translateX(0);
    }
    88%, 100% {
      transform: translateX(calc(-50% - 16px));
    }
  }

  .hint {
    font-size: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
    background: rgba(255, 0, 0, 0.12);
    border: 1px solid rgba(255, 0, 0, 0.5);
    border-radius: 6px;
    padding: 2px 6px;
    line-height: 1.4;
    flex-shrink: 0;
  }

  .artist {
    margin: 2px 0 0;
    font-size: 12px;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .progress {
    margin-top: 10px;
  }

  .progress-track {
    width: 100%;
    height: 6px;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 9999px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 9999px;
    transition: width 0.3s linear;
  }

  .times {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 4px;
    font-size: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #ffffff;
  }
</style>
