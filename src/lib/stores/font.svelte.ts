/**
 * Fonts for regular text and for keypaths (the shortcut labels in front of buttons).
 *
 * Keyflow ships Noto Sans (SIL OFL 1.1) as the default for both, and Noto Sans Mono for code. Any other font is brought
 * by the client: name a family the page already has (an installed system font or one declared by
 * the client's own `@font-face`), or pass the font file and Keyflow registers it with the
 * browser's FontFace API. Choices are saved as preferences, like the theme. Changes apply immediately through the `--keyflow-text-font` and
 * `--keyflow-keypath-font` custom properties on the document root.
 */

import {
  default_font_stack, font_stack, mono_font_stack, resolve_font_stack, type FontFile, type FontSource, type FontTarget, type KeyflowFont
} from '../fonts.js';
import { writePreference } from '../storage.js';

const css_property: Record<FontTarget, string> = {
  text: '--keyflow-text-font',
  keypath: '--keyflow-keypath-font'
};
/** Noto Sans Mono shows a slashed zero (OpenType `zero`); other fonts keep their own glyphs. */
const mono_features = '"zero"';

/** Current fonts. Read `text`/`keypath` for the CSS font-family list in effect. */
export const fonts = $state({
  /** CSS font-family list for regular text. */
  text: default_font_stack,
  /** CSS font-family list for keypaths and virtual keyboard keycaps. */
  keypath: default_font_stack,
  /** Family chosen for text, or null for the default / a verbatim stack. */
  text_family: null as string | null,
  /** Family chosen for keypaths, or null for the default / a verbatim stack. */
  keypath_family: null as string | null
});

const loaded = new Map<string, FontFace[]>();
const key = (family: string) => family.trim().toLowerCase();

async function font_source(src: FontSource): Promise<string | BufferSource> {
  if (typeof Blob !== 'undefined' && src instanceof Blob) return src.arrayBuffer();
  if (typeof src !== 'string') return src as BufferSource;
  return /^\s*(url|local)\(/.test(src) ? src : `url(${JSON.stringify(src)})`;
}

/**
 * Register font files with the document so their family can be chosen. Loading a family again
 * replaces its earlier faces. Resolves with the family name once every face has loaded; rejects
 * (and registers nothing) if a file cannot be decoded.
 */
export async function load_font(file: FontFile | readonly FontFile[]): Promise<string> {
  const files = Array.isArray(file) ? file as readonly FontFile[] : [file as FontFile];
  if (!files.length) throw new RangeError('load_font needs at least one font file');
  const family = files[0].family.trim();
  if (!family) throw new RangeError('A font file needs a family name');
  if (files.some((item) => key(item.family) !== key(family))) throw new RangeError('All faces passed together must share one family');
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return family;
  const faces = await Promise.all(files.map(async (item) =>
    new FontFace(family, await font_source(item.src), item.descriptors).load()));
  unload_font(family, { keep_selection: true });
  for (const face of faces) document.fonts.add(face);
  loaded.set(key(family), faces);
  return family;
}

/**
 * Remove a family registered with `load_font`. A target currently using it returns to the
 * default font unless `keep_selection` is set. Returns whether anything was removed.
 */
export function unload_font(family: string, { keep_selection = false } = {}): boolean {
  const faces = loaded.get(key(family));
  if (faces && typeof document !== 'undefined') for (const face of faces) document.fonts.delete(face);
  loaded.delete(key(family));
  if (!keep_selection) {
    for (const target of ['text', 'keypath'] as const) {
      const chosen = fonts[`${target}_family`];
      if (chosen && key(chosen) === key(family)) apply(target, default_font_stack, null);
    }
  }
  return Boolean(faces);
}

/** Families currently registered through `load_font`. */
export function loaded_font_families(): string[] {
  return [...loaded.values()].map((faces) => faces[0].family);
}

const generation: Record<FontTarget, number> = { text: 0, keypath: 0 };

function apply(target: FontTarget, stack: string, family: string | null) {
  fonts[target] = stack;
  fonts[`${target}_family`] = family;
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty(css_property[target], stack);
  document.documentElement.style.setProperty(`--keyflow-${target}-features`, stack === mono_font_stack ? mono_features : 'normal');
}

/**
 * Choose the font for regular text or keypaths. Applies immediately for names and stacks; font
 * files apply once loaded. If choices overlap, the latest call wins. Resolves with the CSS
 * font-family list now in effect.
 */
export async function set_font(target: FontTarget, font: KeyflowFont): Promise<string> {
  if (!(target in css_property)) throw new RangeError(`Unknown font target: ${target}`);
  const id = ++generation[target];
  writePreference(font_preference[target], saved_font(font));
  let stack: string, family: string | null;
  if (font != null && typeof font === 'object') {
    family = await load_font(font as FontFile | readonly FontFile[]);
    stack = font_stack(family);
  } else {
    [stack, family] = resolve_font_stack(font as string | null | undefined);
  }
  if (id === generation[target]) apply(target, stack, family);
  return fonts[target];
}

/** Preference keys under which each target's choice is saved. */
export const font_preference: Record<FontTarget, string> = { text: 'text_font', keypath: 'keypath_font' };

/**
 * The saved form of a choice: a name or stack as given, a font file's family name, or '' for the
 * default. A saved family applies as soon as the page has it again, e.g. once the app reloads the file.
 */
function saved_font(font: KeyflowFont): string {
  if (font == null) return '';
  if (typeof font === 'string') return font.trim();
  const files = Array.isArray(font) ? font : [font as FontFile];
  return files[0]?.family.trim() ?? '';
}

/** Choose the font for regular text. */
export const set_text_font = (font: KeyflowFont) => set_font('text', font);
/** Choose the font for keypaths and virtual keyboard keycaps. */
export const set_keypath_font = (font: KeyflowFont) => set_font('keypath', font);

/**
 * Font families installed on the user's system, sorted and deduplicated, via the Local Font
 * Access API (`window.queryLocalFonts`, Chromium browsers; asks the user for permission). Resolves
 * null where the API is unavailable or permission is refused; apps on other platforms should list
 * system fonts through their own host (e.g. a native shell).
 */
export async function list_system_font_families(): Promise<string[] | null> {
  const query = typeof window === 'undefined' ? undefined
    : (window as unknown as { queryLocalFonts?: () => Promise<{ family: string }[]> }).queryLocalFonts;
  if (typeof query !== 'function') return null;
  try {
    const faces = await query.call(window);
    return [...new Set(faces.map((face) => face.family))].sort((a, b) => a.localeCompare(b));
  } catch {
    return null;
  }
}
