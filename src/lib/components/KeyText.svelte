<!--
  Key labels as they are drawn: Escape's ⎋ becomes the `escape` icon, and every other character stays text.
  ⎋ itself stays in the text, unseen, so labels read, copy and search the same as `format_shortcut`.
-->
<script lang="ts">
  import { key_symbols } from '../shortcuts.js';
  import Icon from './Icon.svelte';
  let { text }: { text: string } = $props();
  const escape = key_symbols.escape;
  const parts = $derived(text.split(escape));
</script>

{#each parts as part, index}{#if index}<span class="keyflow-escape-key"><Icon name="escape" size=".9em" /><span class="glyph">{escape}</span></span>{/if}{part}{/each}

<style>
  .keyflow-escape-key { position: relative; display: inline-block; white-space: nowrap; }
  .keyflow-escape-key :global(.keyflow-icon) { vertical-align: -.1em; }
  .glyph { position: absolute; inset: 0; overflow: hidden; opacity: 0; }
</style>
