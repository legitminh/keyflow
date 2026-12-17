import { get, writable, type Readable } from 'svelte/store';

/**
 * Resize pause: text that shows a value changes width with it ("9" → "10"), and beside a slider that
 * moves the slider under the pointer, which changes the value again. While something adjusts a value,
 * elements that opted in keep the size they had, and take their natural size once it ends.
 */
const paused = writable(false);
let holds = 0;

/** True while a slider (or a client control, through `begin_resize_pause`) is adjusting a value. */
export const resize_paused: Readable<boolean> = { subscribe: paused.subscribe };

/** Hold sizes still, for example while a custom color wheel is dragged. Call the result when the adjustment ends. */
export function begin_resize_pause(): () => void {
  let held = true;
  if (++holds === 1) paused.set(true);
  return () => {
    if (!held) return;
    held = false;
    if (--holds === 0) paused.set(false);
  };
}

/** Svelte action: keep this element's size during a resize pause. Longer text spills over instead of widening it. */
export function resize_pause(node: HTMLElement, enabled = true) {
  const properties = ['box-sizing', 'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height', 'overflow'];
  let saved: string[] | undefined;
  function freeze() {
    if (saved || !enabled) return;
    // Layout size, not the painted one: a scaled ancestor must not change it.
    const style = getComputedStyle(node);
    if (style.display === 'inline' || style.display === 'none') return;
    const border = style.boxSizing === 'border-box';
    const sum = (...values: string[]) => values.reduce((total, value) => total + (parseFloat(value) || 0), 0);
    const width = sum(style.width, ...(border ? [] : [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]));
    const height = sum(style.height, ...(border ? [] : [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]));
    saved = properties.map((property) => node.style.getPropertyValue(property));
    const values = ['border-box', ...Array(3).fill(`${width}px`), ...Array(3).fill(`${height}px`), 'visible'];
    properties.forEach((property, index) => node.style.setProperty(property, values[index]));
  }
  function thaw() {
    if (!saved) return;
    const before = saved;
    saved = undefined;
    properties.forEach((property, index) => {
      if (before[index]) node.style.setProperty(property, before[index]); else node.style.removeProperty(property);
    });
  }
  const unsubscribe = paused.subscribe((on) => { if (on) freeze(); else thaw(); });
  return {
    update(next = true) { enabled = next; if (!enabled) thaw(); else if (get(paused)) freeze(); },
    destroy() { unsubscribe(); thaw(); }
  };
}
