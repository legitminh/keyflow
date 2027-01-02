import { guard_control_selection, pinch_to_resize, type PinchRange } from './gestures.js';
import { default_min_box, min_box } from './stores/layout.svelte.js';
import { lockstep_scrolling } from './stores/scroll.svelte.js';
import { keypath_visibility, detect_keypath_visible } from './stores/keypath.svelte.js';
import { themes, set_theme_id, initialize_theme, type Theme, type ThemeId } from './stores/theme.svelte.js';
import { readPreference, setStoragePrefix, withoutSaving } from './storage.js';
import { dispatch_key_input, reset_input, has_input_frame_handler } from './input-events.js';
import { set_available_keys } from './stores/input.js';
import { configure_input_frames } from './input-frames.js';
import { detect_shortcut_platform, type ShortcutPlatform } from './shortcuts.js';
import { font_preference, set_font } from './stores/font.svelte.js';
import { set_color_engine } from './stores/color-engine.svelte.js';
import type { ColorEngine, ColorSpace } from './color-engine.js';
import type { FontFile, KeyflowFont } from './fonts.js';
import { language, apply_language } from './stores/language.svelte.js';
import { detect_language, is_language, type Language } from './language.js';

const font_family = (font: FontFile | readonly FontFile[]) => ((Array.isArray(font) ? font[0] : font) as FontFile | undefined)?.family.trim();

export interface KeyflowOptions {
  /** Namespace for session preferences. Use an empty string for legacy site keys. */
  storagePrefix?: string;
  /** Box size in px until the user chooses one. Defaults to three times the root font size (48 at the usual 16px). */
  minBox?: number;
  /**
   * Pinching, on a touch screen or trackpad, changes the box size instead of magnifying part of the page.
   * On by default, from 12 to 192 px. Pass `{ min, max }` for the range your layout supports, or false to
   * leave zooming to the browser.
   */
  pinch?: boolean | PinchRange;
  themeId?: ThemeId;
  themes?: Theme[];
  /** Ordered shortcut alphabet. Accepts key_presets or a custom array. */
  keys?: readonly string[];
  /** Auto-detected by default; also controls the portable Ctrl/Mod mapping and labels. */
  platform?: ShortcutPlatform | 'auto';
  lockstep?: boolean;
  /**
   * Initial keypath visibility when no preference is saved. `'auto'` shows keypaths on
   * computers and hides them on touch-first devices. Defaults to true.
   */
  keypathVisible?: boolean | 'auto';
  /**
   * Initial fonts for regular text and for keypaths, used until the user chooses one (choices made
   * with `set_text_font` / `set_keypath_font` are saved). Each defaults to the bundled Noto Sans.
   */
  fonts?: { text?: KeyflowFont; keypath?: KeyflowFont };
  /**
   * Color space for shortcut and key hues: `'oklch'` (default), `'hsl'`, or a custom engine.
   * Not saved as a preference; call `set_color_engine` to change it later.
   */
  colorEngine?: ColorSpace | ColorEngine;
  /**
   * Interface language when the reader has not chosen one. `'auto'` (the default) takes the first of the browser's
   * languages that Keyflow has, else English. Choices made with `language.set` are saved.
   */
  language?: Language | 'auto';
}

/** Initialize one full-page Keyflow application. Returns listener cleanup. */
export function initializeKeyflow(options: KeyflowOptions = {}) {
  if (typeof window === 'undefined') return () => {};
  configure_input_frames(options.platform && options.platform !== 'auto' ? options.platform : detect_shortcut_platform());
  setStoragePrefix(options.storagePrefix ?? 'keyflow:');
  if (options.themes) {
    if (!options.themes.length) throw new RangeError('At least one theme is required');
    themes.splice(0, themes.length, ...options.themes);
  }
  if (options.keys) set_available_keys(options.keys);
  if (options.colorEngine) set_color_engine(options.colorEngine);
  const savedSize = Number(readPreference('min_box'));
  const savedTheme = readPreference('theme_id');
  const themeId = savedTheme === null ? (options.themeId ?? 0)
    : savedTheme === 'system' ? 'system' : Number(savedTheme);
  const savedScroll = readPreference('lockstep_scrolling');
  // Saved values are already stored, and defaults must stay unsaved so the app can change them later.
  withoutSaving(() => {
    min_box.set(Number.isFinite(savedSize) && savedSize > 0 ? savedSize : (options.minBox ?? default_min_box()));
    set_theme_id(themeId === 'system' || (Number.isInteger(themeId) && themes[themeId]) ? themeId : 0);
    lockstep_scrolling.set(savedScroll === null ? (options.lockstep ?? true) : savedScroll !== 'false');
  });
  const savedLanguage = readPreference('language');
  language.current = is_language(savedLanguage) ? savedLanguage
    : options.language && options.language !== 'auto' ? options.language : detect_language();
  apply_language();
  const cleanup_selection = guard_control_selection();
  const cleanup_pinch = options.pinch === false ? undefined : pinch_to_resize(typeof options.pinch === 'object' ? options.pinch : {});
  const cleanup_theme = initialize_theme();
  const savedKeypath = readPreference('keypath_visible');
  const initialKeypath = options.keypathVisible ?? true;
  keypath_visibility.visible = savedKeypath === null
    ? (initialKeypath === 'auto' ? detect_keypath_visible() : initialKeypath)
    : savedKeypath !== 'false';
  for (const target of ['text', 'keypath'] as const) {
    const initial = options.fonts?.[target], saved = readPreference(font_preference[target]);
    // A saved family that the options bring as a file loads that file; any other saved choice is used as written.
    const font = saved === null || (initial != null && typeof initial === 'object' && font_family(initial) === saved) ? initial : saved;
    if (font == null) continue;
    withoutSaving(() => {
      set_font(target, font).catch((error) => console.error(`Keyflow could not load the ${target} font`, error));
    });
  }

  const isEditing = (event: KeyboardEvent) =>
    event
      .composedPath()
      .some(
        (target) =>
          target instanceof HTMLElement &&
          (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      );
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || (isEditing(event) && !has_input_frame_handler())) return reset_input();
    if (dispatch_key_input('keydown', event)) event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || (isEditing(event) && !has_input_frame_handler())) return reset_input();
    if (dispatch_key_input('keyup', event)) event.preventDefault();
  };
  const onVisibilityChange = () => { if (document.hidden) reset_input(); };
  // Clicking a control while holding a modifier moves focus without releasing it.
  const onReset = () => reset_input();
  const onFocusIn = () => reset_input({ keep_held: true });
  window.addEventListener('compositionstart', onReset);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onReset);
  window.addEventListener('focusin', onFocusIn);
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    cleanup_theme();
    cleanup_selection();
    cleanup_pinch?.();
    window.removeEventListener('compositionstart', onReset);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onReset);
    window.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reset_input();
  };
}
