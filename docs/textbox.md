# TextBox: an editing InputFrame

`TextBox` is a multiline text input that starts as a shortcut-enabled button. Clicking it or entering its configured trigger pushes a private editing frame. The native textarea then owns text input; the frame below loses its keypaths, which are hidden, while its controls still work by mouse and touch. Escape and Shift+Enter exit by default. Outside clicks keep editing open unless `exitOnClickOutside` is enabled. Set `exitOnShiftEnter={false}` to let Shift+Enter insert a newline instead. These options are reactive and independent of `exitTrigger`.

```svelte
<script lang="ts">
  import { Keyflow, TextBox, VirtualKeyboard } from '@legitminh/keyflow';
  let text = $state('');
</script>

<Keyflow>
  <TextBox bind:value={text} label="Notes" enterTrigger="t" exitTrigger="esc"
    placeholder="Click or press T to edit" />
  <VirtualKeyboard variant="flick-alpha" />
</Keyflow>
```

Enter and exit triggers are independent. They use the existing `Shortcut` syntax: a character string, a named key such as `'esc'`/`'escape'`, or an ordered array such as `['ctrl', 'k']`. `ctrl` is the portable primary modifier. To enter with primary-modifier+K and exit with primary-modifier+Enter:

```svelte
<TextBox bind:value={text} label="Command notes"
  enterTrigger={['ctrl', 'k']} exitTrigger={['ctrl', 'enter']} />
```

Omit `enterTrigger` to assign an automatic shortcut, like Button. `priority` controls that automatic token's order. Set `enterTrigger={null}` to disable the textbox's entry binding and use client controls instead. An explicit entry trigger reserves keys and must be prefix-free within its parent frame, like StaticButton. The exit trigger belongs only to the editing frame and may reuse the entry trigger. Prefer a named or modifier-based exit trigger: printable exit sequences intercept their matching characters before text insertion.

## Open from any client control

Bind the component instance with `bind:this`, then call `enter()` from your button's action. Use `showEntry={false}` to hide the built-in entry button and `enterTrigger={null}` to avoid registering a second entry shortcut. The textarea remains mounted and appears when entered. These two options are independent: a hidden entry button can still have a configured shortcut, and an entry button with a null trigger still works by click.

```svelte
<script lang="ts">
  import {
    Keyflow, TextBox, Button, ButtonPositional, StaticButton, Interactable,
    HoverButton, HoverButtonPositional, type TextBoxController, type Shortcut
  } from '@legitminh/keyflow';

  let editor = $state<TextBoxController>();
  let text = $state('');
  let enterTrigger = $state<Shortcut | null>(null);
  let exitTrigger = $state<Shortcut>('escape');
  const openEditor = () => { void editor?.enter(); };
</script>

<Keyflow>
  <Button priority={0} on_close={openEditor}>Edit notes</Button>
  <ButtonPositional on_close={openEditor}>Edit here</ButtonPositional>
  <StaticButton keys={['ctrl', 'k']} on_close={openEditor}>Edit by exact shortcut</StaticButton>
  <Interactable on_close={openEditor}>Your custom content</Interactable>
  <HoverButton priority={1} on_close={openEditor}>Hover to see shortcut</HoverButton>
  <HoverButtonPositional on_close={openEditor}>Hover positional opener</HoverButtonPositional>
  <button type="button" onclick={openEditor}>Native button</button>

  <TextBox bind:this={editor} bind:value={text} {enterTrigger} {exitTrigger}
    showEntry={false} label="Notes" />

  <button type="button" onclick={() => editor?.exit()}>Finish editing</button>
  <button type="button" onclick={() => {
    enterTrigger = 't';
    exitTrigger = ['ctrl', 'enter'];
  }}>Use T to enter and primary modifier + Enter to exit</button>
</Keyflow>
```

