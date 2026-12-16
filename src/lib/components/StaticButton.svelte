<script lang="ts">
  import type { InteractionHandlers } from '../interaction.js';
  import type { GlideProps } from '../glide.js';
  import type { Snippet } from 'svelte';
  import type { Shortcut } from '../shortcuts.js';
  import type { StaticFire, StaticInputToken } from '../stores/static-input.js';
  import StaticInteractable from './StaticInteractable.svelte';
  import StaticButtonDisplay from './StaticButtonDisplay.svelte';
  let { keys, fire, on_close = () => {}, disabled = false, registered = true, on_enter, on_exit, on_pressed_down, on_pressed_up, on_cursor_enter, on_cursor_exit, glide = false, terminal = false, children, flood = false }: {
    keys: Shortcut; fire?: StaticFire; on_close?: () => void; disabled?: boolean; registered?: boolean; children?: Snippet; flood?: boolean;
  } & InteractionHandlers & GlideProps = $props();
  let token = $state<StaticInputToken>();
</script>

<StaticInteractable {keys} {fire} {on_close} {disabled} {registered} {on_enter} {on_exit} {on_pressed_down} {on_pressed_up} {on_cursor_enter} {on_cursor_exit} {glide} {terminal} bind:myToken={token}>
  <StaticButtonDisplay {token} {flood} {children} />
</StaticInteractable>
