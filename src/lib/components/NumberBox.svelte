<!--
  Numeric single-line TextBox. The draft text is validated when editing ends (Enter, the exit trigger,
  an outside click, or the controller's exit()): it is parsed, clamped to [min, max], snapped to `step`, and written to
  `value`; unparsable drafts revert. While editing, physical ArrowUp/ArrowDown nudge by one step.
-->
<script lang="ts">
  import TextBox from './TextBox.svelte';
  import type { Shortcut } from '../shortcuts.js';
  import type { TextBoxController } from '../textbox.js';
  import { snap_to_step } from '../slider.js';

  let { value = $bindable(0), min = -Infinity, max = Infinity, step = 1, digits, label = 'number', enterTrigger, exitTrigger = 'escape',
    priority = 0, showEntry = true, disabled = false, exitOnClickOutside = true, exitOnShiftEnter = true, autoSelectAllContent = false, resizePause = false,
    width = '8ch', format, onchange, class: className = '' }: {
    value?: number; min?: number; max?: number; step?: number;
    /** Fraction digits shown; defaults to those of `step`. */
    digits?: number;
    label?: string; enterTrigger?: Shortcut | null; exitTrigger?: Shortcut; priority?: number; showEntry?: boolean; disabled?: boolean;
    /** Finish and validate the draft on outside click. Default true. */
    exitOnClickOutside?: boolean;
    /** Finish with Shift+Enter. Default true; Enter always finishes a numeric field. */
    exitOnShiftEnter?: boolean;
    /** Select the number on entry, so typing replaces it. Default false. */
    autoSelectAllContent?: boolean;
    /** Keep the field's size while a slider changes the number, so it cannot push the slider around. Default false. */
    resizePause?: boolean;
    /** CSS width of the editing field. */
    width?: string;
    /** Custom display text, e.g. `(v) => v + ' px'`. Editing always shows the bare number. */
    format?: (value: number) => string;
    onchange?: (value: number) => void;
    class?: string;
  } = $props();

  let box = $state<TextBoxController>();
  /** Fraction digits of a step, including ones written like `1e-7`. */
  function fraction_digits(n: number) {
    const [mantissa, exponent = '0'] = String(n).split('e');
    return Math.min(100, Math.max(0, (mantissa.split('.')[1] ?? '').length - Number(exponent)));
  }
  const places = $derived(digits ?? fraction_digits(step));
  const show = (n: number) => Number.isFinite(n) ? n.toFixed(places) : '';
  let draft = $state('');
  let editing = false;
  // The number behind the draft we last wrote. `digits` may show fewer digits than it has, so a
  // draft the user left alone stands for this number, not for its rounded text.
  let written = { text: '', number: NaN };

  function write(n: number) {
    written = { text: show(n), number: n };
    draft = written.text;
  }
  /** The draft's number, or NaN when it is empty or does not parse. */
  function read(text: string) {
    const trimmed = text.trim();
    if (trimmed === written.text) return written.number;
    return trimmed === '' ? NaN : Number(trimmed.replace(',', '.'));
  }
  const clampSnap = (n: number) => snap_to_step(n, min, max, step > 0 ? step : 1);
  function commit(text: string) {
    editing = false;
    const parsed = read(text);
    if (!Number.isFinite(parsed)) { draft = show(value); return; }
    const next = clampSnap(parsed);
    draft = show(next);
    if (next !== value) { value = next; onchange?.(next); }
  }
  // Keep the visible text in sync with outside changes while not editing.
  $effect(() => { const current = value; if (!editing) draft = format ? format(current) : show(current); });

  export async function enter() { await box?.enter(); }
  export async function exit() { await box?.exit(); }
</script>

<span class="keyflow-numberbox {className}" style:--textbox-width={width}
  onkeydown={(event) => {
    if (!editing || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    const base = [read(draft), value, 0].find(Number.isFinite)!;
    write(clampSnap(base + (event.key === 'ArrowUp' ? step : -step)));
  }}>
  <TextBox bind:this={box} bind:value={draft} singleLine {label} {enterTrigger} {exitTrigger} {priority} {showEntry} {disabled}
    {exitOnClickOutside} {exitOnShiftEnter} {autoSelectAllContent} {resizePause}
    inputmode="decimal" spellcheck={false}
    onenter={() => { editing = true; write(value); }}
    onexit={(text) => commit(text)} />
</span>

<style>
  .keyflow-numberbox { display: inline-block; vertical-align: middle; }
</style>
