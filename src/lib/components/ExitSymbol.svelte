<!--
  The one symbol for leaving a pane, the Escape key's ⎋, drawn as the `escape` icon. While the button's own keypath already shows it, it is not drawn a second
  time, so an exit reads ⎋ with or without keypaths (touch devices, or hidden by the person).
-->
<script lang="ts">
  import { active_input_frame } from '../input-frames.js';
  import { get_input_frame } from '../input-frame-context.js';
  import { exit_symbol, shortcut_parts, parse_shortcut, type Shortcut } from '../shortcuts.js';
  import { keypath_visibility } from '../stores/keypath.svelte.js';
  import KeyText from './KeyText.svelte';
  let { keys = 'escape' }: { /** The exit's shortcut; null when something else on the screen binds it. */ keys?: Shortcut | null } = $props();
  const frame = get_input_frame();
  const escapes = $derived.by(() => { if (keys === null) return false; const parts = parse_shortcut(shortcut_parts(keys)); return parts.length === 1 && parts[0] === 'escape'; });
  const drawn = $derived(escapes && keypath_visibility.visible && $active_input_frame === frame);
</script>

{#if !drawn}<span class="keyflow-exit-symbol" aria-hidden="true"><KeyText text={exit_symbol} /></span>{/if}