Use any of the opener variants above, or supply your own button. `StaticButton` / `StaticInteractable` provide an absolute, explicitly assigned key sequence. `ButtonPositional` / `InteractablePositional` register while visible; `Button` / `Interactable` persist offscreen. The hover variants follow the same registration rules as their regular button counterparts. Openers should belong to the textbox's parent InputFrame.

Both trigger props are reactive. Reassigning either replaces its binding and clears partial input for that binding's frame; the previous sequence stops working. `exitTrigger` can change during editing, and the exit hint updates with it. Set `enterTrigger` to `undefined` for automatic entry, `null` for external entry only, or a `Shortcut` for explicit entry. `showEntry` affects rendering only; it does not control shortcut registration.

| Instance method | Behavior |
| --- | --- |
| `await editor.enter()` | Enters when mounted, enabled, and the parent frame is active; resolves after editor focus and `onenter`. Repeated entry or entry from another active frame does nothing. |
| `editor.edit(change)` | Runs `change(composition)` with the same `TextComposition` an input method receives, then returns focus to the editor if it is open. Use it for client controls that edit the text, such as a suggestion bar, so edits join native undo history and respect marked text. Returns `false` before mount. |
| `await editor.exit()` | Exits when the textbox's editing frame is topmost, retains the value, and restores focus to the connected opener (or built-in button). Does nothing while a child frame is on top. |

These methods use the same editing lifecycle as the built-in triggers. They return `Promise<void>` and safely do nothing when their guards are not met. Wait for the component to mount before calling `enter()`; a client `onMount` can `await tick()` first. Keep state in `bind:value` if conditionally unmounting the component. Unmounting disposes its editing frame and removes any frames above it.

## Editing behavior

TextBox renders a normal textarea without an editing toolbar. Physical typing, mouse/touch selection, copy/paste/cut, printing, native undo/redo, Tab navigation, IME composition and OS emoji input keep their browser behavior. The configured exit binding and, by default, Shift+Enter are intercepted. With `exitOnClickOutside={true}`, clicking or tapping outside ends editing while preserving normal focus on the clicked control. Otherwise outside clicks leave the editing frame open. Tab and window blur alone do not end editing.

Virtual characters, flick translations, Backspace/Delete, Enter, Tab, arrows and Home/End adapt to the textarea's existing selection. Virtual Enter inserts a newline in a multiline TextBox; Shift+Enter exits when enabled, including a virtual Shift latch or physical Shift combined with virtual Enter. Virtual Tab inserts a tab. Physical Tab retains ordinary focus navigation. Native clipboard and browser commands, including Cmd/Ctrl+C, V, X, P and Z, are never replaced by library clipboard or history handlers.

Virtual horizontal movement and deletion use Unicode grapheme boundaries, preserving emoji sequences and combining characters. Virtual up/down preserve the logical character column across newline-separated lines. The textarea defaults to normal `wrap="soft"`; virtual vertical movement follows logical lines, while physical arrows use native visual-line behavior. `wrap="off"` is available when a client wants unwrapped lines.

Physical Shift works with virtual arrows and characters. Where a keyboard layout provides Shift/Caps Lock, virtual modifiers affect selection and character case. There are no additional Shift, Enter, clipboard, or history buttons attached to TextBox. Use your physical keyboard or choose an appropriate virtual layout for those keys.

Virtual text insertion uses the browser's native edit command where supported to preserve native undo history, with a textarea selection-API fallback. Physical undo/redo is always left to the browser. TextBox does not access the Clipboard API or request clipboard permissions. Its virtual adapter never synthesizes trusted browser/OS shortcuts.

The value is retained when exiting and reopening. A child InputFrame can temporarily mask the editor—for example, to select a different keyboard. Popping the child restores editing focus and selection. TextBox owns and disposes its private frame; clients do not manage it manually. Exit shortcuts during native composition (`isComposing`) remain available to the OS/browser and resume after composition.

## Click-outside integration contract

