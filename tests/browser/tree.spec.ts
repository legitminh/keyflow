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
    return outlineStyle !== 'none' && !element.matches(':focus-visible') || element.matches('ul, li') && borderInlineStartWidth !== '0px';
  }).length)).toBe(0);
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
