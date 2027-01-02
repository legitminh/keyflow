<script lang="ts">
  import type { Snippet } from 'svelte';
  import { readable } from 'svelte/store';
  import { empty_static_description, type StaticInputToken } from '../stores/static-input.js';
  import { input_token_activation } from '../stores/activation.js';
  import ShortcutDisplay from './ShortcutDisplay.svelte';
  import { shortcut_color_hue } from '../colors.js';
  import { active_input_frame } from '../input-frames.js';
  import { get_input_frame } from '../input-frame-context.js';
  const frame = get_input_frame();
  const { static_input } = frame;
  let { token, children, flood = false, overlay = false, keep_keypath = false }: {
    token?: StaticInputToken; children?: Snippet; flood?: boolean; overlay?: boolean;
    /** The keypath is the button's own symbol, as on an exit, so it shows even while another frame takes the keys. */
    keep_keypath?: boolean;
  } = $props();
  let activation = $derived(input_token_activation(token));
  let activated = $derived($active_input_frame === frame && $activation);
  const empty = readable(empty_static_description);
  const progress = static_input.progress;
  let description = $derived(token?.description ?? empty);
  // Trie nodes are unique per path, so the deepest shared node gives the common prefix.
  let count = $derived.by(() => {
    for (let depth = Math.min($progress.depth, $description.nodes.length); depth > 0; depth--) {
      if ($description.nodes[depth - 1] === $progress.nodes[depth - 1]) return depth;
    }
    return 0;
  });
  let matched = $derived(count > 0);
  let entered = $derived($description.labels.slice(0, count).join(''));
  // Another frame takes the keys: only the keypath's text goes, and its space and color stay.
  let masked = $derived($active_input_frame !== frame && !keep_keypath);
  let pending = $derived(masked ? '' : $description.labels.slice(count).join(''));
  let reserved = $derived(masked ? $description.labels.slice(count).join('') : '');
  // A hold binding stays complete while deeper keys of its layer are pressed.
  let complete = $derived(matched && count === $description.labels.length && ($description.fire === 'hold' || $progress.complete));
  // Recomputed from the cached description, never by scanning other controls.
  let hue = $derived($description.keys.length ? shortcut_color_hue($description.keys, $description.color_index) : undefined);
</script>

<ShortcutDisplay {activated} {entered} {pending} {complete} {hue} {masked} {reserved} floods={flood} {overlay} {children} />
