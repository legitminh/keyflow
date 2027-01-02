---
name: keyflow-ui-design
description: UI design guidelines for keyboard-first websites built with Keyflow (@legitminh/keyflow, Svelte 5). Use when designing, building, reviewing or testing any Keyflow page or app: keypath (shortcut label) defaults per device, which button component to use, modifier shortcuts (⌘/Ctrl chords, hold layers, entry/exit/hold effects, shortcut sheets shown while a modifier is held), menus and submenus as stacked pages, list design styles (array editor with toolbar, array selection, array searchable selection, panes browser for images), formatted fields with units, hold-to-repeat continuous setters and icons, page width, Back/return paths, persistent theme, box-size and language settings, multilingual text, and verifying that a site is fully keyboard navigable.
---

# Keyflow UI design

Keyflow is a keyboard-first, grid-based interaction system for Svelte 5. Every control gets a shortcut (a *keypath*), every screen state is an *input frame*, and only the top frame of the stack responds to input. These rules are the baseline for every Keyflow app. An app that breaks one is not finished.

Source of truth: https://github.com/legitminh/keyflow (README, `docs/`). If an API below disagrees with the installed version, read that version's README and follow it.

## Setup

Mount one `Keyflow` root and one `Document` per page, and import the stylesheet once.

```svelte
<script lang="ts">
  import { Keyflow, Document } from '@legitminh/keyflow';
  import '@legitminh/keyflow/styles.css';
</script>

<Keyflow options={{
  storagePrefix: 'my-app:',   // namespace for saved preferences
  keypathVisible: 'auto',     // shown on computers, hidden on touch devices
  themeId: 'system',          // first-run theme; user choice overrides it
  minBox: 40,                 // first-run box size in px (omit it for 3 × the reader's root font size); user choice overrides it
  lockstep: true              // wheel/touch scroll pages; false keeps native scrolling
}}>
  <Document><!-- page content --></Document>
</Keyflow>
```

Options are read on mount. Saved user preferences always take precedence over them.

**Font**: text and keypaths use Noto Sans, bundled with Keyflow (0.44.0 or later). Do not bundle it again, and do not set `fonts`, `--keyflow-text-font` or `--keyflow-keypath-font` unless the app wants another look on purpose, as chaos.gallery does with Playpen Sans; say so in a comment beside the option. Use `var(--font-mono)` (Noto Sans Mono) only for code and for text that must line up by character.

## 1. Keypaths: on for keyboards, off for touch

Keypaths are the shortcut labels drawn in front of buttons. The default depends on the device:

| Device | Default | Why |
| --- | --- | --- |
| Computer (mouse/trackpad + keyboard) | **shown** | these users navigate by keyboard |
| iPad, iPhone, Android, other touch-first devices | **hidden** | labels are noise without a keyboard |

Always pass `keypathVisible: 'auto'`. It uses the `(hover: hover) and (pointer: fine)` media query (also exposed as `detect_keypath_visible()`). Do not hard-code `true` or `false` unless the app only ever runs on one kind of device.

How it behaves:

- Hiding keypaths removes only the labels. Shortcut colors, press highlights and flood effects stay, and typed shortcuts keep working.
- The automatic default is **not** saved, so it re-evaluates on each device until the user chooses.
- Once the user toggles, their choice is saved in `localStorage` (`<storagePrefix>keypath_visible`) and wins on every later load.
- The setting must be on the settings screen so a computer user can hide keypaths and an iPad user with a hardware keyboard can show them.

```svelte
<KeypathToggle />
<!-- or custom labels -->
<KeypathToggle shown_label="hide shortcuts" hidden_label="show shortcuts" />
```

Custom control:

```ts
import { keypath_visibility } from '@legitminh/keyflow';
keypath_visibility.visible;     // current state
keypath_visibility.set(false);
keypath_visibility.toggle();
```

Optional configuration:

- `options.keys` picks the key pool used for automatic shortcuts: `key_presets.default` (`1234qwerasdfzxcv`, the default), `.letters`, `.alphanumeric`, `.numeric`, or a custom array of at least two unique single characters. Change it at runtime with `set_available_keys()`.
- `options.platform` (`'mac' | 'windows' | 'linux' | 'auto'`) overrides OS detection for `ctrl`/`⌘` labels.

## 2. Default button: `Button`

Use **`Button`** (no `priority` prop) as the default for every action. Its shortcut stays registered while it is offscreen, so **scrolling does not change any keypath**. Users can learn a shortcut and rely on it.

