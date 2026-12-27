<!--
  Tree editor: one pattern for every hierarchy (files and folders, layers, window splits). A toolbar
  acts on the chosen node; below it an outline shows the tree from `view` down, `depth` levels deep
  (automatic by default: as many levels as fit 16 nodes, at least one). Every node is a button that
  chooses it. The app's tools come first in the toolbar,
  then what can be added (`+ layer`) and removed (`- layer`); the move tool replaces the toolbar while it
  is in hand: up and down among siblings, out to the parent's level, and relocate, which asks where
  the node goes. In a tree that re-roots (`reroot`), choosing a branch opens it, so relocating means
  opening the destination and choosing "move here"; elsewhere the destination is chosen in place.
-->
<script lang="ts" generics="N extends TreeNode">
  import { tick, type Snippet } from 'svelte';
  import Button from './Button.svelte';
  import ExitButton from './ExitButton.svelte';
  import Icon from './Icon.svelte';
  import { TREE_BUDGET, tree_can_enter, tree_depth, tree_find, tree_is_branch, tree_moves, tree_parent, tree_path, type TreeMove, type TreeNode, type TreeRow, type TreeTool } from '../tree.js';

  let { root, selected, onselect, onmove, name = (node) => node.id, row: rowSnippet, up: upSnippet, tools, add = [], remove, find, move_tool = true, ordered = true,
    view, reroot = false, depth = 'auto', budget = TREE_BUDGET, can_enter = (id, target) => tree_can_enter(root, id, target), moving = $bindable(false), relocating = $bindable(), relocating_name = $bindable(''), disabled = false, label = 'tree' }: {
    root: N;
    /** Id of the chosen node, which the tools act on. */
    selected: string;
    onselect: (id: string) => void;
    /** Carries out a move of node `id`; `tree_move` does it for trees kept in memory. */
    onmove: (id: string, move: TreeMove) => void | Promise<void>;
    /** A node's name, for its row and the moves that name it. */
    name?: (node: N) => string;
    /** Draws a whole row instead of the default button. */
    row?: Snippet<[N, TreeRow]>;
    /** Draws the way to the outline top's parent instead of the default ↑ button; it receives the parent and what choosing it does. */
    up?: Snippet<[N, () => void]>;
    /** The app's own tools, shown first in the toolbar while no tool replaces it. */
    tools?: Snippet;
    /** What can be added, each shown as `+ label` after the app's tools. */
    add?: TreeTool[];
    /** Removes the chosen node, shown as `- label` after what can be added. */
    remove?: TreeTool;
    /** Tools that help find where a relocated node goes (search), shown beside move here. */
    find?: Snippet;
    move_tool?: boolean;
    /** Siblings have an order people set (layers, splits), so move up and down are offered. */
    ordered?: boolean;
    /** Id of the node the outline starts from; the root by default. */
    view?: string;
    /** Choosing a branch opens it as the outline's top (the app moves `view`), as in a file browser. */
    reroot?: boolean;
    /** Levels shown below the top: a number, `Infinity` for all, or `'auto'` (fit `budget` nodes). */
    depth?: number | 'auto';
    budget?: number;
    /** Whether node `id` may be relocated into branch `target`. A tree that is only partly loaded (a file system) decides itself. */
    can_enter?: (id: string, target: string) => boolean;
    /** Whether the move tool is in hand. */
    moving?: boolean;
    /** Id of the node being relocated while the person finds its place; cleared when it is placed or relocating is cancelled. */
    relocating?: string;
    /** What is being relocated, as the hint names it; kept with `relocating` while the editor is away (a page shown in its place). */
    relocating_name?: string;
    disabled?: boolean;
    /** Accessible name of the outline; the toolbar is named after it. */
    label?: string;
  } = $props();


  /** Start relocating node `id` (for example several chosen nodes, named by `label`) without the move tool. */
  export function relocate(id: string, label?: string) {
    const node = tree_find(root, id);
    relocating_name = label ?? (node ? name(node) : id);
    relocating = id;
  }
  /**
   * The move tool is drawn (with its ⎋) only after `moving` has told the pane around it to give up Escape, and
   * `moving` turns off only after the tool is gone, so two Escape bindings never meet.
   */
  let hand = $state(false);
  $effect(() => {
    if (moving && !hand) void tick().then(() => { if (moving) hand = true; });
    else if (!moving && hand) { hand = false; relocating = undefined; }
  });
  function put_down() {
    hand = false; relocating = undefined;
    void tick().then(() => { moving = false; });
  }
  const top = $derived(tree_find(root, view ?? root.id) ?? root);
  const above = $derived(tree_parent(root, top.id));
  const levels = $derived(tree_depth(top, depth, budget));
  const chosen = $derived(tree_find(root, selected));
  const moves = $derived(tree_moves(root, selected));
  const moved = $derived(relocating ? tree_find(root, relocating) : undefined);
  // A node removed from a tree in memory cannot be relocated; a re-rooting tree only stops showing it.
  $effect(() => { if (relocating && !moved && !reroot) relocating = undefined; });
  $effect(() => { if (hand && !moves.relocate && !relocating) put_down(); });

  async function move(where: TreeMove, id = selected) {
    await onmove(id, where);
  }
  /** A tree in memory is placed at once; a re-rooting tree's app ends relocating (through `relocating`) once the move is done, so a refused move can be tried elsewhere. */
  async function place(target: string) {
    const id = relocating;
    if (!id || !can_enter(id, target)) return;
    if (!reroot) relocating = undefined;
    await move({ into: target }, id);
  }
  /**
   * The branches holding the chosen node always open, and so does the chosen branch unless it is folded, so any node
   * can be reached by choosing its way down. A folded branch otherwise stays closed at any depth.
   */
  const path = $derived(tree_path(root, selected).map((node) => node.id));
  const holding = $derived(new Set(path.slice(0, -1)));
  const collapsed = (item: N, at: number) => tree_is_branch(item) && (!item.children || !holding.has(item.id) &&
    (!!item.folded || (item.id !== selected && !!item.children.length && at >= levels)));
