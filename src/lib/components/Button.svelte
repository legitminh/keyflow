<!-- 
  Persistent button with a displayed shortcut. Omitting priority uses positional ordering.
-->
<script lang="ts">
  import type { InteractionHandlers } from '../interaction.js';
  import type { GlideProps } from '../glide.js';
  import type { Snippet } from 'svelte';
  import type { RepeatOption } from '../repeat.js';
  let {
    children,
    on_close = () => {}, disabled = false, registered = true,
    on_enter, on_exit, on_pressed_down, on_pressed_up, on_cursor_enter, on_cursor_exit, glide = false, terminal = false, repeat = false,
    priority = undefined
  }: { children?: Snippet; on_close?: () => void; disabled?: boolean; registered?: boolean; priority?: number } & InteractionHandlers & GlideProps & { repeat?: RepeatOption } = $props();

  import Interactable from './Interactable.svelte';
  import ButtonDisplay from './ButtonDisplay.svelte';
  import type { InputToken } from '../stores/input.js';

  let positionalToken = $state<InputToken | undefined>();
</script>

<Interactable bind:priority bind:myToken={positionalToken} {on_close} {disabled} {registered} {on_enter} {on_exit} {on_pressed_down} {on_pressed_up} {on_cursor_enter} {on_cursor_exit} {glide} {terminal} {repeat}>
  <ButtonDisplay token={positionalToken} {children} />
</Interactable>
