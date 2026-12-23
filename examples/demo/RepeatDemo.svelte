<script lang="ts">
  import { Keyflow, Document, LineText, Button, ExitButton, StaticButton, HorizontalHoverSlider, Icon, icon_names } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';

  // A continuous setter: tap for one step, hold to keep stepping.
  let size = $state(10);
  let left = $state(0);
  let angle = $state(0), zoom = $state(100);
</script>

<Keyflow options={{ lockstep: false }}>
  <Document>
    <LineText><h1>hold to repeat</h1></LineText>
    <LineText><span role="status" aria-label="size">size {size}</span></LineText>
    <LineText>
      <Button repeat on_close={() => size = Math.max(0, size - 1)}><Icon name="minus" label="smaller" /></Button>
      <Button repeat on_close={() => size++}><Icon name="plus" label="larger" /></Button>
      <Button on_close={() => size = 10}><Icon name="reset" /> reset</Button>
    </LineText>
    <LineText>
      <StaticButton keys="j" repeat label="shrink" on_close={() => size = Math.max(0, size - 1)}><Icon name="horizontal" /></StaticButton>
      <StaticButton keys="k" repeat label="grow" on_close={() => size++}><Icon name="vertical" /></StaticButton>
    </LineText>
    <LineText>
      <StaticButton keys="n" repeat={{ interval: 100, accelerate: true, step: (steps) => zoom -= steps }} label="zoom out"><Icon name="minus" /></StaticButton>
      <StaticButton keys="m" repeat={{ interval: 100, accelerate: true, step: (steps) => zoom += steps }} label="zoom in"><Icon name="plus" /></StaticButton>
      <span role="status" aria-label="zoom">zoom {zoom.toFixed(2)}</span>
    </LineText>
    <LineText><HorizontalHoverSlider bind:value={angle} min={0} max={360} speed={40} accelerate loop label="angle" /> <span role="status" aria-label="angle">angle {angle}</span></LineText>
    <LineText><ExitButton label="leave" on_close={() => left++} /> <ExitButton keys={null} label="leave by pointer" on_close={() => left++} /> <span role="status" aria-label="left">left {left}</span></LineText>
    <LineText><span aria-label="icons" role="group">{#each icon_names as name (name)}<Icon {name} label={name} />{' '}{/each}</span></LineText>
  </Document>
</Keyflow>
