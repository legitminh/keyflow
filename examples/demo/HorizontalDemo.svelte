<script lang="ts">
  import { Keyflow, Document, must_view } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';
  // ?lockstep=false shows native scrolling, where a vertical wheel scrolls sideways.
  const lockstep = new URLSearchParams(window.location.search).get('lockstep') !== 'false';
</script>
<Keyflow options={{ lockstep, minBox: 32 }}>
  <Document direction="horizontal" scrollKeys={{ down: 'pagedown', up: 'pageup' }}>
    <div class="row">
      <div class="gap" style:width="1000px"></div>
      <div class="block" id="short" style:width="400px" use:must_view>Short block</div>
      <div class="gap" style:width="1500px"></div>
      <div class="block" id="tall" style:width="2000px" use:must_view>Wide block</div>
      <div class="gap" style:width="1500px"></div>
    </div>
  </Document>
</Keyflow>
<style>
  .row { display: flex; height: 200px; }
  .gap, .block { flex: none; }
  .block { background: #cde; font: 16px system-ui; }
</style>
