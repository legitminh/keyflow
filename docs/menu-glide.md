# Menu glide

Menu glide lets one press do the work of several clicks. Press a glide control with the mouse, a pen or a finger and keep holding. Every glide control the cursor slides into is triggered, and the menu stays open. Release on a terminal control to trigger it and close the menu. Run `pnpm demo` and visit `/glide` to try it.

Typical use: press a toolbar button to open a menu, slide across color swatches to preview them, and release on the one you want. The menu closes in the same gesture.

## Behaviors

A control can be **glide**, **terminal**, or both.

| Behavior | Press on it | Held cursor slides into it | Held cursor released on it |
| --- | --- | --- | --- |
| glide | Triggers it and starts a glide | Triggers it; the menu stays open | Nothing more |
| terminal | Ordinary click | Nothing | Triggers it and closes the menu |
| glide + terminal | Triggers it and starts a glide | Triggers it; the menu stays open | Closes the menu (it was already triggered on entry) |
| neither | Ordinary click | Nothing | Nothing |

Details:

- A glide starts only from a press (primary button or a single finger) on an enabled glide control. That press triggers the control at once, so a toolbar button can open its menu while the cursor is still down. The click that follows the press is dropped, so the control is not triggered twice and an open menu does not treat it as an outside click.
- Entry means the cursor *moved* into a control. A menu that opens under a still cursor does not trigger whatever appears beneath it, and releasing without moving onto a control does nothing. A plain click on any control is therefore still a plain click. Likewise, if triggering a control shifts the layout so that another control slides under the still cursor, that control is not entered, and releasing still counts as releasing on the control the cursor reached. Prefer layouts that do not reorder controls while a menu is open.
- Terminal behavior needs a glide: the cursor must have left the control where the press began. A click on a terminal control in an open menu is an ordinary click and keeps the menu open.
- A glide + terminal control is triggered once per entry. Releasing on it then only closes the menu, so toggles are not flipped twice.
- Closing goes back to where the glide started. If the glide began in the root toolbar and went through nested menus, releasing on a terminal returns to the root. If it began inside a menu, the terminal closes the terminal's own menu. A terminal in the root frame closes nothing.
- Disabled controls and controls in an inactive input frame never react. When a menu opens, the toolbar underneath is inactive, so gliding back over it does nothing.
- Keyboard routes, Enter/Space, focus and native clicks are unchanged. Glide only watches pointer input.
- Glide controls get `touch-action: none` so a touch glide does not scroll the page. Start a scroll gesture on anything else.

## Buttons

Every button and interactable accepts `glide` and `terminal`: `Button`, `ButtonPositional`, `HoverButton`, `HoverButtonPositional`, `Interactable`, `InteractablePositional`, `StaticButton` and `StaticInteractable`. The control's normal action (`on_close`) is what runs, routed through its input frame exactly like a click, so press callbacks and the activation flash still happen.

```svelte
<script lang="ts">
  import { Button, SubKeyframe, HorizontalSlider, type SubKeyframeController } from '@legitminh/keyflow';
  let menu = $state<SubKeyframeController>();
  let color = $state('red');
  let size = $state(10);
</script>

<!-- The opener: pressing it opens the menu and starts the glide. -->
<Button glide on_close={() => menu?.enter()}>colors</Button>

<SubKeyframe bind:this={menu} label="colors" showTrigger={false} enterTrigger={null}>
  {#snippet children()}
    {#each ['red', 'green', 'blue'] as swatch}
      <!-- Preview on entry, keep and close on release. -->
      <Button glide terminal on_close={() => color = swatch}>{swatch}</Button>
    {/each}
    <!-- Releasing on reset applies it and closes; gliding over it does nothing. -->
    <Button terminal on_close={() => color = 'red'}>reset</Button>
    <!-- Bound by touching its thumb; releasing while bound closes. -->
    <HorizontalSlider glide terminal bind:value={size} min={1} max={100} label="size" />
  {/snippet}
</SubKeyframe>
```

