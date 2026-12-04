import { test, expect, type Page } from '@playwright/test';
const root = (page: Page) => page.locator('.viewport');
const scrollTop = (page: Page) => root(page).evaluate((node) => node.scrollTop);
/** Element edges relative to the scroll viewport's top edge. */
const edges = (page: Page, id: string) => page.locator(`#${id}`).evaluate((node) => {
  const viewport = node.closest('[data-keyflow-scroll-viewport]')!.getBoundingClientRect(), rect = node.getBoundingClientRect();
  return { top: rect.top - viewport.top, bottom: rect.bottom - viewport.top };
});
const settle = async (page: Page) => {
  let previous = -1;
  await expect.poll(async () => { const now = await scrollTop(page); const stable = now === previous; previous = now; return stable; }, { intervals: [150] }).toBe(true);
};

test.describe('lockstep paging around must_view blocks', () => {
  let page_pixels = 0;
  test.beforeEach(async ({ page }) => {
    await page.goto('/mustview');
    await expect(page.locator('#short')).toBeVisible();
    // A full page step from a position where no block is cut off measures the page size.
    await root(page).evaluate((node) => { node.scrollTop = 1200; });
    await settle(page);
    await page.keyboard.press('PageDown'); await settle(page);
    page_pixels = await scrollTop(page) - 1200;
    expect(page_pixels).toBeGreaterThan(0);
    await root(page).evaluate((node) => { node.scrollTop = 0; }); await settle(page);
  });

  test('paging down aligns a partially hidden block to the top when its hidden part is under a page', async ({ page }) => {
    const before = await edges(page, 'short');
    expect(before.top).toBeGreaterThan(0);
    expect(before.top).toBeLessThan(page_pixels);
    expect(before.bottom).toBeGreaterThan(page_pixels);
    await page.keyboard.press('PageDown'); await settle(page);
    expect((await edges(page, 'short')).top).toBeCloseTo(0, 0);
    expect(await scrollTop(page)).toBeCloseTo(before.top, 0);
  });

  test('paging up aligns a partially hidden block to the bottom when its hidden part is under a page', async ({ page }) => {
    const start = (await edges(page, 'short')).top;
    await root(page).evaluate((node, y) => { node.scrollTop = y; }, start + 100); await settle(page);
    const before = await edges(page, 'short');
    expect(before.top).toBeLessThan(0);
    expect(before.bottom).toBeLessThan(page_pixels);
    await page.keyboard.press('PageUp'); await settle(page);
    expect((await edges(page, 'short')).bottom).toBeCloseTo(page_pixels, 0);
  });

  test('blocks whose hidden part exceeds a page are paged through normally', async ({ page }) => {
    const start = (await edges(page, 'tall')).top;
    const down_from = start - 100;
    await root(page).evaluate((node, y) => { node.scrollTop = y; }, down_from); await settle(page);
    await page.keyboard.press('PageDown'); await settle(page);
    expect(await scrollTop(page)).toBeCloseTo(down_from + page_pixels, 0);
    const end = (await edges(page, 'tall')).bottom + await scrollTop(page);
    const up_from = end - page_pixels + 100;
    await root(page).evaluate((node, y) => { node.scrollTop = y; }, up_from); await settle(page);
    await page.keyboard.press('PageUp'); await settle(page);
    expect(await scrollTop(page)).toBeCloseTo(up_from - page_pixels, 0);
  });
});

test('page_windows cuts the viewport into pages of its own size, starting a page at a cut-off must_view block', async ({ page }) => {
  await page.goto('/mustview');
  await expect(page.locator('#short')).toBeVisible();
  const height = await page.locator('[data-keyflow-scroll-viewport]').evaluate((node) => node.clientHeight);
  const pages = await page.evaluate(() => (window as unknown as { pages: () => { start: number; end: number }[] }).pages());
  const size = Math.floor(height / 32) * 32;
  for (const { start, end } of pages) expect(end - start).toBe(size);
  expect(pages[0].start).toBe(0);
  // The short block (500–900) is cut by the first page's end, so the second page starts at it.
  expect(pages[1].start).toBe(500);
  // The pages reach the end of the content, and none is clamped back.
  expect(pages.at(-1)!.end).toBeGreaterThanOrEqual(5900);
  for (let i = 1; i < pages.length; i++) expect(pages[i].start).toBeGreaterThan(pages[i - 1].start);
});

test('an offscreen camera pages by its own full size, not the part inside the window', async ({ page }) => {
  await page.goto('/mustview?offscreen');
  await expect(page.locator('#short')).toBeAttached();
  const pages = await page.evaluate(() => (window as unknown as { pages: () => { start: number; end: number }[] }).pages());
  // The viewport is 3000px tall, far below the window, and starts off screen.
  expect(pages[0].end - pages[0].start).toBe(Math.floor(3000 / 32) * 32);
});

test('vertically too, a cut-off must_view block is dimmed and a fully visible one is not', async ({ page }) => {
  await page.goto('/mustview');
  const short = page.locator('#short');
  await expect(short).toBeVisible();
  const opacity = () => short.evaluate((node) => Number(getComputedStyle(node).opacity));
  await expect.poll(opacity).toBe(0.5);
  await page.keyboard.press('PageDown');
  await expect.poll(opacity).toBe(1);
  await expect(short).toHaveAttribute('data-keyflow-must-view', '');
});

test('an offscreen viewport never dims its blocks', async ({ page }) => {
  await page.goto('/mustview?offscreen');
  await expect(page.locator('#short')).toBeAttached();
  await page.waitForTimeout(300);
  expect(await page.locator('#short').evaluate((node) => (node as HTMLElement).style.opacity)).toBe('');
});
