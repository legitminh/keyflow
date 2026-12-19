<script lang="ts">
  import { Keyflow, Document, LineText, PanesBrowser, type Pane } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';

  // Panes of many shapes, from tall to very wide; each is a flat SVG labeled with its aspect.
  const shapes: [number, number][] = [[4, 3], [3, 4], [16, 9], [1, 1], [9, 16], [3, 1], [4, 3], [2, 3], [21, 9], [1, 1], [5, 4], [1, 3], [3, 2], [16, 10]];
  const image = (w: number, h: number, hue: number) => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 60}" height="${h * 60}"><rect width="100%" height="100%" fill="hsl(${hue} 55% 60%)"/><text x="50%" y="50%" font-size="40" text-anchor="middle" dominant-baseline="middle" fill="#fff">${w}:${h}</text></svg>`);
  const panes: Pane[] = shapes.map(([w, h], index) => ({ id: `pane-${index}`, width: w, height: h, label: `pane ${index + 1}, ${w} by ${h}`, src: image(w, h, index * 47) }));
  let chosen = $state<Pane>();
</script>

<Keyflow options={{ lockstep: false }}>
  <Document>
    <LineText><h1>panes browser</h1></LineText>
    <LineText><span role="status">{chosen ? `chose ${chosen.label}` : 'choose a pane'}</span></LineText>
    <div style="padding-inline: calc(var(--min-box) / 4)">
      <PanesBrowser {panes} selected={chosen?.id} onchoose={(pane) => chosen = pane} label="demo panes" />
    </div>
  </Document>
</Keyflow>
