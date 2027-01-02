<!--
  The one symbol for leaving a pane, the Escape key's ⎋, drawn as the `escape` icon. While the button's own keypath already shows it, it is not drawn a second
  time, so an exit reads ⎋ with or without keypaths (touch devices, or hidden by the person).
-->
<script lang="ts">
  import { exit_symbol, is_escape, type Shortcut } from '../shortcuts.js';
  import { keypath_visibility } from '../stores/keypath.svelte.js';
  import KeyText from './KeyText.svelte';
  let { keys = 'escape' }: { /** The exit's shortcut; null when something else on the screen binds it. */ keys?: Shortcut | null } = $props();
  const drawn = $derived(is_escape(keys) && keypath_visibility.visible);
</script>

{#if !drawn}<span class="keyflow-exit-symbol" aria-hidden="true"><KeyText text={exit_symbol} /></span>{/if}
