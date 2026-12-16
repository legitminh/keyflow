import { test, expect, type Page } from '@playwright/test';

const sequenceCounter = (page: Page, count: number) =>
  page.getByRole('button', { name: new RegExp(`sequence: ${count}$`) }).filter({ hasNotText: 'escape' });

test('ordered static sequences work released or overlapping and show progress', async ({ page }) => {
  await page.goto('/static');
  const sequence = sequenceCounter(page, 0);
  await expect(sequence.locator('.pending_route')).toHaveText('ab');
  await expect(page.getByRole('button', { name: /automatic: 0/ }).locator('.pending_route')).toHaveText('f');
  await page.keyboard.press('b'); await page.keyboard.press('a');
  await expect(sequence.locator('.enter_route')).toHaveText('a');
  await page.keyboard.press('b');
  await expect(sequenceCounter(page, 1)).toBeVisible();
  await page.keyboard.down('a'); await page.keyboard.down('b');
  await page.keyboard.up('a');
  await expect(sequenceCounter(page, 1).locator('.enter_route')).toHaveText('ab');
  await page.keyboard.up('b');
  await expect(sequenceCounter(page, 2)).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.getByRole('button', { name: /automatic: 1/ })).toBeVisible();
});

for (const platform of ['mac', 'windows', 'linux']) {
  test(`portable primary modifier uses correct input and label on ${platform}`, async ({ page }) => {
    await page.goto(`/static?platform=${platform}`);
    const primary = page.getByRole('button', { name: /primary: 0/ });
    await expect(primary.locator('.pending_route')).toHaveText(platform === 'mac' ? '⌘k' : 'ctrlk');
    const modifier = platform === 'mac' ? 'Meta' : 'Control';
    await page.keyboard.down(modifier);
    await expect(primary.locator('.enter_route')).toHaveText(platform === 'mac' ? '⌘' : 'ctrl');
    await page.keyboard.down('k');
    await expect(page.getByRole('button', { name: /primary: 1/ })).toBeVisible();
    await page.keyboard.up('k');
    await page.keyboard.press('k'); // The layer is still held, so the chord repeats.
    await expect(page.getByRole('button', { name: /primary: 2/ }).locator('.enter_route')).toHaveText(platform === 'mac' ? '⌘' : 'ctrl');
    await page.keyboard.up(modifier);
    await expect(page.getByRole('button', { name: /primary: 2/ }).locator('.enter_route')).toHaveCount(0);
  });
}

test('Shift and Escape follow the same ordered sequence rules', async ({ page }) => {
  await page.goto('/static');
  await expect(page.getByRole('button', { name: /shifted: 0/ }).locator('.pending_route')).toHaveText('⇧j');
  await page.keyboard.press('Shift+j');
  await expect(page.getByRole('button', { name: /shifted: 1/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('x');
  await expect(page.getByRole('button', { name: /escape sequence: 1/ })).toBeVisible();
});

test('focus and blur cancel static sequences; typing stays in form fields', async ({ page }) => {
  await page.goto('/static');
  await expect(sequenceCounter(page, 0)).toBeVisible();
  await page.keyboard.press('a');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.press('b');
  await expect(sequenceCounter(page, 0)).toBeVisible();
  const field = page.getByLabel('Static example input');
  await field.focus();
  await page.keyboard.type('abz');
  await expect(field).toHaveValue('abz');
  await field.blur();
  await expect(page.getByRole('button', { name: /custom: 0/ })).toBeVisible();
  await page.keyboard.press('z');
  await expect(page.getByRole('button', { name: /custom: 1/ })).toBeVisible();
  await page.getByRole('button', { name: /custom: 1/ }).click();
  await expect(page.getByRole('button', { name: /custom: 2/ })).toBeVisible();
});

test('static steps prevent defaults, including repeats; unrelated browser shortcuts remain available', async ({ page }) => {
  await page.goto('/static?platform=windows');
  await expect(page.getByRole('button', { name: /primary: 0/ }).locator('.pending_route')).toHaveText('ctrlk');
  const result = await page.evaluate(() => {
    const send = (type: string, init: KeyboardEventInit) => {
      const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const prefix = send('keydown', { key: 'Control', code: 'ControlLeft', ctrlKey: true });
    const registered = send('keydown', { key: 'k', code: 'KeyK', ctrlKey: true });
    const repeat = send('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, repeat: true });
    send('keyup', { key: 'k', code: 'KeyK', ctrlKey: true });
    send('keyup', { key: 'Control', code: 'ControlLeft' });
    send('keydown', { key: 'Control', code: 'ControlLeft', ctrlKey: true });
    const unrelated = send('keydown', { key: 'q', code: 'KeyQ', ctrlKey: true });
    send('keyup', { key: 'q', code: 'KeyQ', ctrlKey: true });
    send('keyup', { key: 'Control', code: 'ControlLeft' });
    return { prefix, registered, repeat, unrelated };
  });
  expect(result).toEqual({ prefix: true, registered: true, repeat: true, unrelated: false });
  await expect(page.getByRole('button', { name: /primary: 1/ })).toBeVisible();
});

test('changing and unmounting static controls restores automatic key reservations', async ({ page }) => {
  await page.goto('/static');
  const automatic = page.getByRole('button', { name: /automatic:/ });
  await expect(page.getByRole('button', { name: /dynamic: 0/ }).locator('.pending_route')).toHaveText('e');
  await expect(automatic.locator('.pending_route')).toHaveText('f');
  await page.getByRole('button', { name: 'Change static key' }).click();
  await expect(page.getByRole('button', { name: /dynamic: 0/ }).locator('.pending_route')).toHaveText('g');
  await expect(automatic.locator('.pending_route')).toHaveText('e');
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: /automatic: 1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /dynamic: 0/ })).toBeVisible();
  await page.keyboard.press('g');
  await expect(page.getByRole('button', { name: /dynamic: 1/ })).toBeVisible();
  await page.getByRole('button', { name: 'Change static key' }).click();
  await expect(automatic.locator('.pending_route')).toHaveText('f');
  await page.getByRole('button', { name: 'Toggle static control' }).click();
  await expect(page.getByRole('button', { name: /dynamic: 1/ })).toHaveCount(0);
  await expect(automatic.locator('.pending_route')).toHaveText('e');
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: /automatic: 2/ })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle static control' }).click();
  await expect(page.getByRole('button', { name: /dynamic: 1/ }).locator('.pending_route')).toHaveText('e');
});

