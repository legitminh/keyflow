import { test, expect, type Page } from '@playwright/test';
const stack = (page: Page) => page.getByLabel('Frame stack');
const file = (page: Page) => page.getByRole('region', { name: 'File', exact: true });
const button = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`${label}$`) });
let errors: string[];
test.beforeEach(async ({ page }) => { errors = []; page.on('pageerror', (error) => errors.push(error.message)); await page.goto('/menus'); });
test.afterEach(() => { expect(errors).toEqual([]); });

test('a dropdown owns its frame, focuses its first item, selects, and restores its trigger', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'File', exact: true });
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(stack(page)).toHaveText('root → File');
  await expect(button(page, 'New file')).toBeFocused();
  const backs = file(page).getByRole('button', { name: /back$/ });
  await expect(backs).toHaveCount(1);
  expect(await backs.first().evaluate((node) => node.getBoundingClientRect().width))
    .toBeLessThan(await file(page).evaluate((node) => node.getBoundingClientRect().width));
  await expect(page.getByRole('button', { name: 'Tools', exact: true })).toBeDisabled();
  await button(page, 'New file').click();
  await expect(file(page)).toHaveCount(0);
  await expect(stack(page)).toHaveText('root');
  await expect(trigger).toBeFocused();
  await expect(page.getByLabel('Selected item')).toHaveText('New file');
  await expect(page.getByLabel('Menu sessions')).toHaveText('Entries: 1; exits: 1; selections: 1');
});

test('automatic/static item routes work and disabled items have no action or reserved shortcut', async ({ page }) => {
  await page.keyboard.press('f');
  await expect(button(page, 'Delete file')).toBeDisabled();
  await button(page, 'Delete file').dispatchEvent('click');
  await page.keyboard.press('x');
  await expect(page.getByLabel('Selected item')).toHaveText('none');
  await expect(stack(page)).toHaveText('root → File');
  await page.keyboard.press('p');
  await expect(stack(page)).toHaveText('root → File');
  await expect(page.getByLabel('Selected item')).toHaveText('Pin menu');
  const route = (await button(page, 'New file').locator('.pending_route').textContent())!;
  await page.keyboard.type(route);
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Selected item')).toHaveText('New file');
  await page.keyboard.press('f'); await page.keyboard.press('o');
  await expect(page.getByLabel('Selected item')).toHaveText('Open file');
  await expect(stack(page)).toHaveText('root');
});

test('a button disabled since it mounted keeps the width of a keypath, invisibly', async ({ page }) => {
  await page.keyboard.press('f');
  const enabled = (await button(page, 'New file').locator('.pending_route').textContent())!;
  const reserved = button(page, 'Rename file').locator('.reserved_route');
  await expect(reserved).toHaveCSS('visibility', 'hidden');
  await expect(reserved).toHaveAttribute('aria-hidden', 'true');
  await expect(button(page, 'Rename file').locator('.pending_route')).toHaveCount(0);
  // Same width as an assigned keypath, so enabling the button later does not reflow its row.
  const widths = await Promise.all([button(page, 'New file').locator('.pending_route'), reserved]
    .map((locator) => locator.evaluate((node) => node.getBoundingClientRect().width)));
  expect(enabled.length).toBeGreaterThan(0);
  expect(widths[1]).toBeCloseTo(widths[0], 0);
});

test('nested dropdowns mask their parent and Escape/Back return one frame at a time', async ({ page }) => {
  await page.keyboard.press('f'); await page.keyboard.press('m'); await page.keyboard.press('a');
  await expect(stack(page)).toHaveText('root → File → More → Advanced');
  await expect(button(page, 'New file')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root → File → More');
  await expect(page.getByRole('button', { name: 'Advanced', exact: true })).toBeFocused();
  await page.getByRole('region', { name: 'More', exact: true }).getByRole('button', { name: /back$/ }).click();
  await expect(stack(page)).toHaveText('root → File');
  await expect(page.getByRole('button', { name: 'More', exact: true })).toBeFocused();
  await page.keyboard.press('m'); await page.keyboard.press('c');
  await expect(stack(page)).toHaveText('root → File');
  await expect(page.getByLabel('Selected item')).toHaveText('Copy');
  await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByRole('button', { name: 'File', exact: true })).toBeFocused();
});

