<script>
  import { icons } from '../lib/icons.js'

  let { name, size = 16, class: className = '' } = $props()
</script>

<span class="icon {className}" style="width:{size}px;height:{size}px" aria-hidden="true">{@html icons[name] || ''}</span>

<style>
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .icon :global(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
