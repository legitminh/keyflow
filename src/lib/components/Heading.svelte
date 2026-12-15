<script lang="ts">
  import type { Snippet } from 'svelte';
  import { f } from '../colors.js';

  // Sizes and margins follow HTML's default h1–h6. Each level gets its own hue, spread
  // over 256 buckets like key colors, so nested headings stay distinct at a glance.
  const sizes = [2, 1.5, 1.17, 1, .83, .67];
  const margins = [.67, .83, 1, 1.33, 1.67, 2.33];

  let { level = 1, children }: { level?: number; children?: Snippet } = $props();
  const order = $derived(Math.max(0, Math.min(5, Math.round(level) - 1)));
  const hue = $derived((f(256, 32, order) ?? 0) * 360 / 256);
</script>

<svelte:element this={`h${order + 1}`} class="heading"
  style:font-size={`${sizes[order]}em`} style:margin-block={`${margins[order]}em`} style:--heading-hue={hue}>
  {@render children?.()}
</svelte:element>

<style>
  .heading { font-weight: bold; color: hsl(var(--heading-hue) 100% var(--keyflow-heading-lightness, 25%)); }
  :global([data-keyflow-scheme='dark']) .heading { --keyflow-heading-lightness: 75%; }
</style>
