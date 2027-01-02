<!-- Registers a persistent automatic token in the nearest InputFrame. -->
<script lang="ts">
  import { input_token_interaction, type InteractionHandlers } from '../interaction.js';
  import { interaction } from '../actions/interaction.js';
  import { glide as glideAction } from '../actions/glide.js';
  import type { GlideProps } from '../glide.js';
  import type { Snippet } from 'svelte';
  import { onDestroy, onMount, untrack } from 'svelte';
  import { create_repeater, type RepeatOption } from '../repeat.js';

  import type { InputToken } from '../stores/input.js';
  import { active_input_frame, claim_pointer, pointer_input_frame } from '../input-frames.js';
  import { get_input_frame } from '../input-frame-context.js';
  const frame = get_input_frame();
  /**
   * A node's place on the page, the same at any scroll position: its offset in the scroll world it
   * sits in, plus where that world's viewport sits (itself measured the same way when nested).
   */
  function page_position(node: Element): { top: number; left: number } {
    const rect = node.getBoundingClientRect();
    const world = node.parentElement?.closest('[data-keyflow-scroll-world]');
    const viewport = world?.closest('[data-keyflow-scroll-viewport]');
    if (!world || !viewport) return { top: rect.top, left: rect.left };
    const origin = world.getBoundingClientRect(), base = page_position(viewport);
    return { top: rect.top - origin.top + base.top, left: rect.left - origin.left + base.left };
  }

  let {
    children = undefined,
    on_close = () => {}, disabled = false,
    on_enter, on_exit, on_pressed_down, on_pressed_up, on_cursor_enter, on_cursor_exit, glide = false, terminal = false,
    priority = $bindable(),
    myToken = $bindable(),
    registered = true,
    repeat = false,
    label
  }: {
    children?: Snippet;
    on_close?: () => void; disabled?: boolean;
    priority?: number;
    myToken?: InputToken;
    /** False lets a visibility wrapper manage registration. */
    registered?: boolean;
    /** Hold to repeat: act as the press begins and keep acting while it is held. See docs/interactions.md. */
    repeat?: RepeatOption;
    /** Accessible name and tooltip, for a control that shows only a symbol. */
    label?: string;
  } & InteractionHandlers & GlideProps = $props();
  const repeater = create_repeater(() => on_close?.());
  onDestroy(() => repeater.destroy());
  const close = () => {
    if (repeat && repeater.consume()) return;
    // Without a press of its own, as from assistive technology: one step.
    if (typeof repeat === 'object' && repeat.step) repeat.step(1); else on_close?.();
  };
  const pressed_down: NonNullable<InteractionHandlers['on_pressed_down']> = (event) => {
    // A repeating press acts at once, so a text box being edited finishes now rather than at the click.
    if (repeat && event.source === 'pointer') claim_pointer(frame);
    repeater.start(repeat); (on_pressed_down ?? on_enter)?.(event); };
  const pressed_up: NonNullable<InteractionHandlers['on_pressed_up']> = (event) => { repeater.stop(); (on_pressed_up ?? on_exit)?.(event); };
  let internalToken = $state<InputToken>({
    priority: 0,
    on_close: close,
    on_enter: (event) => on_enter?.(event),
    on_pressed_down: pressed_down,
    on_pressed_up: pressed_up,
    on_cursor_enter: (event) => (on_cursor_enter ?? on_enter)?.(event),
    on_cursor_exit: (event) => (on_cursor_exit ?? on_exit)?.(event),
    on_exit: (event) => on_exit?.(event)
  });

  if (!myToken) {
    myToken = internalToken;
  }

  $effect(() => {
    const token = myToken;
    const explicitPriority = priority;
    // Re-measure when the element becomes available, without tracking token writes.
    element;
    if (!token) return;
    untrack(() => {
      token.on_close = close;
      token.on_enter = (event) => on_enter?.(event);
      token.on_pressed_down = pressed_down;
      token.on_pressed_up = pressed_up;
      token.on_cursor_enter = (event) => (on_cursor_enter ?? on_enter)?.(event);
      token.on_cursor_exit = (event) => (on_cursor_exit ?? on_exit)?.(event);
      token.on_exit = (event) => on_exit?.(event);
      if (explicitPriority === undefined) update_priority();
      else frame.update(token, explicitPriority);
    });
  });

  const is_positional_priority = $derived(priority === undefined);

  function update_priority() {
    if (is_positional_priority && element?.isConnected && myToken) {
      const { top, left } = page_position(element);
      myToken.priority = top * window.innerWidth + left;
      frame.update(myToken, myToken.priority);
    }
  }

  onMount(() => {
    const resizeObserver = new ResizeObserver(update_priority);
    if (element) resizeObserver.observe(element);

    // Dynamically mounted controls should enter the list in their measured position.
    update_priority();

    window.addEventListener('scroll', update_priority, { passive: true, capture: true });
    window.addEventListener('resize', update_priority);
    return () => {
      window.removeEventListener('scroll', update_priority, true);
      window.removeEventListener('resize', update_priority);
      resizeObserver.disconnect();
    };
  });

  $effect(() => {
    const token = myToken;
    if (registered && !disabled && token) return untrack(() => frame.register(token));
  });

  let element = $state<HTMLButtonElement>();
</script>

{#if children}
  <button type="button" bind:this={element} aria-label={label} title={label}
    use:interaction={{ controller: myToken ? input_token_interaction(myToken) : undefined, disabled: disabled || $pointer_input_frame !== frame }} disabled={disabled || $pointer_input_frame !== frame}
    tabindex={$active_input_frame === frame ? undefined : -1}
    use:glideAction={{ glide, terminal, frame, disabled, trigger: (event) => { if (!disabled && myToken) frame.trigger(myToken, { source: 'pointer', pointer_type: event.pointer_type, pointer_id: event.pointer_id, original_event: event.original_event }); } }}
    onclick={() => { if (!disabled && myToken) frame.trigger(myToken, false); }} class="inline cursor-pointer">
    {@render children?.()}
  </button>
{/if}
