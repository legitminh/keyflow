import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tree_depth, tree_move, tree_moves, tree_can_enter, tree_wrap, tree_empty_branches, tree_path, tree_insert, tree_remove } from '../dist/tree.js';

const leaf = (id) => ({ id });
const branch = (id, children, extra = {}) => ({ id, children, ...extra });
const ids = (node) => node.children ? [node.id, node.children.map(ids)] : node.id;

test('automatic depth shows the deepest level that fits the budget, never less than one', () => {
  const wide = branch('root', Array.from({ length: 20 }, (_, i) => branch(`b${i}`, [leaf(`l${i}`)])));
  assert.equal(tree_depth(wide), 1);
  const small = branch('root', Array.from({ length: 5 }, (_, i) => branch(`b${i}`, [leaf(`a${i}`), branch(`c${i}`, [leaf(`d${i}`)])])));
  // 5 + 10 = 15 fit; the next level (5 more) would make 20.
  assert.equal(tree_depth(small), 2);
  assert.equal(tree_depth(small, 'auto', 20), 3);
  assert.equal(tree_depth(small, Infinity), Infinity);
  assert.equal(tree_depth(small, 0), 1);
  // Folded branches do not open.
  assert.equal(tree_depth(branch('root', [branch('a', [leaf('x')], { folded: true })])), 1);
});

test('moves keep order and stay inside the tree', () => {
  const root = branch('root', [leaf('a'), branch('b', [leaf('c')]), leaf('d')]);
  assert.deepEqual(tree_moves(root, 'a'), { up: false, down: true, out: false, relocate: true });
  assert.deepEqual(ids(tree_move(root, 'a', 'down')), ['root', [['b', ['c']], 'a', 'd']]);
  assert.deepEqual(ids(tree_move(root, 'd', 'up')), ['root', ['a', 'd', ['b', ['c']]]]);
  assert.deepEqual(ids(tree_move(root, 'c', 'out')), ['root', ['a', ['b', []], 'c', 'd']]);
  assert.deepEqual(ids(tree_move(root, 'a', { into: 'b' })), ['root', [['b', ['c', 'a']], 'd']]);
  // A node cannot enter itself, its descendants, a leaf, or where it already is.
  assert.equal(tree_can_enter(root, 'b', 'b'), false);
  assert.equal(tree_can_enter(root, 'a', 'd'), false);
  assert.equal(tree_can_enter(root, 'c', 'b'), false);
  assert.equal(tree_move(root, 'a', { into: 'd' }), root);
  assert.equal(tree_move(root, 'root', 'down'), root);
});

test('wrap puts a node in a new branch in its place, so branches never start empty', () => {
  const root = branch('root', [leaf('a'), leaf('b')]);
  const wrapped = tree_wrap(root, 'b', { id: 'w', children: [] });
  assert.deepEqual(ids(wrapped), ['root', ['a', ['w', ['b']]]]);
  assert.deepEqual(tree_empty_branches(wrapped), []);
  assert.deepEqual(tree_empty_branches(tree_remove(wrapped, 'b')).map((node) => node.id), ['w']);
  assert.deepEqual(tree_path(wrapped, 'b').map((node) => node.id), ['root', 'w', 'b']);
  assert.deepEqual(ids(tree_insert(root, 'root', leaf('z'), 1)), ['root', ['a', 'z', 'b']]);
});
