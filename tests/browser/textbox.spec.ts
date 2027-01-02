import { test, expect, type Page } from '@playwright/test';

const field = (page: Page) => page.getByRole('textbox', { name: 'Keyboard text editor', exact: true });
const key = (page: Page, name: string) => page.locator('.keyboard-dock').getByRole('button', { name, exact: true });
async function flick(page: Page, name: string, side: 'up' | 'down' | 'left' | 'right') {
  const box = (await key(page, name).boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(side === 'left' ? box.x - 4 : side === 'right' ? box.x + box.width + 4 : x,
    side === 'up' ? box.y - 4 : side === 'down' ? box.y + box.height + 4 : y, { steps: 3 });
  await page.mouse.up();
}
async function enter(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Keyboard text editor', exact: true }).click();
  await expect(field(page)).toBeFocused();
}

const stack = (page: Page) => page.getByLabel('Frame stack');

test('outside clicks keep the editing frame open by default; Shift+Enter exits without a newline', async ({ page }) => {
  await enter(page);
  await field(page).fill('kept');
  await page.getByRole('heading').click();
  await expect(field(page)).toBeVisible();
  await expect(page.getByLabel('Frame stack')).toHaveText('root → textbox');
  const parent = page.getByRole('button', { name: /Page A/ });
  const box = (await parent.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  // Only the keypaths are locked: the click acts, and the keys stay with the editor.
  await expect(page.getByLabel('Page action count')).toHaveText('Page actions: 1');
  await expect(parent.locator('.pending_route')).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('a');
  await expect(field(page)).toHaveValue('kepta');
  await expect(page.getByLabel('Page action count')).toHaveText('Page actions: 1');
  await page.keyboard.press('Shift+Enter');
  await expect(field(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Keyboard text editor', exact: true })).toHaveText(/kept/);
  await expect(page.getByLabel('Frame stack')).toHaveText('root');
});

test('virtual Shift+Enter and physical Shift with virtual Enter exit; plain virtual Enter inserts a newline', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Choose keyboard', exact: true }).click();
  await page.getByRole('region', { name: 'Keyboard menu' }).getByRole('button', { name: /60% keyboard/ }).click();
  await field(page).fill('kept');
  await key(page, 'enter').click();
  await expect(field(page)).toHaveValue('kept\n');
  await key(page, 'shift').first().click();
  await key(page, 'enter').click();
  await expect(field(page)).toBeHidden();
  await page.getByRole('button', { name: 'Keyboard text editor', exact: true }).click();
  await page.keyboard.down('Shift');
  await key(page, 'enter').click();
  await page.keyboard.up('Shift');
  await expect(field(page)).toBeHidden();
  await page.getByRole('button', { name: 'Keyboard text editor', exact: true }).click();
  await expect(field(page)).toHaveValue('kept\n');
  await key(page, 'a').click();
  await expect(field(page)).toHaveValue('kept\na');
});

test('entry trigger/click pushes an editing frame; outside click exits and preserves text', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Exit on outside click').check();
  await page.getByRole('heading').click();
  await page.keyboard.press('t');
  await expect(field(page)).toBeFocused();
  await expect(page.getByLabel('Frame stack')).toHaveText('root → textbox');
  await expect(page.getByRole('button', { name: /Page A/ }).locator('.pending_route')).toHaveCount(0);
  await page.keyboard.type('a\ne');
  await page.keyboard.insertText('日本語 👩‍💻');
  await expect(field(page)).toHaveValue('a\ne日本語 👩‍💻');
  await page.getByRole('heading', { name: 'Keyflow · touch & flick' }).click();
  await expect(field(page)).toBeHidden();
  await expect(page.getByRole('button', { name: /Page A/ })).toBeEnabled();
  await expect(page.getByLabel('Frame stack')).toHaveText('root');
  await expect(page.getByRole('button', { name: 'Keyboard text editor', exact: true })).toContainText('a\ne日本語 👩‍💻');
  await expect(page.getByLabel('Page action count')).toHaveText('Page actions: 0');
  await page.getByRole('button', { name: 'Keyboard text editor', exact: true }).click();
  await expect(field(page)).toHaveValue('a\ne日本語 👩‍💻');
});

test('virtual arrows, Shift selection, Unicode-aware backspace, Tab and Enter edit the real selection', async ({ page }) => {
  await enter(page);
  await field(page).fill('ab');
  await page.keyboard.down('Shift');
  await flick(page, 'space', 'left');
  await expect.poll(() => field(page).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([1, 2]);
  await key(page, 'q').click();
  await expect(field(page)).toHaveValue('aQ');
  await page.keyboard.up('Shift');
  await page.keyboard.press('Enter');
  await flick(page, 'escape', 'right');
  await expect(field(page)).toHaveValue('aQ\n\t');
  await field(page).fill('x👨‍👩‍👧‍👦e\u0301y');
  await field(page).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length - 1, el.value.length - 1));
  await flick(page, 'escape', 'left');
  await expect(field(page)).toHaveValue('x👨‍👩‍👧‍👦y');
  await flick(page, 'escape', 'left');
  await expect(field(page)).toHaveValue('xy');
  await field(page).fill('ab\ncde\nx');
  await field(page).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  await flick(page, 'space', 'down');
  await expect.poll(() => field(page).evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(5);
  await key(page, 'q').click();
  await expect(field(page)).toHaveValue('ab\ncdqe\nx');
  await flick(page, 'space', 'up');
  await expect.poll(() => field(page).evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(2);
});

test('native Shift and mouse selection are shared with virtual editing', async ({ page }) => {
  await enter(page);
  await field(page).fill('hello');
  await page.keyboard.down('Shift');
  await flick(page, 'space', 'left');
  await page.keyboard.up('Shift');
  await key(page, 'a').click();
  await expect(field(page)).toHaveValue('hella');
  await field(page).fill('hello world');
  await field(page).dblclick({ position: { x: 20, y: 15 } });
  const selection = await field(page).evaluate((el: HTMLTextAreaElement) => ({ value: el.value, start: el.selectionStart, end: el.selectionEnd }));
  expect(selection.end).toBeGreaterThan(selection.start);
  await key(page, 'b').click();
  await expect(field(page)).toHaveValue(selection.value.slice(0, selection.start) + 'b' + selection.value.slice(selection.end));
});

test('clipboard, print and other native shortcuts are not prevented; no editing toolbar is added', async ({ page }) => {
  await enter(page);
  await expect(page.getByRole('toolbar')).toHaveCount(0);
  await field(page).fill('untouched');
  const prevented = await field(page).evaluate((el: HTMLTextAreaElement) => {
    const result = [];
    for (const modifier of ['ctrlKey', 'metaKey']) {
      for (const key of ['c', 'v', 'x', 'p', 'a', 'z', 'y', 'f', 's']) {
        for (const type of ['keydown', 'keyup']) {
          const event = new KeyboardEvent(type, { key, code: `Key${key.toUpperCase()}`, [modifier]: true,
            bubbles: true, cancelable: true });
          el.dispatchEvent(event);
          if (event.defaultPrevented) result.push(`${modifier}:${key}:${type}`);
        }
      }
    }
    return result;
  });
  expect(prevented).toEqual([]);
  await expect(field(page)).toHaveValue('untouched');
  const primary = await page.evaluate(() => /Mac|iPhone|iPad|iPod/.test(navigator.platform + navigator.userAgent) ? 'Meta' : 'Control');
  await page.keyboard.press(`${primary}+a`);
  await page.keyboard.type('native');
  await key(page, 'a').click();
  await expect(field(page)).toHaveValue('nativea');
  await page.keyboard.press(`${primary}+z`);
  await expect(field(page)).not.toHaveValue('nativea');
  await page.keyboard.press(`${primary}+Shift+z`);
  await expect(field(page)).toHaveValue('nativea');
});

test('custom entry and exit sequences differ; Escape does not exit the custom editor', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Custom entry/exit trigger example', { exact: true }).click();
  const primary = await page.evaluate(() => /Mac|iPhone|iPad|iPod/.test(navigator.platform + navigator.userAgent) ? 'Meta' : 'Control');
  await page.keyboard.press(`${primary}+k`);
  const custom = page.getByRole('textbox', { name: 'Command text editor', exact: true });
  await expect(custom).toBeFocused();
  await page.keyboard.type('custom\ntext');
  await page.keyboard.press('Escape');
  await expect(custom).toBeFocused();
  await expect(custom).toHaveValue('custom\ntext');
  await page.keyboard.press(`${primary}+Enter`);
  await expect(custom).toBeHidden();
  await expect(page.getByLabel('Frame stack')).toHaveText('root');
});

test('editing survives keyboard selection in a child frame', async ({ page }) => {
  await enter(page);
  await page.keyboard.type('kept');
  await page.getByRole('button', { name: 'Choose keyboard', exact: true }).click();
  await expect(page.getByLabel('Frame stack')).toHaveText('root → textbox → keyboard-menu');
  await page.getByRole('region', { name: 'Keyboard menu' }).getByRole('button', { name: /60% keyboard/ }).click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('kept');
  await key(page, 'enter').click();
  await key(page, 'a').click();
  await expect(field(page)).toHaveValue('kept\na');
  await key(page, 'escape').click();
  await expect(page.getByLabel('Frame stack')).toHaveText('root');
});

test('composition input and emoji remain native; composing Escape does not exit', async ({ page }) => {
  await enter(page);
  await field(page).evaluate((el: HTMLTextAreaElement) => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    el.value = '日本語';
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: '日本語', inputType: 'insertCompositionText', isComposing: true }));
    for (const type of ['keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', bubbles: true, isComposing: true }));
    for (const type of ['keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', shiftKey: true, bubbles: true, isComposing: true }));
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '日本語' }));
    el.setSelectionRange(el.value.length, el.value.length);
  });
  await expect(field(page)).toBeFocused();
  await page.keyboard.insertText(' 👩🏽‍💻');
  await expect(field(page)).toHaveValue('日本語 👩🏽‍💻');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Keyboard text editor', exact: true })).toContainText('日本語 👩🏽‍💻');
});