Clicking or tapping outside finishes editing, in `TextBox`, `LineTextBox` and `NumberBox` alike. Opt a field out with `exitOnClickOutside={false}`, or tag the controls that belong to the editing session (below). TextBox handles dismissal itself: it finishes client marked text, keeps `bind:value`, removes its private frame, and calls `onexit(value, 'outside')` once. Every other exit passes `'exit'`, so a field that submits on Enter can keep its text without submitting when the user merely clicks away. `NumberBox` validates and commits its draft through the same exit lifecycle. Custom exit shortcuts do not affect this option. The outside click keeps its normal action and focus; it does not restore opener focus like Escape or `exit()`. Pressing a Keyflow control of the frame below finishes editing first, with `onexit`, and then acts, so its action sees the committed text; a control in a keep-open container (or any control, with `exitOnClickOutside={false}`) acts while editing goes on, and the keys return to the editor. Entering another TextBox finishes this one. A control that is disabled itself only dismisses.

Do not add a textarea `blur` handler that pops or disposes frames, and do not reset the frame stack to close a TextBox. Focus can leave the textarea for a virtual key, Tab navigation, or a child frame while editing remains open. Use the bound `exit()` API for an explicit Finish button. Dismissal applies only when the textbox's own frame is topmost. A click that opens a child frame suspends the editor; closing that child resumes editing and selection.

Keyflow's `VirtualKeyboard`, `ActiveKeyboard` and `KeyboardDisplay` keep the editor open automatically, including their toolbar and custom key displays. For a custom keyboard, suggestion bar, or editing toolbar outside the textbox, put `data-keyflow-textbox-keep-open` on its container (or an individual control):

```svelte
<div data-keyflow-textbox-keep-open>
  <button type="button" onclick={() => editor?.edit((text) => text.insert('suggestion'))}>
    Insert suggestion
  </button>
  <!-- A custom virtual keyboard belongs in this container too. -->
</div>
```

The attribute protects clicks on the element and its descendants. Apply it only to controls that belong to the editing session; marking the whole page would prevent users from clicking outside to leave. No event cancellation is needed. Custom keyboards must still forward keys through `keyflow_key_handler` as described below. Keep outside click events propagating so TextBox can observe them; the listener runs in capture and waits for the target's action before deciding whether to exit.

## Input methods

Pass `inputMethod` to give a TextBox a client text input method, such as an IME or a phonetic keyboard. The method receives every physical and virtual key signal of the editing frame after enabled exit gestures are checked. Return `true` to consume a signal (Keyflow prevents the physical default); return `false` to keep TextBox's ordinary editing for that key. Modifier shortcuts should normally return `false` so native clipboard, undo and browser commands keep working.

```ts
import type { TextInputMethod } from '@legitminh/keyflow';

let word = '';
const shouting: TextInputMethod = {
  key(type, input, composition) {
    if (input.ctrlKey || input.metaKey || input.altKey) return false;
    if (/^[a-z]$/i.test(input.key)) {
      if (type === 'keydown') composition.setMarked(word += input.key.toUpperCase());
      return true;
    }
    if (input.key === ' ' && word) {
      if (type === 'keydown') { composition.commit(`${word} `); word = ''; }
      return true;
    }
    return false;
  },
  reset() { word = ''; }
};
```

```svelte
<TextBox bind:value inputMethod={shouting} label="Notes" />
```

The `composition` argument edits the textarea's real value and selection through the same native edit path as virtual keys, so edits stay in the browser's undo history:

| Member | Behavior |
| --- | --- |
| `marked` | The current marked range `{ start, end }`, or `null`. |
| `value`, `selectionStart`, `selectionEnd` | Live textarea state for context-aware methods. |
| `setMarked(text)` | Replace the marked range (or the selection) with `text` and keep it marked. Empty text cancels. |
| `commit(text)` | Replace the marked range (or the selection) with `text` and end composition. |
| `finish()` | Keep the marked text as typed and end composition. |
| `cancel()` | Restore what the marked range replaced. |
| `insert(text)`, `deleteBackward()`, `moveCaret(steps)` | Ordinary edits that first end composition. |