test('positional controls enter and leave the automatic pool without changing a pending fixed sequence', async ({ page }) => {
  await page.goto('/mixed');
  const fixed = page.getByRole('button', { name: /fixed:/ });
  const automatic = page.getByRole('button', { name: /automatic:/ });
  const first = page.getByRole('button', { name: /near 1:/ });
  const far = page.getByRole('button', { name: /far:/ });
  await expect(fixed.locator('.pending_route')).toHaveText('ab');
  await expect(automatic.locator('.pending_route')).toHaveText(/^[cd]+$/);
  await expect(far.locator('.pending_route')).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle positional controls' }).click();
  // Native scrolling retains the two persistent paging controls in this pool.
  await expect(page.getByRole('button', { name: /↓$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /↑$/ })).toBeVisible();
  await expect(automatic.locator('.pending_route')).toHaveText(/^[cd]+$/);
  await expect(first.locator('.pending_route')).toHaveText(/^[cd]+$/);
  const second = page.getByRole('button', { name: /near 2:/ });
  await expect(second.locator('.pending_route')).toHaveText(/^[cd]+$/);
  const routes = await Promise.all([automatic, first, second].map(control => control.locator('.pending_route').innerText()));
  expect(new Set(routes).size).toBe(3);
  const shortcut = await first.locator('.pending_route').innerText();
  await page.keyboard.type(shortcut);
  await expect(page.getByRole('button', { name: /near 1: 1/ })).toBeVisible();
  await page.keyboard.press('a');
  await expect(fixed.locator('.enter_route')).toHaveText('a');
  await page.locator('.viewport').evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(far).toBeInViewport();
  await expect(far.locator('.pending_route')).toHaveText(/^[cd]+$/);
  await expect(first.locator('.pending_route')).toHaveCount(0);
  await expect(automatic.locator('.pending_route')).toHaveText(/^[cd]+$/);
  await expect(fixed.locator('.enter_route')).toHaveText('a');
  await page.keyboard.press('b');
  await expect(page.getByRole('button', { name: /fixed: 1/ })).toHaveCount(1);
  await expect(fixed.locator('.pending_route')).toHaveText('ab');
  await page.keyboard.type(await far.locator('.pending_route').innerText());
  await expect(page.getByRole('button', { name: /far: 2/ })).toBeVisible();
});

for (const platform of ['mac', 'windows']) {
  test(`a hold layer reveals its shortcuts while held and expires on release on ${platform}`, async ({ page }) => {
    await page.goto(`/static?platform=${platform}`);
    const modifier = platform === 'mac' ? 'Meta' : 'Control';
    const sheet = page.getByRole('region', { name: 'held shortcuts' });
    await expect(sheet).toHaveCount(0);
    await page.keyboard.down(modifier);
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: /copy: 0/ }).locator('.pending_route')).toHaveText('c');
    await page.keyboard.press('c'); await page.keyboard.press('c');
    await expect(sheet.getByRole('button', { name: /copy: 2/ })).toBeVisible();
    await page.keyboard.down('Shift');
    await expect(page.getByText('layer: ' + (platform === 'mac' ? '⌘⇧' : 'ctrl⇧'))).toBeVisible();
    await page.keyboard.press('c');
    await expect(sheet.getByRole('button', { name: /copy all: 1/ })).toBeVisible();
    await page.keyboard.up('Shift');
    await page.mouse.wheel(0, 200); // Scrolling does not end the layer.
    await page.keyboard.press('c');
    await expect(sheet.getByRole('button', { name: /copy: 3/ })).toBeVisible();
    // Nor does clicking inside it. A macOS host turns Control-click into a right click.
    const clicks = modifier === 'Control' && process.platform === 'darwin' ? 0 : 1;
    if (clicks) await sheet.getByRole('button', { name: /copy: 3/ }).click();
    await expect(sheet.getByRole('button', { name: `copy: ${3 + clicks}` })).toBeVisible();
    await page.keyboard.up(modifier);
    await expect(sheet).toHaveCount(0);
    await page.keyboard.press('c');
    await expect(page.getByText(`copies: ${3 + clicks}`)).toBeVisible();
  });
}
