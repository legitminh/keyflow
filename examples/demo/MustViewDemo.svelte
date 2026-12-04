<script lang="ts">
  import { Keyflow, Document, must_view, create_camera, page_windows } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';
  // ?offscreen: the viewport is 3000px tall and placed off screen, paged by its own size.
  const offscreen = new URLSearchParams(window.location.search).has('offscreen');
  const camera = create_camera({ offscreen });
  // Tests read the viewport's pages.
  (window as unknown as { pages: () => unknown }).pages = () => page_windows(camera);
</script>
{#snippet content()}
  <div class="gap" style:height="500px"></div>
  <div class="block" id="short" style:height="400px" use:must_view>Short block</div>
  <div class="gap" style:height="1500px"></div>
  <div class="block" id="tall" style:height="2000px" use:must_view>Tall block</div>
  <div class="gap" style:height="1500px"></div>
{/snippet}
<Keyflow options={{ lockstep: true, minBox: 32 }}>
  {#if offscreen}
    <div class="offscreen"><Document {camera} scrollKeys={false}>{@render content()}</Document></div>
  {:else}
    <Document {camera} scrollKeys={{ down: 'pagedown', up: 'pageup' }}>{@render content()}</Document>
  {/if}
</Keyflow>
<style>
  .offscreen { position: fixed; left: -100000px; top: 0; width: 600px; height: 3000px; display: flex; flex-direction: column; }
  .block { background: #cde; font: 16px system-ui; }
</style>
