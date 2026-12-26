<!--
  Chooses the interface language: the ê/中 icon, then the current language in itself, opening a menu of the offered
  languages, each named in itself. The choice is saved like the theme. Put it in the app's settings.
-->
<script lang="ts">
  import { languages as all_languages, language_names, type Language } from '../language.js';
  import { language, say } from '../stores/language.svelte.js';
  import type { Shortcut } from '../shortcuts.js';
  import Icon from './Icon.svelte';
  import SubKeyframe from './SubKeyframe.svelte';

  let { languages = all_languages, show_name = true, label: labelText, enterTrigger, disabled = false }: {
    /** The languages this app offers, in menu order. Defaults to every Keyflow language. */
    languages?: readonly Language[];
    /** Name the current language beside the icon. Without it the button is the icon alone. */
    show_name?: boolean;
    /** The menu's title and the button's accessible name; "language" in the interface language by default. */
    label?: string;
    enterTrigger?: Shortcut | null;
    disabled?: boolean;
  } = $props();
  const label = $derived(labelText ?? say({ en: 'language', vi: 'ngôn ngữ', zh: '语言', 'zh-Hant': '語言' }));
  const items = $derived(languages.map((id) => ({
    id, label: id === language.current ? `${language_names[id]} ✓` : language_names[id], on_select: () => language.set(id)
  })));
</script>

<SubKeyframe {label} {items} {enterTrigger} {disabled}>
  {#snippet triggerContent()}<span class="keyflow-language" title={label}><Icon name="language" label={show_name ? undefined : label} />{#if show_name}<span lang={language.current === 'vi-sieuviet' ? 'vi' : language.current}>{language_names[language.current]}</span>{/if}</span>{/snippet}
</SubKeyframe>

<style>
  .keyflow-language { display: inline-flex; align-items: center; gap: .4ch; }
</style>