Marked text is underlined by a backdrop that mirrors the textarea's live text box, so client styles only need to target the textarea. Composition ends, and the method's optional `reset()` is called, when the caret leaves the marked range (click, native arrows), when other code or native typing changes the value, and when editing exits. Physical OS composition (`isComposing`) still bypasses Keyflow entirely.

Best practice: keep the method's state (the current syllable, word or mode) in the method object, and derive any on-screen keyboard labels from that state. A virtual keyboard only sends keys; it never edits the textarea itself. See the input method editor on `/controls`.

## Props

| Prop | Meaning |
| --- | --- |
| `bind:value` | Edited string, initially empty. |
| `enterTrigger` | Reactive Shortcut; `undefined` (default) assigns an automatic binding; `null` disables entry binding. |
| `exitTrigger` | Reactive Shortcut that ends editing; default `'escape'`. |
| `exitOnClickOutside` | Exit on an outside click/tap; default `true`. |
| `resizePause` | Keep the entry button's size while a slider changes its text; default `false`. Also on `LineTextBox` and `NumberBox`. See [resize pause](sliders-and-colors.md#resize-pause). |
| `autoSelectAllContent` | Select all text on entry so typing replaces it; default `false` (caret at the end). Also on `LineTextBox` and `NumberBox`. |
| `exitOnShiftEnter` | Exit on physical or virtual Shift+Enter; default `true`. Set `false` for native newline behavior in multiline textboxes. |
| `singleLine` | One line with Enter to exit; default `false`. Also available as `LineTextBox`. |
| `showEntry` | Show the built-in preview/entry button; default `true`. Set `false` for custom openers. |
| `priority` | Automatic entry-binding priority; default `0`. |
| `label` | Accessible button/textarea label; default `'Text input'`. |
| `placeholder` | Empty button/textarea prompt; default `'Click to edit'`. |
| `rows` | Textarea height in rows; default `4`. |
| `disabled` | Disable entry and end an active editing session. |
| `wrap` | `'soft'` (default), `'off'`, or `'hard'`. |
| `inputMethod` | Client `TextInputMethod` that receives keys before ordinary editing; see [Input methods](#input-methods). |
| `onenter(frame)` | Called after entry and focus; receives the editing frame reference. |
| `onexit(value)` | Called when a mounted editing session ends. |
| `oninput(event)` | Native or virtual input notification; value binding stays synchronized. |
| `class` and textarea attributes | Layout/style and native attributes such as `spellcheck`, `maxlength`, `readonly`, or `inputmode`. |

Set `inputmode="none"` when a client wants to suppress the device keyboard in favor of its custom keyboard. Leave native input enabled when users need the device's typing/emoji UI. TextBox does not open an OS emoji picker itself.

## Shared routing

The existing dispatcher now supports an input-owning frame handler. `set_input_frame_handler(frame, handler)` registers `(type, input) => boolean` and returns cleanup. While that frame is topmost, its handler owns the signals: returning false leaves native browser behavior available and does not fall through to automatic bindings. Other frames retain their usual token routing.

TextBox uses this narrow hook to check its exit binding before allowing native editing, and to adapt `source: 'virtual'` input into textarea edits. This keeps virtual keyboards independent of TextBox and avoids handling physical text twice. Custom keyboard `onkey` handlers must forward to `keyflow_key_handler(event)` if they want the active TextBox to receive input.

## Try the demo

Run `pnpm demo`. On `/` (also `/stack`), click **Keyboard text editor** or input T. Type physically, tap/flick the docked keyboard, select text with a mouse, and use native clipboard/browser shortcuts. Use Escape or Shift+Enter to return. Enable **Exit on outside click** to also leave by clicking or tapping outside. Expand the custom-trigger example to test primary-modifier+K entry and primary-modifier+Enter exit.

Visit `/controls` for client-supplied openers, hover overlays, and live entry/exit binding selectors. It also demonstrates API exit, disabled editors, and a child frame that temporarily masks editing.

The flick-alpha Escape key replaces the former semicolon slot: tap Escape exits, left flick deletes backward, right flick inserts Tab, up flick types `~`, and down flick types a backtick. Space flicks move the caret in the corresponding direction. For a virtual Enter key, choose a layout such as 60%; physical Enter works normally in every layout.

## Single-line text and numbers

`LineTextBox` is a TextBox that holds one line and sits inline at one min-box of height. Enter (physical or virtual) finishes editing before the input method can insert a newline. Pasted, programmatically assigned and API-inserted line breaks become spaces. Existing `<TextBox singleLine />` usage has the same behavior. `NumberBox` builds on it: the draft is parsed when editing ends, clamped to `min`/`max`, snapped to `step`, and written to `value`. Steps count from `min`, or from zero without one. Text that doesn't parse reverts, and `digits` only affects display: leaving the field unedited keeps the value's hidden digits. While editing, ArrowUp/ArrowDown nudge by one step.

```svelte
<script lang="ts">
  import { LineTextBox, NumberBox } from '@legitminh/keyflow';
  let name = $state('');
  let width = $state(100);
</script>

<LineTextBox bind:value={name} label="Layer name" />
<NumberBox bind:value={width} min={1} max={16384} step={1} label="Width" />
```

`LineTextBox` accepts TextBox props except `singleLine`, `rows` and `wrap`, and exposes the same `TextBoxController` (`enter()`, `exit()`, `edit()`). Both line and numeric fields keep TextBox's entry and exit triggers, automatic shortcuts and exit options. Enter always exits single-line and numeric fields, including when `exitOnShiftEnter={false}`. Set `--textbox-width` (or NumberBox's `width`) to size the editing field. Pass `autoSelectAllContent` to select the current text or number on entry, so a new value can be typed without deleting the old one first.