| Need | Use |
| --- | --- |
| Any normal action (default) | `Button` |
| Custom clickable content, no label drawn | `Interactable` |
| Fixed order regardless of page position | `Button priority={n}` (lower first) |
| A shortcut that must never change (search, save, global nav) | `StaticButton keys={['mod','k']}` |
| Leaving a pane, a dialog or a tool | `ExitButton` (section 4) |
| A modifier shortcut (copy, undo, redo) | `StaticButton` inside a `HoldLayer keys="mod"` (section 2a) |
| Something active only while keys are held (pan, peek, quick look) | `HoldLayer` or `StaticInteractable fire="hold"` |
| Shortcut label only on hover/focus (dense toolbars, desktop only) | `HoverButton` |
| Links | `Link` |

Avoid `ButtonPositional`, `InteractablePositional` and `HoverButtonPositional` unless there is a specific reason. They register only while visible, so their keypaths change as the user scrolls. Use them only where the page has more controls than the key pool can label with short routes, such as a very long list. Even then, a menu page (section 3) is usually the better design.

Rules:

- `Button` keeps its shortcut across scrolling. It can still change when controls are added, removed or reordered, so keep page structure stable.
- Static shortcuts must be prefix-free within a frame (`"a"` and `"ab"` in the same frame throws `RangeError`). Static keys are reserved from the automatic pool.
- Give `HoverButton` content a descriptive label. The keypath is not part of the accessible name. Do not rely on hover buttons on touch screens.
- Use `on_close` for the action. `on_pressed_down` / `on_pressed_up` / `on_cursor_enter` / `on_cursor_exit` are for previews and timing only.

```svelte
<Button on_close={save}>save</Button>
<StaticButton keys={['mod', 'k']} on_close={openSearch}>search</StaticButton>
```

### Continuous setters: hold to repeat

A control that steps a continuous value (resize, move an edge, nudge, zoom, volume) is a `Button` with `repeat`, so the person can tap for one step or hold for many, by key or by pointer:

```svelte
<Button repeat on_close={() => resize(1 / 1.1)}><Icon name="minus" label="smaller" /></Button>
<Button repeat on_close={() => resize(1.1)}><Icon name="plus" label="larger" /></Button>
```

- **A hold accelerates** when the value can be far away (turning, scaling, moving, zooming): `repeat={{ accelerate: true }}`. A tap is one fixed step. If the value is continuous, give `step` too, so a hold is smooth; if it snaps, leave it out, so a hold still takes whole steps.
- **An angle loops**: past 360° it goes on from 0°, for buttons and for its slider (`loop`), so a person can turn forever.
- Keep each step small (a few percent, a few pixels): holding is how a person goes far.
- Offer a reset next to the steppers, so a long hold is easy to undo.
- An edge that runs into its opposite edge may wrap back to its start, so a held stepper never gets stuck.
- Never use `repeat` for actions that create, delete, send or navigate.
- Use `Icon` for arrows, plus/minus and other common symbols instead of drawing your own, and give an icon-only control a `label`.

## 2a. Modifier shortcuts and hold layers

Needs Keyflow 0.28.0 or later. Earlier versions ran chords on full release and had no `HoldLayer`.

Write modifier shortcuts with **`mod`** (also `ctrl`/`primary`): ⌘ on macOS, Control on Windows and Linux, so ⌘C and Ctrl+C are the same binding. Use literal `command`, `control`, `alt`/`option` only when the key must differ from the OS convention. Never write "Ctrl" or "⌘" into labels by hand; use `format_shortcut(keys, $input_platform)`.

A binding has one of four effects. Pick it on purpose:

| Effect | Runs | Bind with | Use for |
| --- | --- | --- | --- |
| entry | as the last key goes down | `fire="press"` (chord default) | modifier chords: copy, save, undo |
| exit | as the last key comes up | `fire="release"` (sequence default) | plain sequences, actions that show a pending state first |
| chain | never; only advances the sequence | keys before the last | `"gg"`, `['esc', 'x']` |
| expiring | from entry until a key is released | `fire="hold"` / `HoldLayer` | modifier layers, peek, pan while held |

Holding a modifier enters a layer. Inside it chords repeat without letting go (⌘C ⌘V), further modifiers nest in order (`mod` then `shift` then `z`), and unbound keys, scrolling and clicks pass through. Releasing the modifier expires the layer. Group each modifier's shortcuts in a `HoldLayer` so the bindings and their discovery live together:

