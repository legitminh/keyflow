<!--
  Panes browser: 2D panes (usually images) in justified rows, like an image search. Each pane is a
  positional button showing only its content with its keypath on top; choosing one calls onchoose.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import InteractablePositional from './InteractablePositional.svelte';
  import ButtonDisplay from './ButtonDisplay.svelte';
  import type { InputToken } from '../stores/input.js';
  import { min_box } from '../stores/layout.svelte.js';
  import { pane_rows, PANE_MAX, PANE_MIN, type Pane } from '../panes.js';

  let { panes, onchoose, selected, disabled = false, min = PANE_MIN, max = PANE_MAX, gap = 0.125, label = 'panes', pane: paneSnippet }: {
    panes: Pane[];
    onchoose: (pane: Pane) => void;
    /** Id of the pane to mark as chosen. */
    selected?: string;
    disabled?: boolean;
    /** Smallest and largest pane width and height, in grid cells. */
    min?: number;
    max?: number;
    /** Space between panes, in grid cells. */
    gap?: number;
    /** Accessible name of the browser. */
    label?: string;
    /** Draws a pane's content instead of its `src` image. */
    pane?: Snippet<[Pane]>;
  } = $props();

  let width = $state(0);
  const cell = $derived(min_box.value);
  const rows = $derived(pane_rows(panes.map((item) => item.width / item.height || 1), width, gap * cell, min * cell, max * cell));
  const tokens = $state<Record<string, InputToken | undefined>>({});
</script>

<div class="keyflow-panes" role="group" aria-label={label} bind:clientWidth={width} style:--pane-gap={`${gap * cell}px`}>
  {#each rows as row, rowIndex (rowIndex)}
    <div class="keyflow-panes-row" class:full={rowIndex < rows.length - 1 && width - row.reduce((sum, placed) => sum + placed.width, 0) - gap * cell * (row.length - 1) < cell}>
      {#each row as placed (panes[placed.index].id)}
        {@const item = panes[placed.index]}
        <div class="keyflow-pane" class:selected={selected === item.id} style:width={`${placed.width}px`} style:height={`${placed.height}px`}>
          <InteractablePositional bind:myToken={tokens[item.id]} on_close={() => onchoose(item)} {disabled}>
            <ButtonDisplay token={tokens[item.id]} overlay>
              {#snippet children()}
                <span class="visually-hidden">{item.label}</span>
                {#if paneSnippet}{@render paneSnippet(item)}
                {:else if item.src}<img src={item.src} alt="" loading="lazy" draggable="false" />{/if}
              {/snippet}
            </ButtonDisplay>
          </InteractablePositional>
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .keyflow-panes { display: flex; flex-direction: column; gap: var(--pane-gap); width: 100%; min-width: 0; }
  .keyflow-panes-row { display: flex; gap: var(--pane-gap); }
  /* Panes already at their largest can leave a row short. A small shortfall goes into the gaps;
     a row that cannot be filled within the size limits stays aligned to the start, like the last. */
  .keyflow-panes-row.full { justify-content: space-between; }
  .keyflow-pane { position: relative; flex: none; overflow: hidden; background: color-mix(in srgb, var(--primary, #111) 8%, var(--background, #fff)); }
  .keyflow-pane.selected { outline: 2px solid var(--primary, #111); outline-offset: -2px; }
  /* The pane is its button: content fills it, and the keypath always sits on its corner. */
  .keyflow-pane :global(button), .keyflow-pane :global(button > div), .keyflow-pane :global(.button), .keyflow-pane :global(.content) {
    display: block; width: 100%; height: 100%; }
  .keyflow-pane :global(.overlay .route) { visibility: visible; inset-inline-end: auto; inset-inline-start: 0; box-shadow: none; }
  .keyflow-pane :global(.colored .content) { background: none; }
  .keyflow-pane img { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
  .keyflow-pane:hover img { filter: brightness(1.08); }
  .visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
