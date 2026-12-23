import { test } from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { StaticInputManager, create_static_token } from '../dist/stores/static-input.js';
import { parse_shortcut, format_shortcut } from '../dist/shortcuts.js';
import * as input from '../dist/stores/input.js';
import { input_token_activation } from '../dist/stores/activation.js';

const event = (key, extra = {}) => ({ key, code: key, repeat: false, ...extra });
function fixture(keys, platform = 'windows') {
  const manager = new StaticInputManager();
  manager.configure(platform);
  let calls = 0;
  const token = create_static_token(() => calls++);
  const cleanup = manager.register(token, keys);
  const press = (key, extra) => {
    manager.keydown(event(key, extra));
    manager.keyup(event(key, extra));
  };
  // Hold every key in order, then release them in reverse, like a chord.
  const chord = (keys) => {
    for (const key of keys) manager.keydown(event(key));
    for (const key of [...keys].reverse()) manager.keyup(event(key));
  };
  return { manager, token, cleanup, press, chord, calls: () => calls };
}

test('character strings, named-key arrays, portable symbols and labels stay lowercase', () => {
  assert.deepEqual(parse_shortcut('aB'), ['a', 'b']);
  assert.deepEqual(parse_shortcut('esc'), ['escape']);
  assert.deepEqual(parse_shortcut(['ctrl', 'k'], 'mac'), ['meta', 'k']);
  assert.deepEqual(parse_shortcut(['ctrl', 'k'], 'windows'), ['control', 'k']);
  assert.deepEqual(parse_shortcut(['control', 'k'], 'mac'), ['control', 'k']);
  assert.equal(format_shortcut('aB'), 'ab');
  assert.equal(format_shortcut(['ctrl', 'shift', 'K'], 'mac'), '⌘⇧k');
  assert.equal(format_shortcut(['ctrl', 'shift', 'K'], 'windows'), 'ctrl⇧k');
  assert.equal(format_shortcut(['command', 'k'], 'mac'), '⌘k');
  assert.equal(format_shortcut(['esc', 'a'], 'linux'), '⎋a');
  assert.equal(format_shortcut(['alt', 'arrowleft'], 'mac'), '⌥←');
  assert.equal(format_shortcut('F1'), 'f1');
  assert.deepEqual(parse_shortcut(['control', '+']), ['control', '+']);
  assert.deepEqual(parse_shortcut('a+b'), ['a', '+', 'b']); // + is an actual key, never a separator.
  for (const invalid of ['', [], ['ab'], ['bogus']]) {
    assert.throws(() => parse_shortcut(invalid), RangeError);
  }
});

test('ordered presses can be fully released between keys', () => {
  const f = fixture('abc');
  const description = get(f.token.description);
  f.press('a'); f.press('b');
  assert.equal(f.calls(), 0);
  f.manager.keydown(event('c'));
  assert.equal(get(f.manager.progress).complete, true);
  assert.equal(f.calls(), 0);
  f.manager.keyup(event('c'));
  assert.equal(f.calls(), 1);
  assert.equal(get(f.token.description), description);
  f.cleanup();
});

test('non-modifier keys follow press order and release rules, including Escape', () => {
  for (const key of ['a', 'Escape']) {
    const f = fixture([key, 'b']);
    f.manager.keydown(event(key));
    f.manager.keydown(event('b'));
    f.manager.keyup(event(key));
    assert.equal(f.calls(), 0, `${key} release must not stand in for b release`);
    f.manager.keyup(event('b'));
    f.manager.keyup(event('b'));
    assert.equal(f.calls(), 1);
    f.press(key); f.press('b');
    assert.equal(f.calls(), 2, `${key} may be released before b is pressed`);
    f.cleanup();
  }
});

