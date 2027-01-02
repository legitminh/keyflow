import { test, expect, type Page } from '@playwright/test';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Externally opened editor', exact: true });
const stack = (page: Page) => page.getByLabel('Frame stack');

async function virtualKey(page: Page, key: string) {
  await page.evaluate(async ({ key, path }) => {
    const { press_virtual_key } = await import(path);
    press_virtual_key(key);
  }, { key, path: `/@fs${process.cwd()}/src/lib/input-events.ts` });
}

test('exit options react during editing; disabling Shift+Enter restores newline input', async ({ page }) => {
  await page.goto('/controls');
  await page.getByRole('button', { name: 'Native API opener', exact: true }).click();
  await editor(page).fill('one');
  await page.getByLabel('Exit on Shift+Enter').uncheck();
  await expect(page.getByRole('status')).toHaveText('Exit with ⎋');
  await editor(page).focus();
  await page.keyboard.press('Shift+Enter');
  await expect(editor(page)).toHaveValue('one\n');
  await virtualKey(page, 'shift');
  await virtualKey(page, 'enter');
  await expect(editor(page)).toHaveValue('one\n\n');
  await virtualKey(page, 'shift');
  await page.getByRole('heading').click();
  await expect(stack(page)).toHaveText('root → textbox');
  await page.getByLabel('Exit on Shift+Enter').check();
  await editor(page).focus();
  await page.keyboard.press('Shift+Enter');
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Editing sessions')).toHaveText('Entries: 1; exits: 1');
  await page.getByRole('button', { name: 'Native API opener', exact: true }).click();
  await page.getByLabel('Exit on outside click').check();
  await expect(page.getByRole('status')).toHaveText('Exit with ⎋ or Shift+Enter or click outside');
  await page.getByLabel('Exit on outside click').uncheck();
  await page.getByRole('textbox', { name: 'Outside field', exact: true }).click();
  await expect(stack(page)).toHaveText('root → textbox');
  await page.getByLabel('Exit on outside click').check();
  await page.getByRole('textbox', { name: 'Outside field', exact: true }).click();
  await expect(stack(page)).toHaveText('root');
});

test('LineTextBox shares the controller, removes pasted and API newlines, and exits on virtual Enter', async ({ page }) => {
  await page.goto('/controls');
  await page.getByRole('button', { name: 'Open title via API', exact: true }).click();
  const title = page.getByRole('textbox', { name: 'Layer title', exact: true });
  await expect(title).toBeFocused();
  await title.fill('first\nsecond\r\nthird');
  await expect(title).toHaveValue('first second third');
  await page.getByRole('button', { name: 'Insert title suggestion' }).click();
  await expect(title).toHaveValue('first second thirdnew line');
  await page.getByRole('button', { name: 'Finish title via API' }).click();
  await expect(title).toBeHidden();
  await page.getByRole('button', { name: 'Open title via API', exact: true }).click();
  await page.getByLabel('Exit on Shift+Enter').uncheck();
  await virtualKey(page, 'enter');
  await expect(title).toBeHidden();
  await expect(page.getByLabel('Field values')).toHaveText('first second thirdnew line|25');
});

test('all client button types can enter one textbox through its public API and restore focus', async ({ page }) => {
  await page.goto('/controls');
  await expect(page.getByRole('button', { name: 'Externally opened editor', exact: true })).toHaveCount(0);
  const names = ['Ordered opener', 'Positional opener', 'Custom interactable opener', 'Absolute opener',
    'Hover opener', 'Positional hover opener', 'Native API opener'];
  for (const [index, name] of names.entries()) {
    const opener = page.getByRole('button', { name: new RegExp(`${name}$`) });
    await opener.click();
    await expect(editor(page)).toBeFocused();
    await expect(stack(page)).toHaveText('root → textbox');
    await editor(page).fill(`session ${index}`);
    await page.keyboard.press('Escape');
    await expect(stack(page)).toHaveText('root');
    await expect(opener).toBeFocused();
    await expect(page.getByLabel('Editing sessions')).toHaveText(`Entries: ${index + 1}; exits: ${index + 1}`);
  }
  await page.getByRole('button', { name: 'Native API opener', exact: true }).click();
  await expect(editor(page)).toHaveValue('session 6');
  await page.getByRole('button', { name: 'Exit via API' }).click();
  await expect(stack(page)).toHaveText('root');
});

