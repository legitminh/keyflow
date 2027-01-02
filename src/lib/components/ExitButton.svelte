<!--
  Leaves a pane: a menu, a side pane, a tool in hand, a dialog. It always looks like ⎋ and says `label` to assistive
  technology and in its tooltip. `SubKeyframe` draws the same exit by itself.
-->
<script lang="ts">
  import type { InteractionHandlers } from '../interaction.js';
  import type { Shortcut } from '../shortcuts.js';
  import ExitSymbol from './ExitSymbol.svelte';
  import { is_escape } from '../shortcuts.js';
  import { say } from '../stores/language.svelte.js';
  import Interactable from './Interactable.svelte';
  import StaticButton from './StaticButton.svelte';
  let { on_close = () => {}, label: labelText, keys = 'escape', disabled = false, registered = true, ...handlers }: {
    on_close?: () => void;
    /** What leaving does, as the accessible name and tooltip. */
    label?: string;
    /** Escape. Pass null when the screen binds Escape itself: the button is then only for the pointer. */
    keys?: Shortcut | null;
    disabled?: boolean; registered?: boolean;
  } & InteractionHandlers = $props();
  /** Back, in the interface language, unless the app names what leaving does. */
  const label = $derived(labelText ?? say({ en: 'back', vi: 'quay lại', zh: '返回', 'zh-Hant': '返回' }));
</script>

{#if keys === null}
  <Interactable registered={false} {label} {disabled} {on_close} {...handlers}><ExitSymbol {keys} /></Interactable>
{:else}
  <StaticButton keep_keypath={is_escape(keys)} {keys} {label} {disabled} {registered} {on_close} {...handlers}><ExitSymbol {keys} /></StaticButton>
{/if}
