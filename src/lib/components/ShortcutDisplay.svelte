<script lang="ts">
  import type { Snippet } from 'svelte';
  import { flood } from '../actions/flood.js';
  import { keypath_visibility } from '../stores/keypath.svelte.js';
  import { hue_color } from '../stores/color-engine.svelte.js';
  let { entered, pending, complete, hue, reserved = '', activated = false, floods = false, overlay = false, children }: {
    entered: string; pending: string; complete: boolean; hue?: number;
    /** Keypath whose space stays empty while the button has no keypath (e.g. out of bounds). */
    reserved?: string;
    activated?: boolean; floods?: boolean; overlay?: boolean; children?: Snippet;
  } = $props();
  // Hidden keypaths remove only the labels; shortcut colors and highlights remain as indicators.
  let visible = $derived(keypath_visibility.visible);
  let tint = (alpha: number) => hue === undefined ? undefined : hue_color(hue, 'shortcut', alpha);
  let flood_color = $derived(hue_color(hue ?? 0, 'shortcut', .75));
</script>

<div class="button" class:overlay class:colored={hue !== undefined} class:highlighted={complete || activated} style:--shortcut-hue={hue}
  style:--shortcut-tint={tint(.125)} style:--shortcut-pending={tint(.25)}
  style:--shortcut-tint-active={tint(.35)} style:--shortcut-pending-active={tint(.75)}
  use:flood={{ enabled: !visible && floods && hue !== undefined, active: complete, color: flood_color }}>
  {#if visible}
  <div class="route" aria-hidden={overlay ? true : undefined}
    use:flood={{ enabled: floods && hue !== undefined, active: complete, color: flood_color }}>
    {#if entered}
      <div class="enter_route" style:background-color={tint(.75)}>{entered}</div>
    {/if}
    {#if pending}
      <div class="pending_route">{pending}</div>
    {/if}
    {#if !entered && !pending && reserved && !overlay}
      <div class="reserved_route" aria-hidden="true">{reserved}</div>
    {/if}
  </div>
  {/if}
  {#if children}
    <div class="content">
      {@render children()}
    </div>
  {/if}
</div>

<style>
  .button { display: flex; flex-wrap: wrap; }
  .route { display: flex; flex: none; white-space: nowrap; color: var(--tertiary);
    font-family: var(--keyflow-keypath-font, 'Noto Sans Mono', ui-monospace, monospace);
    font-feature-settings: var(--keyflow-keypath-features, "zero"); }
  .content { flex: 1 1 0; }
  .reserved_route { visibility: hidden; }
  .colored .content { background-color: var(--shortcut-tint); }
  .colored .pending_route { background-color: var(--shortcut-pending); }
  .button.colored.highlighted .content,
  :global(button:not(:disabled):active) .button.colored .content { background-color: var(--shortcut-tint-active); }
  .button.colored.highlighted .pending_route,
  :global(button:not(:disabled):active) .button.colored .pending_route { background-color: var(--shortcut-pending-active); }
  .button.overlay { position: relative; }
  .overlay .route {
    position: absolute; inset-block-start: 0; inset-inline-end: 0; z-index: 1;
    visibility: hidden; pointer-events: none; background: var(--background, #fff);
    box-shadow: 0 0 0 1px currentColor;
  }
  :global(button:hover) .overlay .route,
  :global(button:focus-visible) .overlay .route { visibility: visible; }
</style>