test('modifier chords fire as their last key goes down and expire when the modifier is released', () => {
  for (const [key, flags] of [
    ['Shift', { shiftKey: true }], ['Control', { ctrlKey: true }], ['Meta', { metaKey: true }], ['Alt', { altKey: true }]
  ]) {
    const f = fixture([key, 'b']);
    f.manager.keydown(event(key, flags));
    f.manager.keydown(event('b', flags));
    assert.equal(f.calls(), 1, `${key}+b fires on press`);
    f.manager.keyup(event(key));
    f.manager.keyup(event('b'));
    assert.equal(f.calls(), 1, 'releasing does not fire again');
    f.press(key, flags); f.press('b');
    assert.equal(f.calls(), 1, `${key} released before b ends the layer`);
    f.cleanup();
  }
});

test('input order matters, repeated keys are supported, and keyboard repeat does not advance', () => {
  const f = fixture('aab');
  f.press('b');
  f.manager.keydown(event('a'));
  assert.equal(f.manager.keydown(event('a', { repeat: true })), true);
  assert.equal(get(f.manager.progress).depth, 1);
  f.manager.keyup(event('a')); f.press('b');
  assert.equal(f.calls(), 0);
  f.press('a'); f.press('a'); f.press('b');
  assert.equal(f.calls(), 1);
  f.cleanup();
});

test('duplicates and prefixes throw atomically in either registration order for every key type', () => {
  for (const first of ['a', 'esc', 'shift', 'ctrl', 'command']) {
    for (const longerFirst of [false, true]) {
      const original = longerFirst ? [first, 'b'] : [first];
      const conflicting = longerFirst ? [first] : [first, 'b'];
      const f = fixture(original);
      const description = get(f.token.description);
      assert.throws(() => f.manager.register(create_static_token(() => {}), conflicting), /prefix/i);
      assert.throws(() => f.manager.register(create_static_token(() => {}), original), /Duplicate/);
      assert.equal(get(f.token.description), description);
      f.chord(parse_shortcut(original, 'windows'));
      assert.equal(f.calls(), 1, 'the original binding must remain usable after rejection');
      f.cleanup();
    }
  }
});

test('reverse sequences and shared nonterminal prefixes remain distinct', () => {
  const f = fixture('ab');
  let reversed = 0, sibling = 0;
  const a = f.manager.register(create_static_token(() => reversed++), 'ba');
  const b = f.manager.register(create_static_token(() => sibling++), 'ac');
  f.press('b'); f.press('a');
  assert.equal(reversed, 1);
  f.press('a'); f.press('c');
  assert.equal(sibling, 1);
  f.press('a'); f.press('b');
  assert.equal(f.calls(), 1);
  a(); b(); f.cleanup();
});

test('portable modifier aliases resolve before trie lookup and conflict detection', () => {
  for (const platform of ['mac', 'windows', 'linux']) {
    const f = fixture(['ctrl', 'k'], platform);
    const key = platform === 'mac' ? 'Meta' : 'Control';
    const literal = platform === 'mac' ? 'command' : 'control';
    assert.throws(() => f.manager.register(create_static_token(() => {}), [literal, 'k']), /Duplicate/);
    f.chord([key, 'k']);
    assert.equal(f.calls(), 1);
    f.cleanup();
  }
});

test('modifier flags do not change the identity of regular or named keys', () => {
  const f = fixture('a');
  f.manager.keydown(event('Shift', { shiftKey: true })); // Not a registered step.
  assert.equal(f.manager.keydown(event('A', { code: 'KeyA', shiftKey: true })), true);
  f.manager.keyup(event('a', { code: 'KeyA', shiftKey: true }));
  assert.equal(f.calls(), 1);
  f.cleanup();
  const shift = fixture('shift');
  shift.press('Shift', { ctrlKey: true, shiftKey: true });
  assert.equal(shift.calls(), 1);
  shift.cleanup();
});

test('keyup uses physical identity even when the character changes after Shift is released', () => {
  const manager = new StaticInputManager();
  manager.configure('windows');
  let calls = 0;
  const cleanup = manager.register(create_static_token(() => calls++), ['shift', '?'], { fire: 'release' });
  manager.keydown(event('Shift', { code: 'ShiftLeft' }));
  manager.keydown(event('?', { code: 'Slash' }));
  assert.equal(calls, 0);
  assert.equal(manager.keyup(event('/', { code: 'Slash' })), true);
  assert.equal(calls, 1);
  manager.keyup(event('Shift', { code: 'ShiftLeft' }));
  assert.equal(calls, 1);
  cleanup();
});

