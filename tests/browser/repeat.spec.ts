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
