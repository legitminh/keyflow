import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pane_rows, pane_size } from '../dist/panes.js';

const total = (row, gap) => row.reduce((sum, pane) => sum + pane.width, 0) + gap * (row.length - 1);

test('pane rows keep order, share a height per row, stay within limits and fill the width', () => {
  const aspects = [4 / 3, 3 / 4, 16 / 9, 1, 9 / 16, 3, 4 / 3, 2 / 3, 1, 5 / 4];
  const rows = pane_rows(aspects, 1000, 4, 60, 240);
  assert.deepEqual(rows.flat().map((pane) => pane.index), aspects.map((_, index) => index));
  for (const [index, row] of rows.entries()) {
    for (const pane of row) {
      for (const size of [pane.width, pane.height]) assert.ok(size >= 60 - 1e-6 && size <= 240 + 1e-6, `${size} in limits`);
      assert.equal(pane.height, row[0].height);
    }
    if (index < rows.length - 1) assert.ok(Math.abs(total(row, 4) - 1000) < 0.5, `row ${index} fills: ${total(row, 4)}`);
  }
});

test('the last row is not stretched, and narrow browsers get one pane per row', () => {
  const rows = pane_rows([1, 1, 1], 1000, 0, 60, 240);
  assert.equal(rows.length, 1);
  assert.ok(total(rows[0], 0) < 1000);
  assert.deepEqual(pane_rows([1, 1], 50, 0, 60, 240).map((row) => row.map((pane) => pane.width)), [[50], [50]]);
  assert.deepEqual(pane_rows([1], 0, 0, 60, 240), []);
});

test('a pane shown whole keeps its aspect with its longer side at max', () => {
  assert.deepEqual(pane_size(400, 200, 12), { width: 12, height: 6 });
  assert.deepEqual(pane_size(300, 600, 12), { width: 6, height: 12 });
  assert.deepEqual(pane_size(0, 600, 12), { width: 12, height: 12 });
});
