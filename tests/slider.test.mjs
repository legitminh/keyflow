import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize_slider_value as snap, snap_to_step } from '../dist/slider.js';

test('slider clamps endpoints, snaps from min, and supports fractional steps without floating point tails', () => {
  assert.equal(snap(-20, 10, 20, 3), 10);
  assert.equal(snap(40, 10, 20, 3), 20);
  assert.equal(snap(15, 10, 20, 3), 16);
  assert.equal(snap(0.1 + 0.2, 0, 1, 0.1), 0.3);
  assert.equal(snap(-1.1, -5, 5, 0.5), -1);
  for (const args of [[NaN, 0, 1, 1], [1, 1, 1, 1], [1, 2, 1, 1], [1, 0, 2, 0], [1, 0, 2, -1], [1, 0, Infinity, 1]]) {
    assert.throws(() => snap(...args), RangeError);
  }
});

test('a looping slider goes on from the other end, and its ends are one place', () => {
  for (const [value, expected] of [[360, 0], [361, 1], [-1, 359], [-361, 359], [359.6, 0], [180, 180]]) assert.equal(snap(value, 0, 360, 1, true), expected);
  assert.equal(snap(315 + 45, 0, 360, 45, true), 0);
  assert.equal(snap(-45, 0, 360, 45, true), 315);
  assert.equal(snap(190, -180, 180, 1, true), -170);
});

test('snapping without bounds counts steps from zero and keeps every digit', () => {
  for (const [value, step, expected] of [[2, 1, 2], [42, 1, 42], [1.5, .1, 1.5], [-7.26, .1, -7.3], [.25, .05, .25]]) {
    assert.equal(snap_to_step(value, -Infinity, Infinity, step), expected);
  }
  assert.equal(snap_to_step(8, 1, Infinity, 3), 7);
  assert.equal(snap_to_step(8, -Infinity, 5, 3), 5);
});
