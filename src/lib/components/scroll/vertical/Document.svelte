<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ScrollKeys } from '../../../scroll.js';
  import ScrollIndicator from './ScrollIndicator.svelte';
  import Camera from './Camera.svelte';
  import { hold_camera, type ScrollCamera, type ScrollDirection } from '../../../stores/camera.svelte.js';
  import { untrack } from 'svelte';
  import { get_input_frame } from '../../../input-frame-context.js';
  let { children, scrollKeys = {}, direction = 'vertical', camera: own, class: className, worldClass }: {
    children: Snippet; scrollKeys?: ScrollKeys | false;
    /** This document's own scroll tracker; one is made when omitted. Any number of documents scroll independently. */
    camera?: ScrollCamera;
    class?: string; worldClass?: string;
    /** `horizontal` scrolls and pages the document sideways (see Camera). */
    direction?: ScrollDirection;
  } = $props();
  // The legacy root camera for the page's first document, else a new one (see hold_camera).
  const camera = untrack(() => own) ?? hold_camera(get_input_frame());
</script>

<Camera {direction} {camera} class={className} {worldClass}>
  {@render children()}
</Camera>
<ScrollIndicator keys={scrollKeys} {camera} />
