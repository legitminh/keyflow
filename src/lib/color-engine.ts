/** Built-in color spaces for shortcut and key hues. */
export type ColorSpace = 'oklch' | 'hsl';

/**
 * Where a hue is shown. `shortcut` colors fill keypath routes and button highlights;
 * `key` colors outline virtual keyboard keys before mixing with `--primary`.
 */
export type HueColorRole = 'shortcut' | 'key';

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

/**
 * OKLCH keeps lightness and chroma perceptually even across hues, so yellow and blue
 * keypaths read with the same weight. HSL reproduces Keyflow's colors before 0.19.
 */
export const color_engines: Readonly<Record<ColorSpace, Readonly<ColorEngine>>> = Object.freeze({
  oklch: Object.freeze({
    color: (hue: number, role: HueColorRole, alpha: number) =>
      `oklch(${role === 'key' ? '0.68 0.12' : '0.7 0.2'} ${hue}${alpha_suffix(alpha)})`,
    mix: 'oklab' as const
  }),
  hsl: Object.freeze({
    color: (hue: number, role: HueColorRole, alpha: number) =>
      `hsl(${hue} ${role === 'key' ? '65% 55%' : '100% 50%'}${alpha_suffix(alpha)})`,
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
