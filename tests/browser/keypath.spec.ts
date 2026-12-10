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

test('a keypath never gets narrower: a shorter one is padded to the widest shown', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 1400 });
  await page.goto('/scrollframes');
  const routes = page.locator('.route');
  const first = page.locator('.route:has(.pending_route)').first();
  await expect(first.locator('.pending_route')).not.toBeEmpty();
  const lengths = async () => (await page.locator('.pending_route').allTextContents()).map((text) => [...text].length);
  expect(Math.max(...await lengths())).toBeGreaterThan(1);
  // Mark every button with its keypath width now, then reduce how many buttons are visible.
  const before = await routes.evaluateAll((nodes) => nodes.map((node) => {
    const width = node.getBoundingClientRect().width;
    node.closest('.button')!.setAttribute('data-test-width', String(width));
    node.closest('.button')!.setAttribute('data-test-length', String([...(node.querySelector('.pending_route')?.textContent ?? '')].length));
    return width;
  }));
  expect(before.length).toBeGreaterThan(9);
  await page.setViewportSize({ width: 1200, height: 700 });
  await expect.poll(async () => Math.max(...await lengths())).toBe(1);
  const shrunk = await page.locator('.button[data-test-width]').evaluateAll((nodes) => nodes.flatMap((node) => {
    const route = node.querySelector<HTMLElement>(':scope > .route');
    const pendingNode = route?.querySelector<HTMLElement>('.pending_route');
    const reservedNode = route?.querySelector<HTMLElement>('.reserved_route');
    const pending = pendingNode?.textContent ?? '';
    if (!route || !pending) return [];
    return [{ was: Number(node.getAttribute('data-test-width')), now: route.getBoundingClientRect().width,
      shrunkBy: Number(node.getAttribute('data-test-length')) - [...pending].length,
      padding: reservedNode?.textContent ?? '',
      paddingColor: reservedNode && getComputedStyle(reservedNode).backgroundColor,
      pendingColor: pendingNode && getComputedStyle(pendingNode).backgroundColor }];
  }));
  expect(shrunk.length).toBeGreaterThan(0);
  expect(shrunk.some(({ shrunkBy }) => shrunkBy > 0)).toBe(true);
  for (const { was, now, shrunkBy, padding, paddingColor, pendingColor } of shrunk) {
    expect(now).toBeGreaterThanOrEqual(was - .5);
    expect(padding.length).toBeGreaterThanOrEqual(shrunkBy);
    if (shrunkBy > 0) expect(paddingColor).toBe(pendingColor);
  }
});
