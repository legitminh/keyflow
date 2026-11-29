# Unreleased changes

## Changes

- **Breaking:** `SubKeyframe` now defaults to `presentation="overlay"`. Menus open as full-viewport pages that scroll vertically and block the page underneath; submenus stack as further pages. Pass `presentation="inline"` to keep the previous in-place dropdown (and its outside-click dismissal).
- Fixed nested overlay menus: a submenu opened from an overlay menu no longer treats its parent overlay as an obstruction, which collapsed its scroll area and left its items without shortcuts.

- Default labels are lowercase (`back`, `menu`, `text input`, `click to edit`, `number`, `slider`). README documents lowercase interface text as a practice.
- `BoundedText` no longer shows a scrollbar. Overflowing content auto-scrolls in an endless marquee loop that rests at its start each cycle (`speed`, `pause` and `gap` props). It is no longer a focusable scroll region, and `label` is now its tooltip.
