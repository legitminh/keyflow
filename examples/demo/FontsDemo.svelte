<script lang="ts">
  import {
    Keyflow, Document, LineText, Button, fonts, set_text_font, set_keypath_font, load_font, unload_font,
    loaded_font_families, mono_font_family
  } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';

  const fixture = new URLSearchParams(window.location.search);
  let families = $state<string[]>([]);
  let error = $state('');
  async function upload(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const family = file.name.replace(/\.[^.]+$/, '');
    try {
      await load_font({ family, src: file });
      families = loaded_font_families();
      error = '';
    } catch {
      error = `${file.name} is not a font`;
    }
  }
</script>

<Keyflow options={fixture.has('options') ? { fonts: { text: 'serif', keypath: 'Courier New, monospace' } } : {}}>
  <Document>
    <LineText><h1>fonts</h1></LineText>
    <LineText><Button on_close={() => set_text_font('serif')}>text: serif</Button></LineText>
    <LineText><Button on_close={() => set_keypath_font('sans-serif')}>keypath: sans-serif</Button></LineText>
    <LineText><Button on_close={() => { set_text_font(mono_font_family); set_keypath_font(mono_font_family); }}>mono fonts</Button></LineText>
    <LineText><Button on_close={() => { set_text_font(null); set_keypath_font(null); }}>default fonts</Button></LineText>
    <LineText><label>upload font <input type="file" aria-label="Font file" accept=".woff2,.woff,.ttf,.otf" onchange={upload} /></label></LineText>
    {#each families as family (family)}
      <LineText>
        <Button on_close={() => set_text_font(family)}>use {family} for text</Button>
        <Button on_close={() => set_keypath_font(family)}>use {family} for keypaths</Button>
        <Button on_close={() => { unload_font(family); families = loaded_font_families(); }}>delete {family}</Button>
      </LineText>
    {/each}
    <LineText><output aria-label="Font error">{error}</output></LineText>
    <LineText><output aria-label="Text font">{fonts.text}</output></LineText>
    <LineText><output aria-label="Keypath font">{fonts.keypath}</output></LineText>
  </Document>
</Keyflow>
