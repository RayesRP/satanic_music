<script>
  import Icon from './Icon.svelte'

  let { message } = $props()
</script>

<div class="toast" class:show={!!message}>
  <span class="toast-icon"><Icon name="check" size={16} /></span>
  <span>{message}</span>
</div>

<style>
  .toast {
    position: fixed;
    top: 64px;
    right: 20px;
    z-index: 60;
    display: flex;
    align-items: center;
    gap: 10px;
    background: var(--spotify-elevated);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: #ffffff;
    padding: 10px 16px;
    border-radius: 12px;
    box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55);
    font-size: 14px;
    transform: translateX(120%);
    transition: transform 0.3s ease;
  }

  .toast.show {
    transform: translateX(0);
  }

  .toast-icon {
    color: var(--accent);
    display: inline-flex;
  }
</style>