test('externally supplied automatic and absolute keyboard paths enter the textbox', async ({ page }) => {
  await page.goto('/controls');
  const opener = page.getByRole('button', { name: 'Hover opener', exact: true });
  await expect(opener.locator('.pending_route')).not.toBeEmpty();
  const route = (await opener.locator('.pending_route').textContent())!;
  await page.keyboard.type(route);
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('z');
  await expect(editor(page)).toBeFocused();
});

test('entry and exit props can change at runtime, including external-only and automatic entry', async ({ page }) => {
  await page.goto('/controls');
  const chooseEntry = async (value: string) => {
    await page.getByLabel('Entry binding').selectOption(value);
    await page.getByRole('heading').click();
  };
  await chooseEntry('t');
  await page.keyboard.press('t');
  await expect(editor(page)).toBeFocused();
  await page.getByLabel('Exit binding').selectOption('F2');
  await editor(page).focus();
  await expect(page.getByRole('status')).toHaveText('Exit with f2 or Shift+Enter');
  await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root → textbox');
  await page.keyboard.press('F2');
  await expect(stack(page)).toHaveText('root');
  await chooseEntry('y');
  await page.keyboard.press('t');
  await expect(stack(page)).toHaveText('root');
  await page.keyboard.press('y');
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('F2');
  await chooseEntry('external');
  await page.keyboard.press('y');
  await expect(stack(page)).toHaveText('root');
  const hover = page.getByRole('button', { name: 'Hover action', exact: true });
  const externalRoute = (await hover.locator('.pending_route').textContent())!;
  await chooseEntry('auto');
  await expect(hover.locator('.pending_route')).not.toHaveText(externalRoute);
  await chooseEntry('external');
  await expect(hover.locator('.pending_route')).toHaveText(externalRoute);
});

test('textbox API respects disabled, active frame, repeated entry, child frames and unmount', async ({ page }) => {
  await page.goto('/controls');
  const open = page.getByRole('button', { name: 'Native API opener', exact: true });
  const exit = page.getByRole('button', { name: 'Exit via API' });
  await page.getByLabel('Disable editor').check();
  await open.click();
  await expect(stack(page)).toHaveText('root');
  await page.getByLabel('Disable editor').uncheck();
  await open.click();
  await open.click();
  await expect(page.getByLabel('Editing sessions')).toHaveText('Entries: 1; exits: 0');
  await page.getByRole('button', { name: 'Push child frame' }).click();
  await open.click();
  await exit.click();
  await expect(stack(page)).toHaveText('root → textbox → child');
  await page.getByRole('button', { name: /Close child$/ }).click();
  await expect(editor(page)).toBeFocused();
  await editor(page).fill('retained');
  await page.getByLabel('Disable editor').check();
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Editing sessions')).toHaveText('Entries: 1; exits: 1');
  await page.getByLabel('Disable editor').uncheck();
  await open.click();
  await expect(editor(page)).toHaveValue('retained');
  await page.getByLabel('Mount editor').uncheck();
  await expect(stack(page)).toHaveText('root');
  await open.click();
  await expect(stack(page)).toHaveText('root');
  await page.getByLabel('Mount editor').check();
  await open.click();
  await expect(editor(page)).toHaveValue('retained');
});

