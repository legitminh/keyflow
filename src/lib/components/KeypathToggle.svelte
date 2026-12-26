<!-- Switches between showing and hiding shortcut keypaths in front of buttons. -->
<script lang="ts">
  import { keypath_visibility } from '../stores/keypath.svelte.js';
  import { say } from '../stores/language.svelte.js';
  import ButtonPositional from './ButtonPositional.svelte';
  let { shown_label, hidden_label }: {
    shown_label?: string; hidden_label?: string;
  } = $props();
  const shown = $derived(shown_label ?? say({ en: 'keypaths shown', vi: 'phím tắt đang hiện', zh: '快捷键已显示', 'zh-Hant': '快捷鍵已顯示' }));
  const hidden = $derived(hidden_label ?? say({ en: 'keypaths hidden', vi: 'phím tắt đang ẩn', zh: '快捷键已隐藏', 'zh-Hant': '快捷鍵已隱藏' }));
</script>

<ButtonPositional on_close={() => keypath_visibility.toggle()}>
  {keypath_visibility.visible ? shown : hidden}
</ButtonPositional>
