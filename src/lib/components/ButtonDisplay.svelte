<!-- Displays an automatically assigned shortcut using cached token routes and indices. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    map_numeric_route, map_key_route, map_input_index, list_key_strokes, keypath_width, masked_input_routes, masked_revision, type InputToken
  } from '../stores/input.js';
  import { input_token_activation } from '../stores/activation.js';
  import { active_input_frame } from '../input-frames.js';
  import { get_input_frame } from '../input-frame-context.js';
  const frame = get_input_frame();
  import ShortcutDisplay from './ShortcutDisplay.svelte';
  import { shortcut_color_hue } from '../colors.js';
  let { children, token, flood = false, overlay = false }: {
    children?: Snippet; token?: InputToken; flood?: boolean; overlay?: boolean;
  } = $props();
  let activation = $derived(input_token_activation(token));
  let activated = $derived($active_input_frame === frame && $activation);
  // Another frame takes the keys, such as a text box being edited: the keypath is hidden and off, and
  // nothing else about the button changes.
  let masked = $derived($active_input_frame !== frame);
  let parked = $derived.by(() => { if (!masked) return; $masked_revision; return masked_input_routes(frame.input); });
  let route = $derived(token && !masked ? $map_numeric_route.get(token) ?? [] : []);
  let labels = $derived(token ? (parked?.labels ?? $map_key_route).get(token) ?? [] : []);
  let count = $derived($list_key_strokes.every((key, index) => key === route[index]) ? $list_key_strokes.length : 0);
  let entered = $derived(masked ? '' : labels.slice(0, count).join(''));
  let pending = $derived(masked ? '' : labels.slice(count).join(''));
  let hue = $derived(labels.length ? shortcut_color_hue(labels, token ? (parked?.indices ?? $map_input_index).get(token) : undefined) : undefined);
  let complete = $derived(route.length > 0 && count === route.length);
  // A button that scrolls out of bounds loses its keypath. Keep the last keypath's space so the
  // button keeps its size; otherwise shrinking can bring it back into view and loop in and out.
  let last_keypath = $state('');
  // A keypath's width never shrinks: a shorter keypath (other buttons came and went) is padded on
  // the right to the widest one shown. Otherwise 2-key keypaths turning into 1-key ones shrink
  // their buttons, more buttons fit, keypaths become 2 keys again, and the layout flickers.
  let widest = $state(0);
  const width = (text: string) => [...text].length;
  // Its own frame's width: the frame on top, such as a text box, may have no keypaths at all.
  let frame_width = $derived(parked?.width ?? $keypath_width);
  $effect.pre(() => {
    const keypath = labels.join('');
    if (keypath) last_keypath = keypath;
    const next = keypath ? width(keypath) : last_keypath ? 0 : frame_width;
    if (next > untrack(() => widest)) widest = next;
  });
  const pad = (text: string) => '0'.repeat(Math.max(0, widest - width(text)));
  // A button that has never had a keypath (e.g. disabled since it mounted) reserves the width of
  // the frame's keypaths, so enabling it later does not widen it and reflow its row.
  let reserved = $derived.by(() => {
    if (labels.length) return (masked ? labels.join('') : '') + pad(labels.join(''));
    const base = last_keypath || '0'.repeat(frame_width);
    return base + pad(base);
  });
</script>

<ShortcutDisplay {activated} masked={masked && labels.length > 0} {entered} {pending} {complete} {hue} {reserved} floods={flood} {overlay} {children} />
