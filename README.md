# Keyflow

A reusable interaction system extracted from minh.website: keyboard-routed buttons, translucent shortcut labels, color-flood transitions, persistent themes and grid zoom, and lockstep page scrolling.

Built for **Svelte 5**, with no SvelteKit or site-content dependency. Mount one `Keyflow` root per page, with one or more `Document`s. State and preferences are shared across that application; independent embedded instances are not supported. The optional stylesheet sets document-wide typography, colors, and overflow for this full-page user flow.

## Input frames and virtual keyboards

**Recommended client approach:** create reusable InputFrame references for each page substate, dropdown, dialog, or picker, and navigate with `input_frame_manager.push(frame)` / `pop()`. `Keyflow` supplies the permanent root. Every Interactable registers to its frame; only the stack's top frame can respond to keys or direct clicks. Popping restores the previous bindings without manual deregistration. Stack order is independent of DOM nesting.

```svelte
<Button on_close={() => input_frame_manager.push(menuFrame)}>Open menu</Button>
<InputFrame frame={menuFrame}>
  <Button on_close={() => input_frame_manager.pop()}>Back</Button>
</InputFrame>
```

Physical and virtual keys share one path: discrete key signals → keystroke management → active frame bindings → InputToken → action. An action can push another state, return to the previous one, or perform any client effect.

The new `VirtualKeyboard` provides color-coded text keycaps in flick-alpha, alpha, alphanumeric, 60%, ortholinear, 4×4, and 4×8 layouts, with an optional toolbar. Touch and mouse input follow the same shortcut path as hardware. The default flick-alpha preset uses a simple 3×10 ortholinear grid with number-up and uppercase-down gestures. `FlickKeyDisplay` translates releases beyond each edge into independently configurable keys; layouts can mix flick and regular keys. `KeyboardDisplay` and `KeyboardKeyDisplay` support custom geometry and key behavior; `create_keyboard_store` and `ActiveKeyboard` manage a project's layouts and nullable active selection.

Read the [migration guide and complete API examples](docs/input-frames-and-keyboards.md) before updating a client. The default demo (`/`, also `/stack`) starts with flick alpha in a persistent lower-half keyboard dock; E/Choose keyboard opens the frame menu for all seven layouts plus a mixed example. See the [flick guide and complete mapping](docs/flick-keyboards.md), or `/frames` for more customization examples. The [implementation plan](docs/implementation-plan.md) records the scope and validation strategy.

`TextBox` adds an input-owning editing frame with reactive entry/exit shortcuts, native textarea selection/IME/emoji support, and shared physical/virtual editing. Bind its instance and call `enter()` / `exit()` from any client button; `enterTrigger={null}` and `showEntry={false}` let your controls own entry. In the demo, click **Keyboard text editor** or press T, then exit with Escape or Shift+Enter. Outside clicks and taps exit too, unless `exitOnClickOutside={false}`; set `exitOnShiftEnter={false}` to disable Shift+Enter exit. Built-in virtual keyboards keep editing open; wrap custom keyboards and suggestion bars in `data-keyflow-textbox-keep-open` (see the guide). See the [TextBox guide](docs/textbox.md) for the typed API and complete client examples, or visit `/controls` for custom openers and hover buttons.

## Add to your project
```sh
pnpm add https://github.com/legitminh/keyflow/releases/download/v0.48.0/legitminh-keyflow-0.48.0.tgz

pnpm check
pnpm build
```

## Try it

Use Node 24 and pnpm 9:

```sh
pnpm install --frozen-lockfile
pnpm demo
```

The standalone Vite demo is in `examples/demo`. The default `/` (also `/stack`) provides tablet-sized flick keys and a keyboard-selection frame menu above a persistent half-screen dock. `/frames` adds keyboard customization examples. `/flow` retains shortcut controls, text input, themes, zoom, native scrolling, and anchor navigation.

## Agent skills

`skills/keyflow-ui-design` holds the design rules for Keyflow apps (keypaths, menus as pages, settings, modifier shortcuts and hold layers). `skills/keyflow-compliance` audits a consuming project against them: configuration, keyboard navigability, and modifier shortcuts that are portable across OSes and discoverable by holding the modifier. Copy or link either folder into a project's `.claude/skills/`.

## Develop alongside an app

For rapid iteration, run `pnpm dev:package` in this repository and link Keyflow into the consuming app once. Package output then rebuilds as you edit; no release or version bump is needed. For shared builds, pin a Git commit. See the [local development workflow](docs/development.md) for the exact commands and how to switch back to a pinned dependency.

## Use in another website

Install the archive from GitHub Releases using the command above; the package is not published to npm. To build an installable archive locally:

```sh
pnpm build
pnpm pack
```

Copy `legitminh-keyflow-0.48.0.tgz` into the consuming project's `vendor/` directory, then install it:

```sh
pnpm add ./vendor/legitminh-keyflow-0.48.0.tgz
```

Commit that archive and the consumer's lockfile so a clean checkout needs neither this source repository nor private registry access.

```svelte
<script lang="ts">
  import {
    Keyflow,
    Document,
    LineText, Heading,
    ButtonPositional,
    ThemeToggle,
    KeypathToggle,
    Link
  } from '@legitminh/keyflow';
  import '@legitminh/keyflow/styles.css';

  let count = $state(0);
</script>

<Keyflow options={{ keypathVisible: 'auto' }}>
  <Document>
    <LineText><Heading level={1}>My project</Heading></LineText>
    <LineText>
      <ButtonPositional on_close={() => count++}>count: {count}</ButtonPositional>
    </LineText>
    <LineText><ThemeToggle /></LineText>
    <LineText><KeypathToggle /></LineText>
    <LineText><Link href="/about">about</Link></LineText>
  </Document>
</Keyflow>
```

