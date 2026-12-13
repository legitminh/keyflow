<!-- Fixtures for tests/browser/regressions.spec.ts. Query flags pick the scenario. -->
<script lang="ts">
  import {
    Keyflow, Document, Camera, Button, ButtonPositional, NumberBox, TextBox, SubKeyframe,
    set_theme_id, type KeyflowOptions, type TextComposition
  } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';

  const query = new URLSearchParams(window.location.search);
  const options: KeyflowOptions = {
    minBox: Number(query.get('min-box') ?? 32),
    themeId: Number(query.get('theme') ?? 0),
    themes: [
      { name: 'accented', colorScheme: 'light', name_to_color: { '--background': '#ffffff', '--accent': '#ff0000' } },
      { name: 'plain', colorScheme: 'dark', name_to_color: { '--background': '#000000' } }
    ]
  };
  const buttons = Number(query.get('buttons') ?? 0);
  let free = $state(0);
  let precise = $state(0.126);
  let tiny = $state(0.0000005);
  let text = $state('abcd');
  let box = $state<{ enter(): Promise<void>; edit(change: (composition: TextComposition) => void): boolean }>();
  const compose = () => box?.edit((composition) => { composition.setMarked('xyz'); composition.commit('Q'); });
</script>

<Keyflow {options}>
  <Document>
    {#if buttons}
      {#each Array.from({ length: buttons }, (_, index) => index) as index}
        <div><ButtonPositional>item {index}</ButtonPositional></div>
      {/each}
    {:else if query.has('nested')}
      <div data-testid="outer" style="height: 400px">outer</div>
      <div style="display: flex; height: 200px"><Camera><div data-testid="inner" style="height: 1000px">inner</div></Camera></div>
      <div style="height: 2000px"></div>
    {:else if query.has('menu')}
      <SubKeyframe label="menu" presentation="inline" items={[{ label: 'one' }, { label: 'two' }]} />
    {:else}
      <output aria-label="Values">{free}|{precise}|{tiny}</output>
      <div><NumberBox bind:value={free} step={0.1} label="Free" /></div>
      <div><NumberBox bind:value={precise} min={0} max={1} step={0.001} digits={2} label="Precise" /></div>
      <div><NumberBox bind:value={tiny} min={0} max={1} step={1e-7} label="Tiny" /></div>
      <div><TextBox bind:this={box} bind:value={text} maxlength={5} label="Composed" /></div>
      <div><Button on_close={() => set_theme_id(1)}>plain theme</Button></div>
      <button type="button" data-testid="compose" data-keyflow-textbox-keep-open onclick={compose}>compose</button>
    {/if}
  </Document>
</Keyflow>
