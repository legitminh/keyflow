<!--
  A common line icon (arrows, horizontal and vertical double arrows, rotate, chevrons, plus/minus, close, check, reset, refresh, clock, search, image, upload,
  trash, crop, layers, magnet, language, settings, window-split), sized to the text and drawn in the current color. With `label` it is an
  image with that accessible name; without one it is decorative.
-->
<script lang="ts">
  import { ICONS, type IconName } from '../icons.js';
  let { name, label, size = '1.15em' }: { name: IconName; label?: string; size?: string } = $props();
</script>

<svg class="keyflow-icon" data-icon={name} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
  style:width={size} style:height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{@html ICONS[name]}</svg>

<style>
  .keyflow-icon { display: inline-block; flex: none; vertical-align: -.2em; }
</style>
