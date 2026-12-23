<script lang="ts">
  import { create_camera, frame_camera, page_down, page_up, type ScrollCamera } from '../../../stores/camera.svelte.js';
  import { get_input_frame } from '../../../input-frame-context.js';
  import { untrack } from 'svelte';
  import type { ScrollKeys } from '../../../scroll.js';
  import StaticButton from '../../StaticButton.svelte';
  import Button from '../../Button.svelte';
  import Icon from '../../Icon.svelte';
  import { observe_viewports, usable_viewport } from '../../../viewport.js';
  let element = $state<HTMLDivElement>();
  $effect(() => {
    const node = element;
    if (!node) return;
    return observe_viewports(() => {
      const bounds = usable_viewport(node), rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      const bottom = Math.max(0, rect.bottom + (parseFloat(style.marginBottom) || 0) - bounds.bottom);
      const left = Math.max(0, bounds.left - rect.left + (parseFloat(style.marginLeft) || 0));
      const right = Math.max(0, rect.right + (parseFloat(style.marginRight) || 0) - bounds.right);
      for (const [key, value] of [['marginBottom', bottom], ['marginLeft', left], ['marginRight', right]] as const) {
        const next = `${Math.ceil(value)}px`;
        if (node.style[key] !== next) node.style[key] = next;
      }
    });
  });

  let { keys = {}, camera: own, shown }: {
    keys?: ScrollKeys | false;
    /** The viewport this indicator pages; by default the `Camera` mounted just before it in this frame. */
    camera?: ScrollCamera;
    /** Whether to show; by default while the camera has more than a page. A pane that shares its height with the indicator decides itself, so that the indicator's own height cannot hide it again. */
    shown?: boolean;
  } = $props();
  const camera = untrack(() => own) ?? frame_camera(get_input_frame()) ?? create_camera();
  // A horizontal viewport pages right and left.
  const forward = $derived(camera.axis === 'horizontal' ? '→' : '↓');
  const back = $derived(camera.axis === 'horizontal' ? '←' : '↑');
  const forwardIcon = $derived(camera.axis === 'horizontal' ? 'arrow-right' : 'arrow-down');
  const backIcon = $derived(camera.axis === 'horizontal' ? 'arrow-left' : 'arrow-up');
</script>

{#if keys !== false && (shown ?? (camera.viewport_pixels > 0 && camera.world_pixels > camera.viewport_pixels + 1))}
  <div class="scroll" data-keyflow-scroll-controls bind:this={element}>
    {#if keys.down !== undefined}
      <StaticButton keys={keys.down} on_close={() => page_down(camera)}><Icon name={forwardIcon} label={forward} /></StaticButton>
    {:else}
      <Button on_close={() => page_down(camera)} priority={-2}><Icon name={forwardIcon} label={forward} /></Button>
    {/if}
    {#if keys.up !== undefined}
      <StaticButton keys={keys.up} on_close={() => page_up(camera)}><Icon name={backIcon} label={back} /></StaticButton>
    {:else}
      <Button on_close={() => page_up(camera)} priority={-1}><Icon name={backIcon} label={back} /></Button>
    {/if}
  </div>
{/if}

<style>
  .scroll {
    height: calc(var(--min-box));
    flex-shrink: 0;
  }
</style>
