<script lang="ts" module>
  import { css_color_to_rgb } from '../color-engine.js';
  // Tints mix in sRGB, where color-mix keeps out-of-gamut channels; clipping the hue first matches
  // the former alpha tints, which the browser clipped when painting.
  const clipped = new Map<string, string>();
  function srgb(color: string) {
    let rgb = clipped.get(color);
    if (rgb === undefined) {
      rgb = css_color_to_rgb(color);
      if (rgb === undefined) return color;
      clipped.set(color, rgb);
    }
    return rgb;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import KeyText from './KeyText.svelte';
  import { flood } from '../actions/flood.js';
  import { keypath_visibility, keypath_fit } from '../stores/keypath.svelte.js';
  import { observe_viewports, usable_viewport, type ViewportBounds } from '../viewport.js';
  import { hue_color } from '../stores/color-engine.svelte.js';
  let { entered, pending, complete, hue, reserved = '', masked = false, activated = false, floods = false, overlay = false, children }: {
    entered: string; pending: string; complete: boolean; hue?: number;
    /** Invisible space after the keypath: the whole keypath's space while the button has none (e.g. out of
     *  bounds), or padding that keeps a shorter keypath as wide as the widest one shown. */
    reserved?: string;
    /** Another frame takes the keys: the reserved space keeps the keypath's tint, without its text. */
    masked?: boolean;
    activated?: boolean; floods?: boolean; overlay?: boolean; children?: Snippet;
  } = $props();
  // Hidden keypaths remove only the labels; shortcut colors and highlights remain as indicators.
  let visible = $derived(keypath_visibility.visible);
  // Tints are opaque: the hue's color mixed with the theme background (see the style block).
  let shortcut_color = $derived(hue === undefined ? undefined : hue_color(hue, 'shortcut'));
  let mix_color = $derived(shortcut_color === undefined ? undefined : srgb(shortcut_color));
  let flood_color = $derived(hue_color(hue ?? 0, 'shortcut', .75));

  // A keypath that would push the button off screen is not displayed (see keypath_fit).
  let node = $state<HTMLElement>();
  let too_big = $state(false);
  // How far a rectangle crosses the bounds on any side. A keypath can widen its button past an
  // edge, or wrap onto its own line and make it taller than the room left below it.
  const overflow = (r: DOMRect, b: ViewportBounds) => Math.max(0, b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
  function measure() {
    const route = node?.querySelector<HTMLElement>(':scope > .route');
    if (!node || !route || overlay || !node.getClientRects().length) { too_big = false; return; }
    // A keypath out of bounds keeps its space, so the current layout always includes it.
    const bounds = usable_viewport(node), limit = keypath_fit.threshold + .5, shown = node.getBoundingClientRect();
    const outside = shown.bottom <= bounds.top || shown.top >= bounds.bottom || shown.right <= bounds.left || shown.left >= bounds.right;
    if (outside || overflow(shown, bounds) <= limit) { too_big = false; return; }
    // Only a button cut by an edge of the bounds needs the layout without its keypath, in the same frame.
    // Each such measurement forces a reflow. The data attribute is outside the viewport observer's
    // attribute filter, so measuring does not schedule another measurement.
    route.setAttribute('data-keyflow-measure', 'without');
    const without = node.getBoundingClientRect();
    route.removeAttribute('data-keyflow-measure');
    too_big = overflow(without, bounds) <= limit;
  }
  $effect(() => {
    if (!node || !visible || overlay) { too_big = false; return; }
    keypath_fit.threshold; entered; pending; reserved;
    measure();
    const stop = observe_viewports(() => measure());
    // Measuring changes layout, so a resize schedules it for the next frame instead of the
    // observer callback (which would report a ResizeObserver loop).
    let frame = 0;
    const resize = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); });
    resize.observe(node);
    return () => { stop(); resize.disconnect(); cancelAnimationFrame(frame); };
  });
</script>