test('incomplete sequences have no timeout; terminal bindings activate immediately on release', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture(['esc', 'a']);
  f.press('Escape'); t.mock.timers.tick(24 * 60 * 60 * 1000); f.press('a');
  assert.equal(f.calls(), 1);
  f.cleanup();
  const single = fixture('esc');
  single.press('Escape');
  assert.equal(single.calls(), 1);
  single.cleanup();
});

test('reset and unmount cancel pending input', () => {
  const f = fixture('ab');
  f.press('a'); f.manager.reset(); f.press('b');
  assert.equal(f.calls(), 0);
  f.manager.keydown(event('a'));
  f.manager.keydown(event('b'));
  f.cleanup();
  f.manager.keyup(event('a')); f.manager.keyup(event('b'));
  assert.equal(f.calls(), 0);
  assert.equal(get(f.manager.progress).depth, 0);
});

test('platform changes update labels; duplicate and prefix conflicts leave the previous platform intact', () => {
  const f = fixture(['ctrl', 'k']);
  f.manager.configure('mac');
  assert.equal(get(f.token.description).label, '⌘k');
  const cleanup = f.manager.register(create_static_token(() => {}), 'control');
  assert.throws(() => f.manager.configure('windows'), /prefix/i);
  f.chord(['Meta', 'k']);
  assert.equal(f.calls(), 1);
  cleanup(); f.cleanup();
});

test('static reservations survive alphabet changes, rejected prefixes and overlapping ownership', () => {
  input.set_available_keys(['a', 'b', 'c', 'd']);
  const manager = new StaticInputManager(input.reserve_input_keys);
  const a = manager.register(create_static_token(() => {}), 'ab');
  const b = manager.register(create_static_token(() => {}), 'bc');
  assert.deepEqual(get(input._available_keys), ['d']);
  assert.throws(() => manager.register(create_static_token(() => {}), 'b'), /prefix/i);
  assert.deepEqual(get(input._available_keys), ['d']);
  input.set_available_keys(['b', 'c', 'd', 'e']);
  assert.deepEqual(get(input._available_keys), ['d', 'e']);
  a();
  assert.deepEqual(get(input._available_keys), ['d', 'e']);
  b();
  assert.deepEqual(get(input._available_keys), ['b', 'c', 'd', 'e']);
});

test('dynamic automatic controls expand, shrink and reorder without disturbing fixed static bindings', () => {
  input.set_available_keys(['a', 'b', 'c', 'd']);
  const manager = new StaticInputManager(input.reserve_input_keys);
  let calls = 0;
  const fixed = create_static_token(() => calls++);
  const cleanup = manager.register(fixed, 'ab');
  const description = get(fixed.description);
  const tokens = Array.from({ length: 20 }, (_, priority) => ({ priority, on_close() {} }));
  tokens.slice(0, 2).forEach(input.add_input_token);
  assert.deepEqual(get(input.map_key_route).get(tokens[1]), ['d']);
  manager.keydown(event('a')); manager.keyup(event('a'));
  const progress = get(manager.progress).node;
  tokens.slice(2).forEach(input.add_input_token);
  const routes = [...get(input.map_key_route).values()];
  assert.equal(new Set(routes.map((route) => route.join(''))).size, 20);
  assert.ok(routes.every((route) => route.length === 5 && route.every((key) => key === 'c' || key === 'd')));
  input.update_list_input_token(tokens[19], -1);
  tokens.slice(0, 18).forEach(input.remove_input_token);
  assert.deepEqual(get(input.map_key_route).get(tokens[19]), ['c']);
  assert.equal(get(fixed.description), description);
  assert.equal(get(manager.progress).node, progress);
  manager.keydown(event('b')); manager.keyup(event('b'));
  assert.equal(calls, 1);
  input.add_key_strokes('c');
  assert.equal(input.take_input_action('c'), tokens[19].on_close);
  tokens.forEach(input.remove_input_token);
  cleanup();
  assert.deepEqual(get(input._available_keys), ['a', 'b', 'c', 'd']);
});

