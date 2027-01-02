import { expect, test, type CDPSession, type Page } from '@playwright/test';

const box = (page: Page) => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--min-box')));
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('keyflow:min_box'));
const scale = (page: Page) => page.evaluate(() => window.visualViewport!.scale);

async function pinch(session: CDPSession, center: { x: number; y: number }, from: number, to: number, before_end?: () => Promise<void>) {
  const points = (gap: number) => [{ x: center.x - gap / 2, y: center.y, id: 0 }, { x: center.x + gap / 2, y: center.y, id: 1 }];
  const send = (type: string, touchPoints: object[]) => session.send('Input.dispatchTouchEvent', { type, touchPoints } as never);
  await send('touchStart', points(from).slice(0, 1));
  await send('touchStart', points(from));
  for (let step = 1; step <= 10; step++) await send('touchMove', points(from + ((to - from) * step) / 10));
  await before_end?.();
  await send('touchEnd', []);
}

test('a touch pinch changes the box size, not the page zoom, and is saved once it ends', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 800 } });
  const page = await context.newPage();
  await page.goto('/flow');
  const session = await context.newCDPSession(page);
  expect(await box(page)).toBe(48);
  const count = page.getByRole('button', { name: /count/ });
  // Starting on a button: it is resized with the rest and not pressed.
  const at = (await count.boundingBox())!;
  const scroll = () => page.locator('[data-keyflow-scroll-world]').first().evaluate((node) => node.getBoundingClientRect().top);
  const top = await scroll();
  await pinch(session, { x: 150, y: at.y + at.height / 2 }, 100, 200, async () => {
    await expect.poll(() => box(page)).toBeGreaterThan(70);
    expect(await saved(page)).toBeNull();
  });
  const larger = await box(page);
  expect(larger).toBeGreaterThan(70);
  expect(larger).toBeLessThan(100);
  expect(await saved(page)).toBe(String(larger));
  expect(await scale(page)).toBe(1);
  await expect(count).toHaveText(/count: 0/);
  expect(await scroll()).toBe(top);
  await pinch(session, { x: 200, y: 400 }, 300, 30);
  expect(await box(page)).toBeLessThan(larger / 4);
  expect(await box(page)).toBeGreaterThanOrEqual(12);
  // Two presses that barely move, as when typing with both thumbs, are not a pinch.
  const settled = await box(page);
  await pinch(session, { x: 200, y: 400 }, 200, 210);
  expect(await box(page)).toBe(settled);
  await context.close();
});

test('a control that handles its own touches keeps them', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 900, height: 1000 } });
  const page = await context.newPage();
  await page.goto('/sliders');
  const slider = (await page.getByRole('slider').first().boundingBox())!;
  const session = await context.newCDPSession(page);
  await pinch(session, { x: slider.x + slider.width / 2, y: slider.y + slider.height / 2 }, 40, Math.min(slider.width - 4, 160));
  expect(await box(page)).toBe(48);
  await context.close();
});

test('a trackpad pinch and Ctrl+wheel change the box size; a plain wheel does not', async ({ page }) => {
  await page.goto('/flow');
  const wheel = (deltaY: number, ctrlKey: boolean) => page.evaluate(([deltaY, ctrlKey]) => {
    const event = new WheelEvent('wheel', { deltaY: deltaY as number, ctrlKey: ctrlKey as boolean, bubbles: true, cancelable: true });
    document.querySelector('h1')!.dispatchEvent(event);
    return event.defaultPrevented;
  }, [deltaY, ctrlKey] as const);
  for (let i = 0; i < 5; i++) expect(await wheel(-10, true)).toBe(true);
  await expect.poll(() => saved(page)).toBe('79');
  expect(await box(page)).toBe(79);
  for (let i = 0; i < 40; i++) await wheel(100, true);
  await expect.poll(() => saved(page)).toBe('12');
  await wheel(100, false);
  expect(await box(page)).toBe(12);
});

test('Safari gesture events change the box size', async ({ page }) => {
  await page.goto('/flow');
  const prevented = await page.evaluate(() => ['gesturestart', 'gesturechange', 'gestureend'].map((name) => {
    const event = Object.assign(new Event(name, { bubbles: true, cancelable: true }), { scale: name === 'gesturestart' ? 1 : 1.5 });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  }));
  expect(prevented).toEqual([true, true, true]);
  expect(await box(page)).toBe(72);
  expect(await saved(page)).toBe('72');
});

test('text can be selected, and the text of controls cannot', async ({ page }) => {
  await page.goto('/flow');
  const selected = () => page.evaluate(() => getSelection()!.toString());
  const button = page.getByRole('button', { name: /count/ });
  const text = page.getByText('Use the key labels');
  await text.dblclick({ position: { x: 20, y: 20 } });
  expect((await selected()).trim()).not.toBe('');
  await page.evaluate(() => getSelection()!.removeAllRanges());
  await button.dblclick();
  expect(await selected()).toBe('');
  // Holding a button and dragging over the text beside it.
  const from = (await button.boundingBox())!, to = (await text.boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 200, to.y + to.height / 2, { steps: 5 });
  expect(await selected()).toBe('');
  await page.mouse.up();
  // Selecting everything leaves the buttons out.
  await page.evaluate(() => getSelection()!.selectAllChildren(document.body));
  expect(await selected()).toContain('Use the key labels');
  expect(await selected()).not.toContain('count');
  const field = page.getByLabel('Example input');
  await field.fill('words here');
  await field.dblclick();
  expect(await field.evaluate((node: HTMLInputElement) => node.selectionEnd! - node.selectionStart!)).toBeGreaterThan(0);
});