test('physical typing resumes in the editor after native activation of a virtual key', async ({ page }) => {
  await enter(page);
  await key(page, 'q').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ab');
  await expect(field(page)).toHaveValue('qAb');
  await expect(field(page)).toBeFocused();
});

test('virtual edits honor native readonly/maxlength constraints', async ({ page }) => {
  await enter(page);
  await field(page).fill('ab');
  await field(page).evaluate((el: HTMLTextAreaElement) => { el.maxLength = 3; });
  await key(page, 'c').click();
  await key(page, 'd').click();
  await expect(field(page)).toHaveValue('abc');
  await field(page).evaluate((el: HTMLTextAreaElement) => { el.readOnly = true; });
  await flick(page, 'escape', 'left');
  await expect(field(page)).toHaveValue('abc');
});

test('tablet editor remains above the persistent keyboard', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await enter(page);
  await page.keyboard.insertText('Selection, Unicode: 日本語 👩🏽‍💻\nPhysical and virtual keys share this editor.');
  const box = (await field(page).boundingBox())!;
  const dock = (await page.getByLabel('Persistent keyboard').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(dock.y);
  await page.screenshot({ path: testInfo.outputPath('tablet-editor.png') });
});


test('physical Tab keeps normal focus navigation without ending the editing frame', async ({ page }) => {
  await enter(page);
  await field(page).fill('text');
  await page.keyboard.press('Tab');
  await expect(field(page)).not.toBeFocused();
  await expect(field(page)).toHaveValue('text');
  await expect(page.getByLabel('Frame stack')).toHaveText('root → textbox');
  await page.keyboard.press('Shift+Tab');
  await expect(field(page)).toBeFocused();
});