test('built-in entry remains clickable without a binding and supports switching to automatic entry', async ({ page }) => {
  await page.goto('/controls');
  await page.getByLabel('Show built-in entry').check();
  const preview = page.getByRole('button', { name: 'Externally opened editor', exact: true });
  await expect(preview.locator('.route')).toHaveCount(0);
  await preview.click();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await page.getByLabel('Entry binding').selectOption('auto');
  await expect(preview.locator('.pending_route')).not.toBeEmpty();
  await page.getByRole('heading').click();
  await page.keyboard.type((await preview.locator('.pending_route').textContent())!);
  await expect(editor(page)).toBeFocused();
});

for (const name of ['Hover action', 'Positional hover action']) {
  test(`${name} overlays its live route/progress on hover and keyboard focus`, async ({ page }, testInfo) => {
    await page.goto('/controls');
    const button = page.getByRole('button', { name, exact: true });
    await button.scrollIntoViewIfNeeded();
    const route = button.locator('.route');
    await expect(button.locator('.pending_route')).not.toBeEmpty();
    const keys = (await button.locator('.pending_route').textContent())!;
    expect(keys.length).toBeGreaterThan(1);
    await expect(route).toBeHidden();
    const before = await button.boundingBox();
    await button.hover();
    await expect(route).toBeVisible();
    expect(await button.boundingBox()).toEqual(before);
    await page.keyboard.press(keys[0]);
    await expect(button.locator('.enter_route')).toHaveText(keys[0]);
    await expect(button.locator('.pending_route')).toHaveText(keys.slice(1));
    await page.screenshot({ path: testInfo.outputPath('hover-progress.png') });
    await page.keyboard.type(keys.slice(1));
    await expect(page.getByLabel('Hover activations')).toHaveText('Hover actions: 1');
    await page.mouse.move(0, 0);
    await expect(route).toBeHidden();
    await button.focus();
    await expect(route).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Hover activations')).toHaveText('Hover actions: 2');
    await button.click();
    await expect(page.getByLabel('Hover activations')).toHaveText('Hover actions: 3');
    await page.getByRole('button', { name: 'Native API opener', exact: true }).click();
    // Editing locks the keypath, not the button.
    await expect(button.locator('.pending_route')).toHaveCount(0);
    await button.click();
    await expect(page.getByLabel('Hover activations')).toHaveText('Hover actions: 4');
  });
}

test('hover variants retain persistent vs visible-only registration', async ({ page }) => {
  await page.goto('/controls');
  const persistent = page.getByRole('button', { name: 'Persistent offscreen action', exact: true });
  const positional = page.getByRole('button', { name: 'Visible positional action', exact: true });
  await expect(persistent.locator('.pending_route')).not.toBeEmpty();
  await expect(positional.locator('.pending_route')).toHaveCount(0);
  await page.keyboard.type((await persistent.locator('.pending_route').textContent())!);
  await expect(page.getByLabel('Hover activations')).toHaveText('Hover actions: 1');
  await positional.scrollIntoViewIfNeeded();
  await expect(positional.locator('.pending_route')).not.toBeEmpty();
  await page.keyboard.type((await positional.locator('.pending_route').textContent())!);
  await expect(page.getByLabel('Hover activations')).toHaveText('Hover actions: 2');
  await page.getByRole('heading').scrollIntoViewIfNeeded();
  await expect(positional.locator('.pending_route')).toHaveCount(0);
  await expect(persistent.locator('.pending_route')).not.toBeEmpty();
});

test('LineTextBox commits on Enter; NumberBox clamps, snaps, nudges and reverts invalid text', async ({ page }) => {
  await page.goto('/controls');
  const values = page.getByLabel('Field values');
  await page.getByRole('button', { name: 'Layer title', exact: true }).click();
  const title = page.getByRole('textbox', { name: 'Layer title', exact: true });
  await expect(title).toBeFocused();
  await title.press('ControlOrMeta+a'); await page.keyboard.type('Sketch');
  await page.keyboard.press('Enter');
  await expect(title).toBeHidden();
  await expect(values).toHaveText('Sketch|25');
  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  const amount = page.getByRole('textbox', { name: 'Quantity', exact: true });
  await amount.press('ControlOrMeta+a'); await page.keyboard.type('250');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText('Sketch|100');
  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  await amount.press('ControlOrMeta+a'); await page.keyboard.type('12.3');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText('Sketch|13');
  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  await amount.press('ControlOrMeta+a'); await page.keyboard.type('abc');
  await page.keyboard.press('Escape');
  await expect(values).toHaveText('Sketch|13');
});

