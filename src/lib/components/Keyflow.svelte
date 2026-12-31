<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { initializeKeyflow, type KeyflowOptions } from '../runtime.js';
  import { provide_input_frame } from '../input-frame-context.js';
  import { root_input_frame } from '../input-frames.js';
  import FloodOverlay from './FloodOverlay.svelte';
  import '../fonts/noto-sans.css';
  import '../fonts/noto-sans-mono.css';
  import '../fonts/playpen-sans.css';

  let { children, options = {} }: { children: Snippet; options?: KeyflowOptions } = $props();
  provide_input_frame(root_input_frame);
  onMount(() => initializeKeyflow(options));
</script>

<div class="keyflow">{@render children()}</div>
<FloodOverlay />

<style>
  .keyflow {
    display: flex;
    flex-direction: column;
    position: relative;
    min-height: 100dvh;
    height: 100dvh;
    overflow: hidden;
    font-family: var(--keyflow-text-font, 'Noto Sans', system-ui, sans-serif);
    font-feature-settings: var(--keyflow-text-features, normal);
  }
  /* Form controls do not inherit fonts by default; :where keeps any client rule in charge. */
  .keyflow :global(:where(button, input, textarea, select)) { font-family: inherit; }
</style>