```svelte
<HoldLayer keys="mod">
  {#snippet children(held)}
    {#if held}
      <section aria-label="shortcuts">             <!-- the shortcut sheet: shown only while held -->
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

Rules:

- **Every modifier shortcut is discoverable.** Holding its first modifier (⌘/Ctrl, ⌥, ⇧ when it leads) shows a sheet listing every chord in that layer with its keypath, and releasing hides it. A shortcut a user can only find in documentation is not done.
- Keep the sheet near where the eye already is (an overlay at the top of the viewport or beside the focused area), not at the end of a long page. It must not move or resize the page underneath.
- Do not write a hint such as `hold ⌘ for shortcuts`. Holding the modifier is what people try, and the sheet answers.
- Mount the chords themselves outside `{#if held}` when users will press them fast from memory; put only the sheet inside. Mounting inside is fine for rarely used chords.
- Do not bind chords the browser or OS keeps (⌘Q, ⌘W, ⌘T, ⌘N, Ctrl+Tab). They never reach the page.
- Order matters: `['mod', 'shift', 'z']` is ⌘ then ⇧. Bind the order people press (⌘ first). An unbound or out-of-order modifier blocks a layer's chords, so ⇧⌘Z never runs ⌘Z.
- Use `on_pressed_down` / `on_pressed_up` for expiring effects; check `event.cancelled` for a layer ended by blur or a frame change.

## 3. Menus are pages

A menu is not a small popover. By default a menu:

1. **Fills the horizontal space up to the page width**: it spans the viewport up to `--keyflow-page-width` (default `40rem`), then centers; it wraps long labels and never scrolls horizontally.
2. **Scrolls vertically** on its own, with its own paging keys and scroll position, independent of the page behind it.
3. **Acts as a new page**: it covers the page, masks the page's shortcuts and clicks, and shows the menu's label as its title.
4. **Works the same at every depth**: a submenu is another page stacked on top, with no limit on depth.
5. **Always has a way back** (section 4): the first control is a compact ⎋ exit; a page that scrolls, and only one that scrolls, repeats it after the content.

Use `SubKeyframe`. From Keyflow 0.17.0 it opens as an overlay page by default (`presentation="overlay"`). On 0.16.x and earlier the default was `inline`, so pass `presentation="overlay"` explicitly there. Nested `items` inherit the presentation, so submenus open as pages too.

```svelte
<SubKeyframe label="settings" items={[
  { label: 'theme', items: themeItems },          // submenu → another page
  { label: 'language', items: languageItems },    // submenu → another page
  { label: 'export', items: [
    { label: 'pdf', on_select: exportPdf },
    { label: 'text', on_select: exportText }
  ] }
]} />
```

Only pass `presentation="inline"` for a menu of a few items that fits beside its trigger and has no submenus. Inline menus leave the rest of the row unused and close on outside clicks; overlay menus block the page until Back, Escape or a choice.

Configuration:

| Prop | Use |
| --- | --- |
| `label` | page title and accessible name; write it in lowercase |
| `items` | list of `{ label, on_select }` or `{ label, items }` (submenu) |
| `enterTrigger` | omit for automatic shortcut, fixed `Shortcut`, or `null` to disable |
| `exitTrigger` | defaults to `'escape'`; keep it |
| `backLabel` | the exit's accessible name and tooltip, `back` by default; it always shows ⎋ |
| `closeOnSelect` | default `true`; set `false` for multi-pick menus |
| `children(menu)` | custom controls inside the page (`menu.exit()`, `menu.select(item)`) |
| `bind:open`, `bind:this` | programmatic `enter()` / `exit()` / `toggle()` |

### Page width

Text screens (pages, menus, settings, lobbies, dialogs that read like pages) fill the viewport width up to one page width and center beyond it. Set the width once for the app through `--keyflow-page-width` and size your own page columns from the same variable, so menus and pages line up:

```css
:root { --keyflow-page-width: calc(var(--min-box) * 30); }
.page { width: 100%; max-width: var(--keyflow-page-width); margin: 0 auto; }
```

Non-text screens (drawing canvases, maps, games, video) take the full viewport instead. Do not cap text screens at a narrower card width, and do not stretch text past the page width on wide monitors.

For full-screen states that are not lists (dialogs, editors, pickers), use the same model by hand: one `InputFrame` per state, `input_frame_manager.push(frame)` to open, and `pop()` to return. Stack order is independent of DOM nesting.

```svelte
<Button on_close={() => input_frame_manager.push(editorFrame)}>edit</Button>
<InputFrame frame={editorFrame}>
  <ExitButton on_close={() => input_frame_manager.pop()} />
  ...
</InputFrame>
```

If a fixed or sticky element (a virtual keyboard dock, a nav bar) overlays content, Keyflow detects it. Mark absolutely positioned overlays with `use:scroll_obstruction` so menus and paging stay clear of them.

### List design styles

Four styles cover lists. Pick by what the user does with the list:

| The user... | Style |
| --- | --- |
| edits a list: adds, changes, removes entries | array editor with toolbar |
| picks one of a known set that fits a few screens | array selection |
| picks one of many, or by kind | array searchable selection |
| edits or browses a hierarchy: folders, layers, window splits, outlines | tree editor |

They nest: the editor's insert and edit tools open an array selection (or a searchable one) to choose the entry.

### Array editor with toolbar

A list the user edits is shown as plain content until they pick a tool. A toolbar above the list holds the tools, and the list becomes interactive for the chosen tool only:

1. **Toolbar** (`role="toolbar"`, labelled after the list): one toggling `Button` per tool, `insert`, `edit`, `remove`, with the active one marked `✓` in its text and `aria-pressed`. List-wide actions (reset, clear, import) go in the same toolbar as plain buttons.
2. **One tool at a time.** Picking a tool turns the others off; picking it again, or Escape, turns it off. The tool stays on after each use, so several entries can be removed or changed in a row.
3. **No tool: visuals only.** Entries are text with their position number and no keypaths, so a long list costs no shortcuts and nothing changes by accident.
4. **insert**: a `+` button appears in each gap, before the first entry, between entries and after the last. Choosing one opens the selection for the new entry and inserts it there.
5. **edit**: every entry becomes a button that opens the selection with the current choice marked `✓`; choosing replaces the entry.
6. **remove**: every entry becomes a button that removes it at once (say `remove <entry>` in its accessible name).
7. **Show what the tool does** in one line under the toolbar while a tool is on (`choose a gap to insert a role`), and the count and limit (`12 of 40`). Hide insert at the limit.
8. **Read-only viewers** (not the owner, not the host) see the list without the toolbar.

Help (`?`) for entries belongs in the selection and in a summary of what is in effect, not on every editable row.

```svelte
<script lang="ts">
  import { Button } from '@legitminh/keyflow';
  type Tool = 'insert' | 'edit' | 'remove';
  let { list, set, pick }: { list: string[]; set: (next: string[]) => void; pick: (current: string | undefined, done: (item: string) => void) => void } = $props();
  let tool = $state<Tool>();
  const toggle = (next: Tool) => tool = tool === next ? undefined : next;
</script>

<div role="toolbar" aria-label="list tools">
  {#each ['insert', 'edit', 'remove'] as const as name}
    <Button on_close={() => toggle(name)}>{name}{tool === name ? ' ✓' : ''}</Button>
  {/each}
</div>
<ol>
  {#each list as item, i}
    {#if tool === 'insert'}<li><Button on_close={() => pick(undefined, (next) => set(list.toSpliced(i, 0, next)))}>+</Button></li>{/if}
    <li>
      {#if tool === 'edit'}<Button on_close={() => pick(item, (next) => set(list.with(i, next)))}>{item}</Button>
      {:else if tool === 'remove'}<Button on_close={() => set(list.toSpliced(i, 1))}>{item}</Button>
      {:else}{item}{/if}
    </li>
  {/each}
  {#if tool === 'insert'}<li><Button on_close={() => pick(undefined, (next) => set([...list, next]))}>+</Button></li>{/if}
</ol>
```

Bind Escape to turn the tool off (a `StaticButton keys="esc"` mounted only while a tool is on, or the screen's own exit when the editor is its own page).

### Array selection

Choosing one entry from a known set that fits a few screens (an inventory of roles, brushes, colors): a menu page (`SubKeyframe` `children`) with a vertical, scrollable list, one row per option:

1. **`?` first**: a round help button on the left of each row opens what the option does, as another page on top. It keeps its keypath like any button.
2. **Then the choice**: a `Button` with the option's icon and name, and the current choice marked `✓`. Choosing it applies and closes the page (`menu.exit()`).
3. One short muted line under the name may tell similar options apart (team, cost). Keep the collection's own order.

When the set outgrows a few screens or has kinds worth filtering, use array searchable selection instead.

### Array searchable selection

When the user picks one thing out of many (songs, tutorials, articles, projects) and the list outgrows a screen, use this pattern in place of nested menus. Every item stays one search away, and the same screen works for browsing. It is either the page itself (a home page that is a collection of guides) or the `children` of a `SubKeyframe` (a song picker).

From top to bottom:

1. **Search box**: one `TextBox` with `rows={1}`, `wrap="off"` and the fixed `enterTrigger="/"`. The screen opens with its shortcuts live, not inside the box. Typing filters at once; Escape stops typing and keeps the query.
2. **Enter opens the first match** and leaves the box. With an empty query Enter only leaves the box.
3. **Tags**: a `role="group"` row of `Button`s that toggle. Mark the ones that are on with `✓` in the text, not by color alone. An item must carry every chosen tag.
4. **Count** in a live region (`role="status"`): `12 of 80 songs`.
5. **Results**: a `<ul>` with one `Button` per item: title first, then one short line that tells similar items apart. Mark the current item with `✓`.
6. **Empty state**: one line that says nothing matched and what to try.

```svelte
<script lang="ts">
  import { Button, TextBox, type TextBoxController } from '@legitminh/keyflow';
  import { items, search, TAGS, type Tag } from './collection';
  let { open }: { open: (id: string) => void } = $props();
  let query = $state('');
  let tags = $state(new Set<Tag>());
  let box = $state<TextBoxController>();
  const results = $derived(search(query, tags));

  function toggle(tag: Tag) {
    const next = new Set(tags);
    if (!next.delete(tag)) next.add(tag);
    tags = next;
  }
  // Enter opens the first match instead of adding a line.
  $effect(() => {
    if (!query.includes('\n')) return;
    query = query.replace(/\n/g, '');
    const first = query.trim() ? results[0] : undefined;
    void box?.exit().then(() => { if (first) open(first.id); });
  });
</script>

<TextBox bind:this={box} bind:value={query} label="search guides" placeholder="search guides"
  rows={1} wrap="off" enterTrigger="/" />
<div role="group" aria-label="tags">
  {#each TAGS as tag}<Button on_close={() => toggle(tag)}>{tags.has(tag) ? '✓ ' : ''}{tag}</Button>{/each}
</div>
<p role="status">{results.length} of {items.length} guides</p>
{#if results.length}
  <ul>
    {#each results as item (item.id)}
      <li><Button on_close={() => open(item.id)}>{item.title} <small>{item.summary}</small></Button></li>
    {/each}
  </ul>
{:else}<p>nothing matches. try fewer words or tags.</p>{/if}
```

Matching:

- **Fold both sides**: `text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()`, plus letters that do not decompose (`đ` → `d`). `truyen kieu` must find `Truyện Kiều`.
- **Every word of the query must match**, in any order, from the start of a word. Scripts without spaces, such as Chinese, match anywhere.
- **Best match first**: title, then key words and examples, then body text. Keep the collection's own order within a rank and for an empty query.
- **Index every language the app has**, not just the current one.
- **Search inside long items**: when items have sections, a query also returns the section, labelled with the item it belongs to, and opens at that section. Without a query, list only whole items.

Result keypaths change as the list is filtered; the fixed `/` and Enter are the stable route. In a `SubKeyframe`, pass `disabled={!menu.active}` to the buttons and call `menu.exit()` after choosing.

Each result may carry a `?` on its left, as in array selection, when items need explaining before they are chosen. Tags can overlap: a game may be both `drawing` and `guessing`.

Examples: chaos.gallery's game type menu, nha.code's song menu (`src/lib/sheet/SongMenu.svelte`, a `SubKeyframe`) and the siêw việt home page (`src/lib/sv/IntroPage.svelte` in sieuviet.site, a page).

### Panes browser

When the items are pictures (image search results, photos, thumbnails, layouts), show them as 2D panes with `PanesBrowser`, like an image search, instead of rows of titles:

1. **Only the picture and its keypath.** No captions, titles or credits on the pane; the pane's `label` is its accessible name. Put details on the page that choosing opens.
2. **Justified rows.** Panes keep their order and fill each row; each row shares one height. Every pane's width and height stay between 6 and 12 grid cells (`min`, `max`); pictures crop to cover their pane. The last row is not stretched.
3. **Choosing a pane** calls `onchoose(pane)`. Mark the current one with `selected`.
4. Panes are positional buttons: only fully visible panes have keypaths, so scrolling brings new ones into reach.
5. Above the browser, use the search box and tags from array searchable selection when the set is searchable.

```svelte
<script lang="ts">
  import { PanesBrowser, type Pane } from '@legitminh/keyflow';
  let { results, choose }: { results: Pane[]; choose: (pane: Pane) => void } = $props();
</script>

<PanesBrowser panes={results} onchoose={choose} label="image results" />
```

A pane is `{ id, width, height, label, src? }`; only `width / height` matters for layout. Pass a `pane` snippet to draw something other than an image. For one picture shown whole (a floating reference, a preview), `pane_size(width, height, 12 * min_box.value)` keeps its aspect with the longer side at 12 cells.

### Tree editor

Every hierarchy uses one pattern, `TreeEditor`, so files and folders, layers and window splits are browsed, chosen and moved the same way. Do not build another layer list, folder browser or outline.

1. **Toolbar on the chosen node.** A `role="toolbar"` stream acts on the chosen node: the app's own tools first (`tools` snippet: settings, search), then what can be added and removed, then **move**. Adding is always **+** and removing **-**, followed by the kind of node (`+ layer`, `- layer`), never the words add, delete or remove: pass `add` and `remove`, and the tree editor writes the signs. Choosing a node is the only way to aim the tools.
2. **Outline below**, from `view` down. Every node is a button that chooses it, marked `✓`; a branch whose children are hidden ends in `▸`. Above the outline's top, a button with ↑ goes to its parent.
3. **Depth**: `depth={1}` is drill-down, a larger number or `Infinity` an outline. The default, `'auto'`, shows the deepest level that keeps the outline within 16 nodes (`budget`), and never less than one. Folded branches (`folded`) and branches whose children are not loaded (`branch: true`) stay closed. The branches holding the chosen node always open, and so does the chosen branch unless it is folded, so choosing a closed branch opens it and every node is reachable.
4. **Re-rooting** (`reroot`): in a large tree (a file system), choosing a branch opens it, and the app moves `view` there. In a small tree (layers, splits) the outline stays at the root and choosing only selects.
5. **Move is a tool in hand**: it replaces the toolbar with ⎋, then **move up** and **move down** among siblings (only where siblings have an order the person sets, `ordered`), **move out** to the parent's level, and **relocate…**. Relocate asks where the node goes: choose the new parent branch in the outline, or, in a re-rooting tree, open it and choose **move here**. Tools that help find the place, such as search, stay beside move here (`find`). ⎋ steps back one level: relocate, then move. A mouse can also drag a node's button: inside a branch's button it goes into that branch, on a button's border (or a leaf) into that button's parent. It is a shortcut for relocate, never the only way to move; limit it with `can_drag`.
6. **A tool in hand owns Escape.** A pane around the tree gives up its own Escape while `moving` is true (`exitTrigger={moving ? null : 'escape'}` on a `SubKeyframe`). The tree editor turns `moving` on before it draws its ⎋ and off after removing it, so the two never hold Escape at once.
7. **Branches are never made empty.** Add a branch by wrapping the chosen node (`tree_wrap`), not as an empty child. When removing can empty a branch, check `tree_empty_branches` before the person leaves, and say which branch needs something.
8. **The app carries out moves.** `onmove(id, move)` receives `'up' | 'down' | 'out' | { into }`; `tree_move` does it for a tree in memory, and an app with storage (a file system) does it there.

Pass a `row` snippet to draw rows with more than a name (icons, a status, drop targets); it receives the row's `depth`, `selected`, `collapsed`, `target` and `choose`.

```svelte
<TreeEditor {root} {selected} label="layers" name={(node) => node.name} bind:moving
  onselect={(id) => selected = id} onmove={(id, move) => root = tree_move(root, id, move)}
  add={[{ label: 'layer', run: addLayer }, { label: 'folder', run: () => root = tree_wrap(root, selected, newFolder()) }]}
  remove={{ label: 'layer', run: removeLayer, disabled: selected === root.id }} />
```

## 4. There is always a way back

Every screen except the root must offer a return path by both keyboard and pointer:

- **Escape** returns exactly one level. `SubKeyframe` does this by default; do not set `exitTrigger={null}` unless another key does the same.
- A visible **exit** as the first control at the top, and its symbol is **always ⎋**: menus, side panes, dialogs, options of a tool, a tool in hand. Never write `back`, `done`, `close` or `exit` on it, and never draw an x. What it does (`back`, `finish the transform`) is its `label`, for assistive technology and the tooltip. It is content-width, not a full-width menu row. `SubKeyframe` does this automatically. Hand-built `InputFrame` screens must follow the same layout with an `ExitButton` that calls `input_frame_manager.pop()`.
- The exits follow one rule for **every sub pane** (any pane reached from another: a menu, a tool's options, a side pane), inline or full page:
  1. The exit on top is always there.
  2. A pane grows with its content up to the most height it may take. Only when the content needs more does the pane scroll.
  3. If and only if it scrolls, a second exit follows the content, so nobody has to scroll back up to leave. The room this exit and the paging keys take is fine.
- **Decide "it scrolls" without what it adds.** Compare the content without the second exit to the height the pane may take, not to what is left beside the exit and paging keys, and not with `scrollHeight` (which also counts painted overflow such as focus rings and open drop-downs). A decision that measures its own result undoes itself, and the pane flickers. `SubKeyframe` does this right; for a hand-built pane use `pane_scrolls(panel, world, repeated)` (Keyflow 0.33.0 or later), and never write another measurement.
- Returning restores the previous screen's scroll position and focuses the control that opened the screen.
- Closing a parent closes all its descendants, so the stack never holds orphaned screens.
- Real page navigation uses `Link` and the browser's history. Use `scroll_to_hash()` after router updates.

## 4a. Editors

- **Undo and redo** are ⌘Z and ⌘⇧Z (`mod`), and nothing else: no ⌘Y, no keypath of their own. In the toolbar they are icons for the pointer only, `<Interactable registered={false}>`, and the ⌘ sheet lists them.
- **A tool with actions of its own replaces the toolbar with them** while it is in hand, so its keys can be fixed and short. The first control is the exit ⎋, which ends the tool and keeps the result; then `reset`; then the actions.
- **Transform** has the same actions and keys in every editor (`TransformTools` in `visual.editor/keyflow`): turn left `h` and right `l` with a looping slider, larger `k` `i` `o` and smaller `j` `u` `y` for all, horizontal ↔ and vertical ↕, move `w` `a` `s` `d`. All of them accelerate while held. Horizontal and vertical are the selection's own directions, from before it was turned. With nothing lassoed it takes the whole layer.
- **Snapping** is on or off by a tap of ⌘ / Ctrl alone, and holding it gives the opposite meanwhile. On: turning stops at 45°, moving and scaling end on whole grid squares or pixels, measured by the upright box around the selection. Off: all of it is smooth.

## 5. Settings persist

Theme, box size, keypath display, scrolling mode and interface language must survive reloads, closing the tab, and reopening the app or installed PWA. Keyflow saves them in `localStorage` under `storagePrefix` (`<prefix>theme_id`, `<prefix>min_box`, `<prefix>keypath_visible`, `<prefix>lockstep_scrolling`, `<prefix>language`). Do not persist them yourself, do not reset them on load, and do not pass options that overwrite them after mount.

Every app needs a settings screen (a page or overlay menu) with these controls together:

| Setting | Choices | Control | API |
| --- | --- | --- | --- |
| Theme | each palette, plus `system` | one `Button` per theme, or `ThemeToggle` | `themes`, `state_theme.theme_id`, `set_theme_id(id)` |
| Keypaths | shown / hidden | `KeypathToggle` or two `Button`s | `keypath_visibility` |
| Language | english, 简体中文, 繁體中文, tiếng việt · quốc ngữ, tiếng việt · siêw việt | `LanguageMenu` (ê/中 icon) | `language`, `say`, `localized` |
| Box size | smaller / larger | two `Button`s: × 0.75 and × 1.25 | `min_box.value`, `min_box.set(px)` |

```svelte
<script lang="ts">
  import { Button, keypath_visibility, min_box, set_theme_id, state_theme, themes } from '@legitminh/keyflow';
  const DEFAULT_BOX = 40;
  const scale = (factor: number) =>
    min_box.set(Math.min(192, Math.max(12, Math.round(min_box.value * factor))));
</script>

{#each [...themes.map((_, i) => i), 'system'] as id}
  <Button on_close={() => set_theme_id(id)}>
    {id === 'system' ? 'system' : themes[id].name}{state_theme.theme_id === id ? ' ✓' : ''}
  </Button>
{/each}
<Button on_close={() => keypath_visibility.set(true)}>shown</Button>
<Button on_close={() => keypath_visibility.set(false)}>hidden</Button>
<Button on_close={() => scale(0.75)}>× 0.75</Button> {min_box.value} px
<Button on_close={() => scale(1.25)}>× 1.25</Button>
<Button on_close={() => min_box.set(DEFAULT_BOX)}>reset size</Button>
```

Rules:

- Offer `system` and mark the current choice.
- Scale box size by multiplying, never by a text field. Show the value, round to whole pixels, clamp to a range the layout supports, and offer a reset.
- Size everything from `--min-box` (`LineText`, `Indent` and Keyflow controls already do) so box size scales the whole interface.
- Set colors through `themes` (`--primary`, `--secondary`, `--tertiary`, `--background`) with `colorScheme: 'light' | 'dark'` on each, not in your own CSS, so switching themes keeps working.
- App-specific preferences (such as language) go on the same screen but in the app's own storage, persisted the same way.

## 6. Other baseline rules

- **Lowercase interface text**: labels, buttons, headings, menu items, messages. Keep case only for data (file names, flags, user input).
- **No hidden mouse-only actions**: every action is a Keyflow control, so it has a keypath and works from the keyboard and from touch.
- **Text entry** uses `TextBox`, `LineTextBox`, `NumberBox` or `FormattedBox`. Entry has a shortcut; Escape (and Shift+Enter for multi-line) exits back to the page frame. Clicking or tapping outside finishes editing too; leave that on. While a field is edited, other controls hide their keypaths' text, keep their size and color, and still work by mouse and touch. Keyflow does this itself; do not restyle, dim or unmount controls while a field is edited. A number or name that a slider changes gets `resizePause`, so it cannot push the slider around while it is dragged.
- **Formatted fields**: a value with a unit or a display form is stored as data and parsed when editing ends. Give numbers their unit through the field (`NumberBox unit="s"` shows `30 s`, edits `30`, accepts `30s`), and other values through a `Formatter` on `FormattedBox` (`format`, `parse`, `edit`). Do not write the unit as a separate label beside the field, and do not save unparsed text.
- **Sliders** use `HorizontalSlider` / `VerticalSlider` (persistent buttons) by default.
- **Paging**: keep the `Document` up/down controls and always give them fixed keys (see "Scroll keys are fixed" below). Wrap blocks that should not be split across pages in `use:must_view`.

### Scroll keys are fixed

Scrolling takes priority over every other shortcut and uses the same keys in every project. If the paging keys are left automatic, they take whatever keys are free, and those change as controls are added or removed. Users then lose track of how to scroll. So pass `scrollKeys` explicitly on every `Document` (and as `keys` on a standalone `ScrollIndicator`):

| Key pool (`options.keys`) | down | up |
| --- | --- | --- |
| contains both `j` and `k` (`letters`, `alphanumeric`, custom) | `j` | `k` |
| otherwise, if it contains `1` and `2` (`default`, `numeric`) | `1` | `2` |
| otherwise | first key in the pool | second key in the pool |

```svelte
<script lang="ts">
  import { Document, key_presets } from '@legitminh/keyflow';
  const KEYS = key_presets.default;
  /** Fixed paging keys: j/k when the pool has them, else 1/2, else its first two keys. */
  const scroll_keys = (pool: readonly string[]) =>
    pool.includes('j') && pool.includes('k') ? { down: 'j', up: 'k' }
      : pool.includes('1') && pool.includes('2') ? { down: '1', up: '2' }
      : { down: pool[0], up: pool[1] };
</script>

<Keyflow options={{ keys: KEYS, ... }}>
  <Document scrollKeys={scroll_keys(KEYS)}>...</Document>
</Keyflow>
```

Static keys are taken out of the automatic pool, so no other control can claim the scroll keys. They must stay prefix-free within the frame, so don't give another `StaticButton` a route that starts with a scroll key. Any other scrolling frame you mount (a `Camera` with its own `ScrollIndicator`) uses the same two keys. In Keyflow 0.16, `SubKeyframe` overlay pages render their `ScrollIndicator` without a `keys` prop, so their paging keys stay automatic. Prefer short menus there until Keyflow exposes the setting. Re-derive them if the app changes its key pool with `set_available_keys()`.
- **Long titles** in tight spaces use `BoundedText`.

## 7. Test that the site is fully keyboard navigable

Run the checklist in [references/testing.md](references/testing.md) before calling a Keyflow UI done. In short:

1. Unplug the mouse: reach and activate every action, menu, submenu, text field and setting by keypath alone.
2. Escape from every screen returns one level, and the root is reached from any depth.
3. Keypaths stay the same after scrolling, and the paging keys are the fixed scroll keys (`j`/`k`, else `1`/`2`, else the pool's first two).
4. Menus are full-width, scroll vertically, block the page underneath, and have no horizontal overflow.
5. Desktop shows keypaths and a touch emulation hides them, until the user toggles.
6. Theme, box size and keypath choice survive a reload and a new browser context with the same storage.
7. Holding each modifier used in a chord shows its shortcut sheet; each listed chord works while held, repeats without releasing, and the sheet is gone after release.

Automate these with Playwright; [references/testing.md](references/testing.md) has ready-to-adapt specs.
