import { test, expect, type Page } from '@playwright/test';

const values = (page: Page) => page.getByLabel('Values', { exact: true });
async function edit(page: Page, name: string, keys: (page: Page) => Promise<void>) {
  await page.getByRole('button', { name, exact: true }).click();
  const field = page.getByRole('textbox', { name, exact: true });
  await expect(field).toBeFocused();
  await keys(page);
  await page.keyboard.press('Enter');
  await expect(field).toBeHidden();
}
const replace = (text: string) => async (page: Page) => {
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
};

test('a NumberBox without min/max keeps the number typed', async ({ page }) => {
  await page.goto('/regressions');
  for (const [typed, stored] of [['2', '2'], ['42', '42'], ['1.5', '1.5'], ['-7.26', '-7.3'], ['3,4', '3.4']]) {
    await edit(page, 'Free', replace(typed));
    await expect(values(page)).toHaveText(new RegExp(`^${stored.replace('.', '\\.')}\\|`));
  }
  // A decimal comma nudges from the draft like a decimal point does.
  await edit(page, 'Free', async () => { await replace('7,5')(page); await page.keyboard.press('ArrowUp'); });
  await expect(values(page)).toHaveText(/^7\.6\|/);
});

test('NumberBox keeps precision it does not display', async ({ page }) => {
  await page.goto('/regressions');
  await expect(values(page)).toHaveText('0|0.126|5e-7');
  // Entering and leaving is not an edit.
  await edit(page, 'Precise', async () => {});
  await edit(page, 'Tiny', async () => {});
  await expect(values(page)).toHaveText('0|0.126|5e-7');
  // Steps smaller than the displayed digits still accumulate.
  await edit(page, 'Precise', async () => { for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp'); });
  await expect(values(page)).toHaveText('0|0.129|5e-7');
});

test('marked text cut short by maxlength never replaces the text after it', async ({ page }) => {
  await page.goto('/regressions');
  await page.getByRole('button', { name: 'Composed', exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Composed', exact: true });
  await expect(field).toBeFocused();
  await field.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(2, 2));
  await page.getByTestId('compose').click();
  await expect(field).toHaveValue('abQcd');
});

test('switching themes drops custom properties the new theme does not define', async ({ page }) => {
  await page.goto('/regressions');
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  await expect.poll(accent).toBe('#ff0000');
  await page.getByRole('button', { name: /plain theme/ }).click();
  await expect.poll(accent).toBe('');
});

test('initial options are not saved as if the user had chosen them', async ({ page }) => {
  const size = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--min-box'));
  await page.goto('/regressions?min-box=32');
  await expect.poll(size).toBe('32px');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  // The app ships new defaults: a visitor who never chose gets them.
  await page.goto('/regressions?min-box=40&theme=1');
  await expect.poll(size).toBe('40px');
  await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  // A real choice is still saved and wins.
  await page.goto('/regressions');
  await page.getByRole('button', { name: /plain theme/ }).click();
  await page.goto('/regressions?theme=0');
  await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
});

test('the default box size follows the root font size of the user', async ({ page }) => {
  const size = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--min-box'));
  await page.goto('/flow');
  await expect.poll(size).toBe('48px');
  // The browser's own font size setting.
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard: 20 } });
  await page.reload();
  await expect.poll(size).toBe('60px');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('ArrowUp from the menu panel itself focuses the last control', async ({ page }) => {
  await page.goto('/regressions?menu');
  await page.getByRole('button', { name: 'menu', exact: true }).click();
  await expect(page.getByRole('button', { name: /one$/ })).toBeFocused();
  await page.locator('.subkeyframe-panel').evaluate((node: HTMLElement) => node.focus());
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('button', { name: /two$/ })).toBeFocused();
});

test('a cancelled swipe does not leak into a gesture in a nested viewport', async ({ page }) => {
  await page.goto('/regressions?nested');
  await expect(page.getByTestId('inner')).toBeVisible();
  const scrolled = await page.evaluate(async () => {
    const touch = (target: Element, type: string, y: number) => {
      const point = new Touch({ identifier: 1, target, clientX: 50, clientY: y });
      const ended = type === 'touchend' || type === 'touchcancel';
      target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: ended ? [] : [point], changedTouches: [point] }));
    };
    const outer = document.querySelector('[data-testid="outer"]')!, inner = document.querySelector('[data-testid="inner"]')!;
    touch(outer, 'touchstart', 400); touch(outer, 'touchcancel', 400);
    touch(inner, 'touchstart', 300); touch(inner, 'touchmove', 200); touch(inner, 'touchend', 200);
    await new Promise((resolve) => setTimeout(resolve, 600));
    return document.querySelector('[data-keyflow-scroll-viewport]')!.scrollTop;
  });
  expect(scrolled).toBe(0);
});

test('keypaths that fit are measured without changing the layout', async ({ page }) => {
  await page.goto('/regressions?buttons=40');
  await expect(page.locator('.pending_route').first()).not.toBeEmpty();
  const writes = await page.evaluate(async () => {
    let count = 0;
    const observer = new MutationObserver((records) => { count += records.length; });
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-keyflow-measure'] });
    const viewport = document.querySelector('[data-keyflow-scroll-viewport]')!;
    for (let i = 0; i < 10; i++) { viewport.scrollTop = i % 2; await new Promise(requestAnimationFrame); }
    await new Promise(requestAnimationFrame);
    observer.disconnect();
    return count;
  });
  // Only buttons cut by the viewport's edge need the second measurement, never all of them.
  expect(writes).toBeLessThan(10 * 8);
});
