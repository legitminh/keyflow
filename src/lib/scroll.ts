import type { Shortcut } from './shortcuts.js';

/**
 * Omitted directions keep their automatically assigned shortcuts. In a horizontal `Document`,
 * `down` pages right (forward) and `up` pages left (back).
 */
export interface ScrollKeys {
  down?: Shortcut;
  up?: Shortcut;
}