test('macOS Command chords repeat while held, though Command swallows the keyup of keys held with it', () => {
  const down = (key, code, extra) => event(key, { code, ...extra });
  const f = fixture(['mod', 's'], 'mac');
  f.manager.keydown(down('Meta', 'MetaLeft'));
  f.manager.keydown(down('s', 'KeyS'));
  assert.equal(f.calls(), 1);
  assert.equal(f.manager.keydown(down('s', 'KeyS', { repeat: true })), true);
  assert.equal(f.calls(), 1, 'key repeat does not fire again');
  f.manager.keydown(down('s', 'KeyS')); // No keyup for S arrived in between.
  assert.equal(f.calls(), 2);
  assert.equal(f.manager.keyup(down('Meta', 'MetaLeft')), true);
  assert.equal(get(f.manager.progress).depth, 0);
  // Where S is released last its keyup does arrive, and must not run the action again.
  assert.equal(f.manager.keyup(down('s', 'KeyS')), false);
  assert.equal(f.calls(), 2);
  f.cleanup();
  // Other modifiers do get their keyup, so they end their own layer.
  const shifted = fixture(['mod', 'shift', 's'], 'mac');
  let plain = 0;
  shifted.manager.register(create_static_token(() => plain++), ['mod', 's']);
  shifted.manager.keydown(down('Meta', 'MetaLeft')); shifted.manager.keydown(down('Shift', 'ShiftLeft'));
  shifted.manager.keydown(down('s', 'KeyS'));
  assert.deepEqual([shifted.calls(), plain], [1, 0]);
  shifted.manager.keyup(down('Shift', 'ShiftLeft'));
  shifted.manager.keydown(down('s', 'KeyS'));
  assert.deepEqual([shifted.calls(), plain], [1, 1]);
  shifted.cleanup();
});

function layered(platform = 'windows') {
  const manager = new StaticInputManager();
  manager.configure(platform);
  const counts = {};
  const bind = (keys, options, handlers) => {
    const name = [].concat(keys).join('+') + (options?.fire ? `:${options.fire}` : '');
    counts[name] = 0;
    return manager.register(create_static_token(() => counts[name]++, handlers), keys, options);
  };
  const down = (key) => manager.keydown(event(key));
  const up = (key) => manager.keyup(event(key));
  const tap = (key) => { const consumed = down(key); up(key); return consumed; };
  return { manager, counts, bind, down, up, tap };
}

test('a held modifier is a layer: its keys repeat, and nested modifiers layer in order', () => {
  const l = layered();
  l.bind(['mod', 'c']); l.bind(['mod', 'v']); l.bind(['mod', 'z']); l.bind(['mod', 'shift', 'z']);
  l.down('Control');
  l.tap('c'); l.tap('v'); l.tap('c');
  l.tap('z');
  l.down('Shift'); l.tap('z'); l.tap('z'); l.up('Shift');
  l.tap('z');
  l.up('Control');
  l.tap('c');
  assert.deepEqual(l.counts, { 'mod+c': 2, 'mod+v': 1, 'mod+z': 2, 'mod+shift+z': 2 });
});

test('unbound keys pass through a layer without ending it; unbound modifiers block its chords', () => {
  const l = layered();
  l.bind(['mod', 'c']);
  l.down('Control');
  assert.equal(l.tap('x'), false);
  assert.equal(l.tap('PageDown'), false);
  l.tap('c');
  assert.equal(l.counts['mod+c'], 1);
  assert.equal(l.down('Alt'), false); // ⌥ is not part of any ctrl chord here.
  assert.equal(l.tap('c'), false);
  l.up('Alt');
  l.tap('c');
  assert.equal(l.counts['mod+c'], 2);
  l.up('Control');
  l.down('Shift'); l.down('Control');
  assert.equal(l.tap('c'), false, 'Shift held first is not part of the chord');
});

