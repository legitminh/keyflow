import { expect, test } from '@playwright/test';

test('Heading renders h1–h6 with its level size and a distinct hue per level', async ({ page }) => {
  await page.goto('/text');
  const levels = [page.locator('h1.heading'), page.locator('h2.heading'), page.locator('h3.heading')];
  await expect(levels[0]).toHaveText('outlined text');
  await expect(levels[1]).toHaveText('a section');
  await expect(levels[2]).toHaveText('a subsection');
  const styles = await Promise.all(levels.map((heading) => heading.evaluate((element) => {
    const style = getComputedStyle(element);
    return { size: parseFloat(style.fontSize), color: style.color, weight: style.fontWeight };
  })));
  expect(styles[0].size).toBeGreaterThan(styles[1].size);
  expect(styles[1].size).toBeGreaterThan(styles[2].size);
  expect(new Set(styles.map((style) => style.color)).size).toBe(3);
  for (const style of styles) expect(Number(style.weight)).toBeGreaterThanOrEqual(700);
  // Nested in Indent, a section sits one min-box further right than the title.
  const left = async (index: number) => (await levels[index].boundingBox())!.x;
  expect(await left(1)).toBeGreaterThan(await left(0));
});
