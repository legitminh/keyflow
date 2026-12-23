# Testing that a Keyflow site is fully keyboard navigable

Run the manual pass once by hand, then automate it with Playwright so it stays true.

## Manual pass

Use a desktop browser with a fresh profile (or clear `localStorage` for the site). Do not touch the mouse or trackpad.

1. **Every action has a keypath.** On each page, every button, link, menu trigger, text field and setting shows a shortcut label. Anything without one is a native element that should be a Keyflow control.
2. **Every action works by keypath.** Type each keypath and confirm the action runs. Escape clears a half-typed route.
3. **Keypaths are stable.** Note several keypaths, scroll to the bottom with the paging keys, scroll back, and check that they are unchanged.
4. **Paging.** The `Document` down/up keys reach the end of every long page and every long menu, and they are the fixed scroll keys (`j`/`k` when the key pool has them, else `1`/`2`, else the pool's first two keys) on every page, whatever other controls are present.
5. **Menus are pages.** Open each menu: it covers the full width, scrolls vertically only, shows its title, and typing a keypath from the page behind does nothing.
6. **Submenus.** Go as deep as the app allows. Each level is a new page with its own keypaths.
7. **Return path.** From every screen, Escape returns exactly one level, focus lands on the control that opened it, and scroll position is restored. The ⎋ exit (accessible name `back`) does the same. Repeated Escape always reaches the root. Every sub pane has one exit on top, and a second one after its content only while it scrolls: resize the window slowly through the height where the pane starts to scroll, at two box sizes and with nested panes open, and check that nothing flickers.
8. **Text entry.** Enter each text field by keypath, type, exit with Escape (or Enter for single-line fields), and confirm the page's keypaths work again.
9. **Settings.** Reach the settings screen by keypath. Change theme, keypath display and box size by keypath only.
10. **Persistence.** Reload. Close the tab and reopen the site. Theme, box size and keypath choice are unchanged.
11. **Touch default.** Open the site on an iPad or iPhone (or device emulation with touch): keypaths are hidden. Toggle them on, reload, and they stay on.
12. **Box size extremes.** At the smallest and largest box size, nothing overlaps, nothing scrolls horizontally, and every keypath is still visible.
13. **Searchable collections.** `/` enters the search box, unaccented typing finds accented titles, the count updates, Enter opens the first match, Escape leaves the box with the query kept, tags toggle by keypath, and a query with no match says so.
14. **Modifier shortcuts.** Hold ⌘ (Ctrl on Windows/Linux): a sheet lists that layer's chords. Press two of them in a row without releasing, add Shift for a nested chord, scroll with the wheel, then release: every chord ran once per press and the sheet is gone. Repeat for every leading modifier the app binds.

## Playwright specs

Adapt selectors to the app. Keyflow renders the shortcut text of a control in `.pending_route` and keypath labels as `.route`; overlay menus use `.subkeyframe-overlay`. Replace `my-app:` with the app's `storagePrefix` (Keyflow's default is `keyflow:`).

```ts
import { test, expect, type Page } from '@playwright/test';

const route = (page: Page, name: RegExp | string) =>
  page.getByRole('button', { name }).locator('.pending_route').innerText();

test('every visible control has a keypath', async ({ page }) => {
  await page.goto('/');
  const unlabelled = await page.locator('button:visible:not([disabled]), a[href]:visible').evaluateAll((els) =>
    els.filter((el) => !el.querySelector('.pending_route, .route')).map((el) => el.textContent?.trim())
  );
  expect(unlabelled).toEqual([]);
});

test('keypaths do not change when scrolling', async ({ page }) => {
  await page.goto('/');
  const buttons = page.locator('button:has(.pending_route)');
  const before = await buttons.locator('.pending_route').allInnerTexts();
  await page.keyboard.press('PageDown'); // or the Document's down keypath
  await page.mouse.wheel(0, 4000);
  await page.mouse.wheel(0, -4000);
  expect(await buttons.locator('.pending_route').allInnerTexts()).toEqual(before);
});

test('a menu is a full-width, vertically scrolling page with a way back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'settings', exact: true });
  await page.keyboard.type(await trigger.locator('.pending_route').innerText());

  const overlay = page.locator('.subkeyframe-overlay');
  await expect(overlay).toBeVisible();
  expect(await overlay.boundingBox()).toMatchObject({ x: 0, width: 390 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await overlay.evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('Escape walks back one level at a time from any depth', async ({ page }) => {
  await page.goto('/');
  // Open the deepest path by keypath, recording depth after each step.
  const overlays = page.locator('.subkeyframe-overlay');
  for (const name of ['settings', 'theme']) {
    await page.keyboard.type(await route(page, new RegExp(`${name}$`)));
  }
  const depth = await overlays.count();
  for (let level = depth; level > 0; level--) {
    await expect(overlays).toHaveCount(level);
    await page.keyboard.press('Escape');
  }
  await expect(overlays).toHaveCount(0);
});

test('keypaths default on for desktop and off for touch, until the user chooses', async ({ browser }) => {
  const desktop = await browser.newPage();
  await desktop.goto('/');
  await expect(desktop.locator('.route').first()).toBeVisible();
  await desktop.close();

  const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const phone = await touch.newPage();
  await phone.goto('/');
  await expect(phone.locator('.route')).toHaveCount(0);
  expect(await phone.evaluate(() => localStorage.getItem('my-app:keypath_visible'))).toBeNull();
  await touch.close();
});

test('theme, box size and keypath choice survive reload and a new window', async ({ page, context }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: /night$/ }).click();
  await page.getByRole('button', { name: /× 1.25$/ }).click();
  await page.getByRole('button', { name: /hidden$/ }).click();
  const saved = await page.evaluate(() => ({
    theme: localStorage.getItem('my-app:theme_id'),
    size: localStorage.getItem('my-app:min_box'),
    keypath: localStorage.getItem('my-app:keypath_visible')
  }));
  expect(saved.keypath).toBe('false');

  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('my-app:min_box'))).toBe(saved.size);
  await expect(page.locator('.route')).toHaveCount(0);

  await page.close();
  const next = await context.newPage(); // same storage, new window
  await next.goto('/');
  expect(await next.evaluate(() => localStorage.getItem('my-app:theme_id'))).toBe(saved.theme);
  await expect(next.locator('.route')).toHaveCount(0);
});

test('modifier shortcuts are discoverable by holding the modifier', async ({ page }) => {
  await page.goto('/');
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'; // must match the app's resolved platform
  const sheet = page.getByRole('region', { name: 'shortcuts' });
  await expect(sheet).toHaveCount(0);
  await page.keyboard.down(mod);
  await expect(sheet).toBeVisible();
  const chords = await sheet.locator('.pending_route').allInnerTexts();
  expect(chords.length).toBeGreaterThan(0);
  await page.mouse.wheel(0, 200);           // scrolling keeps the layer
  await expect(sheet).toBeVisible();
  await page.keyboard.up(mod);
  await expect(sheet).toHaveCount(0);
});

test('no page scrolls horizontally at the smallest and largest box size', async ({ page }) => {
  for (const px of ['12', '192']) {
    await page.addInitScript((v) => localStorage.setItem('my-app:min_box', v), px);
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
```

Run with a fresh storage state per test (Playwright's default) so saved preferences from one test do not leak into another. Keyflow's own specs in `tests/browser/` (`keypath.spec.ts`, `menus.spec.ts`, `theme.spec.ts`) are good further examples.