Within each input frame, choose registration and ordering independently:

| Component | Priority | Shortcut active offscreen? |
| --- | --- | --- |
| `Button` / `Interactable`, omit `priority` | Automatic positional ordering | Yes |
| `Button` / `Interactable`, set `priority` | Explicit numeric ordering (lower first) | Yes |
| `ButtonPositional` / `InteractablePositional` | Automatic positional ordering | No |
| `HoverButton`, omit `priority` | Automatic positional ordering | Yes |
| `HoverButton`, set `priority` | Explicit numeric ordering (lower first) | Yes |
| `HoverButtonPositional` | Automatic positional ordering | No |

For **persistent positional** controls, use `Button` or `Interactable` without a `priority` prop. Their shortcuts remain registered while offscreen and are removed when the component unmounts. `Button` displays the assigned shortcut; `Interactable` wraps custom content without adding a shortcut label.

```svelte
<Button on_close={handleClick}>Persistent positional button</Button>
<Interactable on_close={handleClick}>Custom persistent positional control</Interactable>
<Button priority={0} on_close={handleClick}>Persistent with explicit priority</Button>
```

Import these components from `@legitminh/keyflow`. Persistence keeps the shortcut active; it does not pin the control onscreen or guarantee an unchanged shortcut as other controls register or reorder.

### Press, cursor and elapsed time

Buttons, interactables and keyboard keys accept `on_pressed_down`, `on_pressed_up`, `on_cursor_enter` and `on_cursor_exit`. Cursor callbacks cover mouse/pen movement and touch contacts, including dragging between keys. Keyboard focus stays separate. Up/exit events include `duration_ms`, pointer/key metadata, and cancellation details.

```svelte
<Button
  on_pressed_down={startPreview}
  on_pressed_up={(event) => {
    stopPreview();
    if (!event.cancelled) recordHold(event.duration_ms);
  }}
  on_cursor_enter={showHint}
  on_cursor_exit={hideHint}
  on_close={save}
>Save</Button>
```

**Menu glide.** Buttons, sliders, menu triggers and menu items accept `glide` and `terminal`. Press a glide control and keep holding: every glide control the cursor slides into is triggered and the menu stays open; releasing on a terminal control triggers it and closes the menu. Sliders bind to a held cursor that touches their thumb. Keyboard behavior is unchanged. See the [menu glide guide](docs/menu-glide.md) for converting existing controls and making custom ones, or run `/glide`.

Keyboard components accept shared defaults and per-key overrides. The `interaction` action and `create_interaction()` controller support custom elements and adapters. See the [interaction guide](docs/interactions.md) for timing, cancellation and migration from the deprecated `on_enter`/`on_exit` callbacks, or run `/interactions`.

### Dropdowns and submenus

`SubKeyframe` manages a shortcut-enabled trigger, item list, owned frame, nested menus, Back/Escape, outside-click dismissal and return focus. Add items or custom children without implementing frame plumbing:

```svelte
<SubKeyframe label="File" enterTrigger="f" items={[
  { label: 'New', on_select: createFile },
  { label: 'Open', keys: 'o', on_select: openFile },
  { label: 'Export', items: [
    { label: 'PDF', on_select: exportPdf },
    { label: 'Text', on_select: exportText }
  ] }
]} />
```

Each menu is a bounded scroll page with independent paging, visibility-gated items and parent scroll restoration. Fixed keyboards/navigation bars and sticky toolbars restrict the usable viewport; `scroll_obstruction` marks other overlaid UI.

Menus open as pages by default (`presentation="overlay"`): each one is stacked over the current page, fills the viewport width, scrolls vertically when long, never scrolls horizontally, and blocks the page underneath until a choice, Back or Escape. A compact Back control appears first; a menu repeats it after the content if and only if it scrolls (`pane_scrolls` gives hand-built panes the same answer). Submenus open as further pages to any depth, and Escape/Back always returns one level. Pass `presentation="inline"` only for a short menu that should open in place beside its trigger.

Use `children(context)` to append custom controls, `bind:open` for state, or `bind:this` for `enter()` / `exit()` / `toggle()`. See the [SubKeyframe guide](docs/subkeyframes.md) or run `/menus`.

### Sliders and key colors

`SliderCore` provides a draggable dot and line with a bindable value and `set`, `shift`, `start`, and `stop` methods. `HorizontalHoverSlider`, `VerticalHoverSlider`, `HorizontalPositionalSlider`, `VerticalPositionalSlider`, `HorizontalSlider`, and `VerticalSlider` compose it with existing interactables. `HorizontalSlider` / `VerticalSlider` use persistent positional `Button` controls: shortcuts follow page position and remain registered while offscreen. Hold a control or its shortcut to move continuously; release to stop. Hover presets default to arrow keys and accept custom `decreaseKeys` / `increaseKeys`. The core and presets support mouse, pen, touch, fractional steps, frame gating, and custom controls.

```svelte
<HorizontalHoverSlider bind:value={volume} label="Volume" min={0} max={100} step={1} />
```

The public `f(b, h, i)` / `distribute_color()` function generates unique ordered color buckets with the requested adjacent gap. Buttons and virtual keys share `f(256, 32, key_index)` through `key_color_hue()`; multi-key routes use sequential indices. Out-of-range indices have no highlight color. Hues render through a color engine that uses OKLCH by default, so every hue has the same perceived lightness; pass `colorEngine: 'hsl'` (the pre-0.19 look) or a custom `{ color, mix }` engine to `initializeKeyflow`, or call `set_color_engine()` at any time. Read the [slider and color API guide](docs/sliders-and-colors.md) for setup, custom composition, named-key slots, and distribution guarantees, or visit `/sliders`.

### Hover buttons

### Single-line text and numbers

