import { test, expect, type Page } from '@playwright/test';

const size = async (page: Page) => Number((await page.getByRole('status', { name: 'size' }).innerText()).replace(/\D/g, ''));

test('repeat buttons act once on a tap and keep acting while held, by pointer and by key', async ({ page }) => {
  await page.goto('/repeat');
  const larger = page.getByRole('button', { name: /larger$/ });
  await expect(larger.locator('svg[data-icon="plus"]')).toBeVisible();
  await larger.click();
  await expect.poll(() => size(page)).toBe(11);
  await page.waitForTimeout(600);
  expect(await size(page)).toBe(11);

  // Holding the pointer keeps stepping; releasing stops, with no extra step from the click.
  const box = (await larger.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
  const held = await size(page);
  expect(held).toBeGreaterThan(16);
  await page.waitForTimeout(600);
  expect(await size(page)).toBe(held);

  // Its keypath does the same: a tap is one step, a hold repeats.
  const smaller = page.getByRole('button', { name: /smaller$/ });
  const key = await smaller.locator('.pending_route').innerText();
  await page.keyboard.press(key);
  await expect.poll(() => size(page)).toBe(held - 1);
  await page.keyboard.down(key); await page.waitForTimeout(900); await page.keyboard.up(key);
  const after = await size(page);
  expect(after).toBeLessThan(held - 6);
  await page.waitForTimeout(600);
  expect(await size(page)).toBe(after);
});

test('icons render the common set and the scroll indicator uses arrows', async ({ page }) => {
  await page.goto('/repeat');
  const icons = page.getByRole('group', { name: 'icons' });
  for (const name of ['arrow-up', 'arrow-down', 'arrow-left', 'arrow-right', 'reset', 'x', 'check']) await expect(icons.getByRole('img', { name, exact: true })).toBeVisible();
  await page.goto('/flow');
  await expect(page.getByRole('button', { name: /↓$/ }).locator('svg[data-icon="arrow-down"]')).toBeVisible();
});

test('a fixed key repeats while held too, and a tap acts once', async ({ page }) => {
  await page.goto('/repeat');
  const grow = page.getByRole('button', { name: 'grow', exact: true });
  await expect(grow.locator('.pending_route')).toHaveText('k');
  await page.keyboard.press('k');
  await expect.poll(() => size(page)).toBe(11);
  await page.keyboard.down('k'); await page.waitForTimeout(900); await page.keyboard.up('k');
  const held = await size(page);
  expect(held).toBeGreaterThan(17);
  await page.waitForTimeout(600);
  expect(await size(page)).toBe(held);
  await page.getByRole('button', { name: 'shrink', exact: true }).click();
  await page.waitForTimeout(600);
  expect(await size(page)).toBe(held - 1);
});

test('an accelerating hold is one step as a tap, then smooth and ever faster', async ({ page }) => {
  await page.goto('/repeat');
  const zoom = async () => Number((await page.getByRole('status', { name: 'zoom' }).innerText()).slice(5));
  await page.keyboard.press('m'); await expect.poll(zoom).toBe(101);
  await page.waitForTimeout(500); expect(await zoom()).toBe(101);
  await page.keyboard.down('m'); await page.waitForTimeout(1000); const early = await zoom() - 101;
  await page.waitForTimeout(600); const late = await zoom() - 101 - early; await page.keyboard.up('m');
  expect(late).toBeGreaterThan(early);
  expect(Number.isInteger(await zoom())).toBe(false);
  const end = await zoom(); await page.waitForTimeout(500); expect(await zoom()).toBe(end);
  const out = page.getByRole('button', { name: 'zoom out' });
  await out.click(); await expect.poll(async () => end - await zoom()).toBeCloseTo(1, 1);
});

test('a looping slider turns past its ends, and a tap on an accelerating one is one step', async ({ page }) => {
  await page.goto('/repeat');
  const slider = page.getByRole('slider', { name: 'angle' }), angle = async () => Number(await slider.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowLeft'); await expect.poll(angle).toBe(359);
  await page.waitForTimeout(500); expect(await angle()).toBe(359);
  await page.keyboard.press('ArrowRight'); await expect.poll(angle).toBe(0);
  // Held, it passes the end more than once.
  let last = 0, rounds = 0;
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => { const now = await angle(); if (now < last) rounds++; last = now; return rounds; }, { intervals: [30], timeout: 10_000 }).toBeGreaterThan(1);
  await page.keyboard.up('ArrowRight');
});

test('an exit always shows one escape symbol, and says what it does', async ({ page, browser }) => {
  await page.goto('/repeat');
  const left = page.getByRole('status', { name: 'left' }), exit = page.getByRole('button', { name: 'leave', exact: true });
  await expect(exit).toHaveText('⎋'); await expect(exit).toHaveAttribute('title', 'leave');
  await expect(page.getByRole('button', { name: 'leave by pointer' })).toHaveText('⎋');
  // It is drawn as an icon, by the keypath and by the button itself.
  for (const name of ['leave', 'leave by pointer']) await expect(page.getByRole('button', { name, exact: true }).locator('[data-icon=escape]')).toHaveCount(1);
  await page.keyboard.press('Escape'); await expect(left).toHaveText('left 1');
  await exit.click(); await expect(left).toHaveText('left 2');
  await page.getByRole('button', { name: 'leave by pointer' }).click(); await expect(left).toHaveText('left 3');
  await page.goto('/menus'); await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByRole('region', { name: 'File', exact: true }).getByRole('button', { name: 'back', exact: true })).toHaveText('⎋');
  // Without keypaths, as on a touch screen, the symbol is still there.
  const touch = await (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 800 } })).newPage();
  await touch.goto('/repeat');
  await expect(touch.getByRole('button', { name: 'leave', exact: true })).toHaveText('⎋');
  await touch.context().close();
});
