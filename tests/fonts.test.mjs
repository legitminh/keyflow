import { test } from 'node:test';
import assert from 'node:assert/strict';
import { font_stack, quote_font_family, default_font_stack, default_font_family, mono_font_family, mono_font_stack, playful_font_family, playful_font_stack, resolve_font_stack } from '../dist/fonts.js';

test('the bundled Noto Sans heads the default stack', () => {
  assert.equal(default_font_family, 'Noto Sans');
  assert.equal(default_font_stack, "'Noto Sans', system-ui, sans-serif");
});

test('the bundled Noto Sans Mono keeps monospaced fallbacks, by name or stack', () => {
  assert.equal(mono_font_stack, "'Noto Sans Mono', ui-monospace, monospace");
  assert.deepEqual(resolve_font_stack(mono_font_family), [mono_font_stack, mono_font_family]);
  assert.deepEqual(resolve_font_stack(mono_font_stack), [mono_font_stack, null]);
});

test('the bundled Playpen Sans heads the playful stack, a verbatim stack', () => {
  assert.equal(playful_font_family, 'Playpen Sans');
  assert.equal(playful_font_stack, "'Playpen Sans', system-ui, sans-serif");
  assert.deepEqual(resolve_font_stack(playful_font_stack), [playful_font_stack, null]);
});

test('family names get quoted with Noto Sans fallbacks; stacks pass through', () => {
  assert.equal(font_stack('Fira Code'), `"Fira Code", ${default_font_stack}`);
  assert.equal(quote_font_family('monospace'), 'monospace');
  assert.equal(quote_font_family('ui-rounded'), 'ui-rounded');
  assert.equal(quote_font_family('A "B"'), '"A \\"B\\""');
  assert.deepEqual(resolve_font_stack(' Inter '), [`"Inter", ${default_font_stack}`, 'Inter']);
  assert.deepEqual(resolve_font_stack("'JetBrains Mono', monospace"), ["'JetBrains Mono', monospace", null]);
  assert.deepEqual(resolve_font_stack(null), [default_font_stack, null]);
  assert.deepEqual(resolve_font_stack('  '), [default_font_stack, null]);
});
