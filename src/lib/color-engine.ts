/** Built-in color spaces for shortcut and key hues. */
export type ColorSpace = 'oklch' | 'hsl';

/**
 * Where a hue is shown. `shortcut` colors fill keypath routes and button highlights;
 * `key` colors outline virtual keyboard keys before mixing with `--primary`;
 * `ink` colors text and lines drawn directly on the page, legible on light and dark backgrounds.
 */
export type HueColorRole = 'shortcut' | 'key' | 'ink';

/** CSS `color-mix()` interpolation spaces for mixing key colors with theme colors. */
export type ColorMixSpace = 'oklab' | 'oklch' | 'srgb' | 'srgb-linear' | 'lab' | 'lch' | 'hsl' | 'hwb' | 'xyz';

const alpha_suffix = (alpha: number) => alpha === 1 ? '' : ` / ${alpha}`;

export interface ColorEngine {
  /**
   * CSS color for a hue in CSS degrees (from `color_hue`, `key_color_hue`, ...) at `alpha` (0–1).
   * Return a plain color function such as `oklch(...)`: flood colors are drawn on a canvas.
   */
  color: (hue: number, role: HueColorRole, alpha: number) => string;
  /** Interpolation space for mixing key colors with the theme's `--primary`. */
  mix: ColorMixSpace;
}

const oklch_tones: Record<HueColorRole, string> = { shortcut: '0.7 0.2', key: '0.68 0.12', ink: '0.58 0.15' };
const hsl_tones: Record<HueColorRole, string> = { shortcut: '100% 50%', key: '65% 55%', ink: '70% 42%' };

/**
 * OKLCH keeps lightness and chroma perceptually even across hues, so yellow and blue
 * keypaths read with the same weight. HSL reproduces Keyflow's colors before 0.19.
 */
export const color_engines: Readonly<Record<ColorSpace, Readonly<ColorEngine>>> = Object.freeze({
  oklch: Object.freeze({
    color: (hue: number, role: HueColorRole, alpha: number) =>
      `oklch(${oklch_tones[role] ?? oklch_tones.shortcut} ${hue}${alpha_suffix(alpha)})`,
    mix: 'oklab' as const
  }),
  hsl: Object.freeze({
    color: (hue: number, role: HueColorRole, alpha: number) =>
      `hsl(${hue} ${hsl_tones[role] ?? hsl_tones.shortcut}${alpha_suffix(alpha)})`,
    mix: 'srgb' as const
  })
});

/** CSS color for a hue with `engine`. */
export function engine_hue_color(engine: ColorEngine, hue: number, role: HueColorRole = 'shortcut', alpha = 1) {
  if (!(alpha >= 0 && alpha <= 1)) throw new RangeError('Alpha must be between 0 and 1');
  return engine.color(hue, role, alpha);
}

/** Virtual-key outline color with `engine`: the hue's key color mixed 60% with `--primary`. */
export function engine_key_color(engine: ColorEngine, hue: number) {
  return `color-mix(in ${engine.mix}, ${engine_hue_color(engine, hue, 'key')} 60%, var(--primary, #fff))`;
}

/** Validate and normalize a built-in space or custom engine. */
export function resolve_color_engine(engine: ColorSpace | ColorEngine): { space: ColorSpace | 'custom' } & ColorEngine {
  if (typeof engine === 'string') {
    if (!Object.hasOwn(color_engines, engine)) throw new RangeError(`Unknown color space ${engine}`);
    return { space: engine, ...color_engines[engine] };
  }
  if (typeof engine?.color !== 'function') throw new TypeError('A color engine needs a color(hue, role, alpha) function');
  return { space: 'custom', color: engine.color, mix: engine.mix ?? 'oklab' };
}

let probe: CanvasRenderingContext2D | null | undefined;

/**
 * Resolve any CSS color the browser understands (including `oklch()` and `color-mix()` without
 * `var()`) to `rgb(r, g, b)` or `rgba(r, g, b, a)` in sRGB, for consumers that only read sRGB
 * such as PDF and image exporters. Out-of-gamut colors are mapped by the browser.
 * Returns undefined outside a browser or for colors the browser rejects.
 */
export function css_color_to_rgb(color: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  if (probe === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    probe = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (!probe) return undefined;
  // An unparsable color leaves fillStyle unchanged; two sentinels detect that.
  probe.fillStyle = '#000';
  probe.fillStyle = color;
  const first = probe.fillStyle;
  probe.fillStyle = '#fff';
  probe.fillStyle = color;
  if (probe.fillStyle !== first) return undefined;
  probe.clearRect(0, 0, 1, 1);
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Math.round(a / 255 * 1000) / 1000})`;
}
