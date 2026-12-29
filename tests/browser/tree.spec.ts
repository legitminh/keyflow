import { test, expect, type Page } from '@playwright/test';

const tools = (page: Page) => page.getByRole('toolbar', { name: 'demo tree tools' });
const outline = (page: Page) => page.getByRole('list', { name: 'demo tree' });
const shape = async (page: Page) => JSON.parse(await page.getByRole('status', { name: 'shape' }).innerText());
/** A button by its text, after its keypath. */
const named = (text: string) => new RegExp(`(^|\\s)${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const ids = (node: { id: string; children?: unknown[] }): unknown => node.children ? [node.id, node.children.map((child) => ids(child as typeof node))] : node.id;

async function press(page: Page, button: ReturnType<Page['getByRole']>) {
  for (const key of await button.locator('.pending_route').innerText()) await page.keyboard.press(key);
}

test('tree editor chooses nodes, moves them with the move tool, and relocates in place', async ({ page }) => {
  await page.goto('/tree');
  await expect(outline(page).getByRole('button', { name: named('root ✓') })).toBeVisible();
  // Automatic depth: the whole small tree is shown.
  await expect(outline(page).getByRole('button')).toHaveCount(5);
  await press(page, outline(page).getByRole('button', { name: named('tab 1') }));
  await expect(outline(page).getByRole('button', { name: named('tab 1 ✓') })).toBeVisible();
  // Rows are plain text lines: nothing in the outline is boxed, and only the chosen row is bold.
  expect(await outline(page).evaluate((list) => [...list.querySelectorAll('ul, li, li > :first-child')].filter((element) => {
    const { outlineStyle, borderInlineStartWidth } = getComputedStyle(element);
    return outlineStyle !== 'none' && !element.matches(':focus-visible') || element.matches('li') && borderInlineStartWidth !== '0px';
  }).length)).toBe(0);
  // Each level indents by two spaces, with a guide line down its side.
  expect(await outline(page).evaluate((list) => {
    const level = list.querySelector('ul')!, style = getComputedStyle(level), space = document.createElement('span');
    space.style.cssText = 'position: absolute; width: 2ch';
    level.append(space);
    const width = space.getBoundingClientRect().width;
    space.remove();
    return { indent: Math.abs(parseFloat(style.paddingInlineStart) + parseFloat(style.borderInlineStartWidth) - width) < .5, guide: `${style.borderInlineStartWidth} ${style.borderInlineStartStyle}` };
  })).toEqual({ indent: true, guide: '1px solid' });
  expect(await outline(page).evaluate((list) => [...list.querySelectorAll('button')].filter((button) => Number(getComputedStyle(button).fontWeight) >= 700).length)).toBe(1);
  await tools(page).getByRole('button', { name: named('move') }).click();
  await tools(page).getByRole('button', { name: named('move down') }).click();
  expect(ids(await shape(page))).toEqual(['root', [['l1', ['t2', 't3']], 't1']]);
  await tools(page).getByRole('button', { name: named('relocate…') }).click();
  await expect(page.getByText('choose where to move tab 1')).toBeVisible();
  await outline(page).getByRole('button', { name: named('move into layout 1') }).click();
  expect(ids(await shape(page))).toEqual(['root', [['l1', ['t2', 't3', 't1']]]]);
  // Escape ends relocating, then the move tool, one level at a time.
  await page.keyboard.press('Escape');
  await expect(tools(page).getByRole('button', { name: named('move') })).toBeVisible();
});

test('adding and removing are + and - tools before move, named by what they act on', async ({ page }) => {
  await page.goto('/tree');
  await expect(tools(page).getByRole('button')).toHaveText([/\+ tab$/, /\+ layout$/, /- layout$/, /move$/]);
  await expect(tools(page).getByRole('button', { name: named('- layout') })).toBeDisabled();
  await tools(page).getByRole('button', { name: named('+ tab') }).click();
  await expect(outline(page).getByRole('button', { name: named('tab 4 ✓') })).toBeVisible();
  await press(page, tools(page).getByRole('button', { name: named('- tab') }));
  expect(ids(await shape(page))).toEqual(['root', ['t1', ['l1', ['t2', 't3']]]]);
});

test('a re-rooting tree opens branches and relocates with move here', async ({ page }) => {
  await page.goto('/tree?reroot');
  await outline(page).getByRole('button', { name: named('tab 1') }).click();
  await tools(page).getByRole('button', { name: named('move') }).click();
  await tools(page).getByRole('button', { name: named('relocate…') }).click();
  await outline(page).getByRole('button', { name: named('layout 1') }).click();
  await expect(page.getByRole('button', { name: named('root') })).toBeVisible();
  await tools(page).getByRole('button', { name: named('move here') }).click();
  expect(ids(await shape(page))).toEqual(['root', [['l1', ['t2', 't3', 't1']]]]);
  // The app ends relocating once it has moved the node (the demo does, through bind:relocating).
});

test('inside a pane that binds Escape, the move tool takes Escape while in hand and gives it back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tree?pane');
  await page.getByRole('button', { name: named('tree pane') }).click();
  await outline(page).getByRole('button', { name: named('tab 1') }).click();
  await tools(page).getByRole('button', { name: named('move') }).click();
  await expect(tools(page).getByRole('button', { name: named('move down') })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tools(page).getByRole('button', { name: named('move') })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(outline(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** Drag a row by its button to a point in another row, given as fractions of that row's button. */
async function drag(page: Page, from: string, to: string, at: { x: number; y: number }, drop = true) {
  const start = (await outline(page).getByRole('button', { name: named(from) }).boundingBox())!;
  const end = (await outline(page).getByRole('button', { name: named(to) }).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width * at.x, end.y + end.height * at.y, { steps: 5 });
  if (drop) await page.mouse.up();
}
const inside = { x: .5, y: .5 }, border = { x: .5, y: .05 };

test('the mouse drags a node into a branch, or beside a button through its border', async ({ page }) => {
  await page.goto('/tree');
  await drag(page, 'tab 1', 'layout 1', inside, false);
  await expect(page.getByText('move tab 1 into layout 1', { exact: true })).toBeVisible();
  await page.mouse.up();
  expect(ids(await shape(page))).toEqual(['root', [['l1', ['t2', 't3', 't1']]]]);
  // The click ending a drag chooses nothing.
  await expect(outline(page).getByRole('button', { name: named('root ✓') })).toBeVisible();
  await expect(page.locator('.keyflow-tree-drag')).toHaveCount(0);
  // The border of a branch's button is its parent, not the branch.
  await drag(page, 'tab 2', 'layout 1', border);
  expect(ids(await shape(page))).toEqual(['root', [['l1', ['t3', 't1']], 't2']]);
  // A leaf holds nothing: anywhere on it is its parent.
  await drag(page, 'tab 2', 'tab 3', inside);
  expect(ids(await shape(page))).toEqual(['root', [['l1', ['t3', 't1', 't2']]]]);
  // Clicks still choose.
  await outline(page).getByRole('button', { name: named('tab 3') }).click();
  await expect(outline(page).getByRole('button', { name: named('tab 3 ✓') })).toBeVisible();
});

test('a drag goes nowhere into the node itself, outside the outline, or after Escape', async ({ page }) => {
  await page.goto('/tree?pane');
  await page.getByRole('button', { name: named('tree pane') }).click();
  const before = await shape(page);
  await drag(page, 'layout 1', 'tab 2', inside);
  expect(await shape(page)).toEqual(before);
  await drag(page, 'tab 1', 'layout 1', inside, false);
  await page.keyboard.press('Escape');
  await expect(page.locator('.keyflow-tree-drag')).toHaveCount(0);
  await page.mouse.up();
  expect(await shape(page)).toEqual(before);
  // Escape belonged to the drag: the pane is still open.
  await expect(outline(page)).toBeVisible();
  await drag(page, 'tab 1', 'layout 1', inside, false);
  await page.mouse.move(5, 5);
  await page.mouse.up();
  expect(await shape(page)).toEqual(before);
});

test('a re-rooting tree takes nodes dropped on its way up', async ({ page }) => {
  await page.goto('/tree?reroot');
  await outline(page).getByRole('button', { name: named('layout 1') }).click();
  const start = (await outline(page).getByRole('button', { name: named('tab 2') }).boundingBox())!;
  const up = (await page.getByRole('button', { name: named('root') }).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(up.x + up.width / 2, up.y + up.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(ids(await shape(page))).toEqual(['root', ['t1', ['l1', ['t3']], 't2']]);
  await expect(outline(page).getByRole('button', { name: named('tab 3') })).toBeVisible();
});
