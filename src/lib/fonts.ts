/** Font names and stacks, shared by the font store. See stores/font.svelte.ts. */

/** Family name of the bundled default font. */
export const default_font_family = 'Noto Sans';
/** Generic fallbacks appended to every font stack Keyflow builds. */
export const font_fallbacks = `'${default_font_family}', system-ui, sans-serif`;
/** The CSS font-family list used when no font is chosen. */
export const default_font_stack = font_fallbacks;
/** Family name of the bundled monospaced font, for code and for apps that want fixed-width text. */
export const mono_font_family = 'Noto Sans Mono';
/** CSS font-family list for the monospaced font, the same as `--font-mono`. */
export const mono_font_stack = `'${mono_font_family}', ui-monospace, monospace`;
/** Family name of the bundled playful font, a handwriting face for Latin and Vietnamese text. */
export const playful_font_family = 'Playpen Sans';
/** CSS font-family list for the playful font. Scripts it lacks, such as Chinese, use the system's font. */
export const playful_font_stack = `'${playful_font_family}', system-ui, sans-serif`;

/** Where a font is used. */
export type FontTarget = 'text' | 'keypath';
/** Font file contents, or a URL to fetch them from. */
export type FontSource = string | BufferSource | Blob;

/** A font file for Keyflow to register (e.g. one a user uploaded). */
export interface FontFile {
  /** Family name to register the file under. */
  family: string;
  /** URL, `url(...)`/`local(...)` CSS source list, or the file's bytes. */
  src: FontSource;
  /** Weight, style, stretch, unicode-range… of this face. */
  descriptors?: FontFaceDescriptors;
}

/**
 * A font choice:
 * - `null`/`undefined`: the bundled default (Noto Sans).
 * - A family name such as `'Fira Code'`: used if available, with Noto Sans as fallback.
 * - A full CSS font-family list (contains a comma or quote), used verbatim.
 * - A `FontFile` (or several faces of one family): registered first, then used.
 */
export type KeyflowFont = string | FontFile | readonly FontFile[] | null | undefined;

/** Quote a family name for CSS. Generic families (`monospace`, `system-ui`…) stay unquoted. */
export function quote_font_family(family: string): string {
  const name = family.trim();
  if (/^(serif|sans-serif|monospace|cursive|fantasy|system-ui|math|emoji|fangsong|ui-(serif|sans-serif|monospace|rounded))$/.test(name)) return name;
  return `"${name.replace(/["\\]/g, (char) => `\\${char}`)}"`;
}

/** Build a CSS font-family list for one family name, with Keyflow's fallbacks. */
export function font_stack(family: string): string {
  return `${quote_font_family(family)}, ${font_fallbacks}`;
}

/** Resolve a choice that needs no loading to `[stack, family]`. */
export function resolve_font_stack(font: string | null | undefined): [string, string | null] {
  if (font == null || !font.trim()) return [default_font_stack, null];
  if (/[,'"]/.test(font)) return [font.trim(), null];
  if (font.trim().toLowerCase() === mono_font_family.toLowerCase()) return [mono_font_stack, mono_font_family];
  return [font_stack(font), font.trim()];
}
