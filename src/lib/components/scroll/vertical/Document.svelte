<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ScrollKeys } from '../../../scroll.js';
  import ScrollIndicator from './ScrollIndicator.svelte';
  import Camera from './Camera.svelte';
  import type { ScrollDirection } from '../../../stores/camera.svelte.js';
  let { children, scrollKeys = {}, direction = 'vertical' }: {
    children: Snippet; scrollKeys?: ScrollKeys | false;
    /** `horizontal` scrolls and pages the document sideways (see Camera). */
    direction?: ScrollDirection;
  } = $props();
</script>

<Camera {direction}>
  {@render children()}
</Camera>
<ScrollIndicator keys={scrollKeys} />
