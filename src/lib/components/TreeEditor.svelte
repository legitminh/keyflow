<!--
  Tree editor: one pattern for every hierarchy (files and folders, layers, window splits). A toolbar
  acts on the chosen node; below it an outline shows the tree from `view` down, `depth` levels deep
  (automatic by default: as many levels as fit 16 nodes, at least one). Every node is a button that
  chooses it. Each level indents by `indent` spaces (2 by default), with a faint guide line down the
  side of every open branch's children, as in a code editor. The app's tools come first in the toolbar,
  then what can be added (`+ layer`) and removed (`- layer`); the move tool replaces the toolbar while it
  is in hand: up and down among siblings, out to the parent's level, and relocate, which asks where
  the node goes. In a tree that re-roots (`reroot`), choosing a branch opens it, so relocating means
  opening the destination and choosing "move here"; elsewhere the destination is chosen in place.
  A mouse can also drag a node's button: dropped inside a branch's button the node goes into that branch,
  and dropped on a button's border (or anywhere on a leaf) it goes into that button's parent.
-->
<script lang="ts" generics="N extends TreeNode">
  import { onDestroy, tick, type Snippet } from 'svelte';
  import Button from './Button.svelte';
  import ExitButton from './ExitButton.svelte';
  import Icon from './Icon.svelte';
  import { TREE_BUDGET, tree_can_enter, tree_depth, tree_find, tree_is_branch, tree_moves, tree_parent, tree_path, type TreeMove, type TreeNode, type TreeRow, type TreeTool } from '../tree.js';

  let { root, selected, onselect, onmove, name = (node) => node.id, row: rowSnippet, up: upSnippet, tools, add = [], remove, find, move_tool = true, ordered = true,
    indent = 2, view, reroot = false, depth = 'auto', budget = TREE_BUDGET, can_enter = (id, target) => tree_can_enter(root, id, target), can_drag = () => move_tool, moving = $bindable(false), relocating = $bindable(), relocating_name = $bindable(''), disabled = false, label = 'tree' }: {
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
    /** Draws the way to the outline top's parent instead of the default ↑ button; it receives the parent and what choosing it does. Dragged nodes can be dropped on it, and on any element with `data-tree-target` set to a branch's id. */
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
    /** Spaces (character widths) each level indents by. */
    indent?: number;
    /** Id of the node the outline starts from; the root by default. */
    view?: string;
    /** Choosing a branch opens it as the outline's top (the app moves `view`), as in a file browser. */
    reroot?: boolean;
    /** Levels shown below the top: a number, `Infinity` for all, or `'auto'` (fit `budget` nodes). */
    depth?: number | 'auto';
    budget?: number;
    /** Whether node `id` may be relocated into branch `target`. A tree that is only partly loaded (a file system) decides itself. */
    can_enter?: (id: string, target: string) => boolean;
    /** Whether the mouse may drag node `id` elsewhere; by default wherever the move tool is offered. */
    can_drag?: (id: string) => boolean;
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
  /** Pixels the mouse moves before a press becomes a drag instead of a click. */
  const DRAG_START = 5;
  let editor = $state<HTMLElement>(), outline = $state<HTMLElement>();
  /** The node in the mouse's hand, and the branch it would go into if dropped now. */
  let drag = $state<{ id: string; x: number; y: number; into?: string }>();
  let release: (() => void) | undefined;
  onDestroy(() => release?.());

  /** The box around a row's own buttons, without its children's. */
  function row_box(node: HTMLElement) {
    const boxes = [...node.querySelectorAll('button')].filter((button) => button.closest('[data-tree-node]') === node)
      .map((button) => button.getBoundingClientRect()).filter((box) => box.width && box.height);
    if (!boxes.length) return undefined;
    return { left: Math.min(...boxes.map((box) => box.left)), right: Math.max(...boxes.map((box) => box.right)),
      top: Math.min(...boxes.map((box) => box.top)), bottom: Math.max(...boxes.map((box) => box.bottom)) };
  }
  /** The branch under the mouse: inside a branch's button that branch, on a button's border or a leaf its parent. */
  function aimed_at(x: number, y: number): string | undefined {
    const element = document.elementFromPoint(x, y);
    if (!element || !editor?.contains(element)) return undefined;
    const marked = element.closest<HTMLElement>('[data-tree-target]');
    if (marked && editor.contains(marked)) return marked.dataset.treeTarget;
    if (!outline?.contains(element)) return undefined;
    let nearest: { id: string; box: NonNullable<ReturnType<typeof row_box>>; away: number } | undefined;
    for (const node of outline.querySelectorAll<HTMLElement>('[data-tree-node]')) {
      const box = row_box(node);
      if (!box) continue;
      const away = Math.max(box.top - y, y - box.bottom, 0);
      if (!nearest || away < nearest.away) nearest = { id: node.dataset.treeNode!, box, away };
    }
    const item = nearest && tree_find(root, nearest.id);
    if (!nearest || !item) return undefined;
    const { box } = nearest, border = (box.bottom - box.top) / 4;
    const inside = x > box.left + border && x < box.right - border && y > box.top + border && y < box.bottom - border;
    const parent = tree_parent(root, item.id);
    return parent && !(inside && tree_is_branch(item)) ? parent.id : item.id;
  }
  function landing(id: string, x: number, y: number) {
    const target = aimed_at(x, y);
    return target !== undefined && target !== tree_parent(root, id)?.id && can_enter(id, target) ? target : undefined;
  }
  /** A mouse press on a row's button may become a drag. Touch keeps scrolling the page. */
  function press(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || disabled || relocating || release || !(event.target instanceof Element)) return;
    const id = event.target.closest('button')?.closest<HTMLElement>('[data-tree-node]')?.dataset.treeNode;
    if (id === undefined || id === top.id || !tree_parent(root, id) || !can_drag(id)) return;
    const { pointerId, clientX, clientY } = event;
    const listeners = new AbortController(), { signal } = listeners;
    let dragged = false, cancelled = false;
    release = () => { listeners.abort(); release = undefined; drag = undefined; };
    window.addEventListener('pointermove', (next) => {
      if (next.pointerId !== pointerId) return;
      // The button was let go where this page could not see it.
      if (!(next.buttons & 1)) { release?.(); return; }
      if (cancelled || (!dragged && Math.hypot(next.clientX - clientX, next.clientY - clientY) < DRAG_START)) return;
      dragged = true;
      drag = { id, x: next.clientX, y: next.clientY, into: landing(id, next.clientX, next.clientY) };
    }, { signal });
    window.addEventListener('pointerup', (up) => {
      if (up.pointerId !== pointerId) return;
      const into = dragged && !cancelled && !disabled ? landing(id, up.clientX, up.clientY) : undefined;
      release?.();
      if (!dragged) return;
      // The click that ends a drag chooses nothing. None comes when the move redraws the row, so the next press ends the wait.
      const ending = new AbortController(), once = { capture: true, signal: ending.signal };
      window.addEventListener('click', (end) => { end.preventDefault(); end.stopImmediatePropagation(); ending.abort(); }, once);
      window.addEventListener('pointerdown', () => ending.abort(), once);
      setTimeout(() => ending.abort(), 50);
      if (into !== undefined) void move({ into }, id);
    }, { signal });
    window.addEventListener('pointercancel', (end) => { if (end.pointerId === pointerId) release?.(); }, { signal });
    window.addEventListener('blur', () => release?.(), { signal });
    window.addEventListener('keydown', (key) => {
      if (key.key !== 'Escape' || !drag) return;
      key.preventDefault(); key.stopImmediatePropagation();
      cancelled = true; drag = undefined;
    }, { capture: true, signal });
    // Dragging a row neither selects text nor starts the browser's own drag.
    for (const name of ['selectstart', 'dragstart']) window.addEventListener(name, (start) => start.preventDefault(), { capture: true, signal });
  }
  $effect(() => {
    const list = outline;
    list?.addEventListener('pointerdown', press);
    return () => list?.removeEventListener('pointerdown', press);
  });
  /** The dragged node's name follows the mouse above everything, menus included. */
  const float = (element: HTMLElement) => { element.showPopover?.(); };
  const node_name = (id: string) => { const node = tree_find(root, id); return node ? name(node) : id; };

  /**
   * The branches holding the chosen node always open, and so does the chosen branch unless it is folded, so any node
   * can be reached by choosing its way down. A folded branch otherwise stays closed at any depth.
   */
  const path = $derived(tree_path(root, selected).map((node) => node.id));
  const holding = $derived(new Set(path.slice(0, -1)));
  const collapsed = (item: N, at: number) => tree_is_branch(item) && (!item.children || !holding.has(item.id) &&
    (!!item.folded || (item.id !== selected && !!item.children.length && at >= levels)));
