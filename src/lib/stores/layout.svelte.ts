import { writePreference } from '../storage.js';

/** Default box size in px: three times the reader's root font size, like `--min-box: 3rem` in the stylesheet. */
export function default_min_box() {
  const root = typeof document === 'undefined' ? NaN : parseFloat(getComputedStyle(document.documentElement).fontSize);
  return 3 * (root > 0 ? root : 16);
}

export const min_box = $state({
  value: 48,
  set(value: number) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError('Grid size must be positive');
    min_box.value = value;
    writePreference('min_box', String(value));
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--min-box', `${value}px`);
    }
  }
});
