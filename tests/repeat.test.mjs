import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { create_repeater, hold_speed } from '../dist/repeat.js';

test('a hold starts at its first speed, only gets faster, and has a fastest', () => {
  assert.equal(hold_speed(0), 1);
  for (let s = 0; s < 5; s += .1) assert.ok(hold_speed(s + .1) >= hold_speed(s));
  assert.equal(hold_speed(60), 20);
  assert.equal(hold_speed(60, 4), 4);
});

test('an accelerating press is one step as a tap, and covers more in each later moment of a hold', async () => {
  let count = 0;
  const repeater = create_repeater(() => count++), option = { delay: 50, interval: 20, accelerate: true };
  repeater.start(option); repeater.stop();
  await wait(100); assert.equal(count, 1);
  repeater.start(option); await wait(450); const early = count; await wait(400); const late = count - early; repeater.stop();
  assert.ok(late > early * 1.5, `${early} then ${late}`);
  const end = count; await wait(100); assert.equal(count, end);
});

test('with a step of its own, a tap is one whole step and a hold takes fractions', async () => {
  const steps = [];
  const repeater = create_repeater(() => assert.fail('the plain action must not run'));
  repeater.start({ delay: 20, interval: 200, accelerate: true, step: (by) => steps.push(by) });
  assert.deepEqual(steps, [1]);
  await wait(200); repeater.stop();
  assert.ok(steps.length > 4); assert.ok(steps.slice(1).every((by) => by > 0 && by < 1));
});