## Formatted fields

A formatted field stores a value and shows it as text. When editing ends the draft goes through a parser before it is saved, and the saved value is shown formatted again, so a number of seconds confirmed as `30` reads `30 s`.

- `NumberBox unit="s"` shows `30 s`, edits the bare `30`, and accepts `30`, `30s` or `30 S` (the unit is matched without case). The unit is also shown after an edit that leaves the number unchanged.
- `NumberBox format` / `parse` replace the display and the parser, e.g. `format={(v) => v ? `${v} s` : 'off'}` with `parse={(t) => t.trim() === 'off' ? 0 : parse_number(t, 's')}`. The parsed number is still clamped and snapped.
- `FormattedBox` is a single-line field for any value type, driven by a `Formatter<T>`: `format(value)` while not editing, `edit(value)` (default `format`) on entry, and `parse(text)` when editing ends. `parse` returns `undefined` for text that does not parse, and the edit reverts.
- `unit_formatter(unit, { space, digits })` is a `Formatter<number>` for a number with a unit; `parse_number(text, unit)` is its parser.

```svelte
<script lang="ts">
  import { FormattedBox, NumberBox, unit_formatter, type Formatter } from '@legitminh/keyflow';
  let seconds = $state(30), delay = $state(250), tags = $state(['red', 'blue']);
  const ms = unit_formatter('ms', { space: false });
  const list: Formatter<string[]> = {
    format: (value) => value.join(', '),
    parse: (text) => text.split(',').map((tag) => tag.trim()).filter(Boolean)
  };
</script>

<NumberBox bind:value={seconds} min={0} max={600} step={5} unit="s" label="round seconds" />
<FormattedBox bind:value={delay} formatter={ms} label="delay" />
<FormattedBox bind:value={tags} formatter={list} label="tags" equals={(a, b) => a.join() === b.join()} />
```

`FormattedBox` takes the `TextBox` props that `LineTextBox` takes, plus `onchange(value)`, `equals` (default `Object.is`) and `width`.
