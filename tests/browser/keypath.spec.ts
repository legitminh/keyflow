import { test, expect } from '@playwright/test';

test('keypath toggle hides labels, keeps shortcuts working, and persists', async ({ page }) => {
  await page.goto('/flow');
  const counter = page.getByRole('button', { name: /count: 0/ });
  await counter.click({ trial: true });
  await expect(counter.locator('.pending_route')).not.toBeEmpty();
  const shortcut = await counter.locator('.pending_route').innerText();

  await page.getByRole('button', { name: /keypaths shown$/ }).click();
  await expect(page.getByRole('button', { name: /keypaths hidden$/ })).toBeVisible();
  await expect(page.locator('.route')).toHaveCount(0);
  // Shortcut colors stay as an indicator without the labels.
  await expect(counter.locator('.colored')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('keyflow:keypath_visible'))).toBe('false');

  await page.keyboard.type(shortcut);
  await expect(page.getByRole('button', { name: /count: 1/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /keypaths hidden$/ })).toBeVisible();
  await expect(page.locator('.route')).toHaveCount(0);
  await page.getByRole('button', { name: /keypaths hidden$/ }).click();
  await expect(page.getByRole('button', { name: /count: 0/ }).locator('.pending_route')).not.toBeEmpty();
});

test('auto keypath visibility follows the device pointer until the user chooses', async ({ browser }) => {
  const desktop = await browser.newPage();
  await desktop.goto('/flow?keypath-auto');
  await expect(desktop.getByRole('button', { name: /keypaths shown$/ })).toBeVisible();
  await desktop.close();

  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const touch = await context.newPage();
  await touch.goto('/flow?keypath-auto');
  await expect(touch.getByRole('button', { name: /keypaths hidden$/ })).toBeVisible();
  await expect(touch.locator('.route')).toHaveCount(0);
  expect(await touch.evaluate(() => localStorage.getItem('keyflow:keypath_visible'))).toBeNull();
  await touch.getByRole('button', { name: /keypaths hidden$/ }).click();
  await touch.reload();
  await expect(touch.getByRole('button', { name: /keypaths shown$/ })).toBeVisible();
  await context.close();
});

test('a keypath that would push its button off screen is not displayed, without flicker', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto('/flow?keypath-fit');
  const button = page.getByRole('button', { name: /fit: 0/ });
  const route = button.locator('.route');
  await expect(button.locator('.pending_route')).not.toBeEmpty();
  // Keep the keypath on the button's line, so it widens the button instead of wrapping.
  await page.addStyleTag({ content: '[data-testid="fit-row"] .button { flex-wrap: nowrap; }' });
  // Place the button so it fits without its keypath but not with it.
  await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('[data-testid="fit-row"]')!;
    const spacer = document.querySelector<HTMLElement>('[data-testid="fit-spacer"]')!;
    const display = row.querySelector<HTMLElement>('.button')!, keypath = display.querySelector<HTMLElement>('.route')!;
    const without = display.getBoundingClientRect().width - keypath.getBoundingClientRect().width;
    spacer.style.width = `${document.documentElement.clientWidth - row.getBoundingClientRect().left - without - 4}px`;
  });
  await expect(route).toHaveClass(/too_big/);
  await expect(route).toBeHidden();
  // Stable: sample for a while; the keypath must never come back.
  const states = await page.evaluate(async () => {
    const node = document.querySelector('[data-testid="fit-row"] .route')!;
    const seen = new Set<boolean>();
    for (let frame = 0; frame < 40; frame++) {
      seen.add(getComputedStyle(node).visibility === 'hidden');
      await new Promise(requestAnimationFrame);
    }
    return [...seen];
  });
  expect(states).toEqual([true]);
  // It stays partly off screen, so like any such button it has no shortcut until it fits.
  await expect(button.locator('.colored')).toHaveCount(0);
  // The hidden keypath keeps its space: the button is as wide as with the keypath shown.
  const [width, keypathWidth] = await button.locator('.button').evaluate((node) =>
    [node.getBoundingClientRect().width, node.querySelector('.route')!.getBoundingClientRect().width]);
  expect(keypathWidth).toBeGreaterThan(0);
  expect(width).toBeGreaterThan(keypathWidth);
  // With room again, the keypath returns.
  await page.evaluate(() => { document.querySelector<HTMLElement>('[data-testid="fit-spacer"]')!.style.width = '0px'; });
  await expect(route).not.toHaveClass(/too_big/);
  await expect(button.locator('.pending_route')).toBeVisible();
});

test('a keypath that wraps its button past the bottom edge is not displayed', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto('/flow?keypath-fit');
  const button = page.getByRole('button', { name: /fit: 0/ });
  await expect(button.locator('.pending_route')).not.toBeEmpty();
  // Squeeze the button so its keypath wraps onto its own line, then place its single-line
  // height exactly above the bottom edge: with the keypath it would cross it.
  const placed = await page.evaluate(async () => {
    const row = document.querySelector<HTMLElement>('[data-testid="fit-row"]')!;
    const spacer = document.querySelector<HTMLElement>('[data-testid="fit-spacer"]')!;
    const display = row.querySelector<HTMLElement>('.button')!, keypath = display.querySelector<HTMLElement>('.route')!;
    const without = display.getBoundingClientRect().width - keypath.getBoundingClientRect().width;
    spacer.style.width = `${row.getBoundingClientRect().width - without - 2}px`;
    await new Promise(requestAnimationFrame);
    const line = keypath.getBoundingClientRect().height, rect = display.getBoundingClientRect();
    const viewport = document.querySelector<HTMLElement>('.viewport')!;
    row.style.marginTop = `${viewport.getBoundingClientRect().bottom - 2 - line - rect.top}px`;
    return rect.height > line * 1.5;
  });
  expect(placed).toBe(true);
  await expect(button.locator('.route')).toBeHidden();
  // The wrapped keypath keeps its line: the button stays two lines tall.
  const [height, line] = await button.locator('.button').evaluate((node) =>
    [node.getBoundingClientRect().height, node.querySelector('.route')!.getBoundingClientRect().height]);
  expect(height).toBeGreaterThan(line * 1.5);
  // It stays partly off screen, so like any such button it has no shortcut until it fits.
  await expect(button.locator('.colored')).toHaveCount(0);
});