<div class="button" bind:this={node} class:overlay class:colored={hue !== undefined} class:masked class:highlighted={complete || activated} style:--shortcut-hue={hue}
  style:--shortcut-color={shortcut_color} style:--shortcut-mix-color={mix_color}
  use:flood={{ enabled: (!visible || too_big) && floods && hue !== undefined, active: complete, color: flood_color }}>
  {#if visible && !(overlay && !entered && !pending)}
  <div class="route" class:too_big aria-hidden={overlay ? true : undefined}
    use:flood={{ enabled: !too_big && floods && hue !== undefined, active: complete, color: flood_color }}>
    {#if entered}
      <div class="enter_route"><KeyText text={entered} /></div>
    {/if}
    {#if pending}
      <div class="pending_route"><KeyText text={pending} /></div>
    {/if}
    {#if reserved && !overlay}
      <div class="reserved_route" class:padding={masked || !!(entered || pending)} aria-hidden="true"><KeyText text={reserved} /></div>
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
    font-family: var(--keyflow-keypath-font, 'Noto Sans', system-ui, sans-serif);
    font-feature-settings: var(--keyflow-keypath-features, normal); }
  .content { flex: 1 1 0; }
  .reserved_route { visibility: hidden; }
  /* Visible keypaths hide only padding glyphs, letting their background fill the allotted width. */
  .reserved_route.padding { visibility: inherit; color: transparent; user-select: none; }
  /* The measure attribute is set from script, so these selectors are global to survive pruning.
     A keypath out of bounds keeps its space: hiding it never resizes the button. */
  .route.too_big { visibility: hidden; }
  .route:global([data-keyflow-measure="without"]) { display: none; }
  /* Opaque tints: how much of the hue is mixed into the theme background, per color scheme.
     Light mode matches the former alpha tints over white. Dark backgrounds need more of the hue,
     since dim colors look grey. Override with --keyflow-shortcut-*-strength. */
  .button {
    --tint-strength: var(--keyflow-shortcut-tint-strength, 12.5%);
    --pending-strength: var(--keyflow-shortcut-pending-strength, 25%);
    --tint-active-strength: var(--keyflow-shortcut-tint-active-strength, 35%);
    --pending-active-strength: var(--keyflow-shortcut-pending-active-strength, 75%);
  }
  :global(html[data-keyflow-scheme="dark"]) .button {
    --tint-strength: var(--keyflow-shortcut-tint-strength, 25%);
    --pending-strength: var(--keyflow-shortcut-pending-strength, 40%);
    --tint-active-strength: var(--keyflow-shortcut-tint-active-strength, 55%);
    --pending-active-strength: var(--keyflow-shortcut-pending-active-strength, 85%);
  }
  .button.colored {
    --shortcut-tint: color-mix(in srgb, var(--shortcut-mix-color) var(--tint-strength), var(--background, #fff));
    --shortcut-pending: color-mix(in srgb, var(--shortcut-mix-color) var(--pending-strength), var(--background, #fff));
    --shortcut-tint-active: color-mix(in srgb, var(--shortcut-mix-color) var(--tint-active-strength), var(--background, #fff));
    --shortcut-pending-active: color-mix(in srgb, var(--shortcut-mix-color) var(--pending-active-strength), var(--background, #fff));
  }
  .colored .enter_route { background-color: var(--shortcut-pending-active); }
  .colored .content { background-color: var(--shortcut-tint); }
  .colored .pending_route,
  .colored .reserved_route.padding { background-color: var(--shortcut-pending); }
  .button.colored.highlighted .content,
  :global(button:not(:disabled):active) .button.colored .content { background-color: var(--shortcut-tint-active); }
  .button.colored.highlighted :is(.pending_route, .reserved_route.padding),
  :global(button:not(:disabled):active) .button.colored :is(.pending_route, .reserved_route.padding) {
    background-color: var(--shortcut-pending-active);
  }
  .button.overlay { position: relative; }
  .overlay .route {
    position: absolute; inset-block-start: 0; inset-inline-end: 0; z-index: 1;
    visibility: hidden; pointer-events: none; background: var(--background, #fff);
    box-shadow: 0 0 0 1px currentColor;
  }
  :global(button:hover) .overlay .route,
  :global(button:focus-visible) .overlay .route { visibility: visible; }
</style>