### Converting an existing button

Add the props; nothing else changes.

```diff
- <Button on_close={choose}>red</Button>
+ <Button glide terminal on_close={choose}>red</Button>
```

Pick the behavior from what triggering the control does:

- **Selections and previews** (a color, a brush, a tab): glide + terminal. Sliding over them previews; releasing keeps the last one.
- **Openers and mode switches** (a toolbar button that opens a menu, a submenu trigger, an HSV/RGB switch): glide. They must stay usable mid-gesture.
- **One-shot commands that should end the menu** (apply, reset): terminal. Passing over them by accident does nothing.
- **Destructive or cumulative commands** (delete, add layer, toggles whose repeated trigger undoes itself): neither. A glide that crosses them must not fire them.

Wrappers around Keyflow buttons only need to forward `glide` and `terminal`.

## Menus

`SubKeyframe` accepts `glide` and `terminal` for its trigger button. A glide trigger opens its menu when the held cursor slides onto it, so a glide can continue into a submenu. Items accept `glide` and `terminal` too:

```svelte
<SubKeyframe label="layer" glide items={layers.map((layer) => ({ id: layer.id, label: layer.name, terminal: true, on_select: () => choose(layer) }))} />
```

Releasing on a terminal item selects it; the selection's `closeOnSelect` closes its list, and the glide then closes back to where it started.

## Sliders

All slider presets and `SliderCore` accept `glide` and `terminal`. While a glide is held, touching the slider's thumb binds the cursor to it. The value then follows the cursor along the track, also past either end, until the cursor moves away perpendicular to the track (about one slider height beyond its edge). Then the slider is released and the glide continues. Slide back onto the thumb to bind again. With `terminal`, releasing while bound closes the menu. A slider only binds on its thumb, so sliding across the track elsewhere does not change it, and pressing a slider directly drags it as before.

`terminal` on a slider needs `glide`: the slider must be bound to be released on.

## Custom elements

The `glide` action adds the same behavior to any element:

```svelte
<script lang="ts">
  import { glide, get_input_frame } from '@legitminh/keyflow';
  const frame = get_input_frame();
</script>

<div role="button" tabindex="0" use:glide={{ glide: true, terminal: true, frame, trigger: () => pick() }}>…</div>
```

| Option | Meaning |
| --- | --- |
| `glide`, `terminal` | The behaviors above. With neither, the action does nothing, so it can be applied unconditionally. |
| `trigger(event)` | The control's action. `event.reason` is `press`, `enter` or `release`; `event.original_event` is the pointer event. |
| `disabled` | No reaction. Native `:disabled` and `aria-disabled="true"` are honored too. |
| `frame` | The input frame the element belongs to. When given, the element reacts only while that frame is active, and a terminal closes that frame. Pass `get_input_frame()` from the component. |
| `bind(from, to, event)` | For continuous controls. Called for each move of a held glide; return true to bind the cursor. A bindable element is not triggered by entry. |
| `drag(point, event)` | Receives every move while bound. Return false to unbind. |
| `unbind()` | The binding ended (moved away, released or cancelled). |

`glide_enters_circle(from, to, center, radius)` tests whether a move enters a circle it did not start in, which is how sliders bind to their thumbs. A 2D control such as a color wheel can bind whenever the move enters its circle and unbind when the cursor leaves it by a margin:

```ts
use:glide={{ glide: true, terminal: true, frame,
  bind: (from, to) => glide_enters_circle(from, to, wheelCenter(), wheelRadius()),
  drag: (point) => { if (distance(point, wheelCenter()) > wheelRadius() + 16) return false; pickAt(point); return true; } }}
```

Also exported: `glide_active()` (a glide is held), `glide_click_suppressed(event)` (a click is the tail of a glide and will be dropped; useful for your own outside-click handlers), and the lower-level `register_glide_target()` / `start_glide()` that the action uses.
