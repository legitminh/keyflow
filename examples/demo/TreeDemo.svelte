<script lang="ts">
  import { Keyflow, Document, LineText, TreeEditor, Button, Icon, SubKeyframe, tree_find, tree_insert, tree_move, tree_parent, tree_remove, tree_wrap, tree_is_branch, type TreeNode } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';

  // A window split: layouts are branches, tabs are leaves. `?reroot` shows the file-browser behavior.
  interface Node extends TreeNode { name: string; children?: Node[] }
  const reroot = new URLSearchParams(location.search).has('reroot');
  // `?pane`: the tree inside a menu that binds Escape, which it gives up while the move tool is in hand.
  const inPane = new URLSearchParams(location.search).has('pane');
  let next = 4;
  let root = $state<Node>({ id: 'root', name: 'root', children: [
    { id: 't1', name: 'tab 1' },
    { id: 'l1', name: 'layout 1', children: [{ id: 't2', name: 'tab 2' }, { id: 't3', name: 'tab 3' }] }
  ] });
  let selected = $state('root');
  let view = $state('root');
  let moving = $state(false), relocating = $state<string>();
  const chosen = $derived(tree_find(root, selected)!);
  function choose(id: string) {
    selected = id;
    const node = tree_find(root, id);
    if (reroot && node && tree_is_branch(node)) view = id;
  }
  function addTab() {
    const parent = tree_is_branch(chosen) ? chosen : tree_parent(root, chosen.id)!;
    const tab = { id: `t${next}`, name: `tab ${next++}` };
    root = tree_insert(root, parent.id, tab);
    selected = tab.id;
  }
  function addLayout() { root = tree_wrap(root, chosen.id, { id: `l${next}`, name: `layout ${next++}` }); }
  function remove() { const parent = tree_parent(root, chosen.id); root = tree_remove(root, chosen.id); selected = parent?.id ?? 'root'; }
</script>

<Keyflow options={{ lockstep: false }}>
  <Document>
    <LineText><h1>tree editor</h1></LineText>
    <div style="padding-inline: calc(var(--min-box) / 4)">
      {#if inPane}
        <SubKeyframe label="tree pane" presentation="inline" exitTrigger={moving ? null : 'escape'}>
          {#snippet children()}{@render tree()}{/snippet}
        </SubKeyframe>
      {:else}{@render tree()}{/if}
    </div>
    <LineText><span role="status" aria-label="shape">{JSON.stringify(root, (key, value) => key === 'name' ? undefined : value)}</span></LineText>
  </Document>
</Keyflow>

{#snippet tree()}
  <TreeEditor {root} {selected} {reroot} view={reroot ? view : undefined} bind:moving bind:relocating label="demo tree" name={(node) => node.name}
    onselect={choose} onmove={(id, move) => { root = tree_move(root, id, move); relocating = undefined; }}>
    {#snippet tools()}
      <Button on_close={addTab}><Icon name="plus" /> tab</Button>
      <Button disabled={chosen.id === 'root'} on_close={addLayout}><Icon name="plus" /> layout</Button>
      <Button disabled={chosen.id === 'root'} on_close={remove}><Icon name="trash" /> remove</Button>
    {/snippet}
  </TreeEditor>
{/snippet}
