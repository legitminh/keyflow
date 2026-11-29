# Unreleased changes

## Changes

- **Breaking:** `SubKeyframe` now defaults to `presentation="overlay"`. Menus open as full-viewport pages that scroll vertically and block the page underneath; submenus stack as further pages. Pass `presentation="inline"` to keep the previous in-place dropdown (and its outside-click dismissal).
- Fixed nested overlay menus: a submenu opened from an overlay menu no longer treats its parent overlay as an obstruction, which collapsed its scroll area and left its items without shortcuts.

- Default labels are lowercase (`back`, `menu`, `text input`, `click to edit`, `number`, `slider`). README documents lowercase interface text as a practice.
- `BoundedText` no longer shows a scrollbar. Overflowing content auto-scrolls in an endless marquee loop that rests at its start each cycle (`speed`, `pause` and `gap` props). It is no longer a focusable scroll region, and `label` is now its tooltip.
- Menu glide: `glide` and `terminal` props on every button/interactable, slider, `SubKeyframe` trigger and `SubKeyframeItem`, plus a `glide` action for custom elements. Press a glide control and slide: glide controls trigger on entry and keep the menu open; releasing on a terminal control triggers it and closes the menu back to where the glide started. Sliders bind to a held cursor on their thumb until it moves away perpendicular to the track. The click ending a glide is dropped and is not an outside click. See [menu glide](menu-glide.md) and `/glide`.