test('a touch keyboard Done button (blur without a page tap) finishes editing', async ({ page }) => {
  await enter(page);
  await field(page).fill('done text');
  await page.waitForTimeout(700); // past the window that ties a blur to a page tap
  await field(page).evaluate((element: HTMLElement) => element.blur());
  await expect(page.getByLabel('Frame stack')).toHaveText('root');
  await expect(page.getByRole('button', { name: 'Keyboard text editor', exact: true })).toContainText('done text');
});

test('one click on a control below finishes editing and acts', async ({ page }) => {
  await enter(page);
  await page.getByLabel('Exit on outside click').check();
  await field(page).fill('retained');
  const parent = page.getByRole('button', { name: /Page A/ });
  const box = (await parent.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByLabel('Frame stack')).toHaveText('root');
  await expect(page.getByLabel('Page action count')).toHaveText('Page actions: 1');
  await page.getByRole('button', { name: 'Keyboard text editor', exact: true }).click();
  await expect(field(page)).toHaveValue('retained');
});


test('touch users can tap outside to exit without Escape', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true });
  try {
    await page.goto('/');
    await page.getByLabel('Exit on outside click').check();
    await page.getByRole('button', { name: 'Keyboard text editor', exact: true }).tap();
    await expect(field(page)).toBeFocused();
    await field(page).fill('touch text');
    await key(page, 'q').tap();
    await expect(field(page)).toHaveValue('touch textq');
    await page.getByRole('heading').tap();
    await expect(page.getByLabel('Frame stack')).toHaveText('root');
    await expect(page.getByRole('button', { name: 'Keyboard text editor', exact: true })).toContainText('touch textq');
  } finally { await page.close(); }
});