`LineTextBox` (also available as `TextBox singleLine`) is a keyboard-entered one-line field: Enter exits and line breaks become spaces. `NumberBox` adds parsing, clamping and step snapping on commit, plus ArrowUp/ArrowDown nudges while editing. See [TextBox](docs/textbox.md#single-line-text-and-numbers). `NumberBox unit="s"` shows `30 s` and accepts typed units; `FormattedBox` shows any value through a `Formatter` (`format`, `parse`, `edit`) and parses the draft before saving it. See [formatted fields](docs/textbox.md#formatted-fields). Overlay menus fill the viewport up to `--keyflow-page-width` (default `40rem`) and center.

### Bounded text

`BoundedText` shows one line of text, or custom `children`, at most `limit` units wide (16 characters by default). Longer content scrolls itself in an endless marquee loop with no scrollbar: it rests at its start for `pause` ms (1500 by default) so the beginning is clear, glides left at `speed` px/s (40 by default), and wraps seamlessly back to the start after a `gap` (`3ch` by default). Users who prefer reduced motion get the clipped text with its full value in the tooltip. Use it for titles in dense toolbars:

```svelte
<BoundedText text={fileName} />
<BoundedText limit={12} unit="em" label={path} speed={60} pause={2000}><code>{path}</code></BoundedText>
```

`HoverButton` and `HoverButtonPositional` render custom content with the assigned key path and entered/pending progress overlaid at the top right on mouse hover or keyboard focus. The overlay takes no layout space. Their shortcuts work even when the overlay is hidden, and they share regular buttons' activation feedback and InputFrame gating. The path is excluded from the accessible name, so give the content a descriptive action label.

```svelte
<script lang="ts">
  import { HoverButton, HoverButtonPositional } from '@legitminh/keyflow';
  let count = $state(0);
</script>

<HoverButton priority={0} on_close={() => count++}>Count: {count}</HoverButton>
<HoverButtonPositional on_close={() => count++}>Count here: {count}</HoverButtonPositional>
```

`HoverButton` accepts `children`, `on_close`, and optional `priority`, matching `Button`. Supply `keys` to use an explicit static shortcut instead of automatic assignment. `HoverButtonPositional` accepts `children`, `on_close`, and optional `flood`, matching `ButtonPositional`; it registers only while visible and uses positional ordering. Hover controls can open a textbox by calling its bound `enter()` method; see [custom textbox openers](docs/textbox.md#open-from-any-client-control). For touch interfaces that need persistent shortcut hints, use `Button` or `ButtonPositional`.

Shortcut sequences grow as the number of registered controls increases; Escape clears partial input. Typing in inputs, textareas, selects, or editable content does not trigger shortcuts. Unregistered modifier shortcuts remain available to the browser.

### Keypath visibility

Keypaths are the shortcut labels displayed in front of `Button`, `ButtonPositional`, `HoverButton` and `StaticButton` content. Hiding them removes only the labels: shortcut colors, press/activation highlights and flood effects remain as indicators. Shortcuts stay registered and keep working when typed.

**Recommended setup for implementers:**

- Pass `keypathVisible: 'auto'` in the `Keyflow` options. Keypaths then default to **shown on computers**, whose users care about keyboard navigation, and **hidden on iPads, phones and other touch-first devices**, where labels are noise. Detection uses the `(hover: hover) and (pointer: fine)` media query; `detect_keypath_visible()` exposes the same check.
- Always expose keypath display on the settings screen (see [Required user settings](#required-user-settings)), with `KeypathToggle` or your own buttons, so computer users who prefer not to navigate by keyboard can hide keypaths, and tablet users with a hardware keyboard can show them.

```svelte
<Keyflow options={{ keypathVisible: 'auto' }}>
  <Document>
    <LineText><KeypathToggle /></LineText>
    <!-- Optional custom labels -->
    <LineText><KeypathToggle shown_label="hide shortcuts" hidden_label="show shortcuts" /></LineText>
  </Document>
</Keyflow>
```

`keypathVisible` also accepts `true` (the default, preserving earlier behavior) or `false`. It only sets the initial state: once a user toggles, their choice persists in `localStorage` like the other preferences and takes precedence. The automatic default is not saved, so it re-evaluates per device until the user chooses. For a custom control, read and update the reactive state:

```ts
import { keypath_visibility } from '@legitminh/keyflow';
keypath_visibility.visible; // current state
keypath_visibility.set(false);
keypath_visibility.toggle();
```

A button's keypath never gets narrower: when it gets shorter because other buttons came and went, it is padded on the right to the widest keypath it has shown, so the button keeps its width.

A keypath that would push its button past the edge of the screen (or its scroll frame) is not displayed. Its space stays empty, so going out of bounds never resizes the button; like any button partly off screen, it has no shortcut until it fits. `keypath_fit.threshold` sets how many pixels of overflow to allow first (default 0); `keypath_fit.set_threshold(8)` changes it.

## Lowercase text

Keyflow apps write every piece of interface text in lowercase: labels, buttons, headings, menu items, help and messages. Keyflow's own defaults (`back`, `menu`, `text input`, `click to edit`, theme names) follow this. Keep proper capitalization only where text is data or must match exactly, such as file names, command-line flags and environment variables, and never change the case of what users type.

## Fonts

Keyflow ships **Noto Sans** (SIL Open Font License 1.1, included) as the default for both regular text and keypaths, and lets you choose each separately. **Noto Sans Mono** is included too, for code (`--font-mono`) and for apps that want fixed-width text (`mono_font_stack`). It also ships **Playpen Sans** (OFL 1.1), a playful handwriting face for Latin and Vietnamese text, as `playful_font_stack`; nothing of it downloads unless a page uses it. Bring any other font by family name (installed or declared by your own `@font-face`) or as a file, including one a user uploads:

```svelte
<Keyflow options={{ fonts: { text: 'Inter', keypath: { family: 'Iosevka', src: '/fonts/iosevka.woff2' } } }}>
```

```ts
import { set_text_font, set_keypath_font, load_font, unload_font } from '@legitminh/keyflow';
await set_text_font(await load_font({ family: 'My Font', src: uploadedFile }));  // applies immediately
await set_keypath_font(null);                                                     // back to Noto Sans
unload_font('My Font');                                                           // targets using it fall back
```

Font choices are saved as preferences, like the theme; the `fonts` option is the default until the user chooses. See the [font guide](docs/fonts.md) for every option, CSS custom properties and system-font listing, or `/fonts` in the demo.

## Required user settings

Every Keyflow app must give its users a settings screen (for example a page or dialog opened from a settings icon) with these four controls. They are part of Keyflow's accessibility contract, so an app is not complete without them:

| Setting | What users choose | Built-in control | State API |
| --- | --- | --- | --- |
| Color theme | Each configured palette, plus `system` | `ThemeToggle` (cycles) | `themes`, `state_theme.theme_id`, `set_theme_id(id)` |
| Keypath display | Show or hide shortcut labels | `KeypathToggle` | `keypath_visibility.visible`, `.set()`, `.toggle()` |
| Interface language | english, 简体中文, 繁體中文, tiếng việt in quốc ngữ or in siêw việt | `LanguageMenu` (the ê/中 icon and a menu) | `language.current`, `language.set(id)`, `say(text)`, `localized(copy)` |
| Box size (min-box scaling) | Smaller or larger: every control, gap and font derived from `--min-box` scales with it | Two `Button`s that multiply the current value by 0.75 and 1.25 | `min_box.value`, `min_box.set(px)` |

Practices:

- Put the four together on the settings screen, not scattered across other pages. Keep each one reachable by keyboard: use Keyflow `Button`s (one per theme, `shown`/`hidden`) or the built-in toggles.
- Offer `system` as a theme choice, and show which choice is current.
- Scale box size by multiplying, not adding: one button sets `min_box.value * 0.75`, the other `min_box.value * 1.25`, so each press changes the layout by the same proportion at any size. Do not offer a text field for it. Show the current value, round to whole pixels, clamp to a range your layout supports, and offer a reset to your default.
- Do not persist these yourself. Keyflow saves them in `localStorage` and restores them on load; an app's own preferences belong on the same screen but in the app's own storage.
- Write every piece of interface text through `say` or `localized` (see [Interface language](#interface-language)), so the language setting reaches all of it.
- Start with `keypathVisible: 'auto'` (see [Keypath visibility](#keypath-visibility)) so the first run suits the device.

```svelte
<script lang="ts">
  import { Button, keypath_visibility, min_box, set_theme_id, state_theme, themes } from '@legitminh/keyflow';
  const scale = (factor: number) => min_box.set(Math.min(192, Math.max(12, Math.round(min_box.value * factor))));
</script>

{#each [...themes.map((_, index) => index), 'system'] as id}
  <Button on_close={() => set_theme_id(id)}>{id === 'system' ? 'system' : themes[id].name}{state_theme.theme_id === id ? ' ✓' : ''}</Button>
{/each}
<Button on_close={() => keypath_visibility.set(true)}>shown</Button>
<Button on_close={() => keypath_visibility.set(false)}>hidden</Button>
<Button on_close={() => scale(0.75)}>× 0.75</Button> {min_box.value} px <Button on_close={() => scale(1.25)}>× 1.25</Button>
```

### Pinching and text selection

These are defaults in every Keyflow app; you do not need to add anything.

- Pinching on a touch screen or trackpad (and Ctrl+wheel) changes the box size, as the setting above does, instead of magnifying part of the page. The result is saved when the fingers lift. The range is 12 to 192 px; set yours with `options.pinch: { min, max }`, and use the same range in your settings. `pinch: false` leaves zooming to the browser. An area that handles several fingers itself, such as an image editor, keeps its gesture with `touch-action: none` or by calling `preventDefault` first.
- Plain text, such as articles and instructions, and text fields can be selected. The text of buttons and other controls cannot, so holding a control never highlights it. A custom control gets this from its element or ARIA role (`button`, `role="button"`, `role="slider"`…).

## Interface language

Every Keyflow app is multilingual. The interface language is a saved preference like the theme: until the reader chooses one, it follows the browser (`language: 'auto'`, the default option), and `language.set(id)` saves a choice and sets the document's `lang`. The languages are `en`, `zh` (Simplified), `zh-Hant` (Traditional), `vi` (Vietnamese in quốc ngữ) and `vi-sieuviet` (the same Vietnamese in siêw việt). `LanguageMenu` offers them on the settings screen, each named in itself; pass `languages` to offer fewer.

Write text once a language and read it in the current one. English is required; a missing translation falls back from Traditional to Simplified Chinese, and anything else to English. siêw việt is never written by hand: it is the `vi` text converted by rule (`to_sieuviet`, from the [siêw việt keyboard](https://legitminh.github.io/sieuviet.site/)). In `vi`, `⟦…⟧` keeps a quoted quốc ngữ spelling unconverted; in any language, `⟪…⟫` shows the quốc ngữ inside it in siêw việt.

```svelte
<script lang="ts">
  import { LanguageMenu, localized, say } from '@legitminh/keyflow';
  const copy = $derived(localized({
    en: { title: 'settings', players: '{count} players' },
    vi: { title: 'cài đặt', players: '{count} người chơi' },
    zh: { title: '设置', players: '{count} 名玩家' },
    'zh-Hant': { title: '設定', players: '{count} 名玩家' }
  }));
</script>

<h1>{copy.title}</h1>
<p>{say({ en: 'hello', vi: 'xin chào', zh: '你好' })}</p>
<LanguageMenu />
```

`say(text, values)` and `text_in(language, text, values)` replace `{name}` placeholders. `vietnamese(source)` writes a Vietnamese name in the reader's spelling. Keyflow's own defaults (`back`, `click to edit`, keypath labels) follow the language.

## Static shortcuts

`StaticInteractable` fixes an exact input sequence to custom clickable content. `StaticButton` adds the same entered/pending shortcut display used by automatic buttons, with optional `flood` animation. Both remain registered offscreen until unmounted.

```svelte
<script lang="ts">
  import { StaticButton, StaticInteractable } from '@legitminh/keyflow';
</script>

<StaticButton keys={['ctrl', 'k']} on_close={openSearch}>Search</StaticButton>
<StaticButton keys="abc" on_close={runAction}>Run action</StaticButton>
<StaticButton keys={['esc', 'a']} on_close={goBack}>Go back</StaticButton>
<StaticInteractable keys="z" on_close={customAction}>Custom content</StaticInteractable>
```

A character string such as `"ab"` means press a then b. Use an array to include named keys, such as `['ctrl', 'k']`, `['shift', 'a']`, or `['esc', 'a']`. A recognized single name such as `"esc"` or `"shift"` binds that key alone; to spell a word that is also a key name, use individual character array entries. A literal `+` is an ordinary character key, never a sequence separator.

Keydown order defines the sequence. Ordinary keys are *chain* steps: they may overlap or be released between presses, and a sequence such as `"ab"` runs as its last key is released. Modifiers (`ctrl`/`mod`, `command`, `control`, `alt`/`option`, `shift`) are *held* steps: holding one enters a layer that lasts until it is released. A chord such as `['mod', 'c']` runs as `c` goes down, like an OS shortcut, and repeats while the modifier stays held (`⌘C ⌘V ⌘C` without letting go). Modifiers layer in order: `['mod', 'shift', 'z']` means hold `mod`, then Shift, then press z; releasing Shift returns to the `mod` layer. Releasing a modifier ends its layer and every layer inside it, so a modifier tapped and released no longer prefixes the next key. While a layer is held, unbound keys, scrolling and clicks pass through without ending it; a modifier pressed out of order (Shift before `mod`) or not in any binding keeps the layer's chords from matching, so ⇧⌘Z never runs ⌘Z. Sequences have no timeout.

Set `fire` to choose when `on_close` runs: `'press'` (entry), `'release'` (exit), or `'hold'` (an expiring binding with entry and exit effects through `on_pressed_down` / `on_pressed_up`, and no `on_close` from keys). Chords default to `'press'`, everything else to `'release'`. `HoldLayer` is the component for hold bindings: it renders its children with the held state, and static controls inside are bound under its keys. See [hold layers](docs/hold-layers.md).

```svelte
<HoldLayer keys="mod">
  {#snippet children(held)}
    <StaticButton keys="c" on_close={copy}>copy</StaticButton>          <!-- ⌘C / Ctrl+C -->
    <HoldLayer keys="shift">
      <StaticButton keys="z" on_close={redo}>redo</StaticButton>        <!-- ⌘⇧Z / Ctrl+⇧Z -->
    </HoldLayer>
    {#if held}<ShortcutSheet />{/if}                                     <!-- shown only while held -->
  {/snippet}
</HoldLayer>
```

On macOS, the system never reports the release of keys pressed while Command is held, so Keyflow releases them when the next key goes down or Command comes up. A virtual keyboard taps its modifiers, so a virtual modifier latches until the next binding instead of forming a layer. Repeated presses such as `"aab"` work; keyboard auto-repeat does not advance the sequence. Letter matching and displayed letters are always lowercase: `a` and `A` identify the same key. Displays concatenate their key symbols directly, such as `ab`, `⌘k`, or `⇧a`.

### Conflicts and automatic assignment

Static bindings must be unique and prefix-free within their InputFrame; different frames may reuse the same bindings. Hold bindings are the exception: a hold may prefix other bindings (`HoldLayer keys="mod"` and `['mod', 'c']`), and several holds may share keys, but nothing may share a node with an `on_close` binding. If `"a"` is bound, adding `"ab"` throws `RangeError`; adding `"a"` when `"ab"` exists also throws. The same applies to every key: `"esc"` conflicts with `['esc', 'a']`, and `"shift"` conflicts with `['shift', 'a']`. Siblings such as `"ab"` and `"ac"` are valid. OS aliases are resolved before checking conflicts. Rejected registrations leave existing bindings and reservations intact.

Every single-character key in a mounted static binding is reserved from its frame’s automatic alphabet. `"ab"` reserves `a` and `b`; `['ctrl', 'k']` reserves `k`. Reservations are shared: a key returns only after its last static binding changes or unmounts. `set_available_keys()` preserves mounted reservations.

`Button`, `Interactable`, `ButtonPositional`, and `InteractablePositional` keep their existing automatic assignment and priority behavior, using the remaining alphabet. As positional controls enter or leave view, their routes grow, shrink, or reorder while static bindings remain fixed. Static controls do not consume automatic token positions. Changes to automatic routes clear pending automatic input; a pending static sequence remains valid across automatic registration changes.

If reservations exhaust the automatic pool, automatic controls retain pointer activation and show no shortcut. A one-key effective pool supports one automatic control; multiple automatic controls need at least two available keys. Static bindings continue working independently.

### OS mapping and symbols

`ctrl`, `mod`, and `primary` map to Command on macOS and Control on Windows/Linux. `control` means literal Control; `command`, `cmd`, and `meta` mean literal Command/Meta. OS mapping changes a key's identity and label, so `['mod', 'c']` is ⌘C on macOS and Ctrl+C elsewhere. `option` and `opt` are aliases of `alt`. `input_platform` (a store) and `get_input_platform()` give the resolved platform for labels such as "hold ⌘".

| Binding | macOS label | Windows label |
| --- | --- | --- |
| `['ctrl', 'k']` | `⌘k` | `ctrlk` |
| `['control', 'k']` | `⌃k` | `ctrlk` |
| `['command', 'k']` | `⌘k` | `⊞k` |
| `['shift', 'k']` | `⇧k` | `⇧k` |
| `['alt', 'k']` | `⌥k` | `altk` |
| `'esc'` | `⎋` | `⎋` |
| `['esc', 'a']` | `⎋a` | `⎋a` |

Other defaults include `⇥` (tab), `⏎` (enter), `⌫` (backspace), `⌦` (delete), `␣` (space), and arrow symbols. `key_symbols`, `format_shortcut(keys, platform?)`, and `detect_shortcut_platform()` are exported for custom displays. `StaticButtonDisplay` and the bindable `StaticInteractable.myToken` support composing custom visualizers.

The browser detects the platform. Override it with `<Keyflow options={{ platform: 'mac' }}>` (`'mac'`, `'windows'`, `'linux'`, or `'auto'`). Registration and static labels initialize in the browser; `format_shortcut()` defaults to Windows during SSR. Keys use the lowercase `KeyboardEvent.key` value, so shifted punctuation and Option-produced characters follow the active layout. OS/browser input that never reaches the page cannot be captured. See [KeyboardEvent.key](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key).

### Lifecycle and performance

A mismatched key clears the pending chain and can start a new sequence; inside a held layer it clears only the chain within the layer. Window blur, hidden pages, composition input and typing in form fields clear pending input and end layers. Focus changes clear pending chains but keep layers whose keys are still held, and binding changes keep the part of the path that still exists, so layers can mount controls while held. Form fields and editable content keep normal typing behavior. Recognized static steps prevent browser defaults. The existing automatic Escape reset and handling of unregistered browser modifier shortcuts are preserved. Clicking a static control invokes its token only while its frame is active.

Static input uses trie transitions per event, linear only in the length of the held path. Each visualizer checks its cached path without searching other controls. Automatic routes and indices are rebuilt only when registration, ordering, or the effective alphabet changes. Automatic queries and each display take linear time in shortcut length; rendering across displays is linear in their combined shortcut lengths.

Run `pnpm demo` and visit `/static` for static sequences, OS previews and dynamic bindings, or `/mixed` to see static and visibility-based positional controls together.

## Layout components

`LineText`, `Indent`, and `Image` are public package exports. `LineText` limits text to 32 grid cells with quarter-cell side margins and registers the block for scroll-aware paging. `Indent` adds one grid cell of left padding. Both follow the current zoom setting.

```svelte
<script lang="ts">
  import { LineText, Indent, Image } from '@legitminh/keyflow';
</script>

<LineText>Introduction</LineText>
<Indent>
  <LineText>Indented content</LineText>
  <Image href="/images/project.jpg" alt="Project screenshot" maxWidth="100%" />
</Indent>
```

`Image` keeps the original defaults: automatic width and height, `maxWidth="75vw"`, `maxHeight="75vh"`, and `fit="contain"`. Use `width` and `height` (CSS lengths or pixel numbers), `maxWidth`, `maxHeight`, and `fit` to adapt the layout. Native image attributes such as `loading`, `srcset`, `sizes`, and `class` are forwarded. Supply `href` for the image source and `alt` for accessible text. Images register with `must_view` so lockstep paging avoids splitting them when possible.

### Hold to repeat and icons

`repeat` makes a button a continuous setter: it acts as the press begins and keeps acting while it is held, by key or pointer, and a tap still acts once. `Icon` draws common line icons (arrows, horizontal, vertical, rotate, chevrons, plus, minus, x, check, reset, refresh, clock, search, image, upload, trash, crop, layers, magnet, language, settings). See [hold to repeat](docs/interactions.md#hold-to-repeat) and `/repeat`.

```svelte
<Button repeat on_close={() => zoom(1.1)}><Icon name="plus" label="zoom in" /></Button>
```

### Exits

`ExitButton` leaves a pane, a dialog or a tool: it always shows ⎋, is bound to Escape and names what it does with `label`. `SubKeyframe` menus draw the same exit. See [exits](docs/interactions.md#exits).

```svelte
<ExitButton on_close={() => open = false} />
```

### Panes browser

`PanesBrowser` shows 2D panes, usually images, in justified rows like an image search: each pane is a button with only its picture and its keypath, rows fill the width and share a height, and every pane's width and height stay within 6–12 grid cells (`min`, `max`, in cells). Pictures crop to cover their pane; the last row is not stretched. `onchoose(pane)` runs when a pane is chosen, and `selected` marks one.

```svelte
<script lang="ts">
  import { PanesBrowser, type Pane } from '@legitminh/keyflow';
  const panes: Pane[] = [{ id: 'a', width: 1600, height: 900, label: 'harbor at dusk', src: '/a.jpg' }];
</script>

<PanesBrowser {panes} onchoose={(pane) => open(pane.id)} label="photos" />
```

`pane_rows(aspects, width, gap, min, max)` is the layout on its own, and `pane_size(width, height, max)` sizes one pane shown whole, keeping its aspect. See `/panes` in the demo.

### Tree editor

`TreeEditor` is the one pattern for hierarchies: files and folders, layers, window splits. A toolbar acts on the chosen node (the app's `tools`, what can be added and removed, then the built-in move tool); an outline below shows the tree from `view` down, `depth` levels deep: `1` drills down, `Infinity` shows everything, and `'auto'` (the default) shows the deepest level that fits 16 nodes (`budget`). With `reroot`, choosing a branch opens it, as in a file browser. The move tool replaces the toolbar with ⎋, move up, move down (`ordered`), move out and relocate, which asks for the new parent. A mouse can also drag a node's button: dropped inside a branch's button the node goes into that branch, and dropped on a button's border, or anywhere on a leaf, it goes into that button's parent; Escape cancels. Both arrive as `{ into }`. `can_drag(id)` says which nodes can be dragged, by default all of them wherever `move_tool` is on, and `data-tree-target="id"` makes any element in the editor (such as a way up) take dropped nodes. `onmove(id, move)` carries out a move; `tree_move` does it for a tree in memory. Adding and removing are always `+` and `-`: `add={[{ label: 'layer', run: addLayer }]}` shows **+ layer**, and `remove={{ label: 'layer', run: removeLayer }}` shows **- layer**; both take `disabled`.

```svelte
<script lang="ts">
  import { TreeEditor, tree_move, type TreeNode } from '@legitminh/keyflow';
  let root = $state<TreeNode>({ id: 'root', children: [{ id: 'a' }, { id: 'b', children: [{ id: 'c' }] }] });
  let selected = $state('root');
</script>

<TreeEditor {root} {selected} label="outline" onselect={(id) => selected = id} onmove={(id, move) => root = tree_move(root, id, move)} />
```

A partly loaded tree (a file system) passes `can_enter(id, target)` to decide where a node may go, binds `relocating` (and `relocating_name`) to its own relocation and ends it once the move is done, draws its own rows and way up with the `row` and `up` snippets, and keeps tools that help find a destination (search) beside move here with `find`. `relocate(id, label)` starts relocating from outside, for example several chosen nodes.

A node with `children` is a branch, `branch: true` marks one whose children are not loaded, and `folded` keeps one closed; the branches holding the chosen node are always open, and so is the chosen branch unless it is folded, so choosing a closed branch opens it. `tree_find`, `tree_path`, `tree_parent`, `tree_walk`, `tree_insert`, `tree_remove`, `tree_update`, `tree_wrap`, `tree_moves`, `tree_can_enter`, `tree_depth` and `tree_empty_branches` work on any such tree. See `/tree` in the demo.

## Keyboard paging and pointer scrolling

The document’s down/up controls stay available whenever content overflows, including with `lockstep: false`. Their shortcuts and pointer activation still animate between content boundaries. `lockstep` controls mouse-wheel and touch scrolling: true converts those gestures to pages; false keeps native scrolling. Both modes use the same smooth native scroll function and current position, including after wheel scrolling. The preference never disables keyboard paging.

Use `<Document scrollKeys={{ down: 'pagedown', up: 'pageup' }}>` to customize the paging shortcuts. Omitted directions keep automatic shortcuts. Use `<Document scrollKeys={false}>` to omit the controls, or mount `Camera` on its own for a scrollable region without default keys. When using `Camera` with a separate `ScrollIndicator`, pass the same configuration as its `keys` prop. Wheel/touch paging is owned by `Camera` and continues to follow the pointer preference even without an indicator.

`<Document direction="horizontal">` (or `Camera direction="horizontal"`) scrolls and pages sideways. The world grows as wide as its content and fills the viewport's height. The paging controls show → and ← (`scrollKeys.down` pages right, `up` pages left), and pages are whole grid cells of the viewport's width. `must_view` blocks are aligned to the left or right edge instead of the top or bottom. With `lockstep`, wheel and swipe gestures page left and right on whichever axis moved most. With native scrolling, a vertical wheel scrolls sideways unless the viewport can also scroll vertically. Shift+wheel, trackpads and the scrollbar work as usual. `scroll_to` positions and `x` (alongside `y`) are measured from the left. See `/horizontal` in the demo.

Every `Document` and `Camera` owns its own scroll tracker, a `ScrollCamera`, so a page can hold any number of viewports that scroll independently. Each pages by its own size, its paging controls and wheel gestures move only itself, and it only knows its own position. Pass `camera={create_camera()}` to share a tracker between a `Camera` and a separate `ScrollIndicator`, and pass that camera to `scroll_to(y, behavior, camera)`, `page_down(camera)` or `page_up(camera)`. Without one these functions act on the first viewport of the topmost input frame. The page's first viewport in the root frame uses the legacy `state_viewport`. Menus get their own camera, and while a menu is open, wheel and swipe gestures go only to the viewports in it. See `/viewports` in the demo.

By default a `must_view` block that the viewport's edge cuts off shows at 50% opacity, a hint of which block paging anchors next. During a smooth page turn its opacity follows the scroll, reaching full opacity as the block settles fully in view (at the viewport's start when paging forward, at its end when paging back). Otherwise it fades in 0.2 s. A block longer than the viewport, and every block of an offscreen viewport, is never dimmed. Set `must_view_dimming.opacity` to change the default (1 turns it off), or pass `use:must_view={{ partial_opacity }}` for one block. See `/horizontal` and `/mustview` in the demo.

`page_windows(camera)` cuts a viewport into its pages, `[{ start, end }]` along its axis in pixels from the start of its content. These are the pages that paging forward from the start visits: each is one page of that viewport's size, `must_view` blocks start a page instead of being cut, and the last page is not clamped back to the end. Use it to print or export a viewport page by page, for example from an offscreen `Document` sized to the paper. Give such a viewport `create_camera({ offscreen: true })`: its pages are then its own full size, not clipped to the window or covered by overlays.

`scroll_to(y, behavior = 'smooth')` scrolls to a clamped pixel position in either mode. Use `scroll_to(savedPosition, 'instant')` after updating a screen to restore its position. `state_viewport.y` always reflects the current visible position; consumers do not need to change camera transforms or native offsets themselves. Migrate integrations that assigned `state_viewport.y` or `y_pixels` directly to `scroll_to()`. `y_pixels` remains a readable position mirror for compatibility.

## Configure the flow

Pass initial options to `Keyflow`. They are read on mount; preferences the user has saved take precedence over initial theme, size, and scrolling defaults. The defaults themselves are not saved, so changing them later reaches everyone who has not made a choice.

```svelte
<Keyflow
  options={{
    storagePrefix: 'my-project:',
    minBox: 40,
    pinch: { min: 24, max: 96 },
    themeId: 0,
    lockstep: true,
    keypathVisible: 'auto',
    keys: ['a', 's', 'd', 'f'],
    themes: [
      {
        name: 'paper',
        name_to_color: {
          '--primary': '#222222',
          '--secondary': '#eeeeee',
          '--tertiary': '#777777',
          '--background': '#ffffff'
        }
      },
      {
        name: 'night',
        name_to_color: {
          '--primary': '#eeeeee',
          '--secondary': '#222222',
          '--tertiary': '#999999',
          '--background': '#111111'
        }
      }
    ]
  }}
>
  <!-- Document and content -->
</Keyflow>
```

### Shortcut key sets

`options.keys` sets the ordered pool of keys used to assign shortcuts automatically. Use an exported preset or a custom array:

```svelte
<script lang="ts">
  import { Keyflow, key_presets } from '@legitminh/keyflow';
</script>

<Keyflow options={{ keys: key_presets.letters }}>
  <!-- Document and content -->
</Keyflow>
```

| Preset | Keys, in assignment order | Count |
| --- | --- | --- |
| `key_presets.default` | `1234qwerasdfzxcv` | 16 |
| `key_presets.letters` | `abcdefghijklmnopqrstuvwxyz` | 26 |
| `key_presets.alphanumeric` | `abcdefghijklmnopqrstuvwxyz0123456789` | 36 |
| `key_presets.numeric` | `0123456789` | 10 |

Omitting `keys` uses the original 16-key default. The letters and alphanumeric presets use Latin letters A–Z; key matching is case-insensitive. The presets are read-only arrays.

For custom keys, pass an array such as `keys: ['a', 's', 'd', 'f']`. Supply at least two unique single-character keys; values are normalized to lowercase, and invalid configurations throw `RangeError`. Array order controls key assignment. When there are more registered controls than keys, Keyflow assigns longer sequences automatically.

Options are read on mount. To change the key set while running, use the existing public setter:

```ts
import { key_presets, set_available_keys } from '@legitminh/keyflow';

set_available_keys(key_presets.numeric);
// Or use a custom ordered pool:
set_available_keys(['j', 'k', 'l', ';']);
```

Changing the pool clears partial keyboard input and recalculates all displayed shortcuts.

### Theme and layout settings

The original site's `dark` and `light` toggle labels describe the ink color and are preserved; supply named themes to change them. `ThemeToggle` cycles all configured palettes, then `system`. System mode follows the operating system's light or dark appearance immediately and when it changes, and keeps the `system` preference across reloads. Set `themeId: 'system'` in the initial options or call `set_theme_id('system')` to select it. Existing numeric IDs and the default initial theme (`0`) are unchanged.

For custom palettes, add `colorScheme: 'light'` or `colorScheme: 'dark'` to each `Theme` to choose which palettes system mode uses and style native browser controls accordingly. Without these fields, system mode uses the first palette for light appearance and the second for dark (or the first when only one exists). `get_current_theme()` returns the resolved palette; `state_theme.theme_id` retains `'system'` while following the OS. Grid size is measured in pixels. Without `minBox` it starts at three times the reader's root font size (`3rem`, 48 pixels at the usual 16), so it follows the browser's font size setting. Theme, grid size, scrolling mode and keypath visibility persist in `localStorage` under the configured `storagePrefix`, so they survive closing the browser or an installed PWA; values saved in `sessionStorage` by earlier versions are migrated on first read. Storage failures fall back to in-memory preferences.

Use the exported reactive state for settings controls:

```ts
import { min_box, lockstep_scrolling, keypath_visibility, set_theme_id } from '@legitminh/keyflow';
min_box.set(48);
lockstep_scrolling.set(false);
keypath_visibility.set(false);
set_theme_id(0);
set_theme_id('system');
```

Import the stylesheet once at the root. Choose fonts with the `fonts` option; `--font-mono` is the font for code. Set theme colors through `themes` so switching themes retains your palette. `LineText` and `Indent` follow `--min-box`. Attach `use:must_view` to blocks paging should avoid splitting; blocks taller than a page can still be paged through.

Switching pointer modes preserves the visible native scroll position, including during an animation. `Camera` observes viewport and content size changes and handles initial hashes and `hashchange`. Host routers should call `scroll_to_hash()` after their DOM update. For SvelteKit, put this in the root layout:

```ts
import { afterNavigate } from '$app/navigation';
import { tick } from 'svelte';
import { scroll_to_hash } from '@legitminh/keyflow';
afterNavigate(async () => {
  await tick();
  scroll_to_hash();
});
```

## Validate and release locally

```sh
pnpm check
pnpm build
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
```

Browser tests cover flick directions/cancellation/real touch dragging, half-screen docking, frame masking/restoration, virtual keyboard layouts and mouse/touch activation, custom key adapters, shortcut activation, form input, saved preferences, keypath visibility, paging, anchor navigation, and native scrolling. To use an existing Chrome installation, set `CHROME_PATH` when running `pnpm test:browser`.

For a published release, commit completed features and run `pnpm release` (patch) or `pnpm release minor`. The script validates, bumps, packs, pushes, waits for CI, publishes and verifies the GitHub Release. `--dry-run` previews the plan and `--resume` retries an interrupted release commit without bumping again. See [PUBLISH.md](PUBLISH.md) for options and prerequisites.

For manual publication, follow the version/build/archive steps in PUBLISH.md. Keep content, routing, media, and site-specific effects in the consuming project. Package source lives in `src/lib`; `dist` and declarations are generated by `@sveltejs/package`.