test('formatted fields show their unit after confirming and accept typed units', async ({ page }) => {
  await page.goto('/controls');
  const values = page.getByLabel('Formatted values');
  const seconds = page.getByRole('button', { name: 'Unit seconds', exact: true });
  await expect(seconds).toContainText('30 s');
  await seconds.click();
  const field = page.getByRole('textbox', { name: 'Unit seconds', exact: true });
  await expect(field).toHaveValue('30');
  await field.press('ControlOrMeta+a'); await page.keyboard.type('47s');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText('45|250');
  await expect(seconds).toContainText('45 s');
  // Confirming without a change still shows the unit.
  await seconds.click();
  await page.keyboard.press('Enter');
  await expect(seconds).toContainText('45 s');
  const delay = page.getByRole('button', { name: 'Formatted delay', exact: true });
  await expect(delay).toContainText('250ms');
  await delay.click();
  const delayField = page.getByRole('textbox', { name: 'Formatted delay', exact: true });
  await expect(delayField).toHaveValue('250');
  await delayField.press('ControlOrMeta+a'); await page.keyboard.type('120 MS');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText('45|120');
  await expect(delay).toContainText('120ms');
  await delay.click();
  await delayField.press('ControlOrMeta+a'); await page.keyboard.type('soon');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText('45|120');
  await expect(delay).toContainText('120ms');
});

test('autoSelectAllContent selects the whole text on entry in every textbox kind; the default keeps the caret at the end', async ({ page }) => {
  await page.goto('/controls');
  const values = page.getByLabel('Field values');
  const selection = (name: string) => page.getByRole('textbox', { name, exact: true })
    .evaluate((t: HTMLTextAreaElement) => [t.value, t.selectionStart, t.selectionEnd]);

  await page.getByRole('button', { name: 'Layer title', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Layer title', exact: true })).toBeFocused();
  const plain = await selection('Layer title');
  expect(plain[1]).toBe(plain[2]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Select-all title', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Select-all title', exact: true })).toBeFocused();
  const title = await selection('Select-all title');
  expect(title).toEqual([title[0], 0, String(title[0]).length]);
  await page.keyboard.type('Fresh');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText(/^Fresh\|/);

  // NumberBox swaps its formatted text for the bare number on entry; the bare number is selected.
  await page.getByRole('button', { name: 'Select-all quantity', exact: true }).click();
  await expect.poll(() => selection('Select-all quantity')).toEqual(['25.0', 0, 4]);
  await page.keyboard.type('40');
  await page.keyboard.press('Enter');
  await expect(values).toHaveText('Fresh|40');

  await page.getByRole('button', { name: 'Select-all notes', exact: true }).click();
  await page.keyboard.type('first');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Select-all notes', exact: true }).click();
  await expect.poll(() => selection('Select-all notes')).toEqual(['first', 0, 5]);
  await page.keyboard.type('second');
  await expect(page.getByRole('textbox', { name: 'Select-all notes', exact: true })).toHaveValue('second');
});