test('custom content inherits the frame and can extend the list or embed a nested editor', async ({ page }) => {
  await page.keyboard.press('f');
  await button(page, 'Custom action').click();
  await expect(page.getByLabel('Selected item')).toHaveText('Custom action');
  await expect(stack(page)).toHaveText('root');
  await page.keyboard.press('f'); await page.keyboard.press('u'); await page.keyboard.press('t');
  await expect(page.getByRole('textbox', { name: 'Menu notes', exact: true })).toBeFocused();
  await expect(stack(page)).toHaveText('root → File → Custom submenu → textbox');
  await page.keyboard.type('saved'); await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root → File → Custom submenu');
  await button(page, 'Close custom submenu').click();
  await expect(stack(page)).toHaveText('root → File');
});

test('API, binding, external stack pops and closing a parent synchronize open state once', async ({ page }) => {
  const open = page.getByRole('button', { name: 'Open through API' });
  await open.dispatchEvent('click'); await open.dispatchEvent('click');
  await expect(page.getByLabel('Menu sessions')).toHaveText('Entries: 1; exits: 0; selections: 0');
  await page.keyboard.press('m'); await page.keyboard.press('a');
  await page.getByRole('button', { name: 'Close through API' }).dispatchEvent('click');
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Open binding')).toHaveText('false');
  await page.getByRole('button', { name: 'Toggle binding' }).dispatchEvent('click');
  await expect(stack(page)).toHaveText('root → File');
  await page.getByRole('button', { name: 'Pop frame externally' }).dispatchEvent('click');
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Open binding')).toHaveText('false');
  await expect(page.getByLabel('Menu sessions')).toHaveText('Entries: 2; exits: 2; selections: 0');
});