test('fire modes: entry, exit and hold effects', () => {
  const l = layered();
  const events = [];
  const log = (name) => ({ on_pressed_down: () => events.push(`${name} down`), on_pressed_up: (e) => events.push(`${name} up${e.cancelled ? ' cancelled' : ''}`) });
  l.bind('a', { fire: 'press' });
  l.bind(['mod', 'c'], { fire: 'release' });
  l.bind(['mod'], { fire: 'hold' }, log('mod'));
  l.bind(['mod', 'shift'], { fire: 'hold' }, log('mod+shift'));
  l.down('a');
  assert.equal(l.counts['a:press'], 1, 'press fires at entry');
  l.up('a');
  l.down('Control');
  l.down('c');
  assert.equal(l.counts['mod+c:release'], 0);
  l.up('c');
  assert.equal(l.counts['mod+c:release'], 1, 'release fires at exit');
  l.down('Shift'); l.up('Shift');
  l.up('Control');
  assert.deepEqual(events, ['mod down', 'mod+shift down', 'mod+shift up', 'mod up']);
  assert.deepEqual([l.counts['mod:hold'], l.counts['mod+shift:hold']], [0, 0], 'hold bindings never run on_close from keys');
  l.down('Control'); l.down('Shift'); l.up('Control');
  assert.deepEqual(events.slice(4), ['mod down', 'mod+shift down', 'mod+shift up', 'mod up'], 'releasing an outer key ends inner layers');
  l.up('Shift');
  l.down('Control'); l.manager.reset();
  assert.equal(events.at(-1), 'mod up cancelled');
});

test('holds may prefix other bindings; completions may not', () => {
  const l = layered();
  l.bind(['mod'], { fire: 'hold' });
  l.bind(['mod'], { fire: 'hold' }); // Several layers may share keys.
  l.bind(['mod', 'c']);
  assert.throws(() => l.bind(['mod', 'c'], { fire: 'hold' }), /Duplicate/);
  assert.throws(() => l.bind(['mod']), /Duplicate/);
  assert.throws(() => l.bind(['mod', 'c', 'x'], { fire: 'hold' }), /prefix/);
  l.bind(['shift', 'q'], { fire: 'hold' });
  assert.throws(() => l.bind(['shift']), /prefix/);
});

test('layers survive registration changes and focus resets while held', () => {
  const l = layered();
  const events = [];
  l.bind(['mod'], { fire: 'hold' });
  l.down('Control');
  const late = l.bind(['mod', 'c']);
  l.bind(['mod'], { fire: 'hold' }, { on_pressed_down: () => events.push('late layer down') });
  assert.deepEqual(events, ['late layer down'], 'a layer mounted while held starts held');
  l.tap('c');
  assert.equal(l.counts['mod+c'], 1);
  l.manager.reset('reset', undefined, true);
  l.tap('c');
  assert.equal(l.counts['mod+c'], 2);
  late();
  assert.equal(l.tap('c'), false);
  assert.equal(get(l.manager.progress).depth, 1);
  l.manager.reset();
  assert.equal(get(l.manager.progress).depth, 0);
  l.bind(['mod', 'c'], { fire: 'press' });
  assert.equal(l.tap('c'), false, 'a full reset ends the layer');
});

test('default fire: chords press, sequences release', async () => {
  const { default_static_fire } = await import('../dist/stores/static-input.js');
  assert.equal(default_static_fire(['meta', 'c']), 'press');
  assert.equal(default_static_fire(['shift']), 'release');
  assert.equal(default_static_fire(['escape', 'a']), 'release');
});

