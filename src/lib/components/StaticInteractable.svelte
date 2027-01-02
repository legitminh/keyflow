<script lang="ts">
  import { input_token_interaction, type InteractionHandlers } from '../interaction.js';
  import { interaction } from '../actions/interaction.js';
  import { glide as glideAction } from '../actions/glide.js';
  import type { GlideProps } from '../glide.js';
  import { onDestroy, type Snippet } from 'svelte';
  import { create_repeater, type RepeatOption } from '../repeat.js';
  import { shortcut_parts, type Shortcut } from '../shortcuts.js';
  import { create_static_token, type StaticFire, type StaticInputToken } from '../stores/static-input.js';

  import { active_input_frame, claim_pointer, pointer_input_frame } from '../input-frames.js';
  import { get_input_frame, get_static_prefix } from '../input-frame-context.js';
  const frame = get_input_frame();
  const prefix = get_static_prefix();
  const { static_input } = frame;
  let { keys, fire, on_close = () => {}, disabled = false, registered = true, on_enter, on_exit, on_pressed_down, on_pressed_up, on_cursor_enter, on_cursor_exit, glide = false, terminal = false, repeat = false, label, children, myToken = $bindable() }: {
    keys: Shortcut; on_close?: () => void; disabled?: boolean; registered?: boolean; children?: Snippet; myToken?: StaticInputToken;
    /** When on_close runs; defaults to 'press' for modifier chords and 'release' otherwise. */
    fire?: StaticFire;
    /** Hold to repeat: act as the press begins and keep acting while it is held, by key or pointer. */
    repeat?: RepeatOption;
    /** Accessible name and tooltip, for a control that shows only a symbol. */
    label?: string;
  } & InteractionHandlers & GlideProps = $props();
  const repeater = create_repeater(() => on_close());
  /** An activation without a press of its own, as from assistive technology: one step. */
  function activate() { if (typeof repeat === 'object' && repeat.step) repeat.step(1); else on_close(); }
  onDestroy(() => repeater.destroy());
  const token = create_static_token(() => { if (!repeat || !repeater.consume()) activate(); });
  token.on_enter = (event) => on_enter?.(event);
  token.on_pressed_down = (event) => { if (repeat && event.source === 'pointer') claim_pointer(frame); repeater.start(repeat); (on_pressed_down ?? on_enter)?.(event); };
  token.on_pressed_up = (event) => { repeater.stop(); (on_pressed_up ?? on_exit)?.(event); };
  token.on_cursor_enter = (event) => (on_cursor_enter ?? on_enter)?.(event);
  token.on_cursor_exit = (event) => (on_cursor_exit ?? on_exit)?.(event);
  token.on_exit = (event) => on_exit?.(event);
  const description = token.description;
  const descriptionId = $props.id();
  $effect(() => {
    myToken = token;
    // Inside a HoldLayer, keys are relative to the layer's held keys.
    const layer = prefix();
    const bound = layer.length ? [...layer, ...shortcut_parts(keys)] : keys;
    if (!disabled && registered) return static_input.register(token, bound, { fire });
  });
</script>

<button type="button" use:interaction={{ controller: input_token_interaction(token), disabled: disabled || $pointer_input_frame !== frame }} disabled={disabled || $pointer_input_frame !== frame}
  tabindex={$active_input_frame === frame ? undefined : -1}
  use:glideAction={{ glide, terminal, frame, disabled, trigger: (event) => { if (!disabled) frame.trigger(token, { source: 'pointer', pointer_type: event.pointer_type, pointer_id: event.pointer_id, original_event: event.original_event }); } }}
  onclick={() => { if (!disabled) frame.trigger(token, false); }} class="inline cursor-pointer"
  aria-label={label} title={label} aria-describedby={descriptionId}>
  {@render children?.()}
</button>
<span id={descriptionId} hidden>{$active_input_frame === frame ? `Shortcut: ${$description.label}` : $pointer_input_frame === frame ? 'Shortcut off while typing' : 'Inactive input frame'}</span>
