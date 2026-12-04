import { test, expect, type Page } from '@playwright/test';
const root = (page: Page) => page.locator('.viewport');
const scrollLeft = (page: Page) => root(page).evaluate((node) => node.scrollLeft);
/** Element edges relative to the scroll viewport's left edge. */
const edges = (page: Page, id: string) => page.locator(`#${id}`).evaluate((node) => {
  const viewport = node.closest('[data-keyflow-scroll-viewport]')!.getBoundingClientRect(), rect = node.getBoundingClientRect();
  return { left: rect.left - viewport.left, right: rect.right - viewport.left };
});
const settle = async (page: Page) => {
  let previous = -1;
  await expect.poll(async () => { const now = await scrollLeft(page); const stable = now === previous; previous = now; return stable; }, { intervals: [150] }).toBe(true);
};

test('a horizontal Document scrolls sideways and its controls page right and left', async ({ page }) => {
  await page.goto('/horizontal');
  await expect(page.locator('#short')).toBeVisible();
  await expect(root(page)).toHaveAttribute('data-keyflow-scroll-direction', 'horizontal');
  await expect(root(page)).toHaveCSS('overflow-x', 'auto');
  // The world is as wide as its content.
  expect(await root(page).evaluate((node) => node.scrollWidth)).toBeGreaterThan(5000);
  const controls = page.locator('[data-keyflow-scroll-controls]');
  await expect(controls.getByRole('button', { name: /→$/ })).toBeVisible();
  await expect(controls.getByRole('button', { name: /←$/ })).toBeVisible();
  // Paging right stops at a must_view block cut off by the right edge, aligning it to the left edge.
  const before = await edges(page, 'short');
  expect(before.right).toBeGreaterThan(await root(page).evaluate((node) => node.clientWidth));
  await page.keyboard.press('PageDown'); await settle(page);
  expect((await edges(page, 'short')).left).toBeCloseTo(0, 0);
  expect(await root(page).evaluate((node) => node.scrollTop)).toBe(0);
  await page.keyboard.press('PageUp'); await settle(page);
  expect(await scrollLeft(page)).toBe(0);
});

test('lockstep: a wheel turn pages a horizontal Document sideways', async ({ page }) => {
  await page.goto('/horizontal');
  await expect(page.locator('#short')).toBeVisible();
  await root(page).hover();
  await page.mouse.wheel(0, 120); await settle(page);
  expect(await scrollLeft(page)).toBeGreaterThan(100);
});

test('native scrolling: a vertical wheel scrolls a horizontal Document sideways', async ({ page }) => {
  await page.goto('/horizontal?lockstep=false');
  await expect(page.locator('#short')).toBeVisible();
  await root(page).hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => scrollLeft(page)).toBeGreaterThan(200);
  expect(await root(page).evaluate((node) => node.scrollTop)).toBe(0);
});

test('a must_view block cut off by the edge is dimmed, then fades in with the page turn until it sits at the start', async ({ page }) => {
  await page.goto('/horizontal');
  const short = page.locator('#short');
  await expect(short).toBeVisible();
  const opacity = () => short.evaluate((node) => Number(getComputedStyle(node).opacity));
  // Cut by the right edge: half visible.
  await expect.poll(opacity).toBe(0.5);
  // Midway through the page turn it is between half and full.
  const samples: number[] = [];
  await page.keyboard.press('PageDown');
  for (let i = 0; i < 12; i++) { samples.push(await opacity()); await page.waitForTimeout(25); }
  await settle(page);
  expect(samples.some((value) => value > 0.5 && value < 1)).toBe(true);
  // At the start of the viewport, fully in view: full opacity.
  expect((await edges(page, 'short')).left).toBeCloseTo(0, 0);
  await expect.poll(opacity).toBe(1);
  // A block wider than the view is never dimmed.
  expect(await page.locator('#tall').evaluate((node) => getComputedStyle(node).opacity)).toBe('1');
});
