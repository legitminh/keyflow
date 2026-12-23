import { reserved_height } from './stores/camera.svelte.js';

const px = (value: string) => Number.parseFloat(value) || 0;

/**
 * Whether a pane's content needs more height than the pane may take, so that the pane scrolls. This
 * alone decides whether an exit is repeated after the content (and whether paging keys show).
 *
 * The answer never depends on what it switches on: the repeated exit is left out of the content, and
 * the paging keys are left out of the room (`panel` is measured whole). Otherwise showing them could
 * undo the reason for showing them, and the pane would flicker between the two forever. The same goes
 * for the space a camera reserves beside an overlay, which follows the pane's size.
 *
 * `panel` is the bounded box, `world` its content in normal flow and `repeated` the exit after the
 * content while it is there, as the last child of `world`. Painted overflow (glows, focus rings,
 * drop-downs that hang out of the pane) is not content.
 */
export function pane_scrolls(panel: HTMLElement, world: HTMLElement, repeated?: HTMLElement | null): boolean {
  const box = getComputedStyle(panel), flow = getComputedStyle(world);
  const room = panel.clientHeight - px(box.paddingTop) - px(box.paddingBottom);
  let content = world.offsetHeight - reserved_height(world);
  if (repeated) {
    const before = repeated.previousElementSibling;
    const row = flow.display.includes('flex') && flow.flexDirection.startsWith('row');
    // In a wrapping row the exit may share the last line, which then stays as high without it.
    const shares = row && before instanceof HTMLElement && repeated.offsetTop < before.offsetTop + before.offsetHeight;
    if (!shares) content -= repeated.offsetHeight + px(getComputedStyle(repeated).marginTop) + px(getComputedStyle(repeated).marginBottom) + px(flow.rowGap);
  }
  return content > room + 1;
}
