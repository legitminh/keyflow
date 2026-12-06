import { writePreference } from '../storage.js';

/**
 * Whether shortcut keypaths (the key labels in front of buttons) are displayed.
 * Hiding keypaths only changes presentation; keyboard shortcuts keep working.
 */
export const keypath_visibility = $state({
  visible: true,
  set(visible: boolean) {
    keypath_visibility.visible = visible;
    writePreference('keypath_visible', String(visible));
  },
  toggle() {
    keypath_visibility.set(!keypath_visibility.visible);
  }
});

/**
 * Recommended default: show keypaths on computers (a fine, hovering primary pointer, usually
 * with a keyboard) and hide them on touch-first devices such as phones and iPads.
 */
export function detect_keypath_visible(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

/**
 * Keypaths that would push their button off screen are not displayed. Their space stays, so
 * hiding one never resizes its button or moves anything around it. A keypath is hidden when
 * showing it moves the button past the usable viewport (its scroll frame, clipping ancestors and
 * edge overlays) by more than `threshold` pixels, while the button fits within the threshold
 * without it. The button then stays partly off screen and, like any such button, has no shortcut.
 *
 * Both layouts are measured in the same frame, so the choice does not depend on whether the
 * keypath is currently shown. Otherwise a keypath that pushes its button out of bounds would
 * remove itself, the button would return in bounds, the keypath would come back, and so on.
 */
export const keypath_fit = $state({
  /** Pixels a button may extend past the viewport because of its keypath. Default 0. */
  threshold: 0,
  set_threshold(pixels: number) {
    if (Number.isFinite(pixels) && pixels >= 0) keypath_fit.threshold = pixels;
  }
});
