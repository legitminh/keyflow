import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const family = (page: Page, selector: string) =>
  page.evaluate((selector) => getComputedStyle(document.querySelector(selector)!).fontFamily, selector);
const button = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`${name}$`) });
const text = '.keyflow p, .keyflow h1';
const keypath = '.keyflow .route';

test('bundled Noto Sans Mono is the default for text, buttons and keypaths', async ({ page }) => {
  await page.goto('/fonts');
  await expect(page.locator(keypath).first()).toBeVisible();
  for (const selector of [text, keypath, '.keyflow button']) expect(await family(page, selector)).toMatch(/^"?Noto Sans Mono"?,/);
  // The packaged @font-face resolves: Latin and Vietnamese faces download and are used.
  const loaded = await page.evaluate(async () => (await document.fonts.load('16px "Noto Sans Mono"', 'Ag ếă')).length);
  expect(loaded).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => document.fonts.check('16px "Noto Sans Mono"', 'Ag'))).toBe(true);
});

test('bundled Playpen Sans is declared for Latin and Vietnamese text', async ({ page }) => {
  await page.goto('/fonts');
  await expect(page.locator(keypath).first()).toBeVisible();
  const loaded = await page.evaluate(async () => (await document.fonts.load('16px "Playpen Sans"', 'Ag ếă')).length);
  expect(loaded).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => document.fonts.check('16px "Playpen Sans"', 'Ag ếă'))).toBe(true);
});

test('text and keypath fonts change independently and immediately', async ({ page }) => {
  await page.goto('/fonts');
  await button(page, 'text: serif').click();
  await expect.poll(() => family(page, text)).toMatch(/^serif,/);
  expect(await family(page, keypath)).toMatch(/^"?Noto Sans Mono"?,/);
  await button(page, 'keypath: sans-serif').click();
  await expect.poll(() => family(page, keypath)).toMatch(/^sans-serif,/);
  expect(await family(page, text)).toMatch(/^serif,/);
  await expect(page.getByLabel('Keypath font')).toHaveText("sans-serif, 'Noto Sans Mono', ui-monospace, monospace");
  await button(page, 'default fonts').click();
  await expect.poll(() => family(page, text)).toMatch(/^"?Noto Sans Mono"?,/);
  await expect.poll(() => family(page, keypath)).toMatch(/^"?Noto Sans Mono"?,/);
});

test('uploaded fonts load from bytes, apply to either target and can be deleted', async ({ page }) => {
  await page.goto('/fonts');
  const buffer = readFileSync('src/lib/fonts/noto-sans-mono-latin-wght-normal.woff2');
  await page.getByLabel('Font file').setInputFiles({ name: 'My Upload.woff2', mimeType: 'font/woff2', buffer });
  await button(page, 'use My Upload for text').click();
  await expect.poll(() => family(page, text)).toMatch(/^"My Upload",/);
  expect(await page.evaluate(() => document.fonts.check('16px "My Upload"', 'A'))).toBe(true);
  await button(page, 'use My Upload for keypaths').click();
  await expect.poll(() => family(page, keypath)).toMatch(/^"My Upload",/);
  await button(page, 'delete My Upload').click();
  await expect.poll(() => family(page, text)).toMatch(/^"?Noto Sans Mono"?,/);
  await expect.poll(() => family(page, keypath)).toMatch(/^"?Noto Sans Mono"?,/);
  expect(await page.evaluate(() => [...document.fonts].some((face) => face.family.includes('My Upload')))).toBe(false);
  await page.getByLabel('Font file').setInputFiles({ name: 'broken.ttf', mimeType: 'font/ttf', buffer: Buffer.from('not a font') });
  await expect(page.getByLabel('Font error')).toHaveText('broken.ttf is not a font');
  expect(await page.evaluate(() => [...document.fonts].some((face) => face.family.includes('broken')))).toBe(false);
});

test('font choices are saved and restored over the options', async ({ page }) => {
  await page.goto('/fonts');
  await button(page, 'text: serif').click();
  await page.reload();
  await expect.poll(() => family(page, text)).toMatch(/^serif,/);
  await page.goto('/fonts?options');
  await expect.poll(() => family(page, keypath)).toMatch(/^"Courier New", monospace$/);
  await button(page, 'keypath: sans-serif').click();
  await page.reload();
  await expect.poll(() => family(page, keypath)).toMatch(/^sans-serif,/);
  await button(page, 'default fonts').click();
  await page.reload();
  await expect.poll(() => family(page, text)).toMatch(/^"?Noto Sans Mono"?,/);
  await expect.poll(() => family(page, keypath)).toMatch(/^"?Noto Sans Mono"?,/);
});

test('Keyflow options choose initial fonts', async ({ page }) => {
  await page.goto('/fonts?options');
  await expect.poll(() => family(page, text)).toMatch(/^serif,/);
  await expect.poll(() => family(page, keypath)).toMatch(/^"Courier New", monospace$/);
});

test('the default font turns on OpenType zero; chosen fonts keep their own zero', async ({ page }) => {
  await page.goto('/fonts');
  await page.evaluate(async () => {
    const root = document.querySelector('.keyflow')!;
    for (const [id, features] of [['zero-on', ''], ['zero-off', 'normal']]) {
      const span = Object.assign(document.createElement('span'), { id, textContent: '0' });
      if (features) span.style.fontFeatureSettings = features;
      root.prepend(span);
    }
    await document.fonts.load('48px "Noto Sans Mono"', '0');
  });
  const features = (selector: string) => page.evaluate((selector) => getComputedStyle(document.querySelector(selector)!).fontFeatureSettings, selector);
  expect(await features('#zero-on')).toBe('"zero"');
  expect(await features(keypath)).toBe('"zero"');
  await button(page, 'text: serif').click();
  await expect.poll(() => features('#zero-on')).toBe('normal');
  expect(await features(keypath)).toBe('"zero"');
  await button(page, 'default fonts').click();
  await expect.poll(() => features('#zero-on')).toBe('"zero"');
});