test('arrow navigation skips disabled items and Home/End focus boundaries', async ({ page }) => {
  await page.keyboard.press('f');
  await expect(button(page, 'New file')).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(button(page, 'Open file')).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(button(page, 'Pin menu')).toBeFocused();
  await page.keyboard.press('End'); await expect(page.getByRole('button', { name: 'Custom submenu', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(file(page).getByRole('button', { name: /back$/ })).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(button(page, 'New file')).toBeFocused();
  await page.keyboard.press('Home'); await expect(file(page).getByRole('button', { name: /back$/ })).toBeFocused();
});

test('a menu repeats back when its outer panel is the scrolling container', async ({ page }) => {
  await page.keyboard.press('f');
  const panel = file(page), backs = panel.getByRole('button', { name: /back$/ });
  await expect(backs).toHaveCount(1);
  await panel.evaluate((node) => {
    const viewport = node.querySelector<HTMLElement>('.subkeyframe-viewport')!;
    node.style.maxHeight = '120px';
    node.style.overflow = 'auto';
    viewport.style.overflow = 'visible';
    viewport.style.flex = 'none';
    window.dispatchEvent(new Event('resize'));
  });
  await expect(backs).toHaveCount(2);
  expect((await backs.first().boundingBox())!.y).toBeLessThan((await backs.last().boundingBox())!.y);
});

test('outside input closes the entire open dropdown tree without consuming the clicked action', async ({ page }) => {
  await page.keyboard.press('f'); await page.keyboard.press('m');
  await page.getByRole('button', { name: 'Outside action', exact: true }).click();
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Selected item')).toHaveText('outside');
  await expect(page.getByLabel('Open binding')).toHaveText('false');
});

test('reactive triggers and item lists update without leaving stale bindings', async ({ page }) => {
  await page.keyboard.press('f');
  await page.getByLabel('Exit key').selectOption('F2');
  await page.keyboard.press('Escape'); await expect(stack(page)).toHaveText('root → File');
  await page.getByRole('button', { name: 'Remove item', exact: true }).dispatchEvent('click');
  await page.getByRole('button', { name: 'Add item', exact: true }).dispatchEvent('click');
  await expect(button(page, 'Open file')).toHaveCount(0);
  await page.keyboard.press('o'); await expect(stack(page)).toHaveText('root → File');
  await page.keyboard.press('z'); await expect(page.getByLabel('Selected item')).toHaveText('Added item');
  await page.keyboard.press('f'); await page.keyboard.press('F2'); await expect(stack(page)).toHaveText('root');
  await page.getByLabel('Entry key').selectOption('none');
  await page.keyboard.press('f'); await expect(stack(page)).toHaveText('root');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(stack(page)).toHaveText('root → File');
});

test('disabling or unmounting a parent unwinds all descendants and permits clean reuse', async ({ page }) => {
  await page.keyboard.press('f'); await page.keyboard.press('m');
  await page.getByLabel('Disable menu').check();
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByRole('button', { name: 'File', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Open through API' }).click(); await expect(stack(page)).toHaveText('root');
  await page.getByLabel('Disable menu').uncheck();
  await page.keyboard.press('f'); await page.keyboard.press('u'); await page.keyboard.press('t');
  await page.getByLabel('Mount menu').uncheck();
  await expect(stack(page)).toHaveText('root');
  await page.getByLabel('Mount menu').check(); await page.getByRole('heading').click(); await page.keyboard.press('f');
  await expect(stack(page)).toHaveText('root → File');
});

test('external-only trigger UI can be hidden while the API and shortcut still own entry', async ({ page }) => {
  await page.getByLabel('Show trigger').uncheck();
  await expect(page.getByRole('button', { name: 'File', exact: true })).toHaveCount(0);
  await page.getByRole('heading').click();
  await page.keyboard.press('f'); await expect(stack(page)).toHaveText('root → File');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open through API' }).click(); await expect(stack(page)).toHaveText('root → File');
});

test('touch can open a dropdown, enter a submenu, and return to its parent', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 768, height: 1024 } });
  const page = await context.newPage(); await page.goto('/menus');
  await page.getByRole('button', { name: 'File', exact: true }).tap();
  await page.getByRole('button', { name: 'More', exact: true }).tap();
  await expect(stack(page)).toHaveText('root → File → More');
  await page.getByRole('region', { name: 'More', exact: true }).getByRole('button', { name: /back$/ }).first().tap();
  await expect(stack(page)).toHaveText('root → File');
  await context.close();
});

test('an outside control can open another frame after the previous dropdown closes', async ({ page }) => {
  await page.keyboard.press('f'); await page.keyboard.press('m');
  await page.getByRole('button', { name: 'Open tools externally' }).click();
  await expect(stack(page)).toHaveText('root → Tools');
  await expect(page.getByLabel('Open binding')).toHaveText('false');
});

test('programmatic disable/unmount while a descendant owns input disposes the entire subtree', async ({ page }) => {
  const setChecked = async (label: string, value: boolean) => {
    await page.getByLabel(label).evaluate((node: HTMLInputElement, checked) => {
      node.checked = checked; node.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  };
  await page.keyboard.press('f'); await page.keyboard.press('u'); await page.keyboard.press('t');
  await setChecked('Disable menu', true);
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Open binding')).toHaveText('false');
  await expect(page.getByLabel('Menu sessions')).toHaveText('Entries: 1; exits: 1; selections: 0');
  await setChecked('Disable menu', false);
  await page.getByRole('heading').click();
  await page.keyboard.press('f'); await page.keyboard.press('u'); await page.keyboard.press('t');
  await setChecked('Mount menu', false);
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Menu sessions')).toHaveText('Entries: 2; exits: 2; selections: 0');
  await setChecked('Mount menu', true);
  await page.getByRole('heading').click(); await page.keyboard.press('f');
  await expect(stack(page)).toHaveText('root → File');
});

test('initial open state activates one owned frame and nullable exit still provides Back', async ({ page }) => {
  await page.goto('/menus?open');
  await expect(stack(page)).toHaveText('root → File');
  await expect(page.getByLabel('Menu sessions')).toHaveText('Entries: 1; exits: 0; selections: 0');
  await page.getByLabel('Exit key').selectOption({ label: 'Back button only' });
  await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root → File');
  await file(page).getByRole('button', { name: 'back', exact: true }).click();
  await expect(stack(page)).toHaveText('root');
});

test('close policies can retain a dropdown and are inherited by nested lists', async ({ page }) => {
  await page.getByLabel('Close on select').uncheck();
  await page.getByLabel('Close on outside').uncheck();
  await page.getByRole('heading').click();
  await page.keyboard.press('f');
  await page.getByRole('button', { name: 'Outside action', exact: true }).click();
  await expect(stack(page)).toHaveText('root → File');
  await page.keyboard.press('m'); await page.keyboard.press('c');
  await expect(page.getByLabel('Selected item')).toHaveText('Copy');
  await expect(stack(page)).toHaveText('root → File → More');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root');
});

test('an overlay dropdown stacks over the page, scrolls vertically and blocks the page until a choice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.getByRole('button', { name: 'Language', exact: true }).click();
  const overlay = page.locator('.subkeyframe-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay.locator('.subkeyframe-title')).toHaveText('Language');
  await expect(stack(page)).toHaveText('root → Language');
  const backs = overlay.getByRole('button', { name: /back$/ });
  await expect(backs).toHaveCount(2);
  const [topBack, bottomBack, viewportBox] = await Promise.all([
    backs.first().boundingBox(), backs.last().boundingBox(),
    overlay.locator('.subkeyframe-viewport').boundingBox()
  ]);
  expect(topBack!.y).toBeLessThan(bottomBack!.y);
  expect(topBack!.width).toBeLessThan(viewportBox!.width / 2);
  const box = await overlay.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: 390, height: 640 });
  // Never wider than the viewport: no horizontal scrolling anywhere.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await overlay.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  // The page underneath is masked: its controls are covered and its frame is inactive.
  await page.mouse.click(10, 10);
  await expect(stack(page)).toHaveText('root → Language');
  await expect(page.getByRole('button', { name: 'Tools', exact: true })).toBeDisabled();
  // A long list scrolls to its last item.
  const last = button(page, 'Language 40 with a deliberately long name that would overflow a narrow screen');
  await last.scrollIntoViewIfNeeded();
  await last.click();
  await expect(overlay).toHaveCount(0);
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Selected item')).toHaveText(/Language 40/);
});

test('menus open as overlay pages by default and nest to any depth with one-level returns', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  const overlays = page.locator('.subkeyframe-overlay');
  await page.keyboard.press('t');
  await expect(overlays).toHaveCount(1);
  expect(await overlays.first().boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 640 });
  await page.keyboard.press('d'); await page.keyboard.press('e');
  await expect(stack(page)).toHaveText('root → Tools → Deeper → Deepest');
  await expect(overlays).toHaveCount(3);
  await expect(overlays.last().locator('.subkeyframe-title')).toHaveText('Deepest');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await overlays.last().getByRole('button', { name: /back$/ }).first().click();
  await expect(stack(page)).toHaveText('root → Tools → Deeper');
  await expect(page.getByRole('button', { name: 'Deepest', exact: true })).toBeFocused();
  await page.keyboard.press('e'); await page.keyboard.press('b');
  await expect(page.getByLabel('Selected item')).toHaveText('Bottom');
  await expect(stack(page)).toHaveText('root → Tools → Deeper');
  await overlays.last().getByRole('button', { name: /back$/ }).first().click();
  await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root');
  await expect(overlays).toHaveCount(0);
});