test('plain holds run side by side and end in any order', () => {
  const manager = new StaticInputManager();
  manager.configure('mac');
  const held = new Set();
  const cleanups = ['w', 'a', 'd'].map((key) => manager.register(create_static_token(() => assert.fail('holds never run on_close'), {
    on_pressed_down: () => held.add(key), on_pressed_up: () => held.delete(key)
  }), key, { fire: 'hold' }));
  let other = 0;
  manager.register(create_static_token(() => other++), 'x');
  manager.keydown(event('w')); manager.keydown(event('d'));
  assert.deepEqual([...held], ['w', 'd']);
  assert.equal(manager.keydown(event('d', { repeat: true })), true, 'key repeat is consumed');
  assert.deepEqual([...held], ['w', 'd']);
  manager.keyup(event('w'));
  assert.deepEqual([...held], ['d'], 'the first hold can end first');
  manager.keydown(event('a'));
  assert.deepEqual([...held].sort(), ['a', 'd']);
  manager.reset('blur');
  assert.equal(held.size, 0, 'losing focus ends every hold');
  manager.keyup(event('a')); manager.keyup(event('d'));
  manager.keydown(event('x')); manager.keyup(event('x'));
  assert.equal(other, 1);
  manager.keydown(event('w')); manager.keydown(event('d'));
  cleanups[2]();
  assert.deepEqual([...held], ['w'], 'unregistering ends its hold');
  manager.keyup(event('w'));
  assert.equal(held.size, 0);
});

test('a hold on a modifier alone runs beside other keys and never becomes part of a chord', () => {
  const manager = new StaticInputManager();
  manager.configure('mac');
  const held = new Set(), ran = [], ends = [];
  const hold = (name, keys) => manager.register(create_static_token(() => {}, { on_pressed_down: () => held.add(name), on_pressed_up: (event) => { held.delete(name); ends.push([name, event.cancelled]); } }), keys, { fire: 'hold' });
  const token = create_static_token(() => {}, { on_pressed_down: () => held.add('shift'), on_pressed_up: (event) => { held.delete('shift'); ends.push(['shift', event.cancelled]); } });
  manager.register(token, 'shift', { fire: 'hold' }); hold('w', 'w'); hold('mod', 'mod'); hold('mod shift', ['mod', 'shift']);
  manager.register(create_static_token(() => ran.push('undo')), ['mod', 'z']); manager.register(create_static_token(() => ran.push('redo')), ['mod', 'shift', 'z']); manager.register(create_static_token(() => ran.push('x')), 'x');
  let lit; const stop = input_token_activation(token).subscribe((on) => { lit = on; });
  const shift = event('Shift', { code: 'ShiftLeft' }), meta = event('Meta', { code: 'MetaLeft' });
  assert.equal(manager.keydown(shift), true, 'it is consumed'); assert.deepEqual([...held], ['shift']); assert.equal(lit, true, 'its button is lit while held');
  manager.keydown(event('W', { code: 'KeyW' })); assert.deepEqual([...held], ['shift', 'w']); manager.keyup(event('W', { code: 'KeyW' }));
  manager.keydown(event('X', { code: 'KeyX' })); manager.keyup(event('X', { code: 'KeyX' })); assert.deepEqual(ran, ['x'], 'plain shortcuts still work');
  assert.equal(manager.keyup(shift), true); assert.deepEqual(ends.at(-1), ['shift', false]); assert.equal(held.size, 0);
  // Pressed after another hold.
  manager.keydown(event('w')); manager.keydown(shift); assert.deepEqual([...held], ['w', 'shift']); manager.keyup(event('w')); assert.deepEqual([...held], ['shift']);
  // Shift first is not a chord, as before.
  manager.keydown(meta); manager.keydown(event('z')); manager.keyup(event('z')); manager.keyup(meta); manager.keyup(shift); assert.deepEqual(ran, ['x']);
  manager.keydown(meta); manager.keydown(shift); assert.deepEqual([...held], ['mod', 'mod shift']); manager.keydown(event('z')); manager.keyup(event('z')); manager.keyup(shift); manager.keydown(event('z')); manager.keyup(event('z')); manager.keyup(meta);
  assert.deepEqual(ran, ['x', 'redo', 'undo']);
  manager.keydown(shift); manager.reset('blur'); assert.deepEqual(ends.at(-1), ['shift', true]); assert.equal(held.size, 0);
  stop();
});
