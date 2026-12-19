<!--
  A single-line field for any value shown through a `Formatter`: while not editing it shows `format(value)`; on entry
  the draft is `edit(value)`; when editing ends the draft is parsed and, if it parses, written to `value` (and shown
  formatted again). Text that doesn't parse reverts.
-->
<script lang="ts" generics="T">
  import type { ComponentProps } from 'svelte';
  import TextBox from './TextBox.svelte';
  import type { Formatter } from '../formatter.js';
  import type { TextBoxController } from '../textbox.js';

  let { value = $bindable(), formatter, onchange, equals = Object.is, width, class: className = '', ...props }: {
    value: T;
    formatter: Formatter<T>;
    /** Called with the new value after a draft that parses to a different value. */
    onchange?: (value: T) => void;
    /** Whether two values are the same; default `Object.is`. */
    equals?: (a: T, b: T) => boolean;
    /** CSS width of the editing field. */
    width?: string;
    class?: string;
  } & Omit<ComponentProps<typeof TextBox>, 'value' | 'singleLine' | 'rows' | 'wrap' | 'onenter' | 'onexit' | 'class'> = $props();

  let box = $state<TextBoxController>();
  let draft = $state('');
  let editing = false;

  function commit(text: string) {
    editing = false;
    const parsed = formatter.parse(text);
    if (parsed !== undefined && !equals(parsed, value)) { value = parsed; onchange?.(parsed); }
    draft = formatter.format(value);
  }
  // Show outside changes while not editing.
  $effect(() => { const current = value; if (!editing) draft = formatter.format(current); });

  export async function enter() { await box?.enter(); }
  export async function exit() { await box?.exit(); }
</script>

<span class="keyflow-formattedbox {className}" style:--textbox-width={width}>
  <TextBox {...props} bind:this={box} bind:value={draft} singleLine
    onenter={() => { editing = true; draft = (formatter.edit ?? formatter.format)(value); }}
    onexit={(text) => commit(text)} />
</span>

<style>
  .keyflow-formattedbox { display: inline-block; vertical-align: middle; }
</style>
