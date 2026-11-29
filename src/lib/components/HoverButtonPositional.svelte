<!-- Visibility-scoped positional button with a hover/focus route overlay. -->
<script lang="ts">
  import type { InteractionHandlers } from '../interaction.js';
  import type { GlideProps } from '../glide.js';
  import type { Snippet } from 'svelte';
  import type { InputToken } from '../stores/input.js';
  import InteractablePositional from './InteractablePositional.svelte';
  import ButtonDisplay from './ButtonDisplay.svelte';

  let { children, on_close = () => {}, disabled = false, on_enter, on_exit, on_pressed_down, on_pressed_up, on_cursor_enter, on_cursor_exit, glide = false, terminal = false, flood = false }: {
    children?: Snippet; on_close?: () => void; disabled?: boolean; flood?: boolean;
  } & InteractionHandlers & GlideProps = $props();
  let token = $state<InputToken>();
</script>

<InteractablePositional bind:myToken={token} {on_close} {disabled} {on_enter} {on_exit} {on_pressed_down} {on_pressed_up} {on_cursor_enter} {on_cursor_exit} {glide} {terminal}>
  <ButtonDisplay {token} {children} {flood} overlay />
</InteractablePositional>