test('one click moves between text boxes, and the first one commits', async ({ page }) => {
  await page.goto('/controls');
  await page.getByLabel('Exit on outside click').check();
  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  const quantity = page.getByRole('textbox', { name: 'Quantity', exact: true });
  await expect(quantity).toBeFocused();
  await quantity.fill('41.5');
  await page.getByRole('button', { name: 'Layer title', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Layer title', exact: true })).toBeFocused();
  await expect(quantity).toBeHidden();
  await expect(page.getByRole('button', { name: 'Quantity', exact: true })).toContainText('41.5');
  await expect(stack(page)).toHaveText('root → textbox');
  await page.keyboard.press('Escape');
  await expect(stack(page)).toHaveText('root');
});

/** Size, position and colors of every Keyflow button that is on screen in both states. */
const looks = (page: Page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('button')]
  .filter((button) => button.querySelector(':scope > .button') && !button.closest('.keyflow-textbox') && button.getClientRects().length)
  .map((button, index) => {
    const color = (selector: string) => { const node = button.querySelector(selector); return node && getComputedStyle(node).backgroundColor; };
    const { width, height } = button.getBoundingClientRect(), content = button.querySelector('.content');
    return [`${index} ${content?.textContent?.trim()}`, { width: Math.round(width), height: Math.round(height), content: color('.content'), text: content && getComputedStyle(content).color,
      // A hover button's keypath floats over it and shows only on hover.
      ...(button.querySelector('.button.overlay') ? {} : { keypath: color('.pending_route, .reserved_route'), keypathWidth: Math.round(button.querySelector('.route')?.getBoundingClientRect().width ?? 0) }) }];
  })));

for (const path of ['/', '/controls', '/menus']) {
  test(`editing on ${path} changes nothing about the other buttons but their keypath text`, async ({ page }) => {
    await page.goto(path);
    if (path === '/menus') {
      // Room for the open editor: a menu that starts to scroll gains paging keys, which renumbers its items.
      await page.setViewportSize({ width: 1000, height: 1600 });
      // The open editor is wider than its button, which would stretch the column's other items.
      await page.addStyleTag({ content: '.subkeyframe-panel .subkeyframe-panel { width: 400px; }' });
      await page.getByRole('button', { name: 'File', exact: true }).click();
      await page.getByRole('button', { name: 'Custom submenu', exact: true }).click();
    }
    const name = { '/': 'Keyboard text editor', '/controls': 'Layer title', '/menus': 'Menu notes' }[path]!;
    const entry = page.getByRole('button', { name, exact: true });
    await entry.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const before = await looks(page);
    expect(Object.values(before).filter(({ keypathWidth }) => (keypathWidth ?? 0) > 0).length).toBeGreaterThan(1);
    await entry.evaluate((element: HTMLElement) => element.click());
    await expect(page.getByRole('textbox', { name, exact: true })).toBeFocused();
    await expect.poll(() => looks(page)).toEqual(before);
    // The kept space belongs to its button: hidden with it, never showing through.
    const kept = page.locator('.masked .reserved_route').first(), owner = page.locator('button', { has: page.locator('.masked .reserved_route') }).first();
    await expect(kept).toHaveCSS('visibility', 'visible');
    await owner.evaluate((element: HTMLElement) => { element.style.visibility = 'hidden'; });
    await expect(kept).toHaveCSS('visibility', 'hidden');
    // Longer than the window that ties a blur to a tap: editing goes on.
    await page.waitForTimeout(700);
    await owner.evaluate((element: HTMLElement) => { element.style.visibility = ''; });
    await expect(page.getByRole('textbox', { name, exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect.poll(() => looks(page)).toEqual(before);
  });
}
