import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';

// Vite serves repository modules under /@fs.
const module_url = '/@fs' + resolve('src/lib/color-engine.ts');

test('css_color_to_rgb resolves OKLCH and other CSS colors to sRGB for exporters', async ({ page }) => {
  await page.goto('/sliders');
  const result = await page.evaluate(async (url) => {
    const { css_color_to_rgb, engine_hue_color, color_engines } = await import(/* @vite-ignore */ url);
    return {
      white: css_color_to_rgb('oklch(1 0 0)'),
      red: css_color_to_rgb('hsl(0 100% 50%)'),
      translucent: css_color_to_rgb('rgb(0 0 255 / 0.5)'),
      ink: css_color_to_rgb(engine_hue_color(color_engines.oklch, 0, 'ink')),
      invalid: css_color_to_rgb('not a color'),
      variable: css_color_to_rgb('var(--primary)')
    };
  }, module_url);
  expect(result.white).toBe('rgb(255, 255, 255)');
  expect(result.red).toBe('rgb(255, 0, 0)');
  expect(result.translucent).toMatch(/^rgba\(0, 0, 255, 0\.5\d*\)$/);
  expect(result.ink).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
  expect(result.invalid).toBeUndefined();
  expect(result.variable).toBeUndefined();
});