test('a client input method composes underlined marked text and commits it', async ({ page }) => {
  await page.goto('/controls');
  await page.getByRole('button', { name: 'Input method editor', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Input method editor', exact: true });
  await expect(editor).toBeFocused();
  await page.keyboard.type('hi');
  await expect(editor).toHaveValue('HI');
  await expect(page.locator('.keyflow-marked')).toHaveText('HI');
  await page.keyboard.press('Backspace');
  await expect(editor).toHaveValue('H');
  await page.keyboard.type('ey ');
  await expect(editor).toHaveValue('HEY ');
  await expect(page.locator('.keyflow-marked')).toHaveCount(0);
  await page.keyboard.type('yo');
  await editor.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 0));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('1');
  await expect(editor).toHaveValue('H1EY YO');
  await expect(page.locator('.keyflow-marked')).toHaveCount(0);
});


test('outside dismissal preserves destination focus and ends one session; custom suggestions keep editing', async ({ page }) => {
  await page.goto('/controls');
  await page.getByLabel('Exit on outside click').check();
  await page.getByRole('button', { name: 'Native API opener', exact: true }).click();
  await editor(page).fill('kept ');
  await page.getByRole('button', { name: 'Insert suggestion' }).click();
  await expect(editor(page)).toHaveValue('kept suggestion');
  await expect(stack(page)).toHaveText('root → textbox');
  await expect(editor(page)).toBeFocused();
  const outside = page.getByRole('textbox', { name: 'Outside field', exact: true });
  await outside.click();
  await expect(stack(page)).toHaveText('root');
  await expect(editor(page)).toBeHidden();
  await expect(outside).toBeFocused();
  await expect(page.getByLabel('Editing sessions')).toHaveText('Entries: 1; exits: 1');
  await page.getByRole('heading').click();
  await expect(page.getByLabel('Editing sessions')).toHaveText('Entries: 1; exits: 1');
  await page.getByRole('button', { name: 'Native API opener', exact: true }).click();
  await expect(editor(page)).toHaveValue('kept suggestion');
});

test('outside dismissal finishes marked text and commits single-line numeric drafts', async ({ page }) => {
  await page.goto('/controls');
  await page.getByLabel('Exit on outside click').check();
  const heading = page.getByRole('heading');
  await page.getByRole('button', { name: 'Input method editor', exact: true }).click();
  await page.keyboard.type('hi');
  await expect(page.locator('.keyflow-marked')).toHaveText('HI');
  await heading.click();
  await expect(stack(page)).toHaveText('root');
  await expect(page.locator('.keyflow-marked')).toHaveCount(0);
  await page.getByRole('button', { name: 'Input method editor', exact: true }).click();
  await page.keyboard.type('x');
  await expect(page.getByRole('textbox', { name: 'Input method editor', exact: true })).toHaveValue('HIX');
  await heading.click();
  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  await page.getByRole('textbox', { name: 'Quantity', exact: true }).fill('250');
  await heading.click();
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Field values')).toHaveText('Ink|100');
});

test('fields finish on an outside click or tap by default', async ({ page, browser }) => {
  await page.goto('/controls');
  await page.getByRole('button', { name: 'Select-all quantity', exact: true }).click();
  await page.getByRole('textbox', { name: 'Select-all quantity', exact: true }).fill('250');
  await page.getByRole('heading').click();
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Field values')).toHaveText(/\|100$/);

  // iOS sends no click for a tap on plain content: the released touch is enough. A scroll is not a tap.
  const touch = await browser.newPage({ hasTouch: true });
  try {
    await touch.goto('/controls');
    await touch.getByRole('button', { name: 'Select-all title', exact: true }).tap();
    await expect(stack(touch)).toHaveText('root → textbox');
    const release = (dy: number) => touch.getByRole('heading').evaluate((element, distance) => {
      const at = { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 20 };
      element.dispatchEvent(new PointerEvent('pointerdown', { ...at, clientY: 20 }));
      element.dispatchEvent(new PointerEvent('pointerup', { ...at, clientY: 20 + distance }));
    }, dy);
    await release(60);
    await touch.waitForTimeout(500);
    await expect(stack(touch)).toHaveText('root → textbox');
    await release(0);
    await expect(stack(touch)).toHaveText('root');
  } finally { await touch.close(); }
});
