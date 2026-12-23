# Hold layers

A hold layer is an expiring binding: it starts when its keys go down and ends when one of them is released. Use it for modifier shortcuts (⌘C / Ctrl+C), nested modifiers (⌘⇧Z), and to make those shortcuts discoverable by showing them while the modifier is held.

## Four kinds of key effect

| Effect | When it runs | How to bind it |
| --- | --- | --- |
| entry | once, as the last key goes down | `fire="press"` (default for chords such as `['mod', 'c']`) |
| exit | once, as the last key comes up | `fire="release"` (default for sequences such as `"ab"` or `['esc', 'x']`) |
| chain | never; the key only advances the sequence | any key before the last one of a binding |
| expiring | from entry until a key of the binding is released | `fire="hold"`, or `HoldLayer` |

Entry and exit bindings run `on_close`. Every binding also reports `on_pressed_down` / `on_pressed_up` at entry and exit; for a hold binding these are the effects, and keys never run its `on_close`.

```svelte
<StaticButton keys={['mod', 's']} on_close={save}>save</StaticButton>              <!-- entry -->
<StaticButton keys="gg" on_close={top}>top</StaticButton>                          <!-- exit -->
<StaticButton keys={['mod', 'p']} fire="release" on_close={print}>print</StaticButton>
<StaticInteractable keys="space" fire="hold"
  on_pressed_down={() => panning = true} on_pressed_up={() => panning = false}>pan</StaticInteractable>
```

## Layers

Modifiers are held steps. Holding `mod` (Command on macOS, Control on Windows and Linux) enters the `mod` layer. Inside it:

- each chord can repeat without releasing the modifier: hold ⌘, press C, V, C;
- another modifier enters a nested layer: hold ⌘, then Shift, then Z is `['mod', 'shift', 'z']`; releasing Shift returns to the ⌘ layer;
- unbound keys, the mouse wheel and clicks pass through without ending the layer;
- an out-of-order or unbound modifier blocks the layer's chords, so ⇧⌘Z never runs ⌘Z. Order matters: Shift then ⌘ is not ⌘ then Shift.

Releasing a modifier ends its layer and every layer inside it. Window blur, a hidden page, composition and typing in a form field end every layer. A focus change (clicking a control while holding ⌘) keeps the layers whose keys are still held.

## `HoldLayer`

```svelte
<script lang="ts">
  import { HoldLayer, StaticButton, LineText, format_shortcut, input_platform } from '@legitminh/keyflow';
</script>

<LineText>hold {format_shortcut('mod', $input_platform)} for shortcuts</LineText>
<HoldLayer keys="mod">
  {#snippet children(held)}
    {#if held}
      <section aria-label="shortcuts">
        <LineText><StaticButton keys="c" on_close={copy}>copy</StaticButton></LineText>
        <LineText><StaticButton keys="v" on_close={paste}>paste</StaticButton></LineText>
        <HoldLayer keys="shift">
          <LineText><StaticButton keys="z" on_close={redo}>redo</StaticButton></LineText>
        </HoldLayer>
      </section>
    {/if}
  {/snippet}
</HoldLayer>
```

| Prop | Meaning |
| --- | --- |
| `keys` | keys held to enter the layer, after the keys of any enclosing `HoldLayer` |
| `bind:held` | true while the layer is held; also passed to `children(held)` |
| `on_pressed_down` / `on_pressed_up` | entry and exit effects; `event.cancelled` is true when blur, a reset or a frame change ended it |
| `disabled`, `registered` | unregister the layer |
| `children` | static controls inside are bound under `keys`: `keys="c"` inside `keys="mod"` is `['mod', 'c']` |
| `bind:myToken` | the hold token, for custom displays |

Controls mounted while their layer is held register immediately and keep the layer, so the example above can mount its buttons only while ⌘ is held. Mount them unconditionally instead when the chords must also work before the sheet has rendered (shortcuts that users press quickly from memory), and show only the hints inside `{#if held}`.

While a layer is held, `StaticButtonDisplay` shows the held keys as entered on every binding in the layer, and the hold binding itself as complete.

## Several keys at once

One-key holds on ordinary keys run side by side: with `w`, `a`, `s` and `d` each bound with `fire="hold"`, holding `w` and then `d` holds both, and either can end first. This is for continuous movement. A hold with bindings under it (`HoldLayer keys="mod"`) is a layer as described above, and other shortcuts still wait until the first hold ends.

A modifier alone can be held too: `<StaticButton keys="shift" fire="hold">` or `<HoldLayer keys="shift" />` with nothing under it is active while ⇧ is down, for doing the opposite of a setting for a moment. Every other shortcut keeps working meanwhile, and after another modifier ⇧ stays part of the chord (⌘⇧Z). Its button is lit while the key is down; `on_pressed_up` with `event.cancelled` false and little time passed is a tap.

## Platform notes

- `mod`, `ctrl` and `primary` map to ⌘ on macOS and Control elsewhere; `command`/`meta`, `control`, `alt`/`option` and `shift` are literal. `input_platform` and `get_input_platform()` give the resolved platform, and `format_shortcut(keys, platform)` its labels.
- macOS never reports the release of a key pressed while ⌘ is held. Keyflow releases such keys when the next key goes down or ⌘ comes up, which is why chords default to `fire="press"`: an exit effect inside a ⌘ layer runs late.
- A virtual keyboard taps its modifiers (down and up at once), so a virtual modifier latches until the next binding rather than forming a layer.
- Browsers and the OS keep some chords (⌘Q, ⌘W, Ctrl+Alt+Delete). Keyflow cannot see input that never reaches the page.
