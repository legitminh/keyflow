<script lang="ts">
  import { Keyflow, Document } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';
  // Two independent viewports side by side: a short vertical one and a horizontal one.
  const lockstep = new URLSearchParams(window.location.search).get('lockstep') !== 'false';
</script>
<Keyflow options={{ lockstep, minBox: 32 }}>
  <div class="panes">
    <div class="pane" id="left">
      <Document scrollKeys={{ down: 'j', up: 'k' }}>
        {#each Array.from({ length: 60 }, (_, i) => i) as i}<p class="line">left {i}</p>{/each}
      </Document>
    </div>
    <div class="pane" id="right">
      <Document direction="horizontal" scrollKeys={{ down: 'l', up: 'h' }}>
        <div class="row">{#each Array.from({ length: 40 }, (_, i) => i) as i}<span class="cell">right {i}</span>{/each}</div>
      </Document>
    </div>
  </div>
</Keyflow>
<style>
  :global(html, body) { height: 100%; margin: 0; }
  .panes { display: flex; gap: 16px; height: 100vh; }
  #left { width: 300px; height: 320px; }
  #right { width: 600px; height: 200px; }
  .pane { display: flex; flex-direction: column; flex: none; border: 1px solid; }
  .line { margin: 0; height: 32px; font: 16px system-ui; }
  .row { display: flex; height: 100px; }
  .cell { flex: none; width: 120px; font: 16px system-ui; }
</style>
