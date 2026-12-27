/**
 * Trees for the tree editor. A node with a `children` array is a branch (even while it is
 * empty); a node without one is a leaf, unless `branch` marks a branch whose children are not
 * loaded yet. `folded` keeps a branch closed at any depth. Every function returns a new tree
 * and leaves its input as it was, so a tree can live in `$state` and be replaced wholesale.
 */
export interface TreeNode { id: string; children?: TreeNode[]; branch?: boolean; folded?: boolean }

/** Where a move takes a node: up or down among its siblings, out to its parent's level, or into any branch. */
export type TreeMove = 'up' | 'down' | 'out' | { into: string };

/** What a row snippet of the tree editor is told about its node. */
export interface TreeRow {
  /** Levels below the outline's top (the top is 0). */
  depth: number;
  selected: boolean;
  /** A branch whose children are not shown (folded, beyond the depth, or not loaded). */
  collapsed: boolean;
  /** While relocating in place: this node can take the moved node. */
  target: boolean;
  /** What choosing the row does now (choose it, or relocate into it). */
  choose: () => void;
  disabled: boolean;
}

/** A tool that adds a kind of node or removes the chosen one. `label` names the kind (`layer`); the tree editor puts + or - before it. */
export interface TreeTool { label: string; run: () => void | Promise<void>; disabled?: boolean }

/** Nodes shown by default when the depth is automatic. */
export const TREE_BUDGET = 16;

export const tree_is_branch = (node: TreeNode) => Array.isArray(node.children) || node.branch === true;

/**
 * How many levels below `view` to show. A number is used as given (at least 1); `'auto'` is the
 * deepest level whose nodes, counted from the first level down, stay within `budget`, and never
 * less than 1. Folded branches and branches whose children are not loaded do not open.
 */
export function tree_depth(view: TreeNode, depth: number | 'auto' = 'auto', budget = TREE_BUDGET): number {
  if (depth !== 'auto') return Math.max(1, depth);
  let level = (view.children ?? []).slice(), shown = level.length, levels = 1;
  for (;;) {
    const next = level.flatMap((node) => node.folded ? [] : node.children ?? []);
    if (!next.length || shown + next.length > budget) return levels;
    shown += next.length; level = next; levels++;
  }
}

/** The node with `id`, or undefined. */
export function tree_find<N extends TreeNode>(root: N, id: string): N | undefined {
  if (root.id === id) return root;
  for (const child of (root.children ?? []) as N[]) {
    const found = tree_find(child, id);
    if (found) return found;
  }
}

/** The nodes from `root` down to the node with `id`, both included; empty when it is not in the tree. */
export function tree_path<N extends TreeNode>(root: N, id: string): N[] {
  if (root.id === id) return [root];
  for (const child of (root.children ?? []) as N[]) {
    const path = tree_path(child, id);
    if (path.length) return [root, ...path];
  }
  return [];
}

export const tree_parent = <N extends TreeNode>(root: N, id: string): N | undefined => tree_path(root, id).at(-2);

/** Every node, parents before their children, with its depth (the root is 0). */
export function tree_walk<N extends TreeNode>(root: N, depth = 0): { node: N; depth: number }[] {
  return [{ node: root, depth }, ...((root.children ?? []) as N[]).flatMap((child) => tree_walk(child, depth + 1))];
}

/** Branches without children, for editors where every branch must hold something. */
export const tree_empty_branches = <N extends TreeNode>(root: N): N[] =>
  tree_walk(root).map(({ node }) => node).filter((node) => tree_is_branch(node) && !node.children!.length);

/** Replace the node with `id` by what `change` returns for it. */
export function tree_update<N extends TreeNode>(root: N, id: string, change: (node: N) => N): N {
  if (root.id === id) return change(root);
  if (!root.children) return root;
  let changed = false;
  const children = (root.children as N[]).map((child) => {
    const next = tree_update(child, id, change);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? { ...root, children } : root;
}

/** Add `node` to the children of branch `parent`, at `index` (the end by default). */
export const tree_insert = <N extends TreeNode>(root: N, parent: string, node: N, index?: number): N =>
  tree_update(root, parent, (branch) => {
    const children = [...(branch.children ?? [])];
    children.splice(index ?? children.length, 0, node);
    return { ...branch, children };
  });

/** The tree without the node with `id` and its descendants. The root cannot be removed. */
export function tree_remove<N extends TreeNode>(root: N, id: string): N {
  const parent = tree_parent(root, id);
  return parent ? tree_update(root, parent.id, (branch) => ({ ...branch, children: branch.children!.filter((child) => child.id !== id) })) : root;
}

/** Whether the node with `id` can be relocated into branch `target`: not into itself, its own descendants, or where it already is. */
export function tree_can_enter<N extends TreeNode>(root: N, id: string, target: string) {
  const node = tree_find(root, id), branch = tree_find(root, target);
  return !!node && !!branch && node !== root && tree_is_branch(branch) && !tree_find(node, target) && tree_parent(root, id)?.id !== target;
}

/** The moves open to the node with `id`. */
export function tree_moves<N extends TreeNode>(root: N, id: string) {
  const path = tree_path(root, id), parent = path.at(-2);
  const siblings = (parent?.children ?? []) as N[], index = siblings.findIndex((child) => child.id === id);
  return { up: index > 0, down: index >= 0 && index < siblings.length - 1, out: path.length > 2, relocate: path.length > 1 };
}

/** The tree with the node moved (relocated nodes go last in their new branch); the same tree when the move is not open to it. */
export function tree_move<N extends TreeNode>(root: N, id: string, move: TreeMove): N {
  const path = tree_path(root, id), node = path.at(-1), parent = path.at(-2);
  if (!node || !parent) return root;
  const moves = tree_moves(root, id);
  const index = parent.children!.findIndex((child) => child.id === id);
  if (move === 'up' || move === 'down') {
    if (!moves[move]) return root;
    const target = index + (move === 'up' ? -1 : 1);
    return tree_update(root, parent.id, (branch) => {
      const children = [...branch.children!];
      [children[index], children[target]] = [children[target], children[index]];
      return { ...branch, children };
    });
  }
  if (move === 'out') {
    if (!moves.out) return root;
    const grandparent = path.at(-3)!;
    const after = grandparent.children!.findIndex((child) => child.id === parent.id) + 1;
    return tree_insert(tree_remove(root, id), grandparent.id, node, after);
  }
  if (!tree_can_enter(root, id, move.into)) return root;
  return tree_insert(tree_remove(root, id), move.into, node);
}

/** Wrap the node with `id` in `branch` (given without children), in the node's place. The root cannot be wrapped. */
export function tree_wrap<N extends TreeNode>(root: N, id: string, branch: N): N {
  const parent = tree_parent(root, id), node = tree_find(root, id);
  if (!parent || !node) return root;
  return tree_update(root, parent.id, (owner) => ({ ...owner, children: owner.children!.map((child) => child.id === id ? { ...branch, children: [child] } : child) }));
}
