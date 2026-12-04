import { test, expect, type Page } from '@playwright/test';
const viewport = (page: Page, pane: string) => page.locator(`#${pane} [data-keyflow-scroll-viewport]`);
const position = (page: Page, pane: string) => viewport(page, pane).evaluate((node) => ({ top: node.scrollTop, left: node.scrollLeft }));
const settle = async (page: Page, pane: string) => {
  let previous = '';
  await expect.poll(async () => { const now = JSON.stringify(await position(page, pane)); const stable = now === previous; previous = now; return stable; }, { intervals: [150] }).toBe(true);
};
/** Whole boxes (32px) of a length: a page of that viewport. */
const page_of = (pixels: number) => Math.floor(pixels / 32) * 32;

test('each viewport keeps its own position and pages by its own size', async ({ page }) => {
  await page.goto('/viewports');
  await expect(page.getByText('left 0', { exact: true })).toBeVisible();
  const left = viewport(page, 'left'), right = viewport(page, 'right');
  await expect(page.locator('#left [data-keyflow-scroll-controls]')).toBeVisible();
  await expect(page.locator('#right [data-keyflow-scroll-controls]')).toBeVisible();
  const height = await left.evaluate((node) => node.clientHeight), width = await right.evaluate((node) => node.clientWidth);

  await page.keyboard.press('j'); await settle(page, 'left');
  expect((await position(page, 'left')).top).toBe(page_of(height));
  expect(await position(page, 'right')).toEqual({ top: 0, left: 0 });

  await page.keyboard.press('l'); await settle(page, 'right');
  expect((await position(page, 'right')).left).toBe(page_of(width));
  expect((await position(page, 'left')).top).toBe(page_of(height));

  // Every press pages, however quickly the next one follows.
  await page.keyboard.press('j'); await settle(page, 'left');
  expect((await position(page, 'left')).top).toBe(2 * page_of(height));
  await page.keyboard.press('k'); await settle(page, 'left');
  expect((await position(page, 'left')).top).toBe(page_of(height));
  await page.keyboard.press('h'); await settle(page, 'right');
  expect((await position(page, 'right')).left).toBe(0);
});

test('lockstep wheel pages only the viewport under the pointer', async ({ page }) => {
  await page.goto('/viewports');
  await expect(page.getByText('left 0', { exact: true })).toBeVisible();
  await viewport(page, 'right').hover();
  await page.mouse.wheel(0, 120); await settle(page, 'right');
  expect((await position(page, 'right')).left).toBeGreaterThan(100);
  expect((await position(page, 'left')).top).toBe(0);
  await viewport(page, 'left').hover();
  await page.mouse.wheel(0, 120); await settle(page, 'left');
  expect((await position(page, 'left')).top).toBeGreaterThan(100);
});
