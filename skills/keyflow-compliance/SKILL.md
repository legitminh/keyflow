---
name: keyflow-compliance
description: Audit a project that uses Keyflow (@legitminh/keyflow, Svelte 5) for compliance with Keyflow's design rules and report pass/fail per check with file:line evidence. Use when asked to check, audit, review or verify a Keyflow app, before releasing one, or after upgrading its Keyflow version: required configuration (root, stylesheet, options, themes, fixed scroll keys, settings screen), full keyboard navigability (every action a Keyflow control, menus as pages, Escape/back paths, text entry), and modifier shortcuts (portable ⌘/Ctrl bindings, discoverable by holding the modifier through an expiring HoldLayer).
---

# Keyflow compliance audit

Check a consuming project against Keyflow's rules and report what passes, what fails, and the fix. The rules themselves are in the `keyflow-ui-design` skill (in this repository at `skills/keyflow-ui-design/SKILL.md`, or https://github.com/legitminh/keyflow/tree/main/skills/keyflow-ui-design). Read it first; this skill says how to verify them.

Audit only. Do not change the project unless the user asks for fixes. Every failure needs evidence (`file:line`, a command's output, or a browser observation) and a concrete fix. Mark a check **n/a** with a reason when it does not apply (an app with no text entry has no text-entry check), and **unverified** when you could not run it; never pass a check you did not verify.

## 0. Find the version and entry points

```sh
grep -n '"@legitminh/keyflow"' package.json        # tarball URL, git commit, or link
grep -rn "keyflow" README.md vendor/README.md 2>/dev/null | head
grep -rln "from '@legitminh/keyflow'" src | head -50
```

Resolve the installed version (`node_modules/@legitminh/keyflow/package.json`). Read that version's README when an API below is missing. Modifier layers (`HoldLayer`, `fire`) need **0.28.0 or later**; on older versions report check C1–C4 as failures with "upgrade Keyflow" as the fix.

Note how the app runs (`package.json` scripts, e.g. `pnpm dev`) so you can do the browser checks in step 4.

## A. Configuration

| # | Check | How |
| --- | --- | --- |
| A1 | Exactly one `Keyflow` root (or one `initializeKeyflow` call) per page | `grep -rn "<Keyflow\|initializeKeyflow" src` |
| A2 | `@legitminh/keyflow/styles.css` imported once | `grep -rn "keyflow/styles.css" src` |
| A3 | `storagePrefix` set to an app-specific namespace | read the `options` object |
| A4 | `keypathVisible: 'auto'` (unless the app only runs on one device kind; say which) | same |
| A5 | `platform` is omitted or `'auto'`; a hard-coded platform breaks ⌘/Ctrl on other OSes | same |
| A6 | Every custom theme sets `colorScheme: 'light' \| 'dark'` and the four colors | `grep -rn "colorScheme\|--primary" src` |
| A7 | Every `Document` (and standalone `ScrollIndicator`) passes fixed `scrollKeys` (`j`/`k`, else `1`/`2`, else the pool's first two) | `grep -rn "<Document\|<ScrollIndicator" src` |
| A8 | A settings screen offers theme (with `system`), keypath display, box size and language (`LanguageMenu`), without persisting them itself or overriding them after mount | find `set_theme_id`, `keypath_visibility`, `min_box`, `LanguageMenu`; grep `localStorage` for duplicates of Keyflow's keys |
| A9 | Interface text goes through `say` / `localized` with at least `en`, `zh` and `vi`; no siêw việt is written by hand | grep components for bare English text nodes; grep for `vi-sieuviet` strings |
| A10 | Text and keypaths use Keyflow's Noto Sans; another font is a commented, deliberate choice, and `--font-mono` is only for code or aligned text | `grep -rnE "fonts:\|font-family\|--keyflow-(text\|keypath)-font\|--font-mono\|fontsource" src package.json` |

## B. Keyboard navigability

Static checks first, then confirm in the browser.

| # | Check | How |
| --- | --- | --- |
| B1 | No mouse-only actions: no raw `<button>`, `onclick` on non-Keyflow elements, or `<a>` instead of `Link`, inside the Keyflow root | `grep -rnE "<button|onclick=|on:click|<a " src --include=*.svelte`, then read each hit; Keyflow components and `use:interaction` are fine |
| B2 | Default controls are `Button`/`Interactable`; positional variants only with a stated reason | `grep -rn "Positional" src` |
| B3 | Menus are `SubKeyframe` overlays (no `presentation="inline"` except small menus without submenus) | `grep -rn "SubKeyframe\|presentation=" src` |
| B4 | Every non-root screen has Escape and a visible exit that shows ⎋ (`SubKeyframe` or `ExitButton`), never the words `back`, `done` or `close`; hand-built `InputFrame` screens call `input_frame_manager.pop()` | `grep -rn "InputFrame\|exitTrigger={null}\|input_frame_manager" src` |
| B4a | Every sub pane (inline or full page) has an exit on top, and a second one after its content if and only if it scrolls; hand-built panes decide that with `pane_scrolls` | `grep -rn "scrollHeight\|ResizeObserver" src` for own measurements; in the browser, resize through the height where a pane starts to scroll and check for flicker |
| B5 | Text entry uses `TextBox` / `LineTextBox` / `NumberBox`, never bare `<input>`/`<textarea>` | `grep -rnE "<input|<textarea|contenteditable" src` |
| B6 | Interface text is lowercase | skim labels in the hits above |

Browser pass (Playwright or the user's browser; follow `skills/keyflow-ui-design/references/testing.md`): with a fresh profile, keyboard only:

1. Every visible control shows a keypath (the `every visible control has a keypath` spec).
2. Reach and run every action, menu, submenu, text field and setting by keypath.
3. Escape walks back one level from every depth; focus returns to the opener.
4. Keypaths are unchanged after paging down and back.
5. Touch emulation hides keypaths; desktop shows them.

## C. Modifier shortcuts

Find every modifier chord:

```sh
grep -rnE "keys=\{?\[?['\"](mod|ctrl|primary|command|cmd|meta|control|alt|option|opt|shift)['\"]" src
grep -rnE "keys=\"(mod|ctrl|primary|command|cmd|meta|control|alt|option|opt|shift)\"" src     # HoldLayer roots
grep -rnE "enterTrigger|exitTrigger|scrollKeys" src                                              # chords in other props
grep -rnE "(metaKey|ctrlKey|altKey)|addEventListener\(['\"]key(down|up)" src                     # hand-rolled handlers
```

| # | Check | Fail when |
| --- | --- | --- |
| C1 | Portable: chords meant as "the OS shortcut key" use `mod`/`ctrl`/`primary` | `command`/`meta`/`control` is used for ⌘C-style shortcuts, so Windows users get ⊞ or macOS users get ⌃ |
| C2 | No hand-rolled shortcut handlers | a `keydown` listener or `metaKey`/`ctrlKey` test implements a shortcut Keyflow could bind; each is invisible to keypaths and sheets |
| C3 | Discoverable: every chord sits in a `HoldLayer` for its leading modifier, and holding that modifier shows a sheet listing it with its keypath | a chord is bound with a bare `StaticButton keys={['mod', …]}` and appears in no sheet, or the sheet does not list every chord of its layer |
| C4 | The sheet expires: it disappears when the modifier is released, and survives scrolling and clicking while held | the sheet is a toggle or stays open after release |
| C5 | Labels come from `format_shortcut(keys, $input_platform)` or Keyflow displays | `grep -rnE "['\"](Ctrl|Cmd|⌘|⌃|⌥)" src` finds hand-written key names in UI text |
| C6 | No chords the browser/OS keeps (⌘Q/W/T/N, Ctrl+Tab, Ctrl+Alt+Delete) | any such binding |
| C7 | Modifier order is the order people press (`['mod','shift','z']`, not `['shift','mod','z']`) | a chord leads with Shift or Alt where the OS convention leads with ⌘/Ctrl |
| C8 | `fire` is deliberate: chords keep the default `press`; `release` only where a pending state matters; holds use `on_pressed_down`/`on_pressed_up` | a hold binding relies on `on_close`, or a ⌘ chord uses `fire="release"` (it runs late on macOS) |

Browser check for C3/C4, per leading modifier (Meta on a macOS host or `?platform=mac`-style override, Control elsewhere): hold it, confirm the sheet appears and lists every chord from the grep, press two chords in a row without releasing (both run), add Shift for a nested chord if any, scroll the wheel (sheet stays), release (sheet gone). Playwright's `keyboard.down('Meta')` works on every host; on a macOS host, Control-click is a right click, so test clicks under Control on Linux or skip them.

## 4. Report

Reply with a table, failures first:

| # | Result | Evidence | Fix |
| --- | --- | --- | --- |
| C3 | fail | `src/Editor.svelte:88` binds `['mod','s']` outside any HoldLayer | wrap the editor's chords in `<HoldLayer keys="mod">` with a sheet |
| A7 | pass | `src/routes/+layout.svelte:14` `scrollKeys={{ down: 'j', up: 'k' }}` | — |

End with the counts (pass / fail / n/a / unverified), the Keyflow version audited, and the browser checks you ran or could not run. If the user asks for fixes, apply them in failure order and rerun the affected checks.
