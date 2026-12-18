import { test, expect, type Page } from '@playwright/test';

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
const themeButton = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`${name}$`) });

test('system preference persists, follows live OS changes, and cycles back to explicit themes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/flow');
  await themeButton(page, 'light').click();
  await themeButton(page, 'dark').click();
  await expect(themeButton(page, 'system')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe('rgb(0, 0, 0)');
  await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('keyflow:theme_id'))).toBe('system');
  await page.reload();
  await expect(themeButton(page, 'system')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(0, 0, 0)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => background(page)).toBe('rgb(255, 255, 255)');
  await themeButton(page, 'system').click();
  await expect(themeButton(page, 'light')).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe('rgb(255, 255, 255)');
  await themeButton(page, 'light').click();
  await expect.poll(() => background(page)).toBe('rgb(0, 0, 0)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => background(page)).toBe('rgb(0, 0, 0)');
});

test('initial system mode resolves custom palettes and stops tracking on unmount', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/themes');
  await expect(themeButton(page, 'system')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(221, 238, 255)');
  await expect(page.getByLabel('Resolved palette')).toHaveText('paper');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe('rgb(17, 34, 51)');
  await expect(page.getByLabel('Resolved palette')).toHaveText('night');
  await page.getByLabel('Mount Keyflow').uncheck();
  await page.emulateMedia({ colorScheme: 'light' });
  // Rendering two frames lets the media-query event finish before checking cleanup.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect.poll(() => background(page)).toBe('rgb(17, 34, 51)');
  await page.getByLabel('Mount Keyflow').check();
  await expect(themeButton(page, 'system')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(221, 238, 255)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe('rgb(17, 34, 51)');
});

test('system mode works without preference storage', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, { get() { throw new Error('Storage blocked'); } });
    }
  });
  await page.goto('/themes');
  await expect(themeButton(page, 'system')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(221, 238, 255)');
  await themeButton(page, 'system').click();
  await expect(themeButton(page, 'night')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(17, 34, 51)');
});

test('invalid saved IDs fall back to the existing initial theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('keyflow:theme_id', '999'));
  await page.goto('/flow');
  await expect(themeButton(page, 'light')).toBeVisible();
  await expect.poll(() => background(page)).toBe('rgb(255, 255, 255)');
});

test('preferences survive closing the window, and earlier session values migrate', async ({ page, context }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('keyflow:theme_id')) sessionStorage.setItem('keyflow:theme_id', '1');
  });
  await page.goto('/flow');
  await expect(themeButton(page, 'dark')).toBeVisible(); // migrated from sessionStorage
  await expect.poll(() => page.evaluate(() => localStorage.getItem('keyflow:theme_id'))).toBe('1');
  await page.close();
  const next = await context.newPage(); // a new window starts with empty sessionStorage
  await next.goto('/flow');
  await expect(themeButton(next, 'dark')).toBeVisible();
});

test('shortcut tints are opaque and stronger in dark color schemes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/flow');
  const button = themeButton(page, '(dark|light|system)').locator('.button');
  const tint = () => button.evaluate((node) => ({
    scheme: document.documentElement.getAttribute('data-keyflow-scheme'),
    strength: getComputedStyle(node).getPropertyValue('--tint-strength').trim(),
    background: getComputedStyle(node.querySelector('.content')!).backgroundColor
  }));
  const light = await tint();
  expect(light).toMatchObject({ scheme: 'light', strength: '12.5%' });
  expect(light.background).toMatch(/^(rgb|color)\((?!.*\/)/);
  await themeButton(page, 'light').click();
  await expect.poll(async () => (await tint()).scheme).toBe('dark');
  const dark = await tint();
  expect(dark.strength).toBe('25%');
  expect(dark.background).toMatch(/^(rgb|color)\((?!.*\/)/);
  // Implementers can override a strength for every scheme.
  await page.evaluate(() => document.documentElement.style.setProperty('--keyflow-shortcut-tint-strength', '40%'));
  expect((await tint()).strength).toBe('40%');
});