</script>

<div class="keyflow-tree-editor">
  <div class="keyflow-tree-toolbar" role="toolbar" aria-label={`${label} tools`}>
    {#if relocating}
      <ExitButton label="cancel relocate" on_close={() => { relocating = undefined; }} {disabled} />
      {#if reroot}<Button disabled={disabled || !can_enter(relocating, top.id)} on_close={() => place(top.id)}>move here</Button>{/if}
      {@render find?.()}
    {:else if hand}
      <ExitButton label="finish moving" on_close={put_down} {disabled} />
      {#if ordered}
        <Button disabled={disabled || !moves.up} on_close={() => move('up')}><Icon name="arrow-up" /> move up</Button>
        <Button disabled={disabled || !moves.down} on_close={() => move('down')}><Icon name="arrow-down" /> move down</Button>
      {/if}
      <Button disabled={disabled || !moves.out} on_close={() => move('out')}><Icon name="arrow-left" /> move out</Button>
      <Button disabled={disabled || !moves.relocate} on_close={() => relocate(selected)}>relocate…</Button>
    {:else if !moving}
      {@render tools?.()}
      {#each add as tool (tool.label)}<Button disabled={disabled || tool.disabled} on_close={() => { void tool.run(); }}>+ {tool.label}</Button>{/each}
      {#if remove}<Button disabled={disabled || remove.disabled} on_close={() => { void remove.run(); }}>- {remove.label}</Button>{/if}
      {#if move_tool}<Button disabled={disabled || !moves.relocate} on_close={() => { moving = true; }}>move</Button>{/if}
    {/if}
  </div>
  {#if relocating}
    <p class="keyflow-tree-hint" role="status">{reroot ? `choose where to move ${relocating_name}: open it, then choose move here` : `choose where to move ${relocating_name}`}</p>
  {:else if hand && chosen}
    <p class="keyflow-tree-hint" role="status">moving {name(chosen)}</p>
  {/if}
  {#if above}
    {#if upSnippet}{@render upSnippet(above, () => onselect(above.id))}
    {:else}<Button {disabled} on_close={() => onselect(above.id)}><Icon name="arrow-up" /> {name(above)}</Button>{/if}
  {/if}
  <ul class="keyflow-tree" aria-label={label}>{@render level(top, 0)}</ul>
</div>

{#snippet level(item: N, at: number)}
  {@const placing = !!relocating && !reroot}
  {@const target = placing && can_enter(relocating!, item.id)}
  {@const info = { depth: at, selected: item.id === selected, collapsed: collapsed(item, at), target, disabled: disabled || (placing && !target),
    choose: () => { if (placing) void place(item.id); else onselect(item.id); } }}
  <li class="keyflow-tree-node" class:selected={info.selected} class:branch={tree_is_branch(item)} data-tree-node={item.id} data-depth={at} aria-current={info.selected ? 'true' : undefined}>
    {#if rowSnippet}{@render rowSnippet(item, info)}
    {:else}
      <Button disabled={info.disabled} on_close={info.choose}>
        {#if placing}<span class="keyflow-tree-hidden">move into </span>{/if}{name(item)}{info.collapsed ? ' ▸' : ''}{info.selected ? ' ✓' : ''}
      </Button>
    {/if}
    {#if item.children?.length && !info.collapsed}
      <ul>{#each item.children as child (child.id)}{@render level(child as N, at + 1)}{/each}</ul>
    {/if}
  </li>
{/snippet}

<style>
  .keyflow-tree-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--min-box) / 8); }
  .keyflow-tree-hint { margin: 0; padding-block: calc(var(--min-box) / 8); }
  .keyflow-tree, .keyflow-tree ul { list-style: none; margin: 0; padding: 0; }
  /* Each level indents by half a box, with a line showing which branch it belongs to. */
  .keyflow-tree ul { margin-inline-start: calc(var(--min-box) / 4); padding-inline-start: calc(var(--min-box) / 4);
    border-inline-start: 1px solid color-mix(in srgb, var(--primary, #111) 25%, transparent); }
  .keyflow-tree-node { min-width: 0; }
  .keyflow-tree-node.selected > :global(*:first-child) { outline: 2px solid var(--primary, #111); outline-offset: -2px; }
  .keyflow-tree-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
