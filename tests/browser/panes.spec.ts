import { test, expect } from '@playwright/test';

test('panes browser lays panes in justified rows within 6–12 cells, each with its keypath, and chooses by key or click', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto('/panes');
  const browser = page.getByRole('group', { name: 'demo panes' });
  const panes = browser.locator('.keyflow-pane');
  await expect(panes).toHaveCount(14);
  const layout = await browser.evaluate((node) => {
    const cell = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--min-box')) || 48;
    const width = node.getBoundingClientRect().width;
    const rows = [...node.querySelectorAll('.keyflow-panes-row')].map((row) => [...row.querySelectorAll<HTMLElement>('.keyflow-pane')].map((pane) => pane.getBoundingClientRect()));
    return { cell, width, rows: rows.map((row) => ({ right: Math.max(...row.map((r) => r.right)) - node.getBoundingClientRect().left, heights: row.map((r) => r.height), widths: row.map((r) => r.width) })) };
  });
  expect(layout.rows.length).toBeGreaterThan(1);
  for (const [index, row] of layout.rows.entries()) {
    for (const size of [...row.heights, ...row.widths]) { expect(size).toBeGreaterThanOrEqual(6 * layout.cell - 0.5); expect(size).toBeLessThanOrEqual(12 * layout.cell + 0.5); }
    // A row shares one height and, except the last, fills the browser's width unless its panes are already at their largest.
    expect(Math.max(...row.heights) - Math.min(...row.heights)).toBeLessThan(0.5);
    if (index < layout.rows.length - 1 && row.widths.some((size) => size < 12 * layout.cell - 0.5)) expect(Math.abs(row.right - layout.width)).toBeLessThan(2);
  }
  // Only the image and its keypath: no captions.
  const first = page.getByRole('button', { name: 'pane 1, 4 by 3' });
  await expect(first.locator('img')).toBeVisible();
  await expect(first.locator('.pending_route')).toBeVisible();
  const keys = await first.locator('.pending_route').innerText();
  for (const key of keys) await page.keyboard.press(key);
  await expect(page.getByRole('status')).toHaveText('chose pane 1, 4 by 3');
  await page.getByRole('button', { name: 'pane 4, 1 by 1' }).click();
  await expect(page.getByRole('status')).toHaveText('chose pane 4, 1 by 1');
  await expect(panes.nth(3)).toHaveClass(/selected/);
});
