<script>
  import Icon from './Icon.svelte'
  import { ui, PROGRESS_STAGE_TEXT } from '../lib/ui.svelte.js'

  let progress = $derived(ui.progress)
  let percent = $derived(
    progress && progress.total > 0 ? Math.max(0, Math.min(100, (progress.processed / progress.total) * 100)) : 0,
  )
  let stageText = $derived(progress ? PROGRESS_STAGE_TEXT[progress.stage] || progress.message || '' : '')
  let recent = $derived(progress ? [...(progress.recent || [])].reverse() : [])
</script>

{#if progress}
  <div class="progress-backdrop" role="presentation">
    <div class="progress-card" role="dialog" aria-modal="true" aria-label="Progres menambahkan lagu">
      <div class="progress-head">
        <div class="spinner-wrap" aria-hidden="true">
          <span class="spinner"></span>
          <span class="thumb">
            {#if progress.current && progress.current.thumb}
              <img src={progress.current.thumb} alt="" />
            {:else}
              <Icon name="youtube" size={20} />
            {/if}
          </span>
        </div>
        <div class="head-text">
          <h3>{progress.title}</h3>
          {#if progress.subtitle}
            <p class="subtitle">{progress.subtitle}</p>
          {/if}
          <p class="stage">{stageText}</p>
        </div>
      </div>

      {#if progress.total > 0}
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(percent)}>
          <div class="bar-fill" style="width:{percent}%"></div>
        </div>
        <div class="counts">
          <span>{progress.processed}/{progress.total} lagu</span>
          <span class="count-ok">{progress.okCount} bisa diputar</span>
          <span class="count-skip">{progress.skipCount} dilewati</span>
        </div>
      {:else}
        <div class="bar indeterminate" role="progressbar" aria-label="Memuat">
          <div class="bar-fill"></div>
        </div>
      {/if}

      {#if progress.current}
        <div class="current">
          <div class="current-thumb">
            {#if progress.current.thumb}
              <img src={progress.current.thumb} alt="" />
            {:else}
              <Icon name="music" size={18} />
            {/if}
          </div>
          <div class="current-meta">
            <p class="current-title">{progress.current.title || 'Memuat judul...'}</p>
            <p class="current-artist">{progress.current.artist || 'YouTube'}</p>
          </div>
          {#if progress.current.status === 'checking'}
            <span class="status checking">
              <span class="mini-spinner"></span>
              Memeriksa
            </span>
          {:else if progress.current.status === 'ok'}
            <span class="status ok"><Icon name="check" size={13} /> Bisa diputar</span>
          {:else if progress.current.status === 'skip'}
            <span class="status skip">Dilewati</span>
          {/if}
        </div>
      {/if}

      {#if recent.length > 1}
        <ul class="recent-list">
          {#each recent.slice(1, 7) as item, i (item.id + '-' + (progress.recent.length - i))}
            <li>
              <span class="recent-thumb">
                {#if item.thumb}
                  <img src={item.thumb} alt="" />
                {:else}
                  <Icon name="music" size={13} />
                {/if}
              </span>
              <span class="recent-meta">
                <span class="recent-title">{item.title}</span>
                <span class="recent-artist">{item.artist}</span>
              </span>
              {#if item.status === 'ok'}
                <span class="recent-status ok"><Icon name="check" size={12} /></span>
              {:else if item.status === 'skip'}
                <span class="recent-status skip">—</span>
              {:else}
                <span class="recent-status"><span class="mini-spinner"></span></span>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>
{/if}

<style>
  .progress-backdrop {
    position: fixed;
    inset: 0;
    z-index: 120;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
    animation: fade-in 0.18s ease;
  }

  .progress-card {
    width: min(440px, calc(100vw - 32px));
    max-height: calc(100vh - 48px);
    overflow-y: auto;
    background: #181818;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 14px;
    padding: 20px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
    animation: pop 0.18s ease;
  }

  .progress-head {
    display: flex;
    gap: 14px;
    align-items: center;
  }

  .spinner-wrap {
    position: relative;
    width: 52px;
    height: 52px;
    flex-shrink: 0;
  }

  .spinner {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.12);
    border-top-color: var(--accent);
    animation: spin 0.8s linear infinite;
  }

  .thumb {
    position: absolute;
    inset: 5px;
    border-radius: 50%;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #282828;
    color: #ffffff;
  }

  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    animation: thumb-in 0.25s ease;
  }

  .head-text {
    min-width: 0;
  }

  .head-text h3 {
    margin: 0;
    font-size: 17px;
    line-height: 1.25;
  }

  .subtitle {
    margin: 3px 0 0;
    color: rgba(255, 255, 255, 0.72);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .stage {
    margin: 5px 0 0;
    color: var(--accent);
    font-size: 12.5px;
    font-weight: 600;
  }

  .bar {
    height: 6px;
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.12);
    overflow: hidden;
    margin-top: 18px;
  }

  .bar-fill {
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
    transition: width 0.3s ease;
  }

  .bar-fill {
    width: 100%;
  }

  .bar.indeterminate .bar-fill {
    width: 38%;
    animation: slide 1.1s ease-in-out infinite;
  }

  .counts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    margin-top: 9px;
    font-size: 12.5px;
    color: rgba(255, 255, 255, 0.72);
  }

  .count-ok {
    color: #4ade80;
  }

  .count-skip {
    color: #fca5a5;
  }

  .current {
    display: flex;
    align-items: center;
    gap: 11px;
    margin-top: 16px;
    padding: 11px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.045);
    border: 1px solid rgba(255, 255, 255, 0.06);
  }

  .current-thumb {
    width: 48px;
    height: 48px;
    border-radius: 7px;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #282828;
    animation: thumb-in 0.25s ease;
  }

  .current-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .current-meta {
    min-width: 0;
    flex: 1;
  }

  .current-title {
    margin: 0;
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .current-artist {
    margin: 3px 0 0;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.6);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
    font-size: 11.5px;
    font-weight: 700;
    padding: 4px 8px;
    border-radius: 9999px;
  }

  .status.checking {
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.82);
  }

  .status.ok {
    background: rgba(74, 222, 128, 0.13);
    color: #4ade80;
  }

  .status.skip {
    background: rgba(248, 113, 113, 0.13);
    color: #fca5a5;
  }

  .mini-spinner {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.22);
    border-top-color: #ffffff;
    animation: spin 0.7s linear infinite;
    display: inline-block;
  }

  .recent-list {
    list-style: none;
    margin: 13px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .recent-list li {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 5px 7px;
    border-radius: 8px;
    animation: row-in 0.22s ease;
  }

  .recent-list li:nth-child(odd) {
    background: rgba(255, 255, 255, 0.025);
  }

  .recent-thumb {
    width: 30px;
    height: 30px;
    border-radius: 5px;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #282828;
    color: rgba(255, 255, 255, 0.7);
  }

  .recent-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .recent-meta {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  .recent-title {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .recent-artist {
    font-size: 11px;
    color: rgba(255, 255, 255, 0.55);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .recent-status {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    flex-shrink: 0;
  }

  .recent-status.ok {
    color: #4ade80;
  }

  .recent-status.skip {
    color: #fca5a5;
    font-weight: 700;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @keyframes slide {
    0% {
      transform: translateX(-110%);
    }
    100% {
      transform: translateX(280%);
    }
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.97) translateY(6px);
    }
    to {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }

  @keyframes thumb-in {
    from {
      opacity: 0;
      transform: scale(1.12);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @keyframes row-in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
