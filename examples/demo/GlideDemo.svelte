<script lang="ts">
  import { Keyflow, SubKeyframe, Button, HorizontalSlider, input_frame_manager, glide,
    type SubKeyframeController } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';
  let menu = $state<SubKeyframeController>();
  let color = $state('none');
  let mode = $state('hsv');
  let size = $state(50);
  let log = $state<string[]>([]);
  let custom = $state(0);
  const stack = input_frame_manager.stack;
  const record = (entry: string) => log = [...log, entry];
</script>

<Keyflow options={{ lockstep: false }}>
  <main>
    <h1>Menu glide</h1>
    <p>Press "colors" and keep holding: glide over swatches to try them, release on one to keep it and close the menu.</p>
    <p aria-label="Frame stack">{$stack.map((frame) => frame.name).join(' → ')}</p>
    <p aria-label="Chosen color">{color}</p>
    <p aria-label="Chosen mode">{mode}</p>
    <p aria-label="Size value">{size}</p>
    <p aria-label="Custom count">{custom}</p>
    <p aria-label="Log">{log.join(', ')}</p>
    <div class="toolbar">
      <Button glide on_close={() => { record('open'); void menu?.enter(); }}>colors</Button>
      <Button on_close={() => record('plain')}>plain</Button>
      <!-- Any element can join through the action. -->
      <span class="custom" role="button" tabindex="-1" use:glide={{ glide: true, trigger: () => custom++ }}>custom</span>
    </div>
    <SubKeyframe bind:this={menu} label="colors" showTrigger={false} enterTrigger={null} closeOnOutside={false}>
      {#snippet children()}
        <div class="stream">
          {#each ['red', 'green', 'blue'] as swatch (swatch)}
            <Button glide terminal on_close={() => { color = swatch; record(swatch); }}>{swatch}</Button>
          {/each}
          <Button glide on_close={() => { mode = mode === 'hsv' ? 'rgb' : 'hsv'; record('mode'); }}>mode</Button>
          <Button terminal on_close={() => { color = 'none'; record('reset'); }}>reset</Button>
          <Button on_close={() => record('ordinary')}>ordinary</Button>
          <HorizontalSlider glide terminal bind:value={size} min={0} max={100} step={1} label="size" />
          <SubKeyframe label="more" glide items={[{ id: 'black', label: 'black', terminal: true, on_select: () => { color = 'black'; record('black'); } }]} />
        </div>
      {/snippet}
    </SubKeyframe>
  </main>
</Keyflow>

<style>
  .toolbar, .stream { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
  .custom { padding: .5rem; border: 1px solid; }
</style>
