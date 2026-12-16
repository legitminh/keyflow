<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { InteractionEvent } from '../interaction.js';
  import { shortcut_parts, type Shortcut } from '../shortcuts.js';
  import { create_static_token, type StaticInputToken } from '../stores/static-input.js';
  import { get_input_frame, get_static_prefix, provide_static_prefix } from '../input-frame-context.js';
  let { keys, disabled = false, registered = true, held = $bindable(false), on_pressed_down, on_pressed_up, children, myToken = $bindable() }: {
    /** Keys held to enter the layer, after the keys of any enclosing HoldLayer. */
    keys: Shortcut;
    disabled?: boolean;
    registered?: boolean;
    /** True from the layer's last key going down until one of its keys is released. */
    held?: boolean;
    /** Entry effect. */
    on_pressed_down?: (event: InteractionEvent) => void;
    /** Exit effect; `event.cancelled` is true when focus, blur or a frame change ended the layer. */
    on_pressed_up?: (event: InteractionEvent) => void;
    /** Static controls inside are bound under the layer: `keys="c"` inside `keys="mod"` is ⌘C / Ctrl+C. */
    children?: Snippet<[boolean]>;
    myToken?: StaticInputToken;
  } = $props();
  const frame = get_input_frame();
  const parent = get_static_prefix();
  const token = create_static_token();
  token.on_pressed_down = (event) => { held = true; on_pressed_down?.(event); };
  token.on_pressed_up = (event) => { held = false; on_pressed_up?.(event); };
  const layer = $derived([...parent(), ...shortcut_parts(keys)]);
  provide_static_prefix(() => layer);
  $effect(() => {
    myToken = token;
    if (!disabled && registered) return frame.static_input.register(token, layer, { fire: 'hold' });
  });
</script>

{@render children?.(held)}
