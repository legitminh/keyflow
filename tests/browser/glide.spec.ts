import { test, expect, type Page, type Locator } from '@playwright/test';
const button = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`${label}$`) });
const stack = (page: Page) => page.getByLabel('Frame stack');
const center = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
async function glideTo(page: Page, locator: Locator) {
  const { x, y } = await center(locator);
  await page.mouse.move(x, y, { steps: 8 });
}
async function press(page: Page, locator: Locator) {
  const { x, y } = await center(locator);
  await page.mouse.move(x, y);
  await page.mouse.down();
}
test.use({ viewport: { width: 1280, height: 1400 } });
let errors: string[];
test.beforeEach(async ({ page }) => { errors = []; page.on('pageerror', (error) => errors.push(error.message)); await page.goto('/glide'); });
test.afterEach(() => { expect(errors).toEqual([]); });

test('a press opens the menu, glide entries trigger, and release on a terminal closes it', async ({ page }) => {
  await press(page, button(page, 'colors'));
  await expect(stack(page)).toHaveText('root → colors');
  await glideTo(page, button(page, 'green'));
  await expect(page.getByLabel('Chosen color')).toHaveText('green');
  await glideTo(page, button(page, 'blue'));
  await expect(page.getByLabel('Chosen color')).toHaveText('blue');
  await page.mouse.up();
  await expect(stack(page)).toHaveText('root');
  // Each control triggered once: the terminal release does not repeat the glide entry.
  await expect(page.getByLabel('Log')).toHaveText('open, green, blue');
});

test('a plain click triggers once and keeps the menu open; ordinary clicks still work', async ({ page }) => {
  await button(page, 'colors').click();
  await expect(stack(page)).toHaveText('root → colors');
  await expect(page.getByLabel('Log')).toHaveText('open');
  // Clicking a glide+terminal control without gliding is an ordinary click.
  await button(page, 'red').click();
  await expect(page.getByLabel('Chosen color')).toHaveText('red');
  await expect(stack(page)).toHaveText('root → colors');
  await button(page, 'ordinary').click();
  await expect(page.getByLabel('Log')).toHaveText('open, red, ordinary');
});

test('glide-only controls keep the menu open; terminal-only controls trigger on release', async ({ page }) => {
  await press(page, button(page, 'colors'));
  await glideTo(page, button(page, 'mode'));
  await expect(page.getByLabel('Chosen mode')).toHaveText('rgb');
  await glideTo(page, button(page, 'ordinary'));
  await glideTo(page, button(page, 'reset'));
  await expect(page.getByLabel('Log')).toHaveText('open, mode');
  await page.mouse.up();
  await expect(page.getByLabel('Log')).toHaveText('open, mode, reset');
  await expect(stack(page)).toHaveText('root');

  await press(page, button(page, 'colors'));
  await glideTo(page, button(page, 'mode'));
  await page.mouse.up();
  await expect(stack(page)).toHaveText('root → colors');
  await glideTo(page, button(page, 'ordinary'));
  await press(page, button(page, 'red'));
  // Glide off the control into empty space: releasing there does nothing.
  const red = (await button(page, 'red').boundingBox())!;
  await page.mouse.move(red.x + red.width / 2, red.y - 40, { steps: 4 });
  await page.mouse.up();
  await expect(stack(page)).toHaveText('root → colors');
  await expect(page.getByLabel('Chosen color')).toHaveText('red');
});

test('a glide binds to a slider thumb and unbinds when it moves away from the track', async ({ page }) => {
  await press(page, button(page, 'colors'));
  const slider = page.getByRole('slider', { name: 'size' });
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  // Approach from above, onto the thumb in the middle.
  await page.mouse.move(box.x + box.width / 2, y - 60, { steps: 4 });
  await page.mouse.move(box.x + box.width / 2, y, { steps: 4 });
  await page.mouse.move(box.x + box.width * 0.8, y + 10, { steps: 6 });
  await expect(page.getByLabel('Size value')).toHaveText('80');
  // Moving away perpendicular to the track releases the thumb.
  await page.mouse.move(box.x + box.width * 0.8, y + 80, { steps: 4 });
  await page.mouse.move(box.x + box.width * 0.3, y + 80, { steps: 4 });
  await expect(page.getByLabel('Size value')).toHaveText('80');
  // Bind again and release while bound: the slider is terminal.
  await page.mouse.move(box.x + box.width * 0.8, y, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.25, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByLabel('Size value')).toHaveText('25');
  await expect(stack(page)).toHaveText('root');
});

test('a glide opens a nested menu and a terminal item closes back to where the glide started', async ({ page }) => {
  await press(page, button(page, 'colors'));
  await glideTo(page, page.getByRole('button', { name: 'more', exact: true }));
  await expect(stack(page)).toHaveText('root → colors → more');
  await glideTo(page, button(page, 'black'));
  await page.mouse.up();
  await expect(page.getByLabel('Chosen color')).toHaveText('black');
  await expect(stack(page)).toHaveText('root');
});

test('keyboard routes are unchanged', async ({ page }) => {
  await button(page, 'colors').focus();
  await page.keyboard.press('Enter');
  await expect(stack(page)).toHaveText('root → colors');
  await button(page, 'green').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Chosen color')).toHaveText('green');
  await expect(stack(page)).toHaveText('root → colors');
  await expect(page.getByLabel('Log')).toHaveText('open, green');
});

test('touch glides through controls without scrolling the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'uses Chrome DevTools touch input');
  const client = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: { x: number; y: number }) => client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ ...point, id: 1 }] : [] });
  const start = await center(button(page, 'colors'));
  await touch('touchStart', start);
  await expect(stack(page)).toHaveText('root → colors');
  const green = await center(button(page, 'green'));
  for (let i = 1; i <= 8; i++) await touch('touchMove', { x: start.x + (green.x - start.x) * i / 8, y: start.y + (green.y - start.y) * i / 8 });
  await expect(page.getByLabel('Chosen color')).toHaveText('green');
  await touch('touchEnd');
  await expect(stack(page)).toHaveText('root');
  await expect(page.getByLabel('Log')).toHaveText('open, green');
  // The custom action element is a glide target too.
  const custom = await center(page.getByRole('button', { name: 'custom' }));
  await touch('touchStart', custom);
  await touch('touchEnd');
  await expect(page.getByLabel('Custom count')).toHaveText('1');
});