</script>

<div class="keyflow-tree-editor" class:dragging={!!drag} style:--keyflow-tree-indent={`${indent}ch`} bind:this={editor}>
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
    <div class="keyflow-tree-up" class:drop-target={drag?.into === above.id} data-tree-target={above.id}>
      {#if upSnippet}{@render upSnippet(above, () => onselect(above.id))}
      {:else}<Button {disabled} on_close={() => onselect(above.id)}><Icon name="arrow-up" /> {name(above)}</Button>{/if}
    </div>
  {/if}
  <ul class="keyflow-tree" class:drop-target={reroot && drag?.into === top.id} aria-label={label} bind:this={outline}>{@render level(top, 0)}</ul>
  {#if drag}
    <div class="keyflow-tree-drag" popover="manual" use:float style:left={`${drag.x + 12}px`} style:top={`${drag.y + 12}px`}>
      {drag.into === undefined ? node_name(drag.id) : `move ${node_name(drag.id)} into ${node_name(drag.into)}`}
    </div>
  {/if}
</div>

{#snippet level(item: N, at: number)}
  {@const placing = !!relocating && !reroot}
  {@const target = placing && can_enter(relocating!, item.id)}
  {@const info = { depth: at, selected: item.id === selected, collapsed: collapsed(item, at), target, disabled: disabled || (placing && !target),
    choose: () => { if (placing) void place(item.id); else onselect(item.id); } }}
  <li class="keyflow-tree-node" class:selected={info.selected} class:branch={tree_is_branch(item)} class:dragged={drag?.id === item.id} class:drop-target={drag?.into === item.id} data-tree-node={item.id} data-depth={at} aria-current={info.selected ? 'true' : undefined}>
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
  /* Rows are plain lines of text without borders, and the chosen row is bold. Each level indents by `indent` spaces,
     with a guide line where its branch's row starts, as in a code editor (`--keyflow-tree-guide` sets its color). */
  .keyflow-tree ul { padding-inline-start: calc(var(--keyflow-tree-indent, 2ch) - 1px);
    border-inline-start: 1px solid var(--keyflow-tree-guide, color-mix(in srgb, var(--tertiary, gray) 40%, transparent)); }
  .keyflow-tree-node { min-width: 0; }
  /* A row can be empty (a file browser's own folder); its children are not the chosen row. */
  .keyflow-tree-node.selected > :global(*:first-child:not(ul)) { font-weight: bold; }
  .keyflow-tree-editor.dragging, .keyflow-tree-editor.dragging :global(*) { cursor: grabbing; user-select: none; -webkit-user-select: none; }
  .keyflow-tree-node.dragged { opacity: .5; }
  .keyflow-tree-node.drop-target > :global(*:first-child:not(ul)), .keyflow-tree-up.drop-target, .keyflow-tree.drop-target { outline: 2px solid currentColor; outline-offset: -2px; }
  .keyflow-tree-drag { position: fixed; inset: auto; margin: 0; padding: 0 .5ch; border: 1px solid currentColor; background: var(--background, Canvas); color: inherit; font: inherit; white-space: nowrap; pointer-events: none; }
  .keyflow-tree-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
