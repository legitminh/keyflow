import {
  color_engines, engine_hue_color, engine_key_color, resolve_color_engine,
  type ColorEngine, type ColorMixSpace, type ColorSpace, type HueColorRole
} from '../color-engine.js';

/** The active engine. OKLCH by default; change it with `set_color_engine`. */
export const color_engine = $state<{ space: ColorSpace | 'custom'; color: ColorEngine['color']; mix: ColorMixSpace }>({
  space: 'oklch', ...color_engines.oklch
});

/** Select a built-in space (`'oklch'` or `'hsl'`) or supply a custom engine. */
export function set_color_engine(engine: ColorSpace | ColorEngine) {
  Object.assign(color_engine, resolve_color_engine(engine));
}

/** CSS color for a hue with the active engine. */
export function hue_color(hue: number, role: HueColorRole = 'shortcut', alpha = 1) {
  return engine_hue_color(color_engine, hue, role, alpha);
}

/** Virtual-key outline color: the hue's key color mixed 60% with the theme's primary color. */
export function key_hue_color(hue: number) {
  return engine_key_color(color_engine, hue);
}
