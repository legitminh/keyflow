import { min_box } from './stores/layout.svelte.js';
import { withoutSaving } from './storage.js';
import { reset_input } from './input-events.js';
import { cancel_glide } from './glide.js';

/** Box sizes, in px, that a pinch can reach. */
export interface PinchRange { min?: number; max?: number }
export const PINCH_MIN = 12, PINCH_MAX = 192;
/** Fingers must spread or close this far, in px, before it is a pinch and not two presses. */
const PINCH_START = 16;

const CONTROLS = 'button, summary, select, [role="button"], [role="slider"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"], [role^="menuitem"]';
const EDITABLE = 'input, textarea, [contenteditable]:not([contenteditable="false"])';
const element_of = (target: EventTarget | null) =>
  target instanceof Element ? target : target instanceof Node ? target.parentElement : null;

/**
 * A press that begins on a control never starts a text selection. The stylesheet already makes the
 * text of controls unselectable; this also stops a long press from selecting the text beside it.
 */
export function guard_control_selection() {
  let pressed = false;
  const down = (event: Event) => {
    const target = element_of(event.target);
    pressed = !!target?.closest(CONTROLS) && !target.closest(EDITABLE);
  };
  const select = (event: Event) => {
    if (pressed && !element_of(event.target)?.closest(EDITABLE)) event.preventDefault();
  };
  // Selections made without a pointer, such as select all, are not part of the press.
  const key = () => { pressed = false; };
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('keydown', key, true);
  document.addEventListener('selectstart', select, true);
  return () => {
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('keydown', key, true);
    document.removeEventListener('selectstart', select, true);
  };
}

/** Whether an element, such as a flick key, a slider or an image editor, handles several fingers itself. */
function owns_touches(target: EventTarget | null) {
  for (let node = element_of(target); node; node = node.parentElement) {
    // Glide buttons only opt out of scrolling.
    if (!node.matches('button[data-keyflow-glide]') && getComputedStyle(node).touchAction === 'none') return true;
  }
  return false;
}

/**
 * Pinching changes the box size, so the whole layout grows or shrinks and still fits the page,
 * instead of magnifying a part of it. Covers touch, trackpads (Ctrl+wheel, and Safari's gesture
 * events), double taps and the zoom iOS applies when a small text field is focused.
 * A handler that calls `preventDefault` first, or an area with `touch-action: none`, keeps its own gesture.
 */
export function pinch_to_resize({ min = PINCH_MIN, max = PINCH_MAX }: PinchRange = {}) {
  if (!(min > 0 && max >= min)) throw new RangeError('The pinch range needs 0 < min <= max');
  /** The size when the gesture began, and its latest unrounded size. */
  let start = 0, size = 0, frame = 0, timer: ReturnType<typeof setTimeout> | undefined;
  let spread = 0, touching = false, pinching = false;
  const clamp = (value: number) => Math.min(max, Math.max(min, value));
  const show = () => { frame = 0; const next = Math.round(size); if (next !== min_box.value) withoutSaving(() => min_box.set(next)); };
  const begin = () => { if (!start) { start = size = min_box.value; } };
  /** Fingers that pressed something first are pinching now, not pressing. Ctrl+wheel leaves held keys alone. */
  const begin_touch = () => { cancel_glide(); reset_input(); begin(); };
  const resize = (value: number) => { size = clamp(value); frame ||= requestAnimationFrame(show); };
  const finish = () => {
    clearTimeout(timer);
    if (!start) return;
    cancelAnimationFrame(frame); frame = 0;
    const next = Math.round(size), changed = next !== Math.round(start);
    start = 0;
    // Saved once, at the end. A pinch that went nowhere is not a choice.
    if (changed) min_box.set(next); else show();
  };

  const distance = (touches: TouchList) =>
    Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  const touch_start = (event: TouchEvent) => {
    touching = true;
    finish(); pinching = false; spread = 0;
    if (event.touches.length === 2 && ![...event.touches].some((touch) => owns_touches(touch.target))) spread = distance(event.touches);
  };
  const touch_move = (event: TouchEvent) => {
    if (!spread || event.touches.length !== 2 || event.defaultPrevented && !pinching) return;
    const now = distance(event.touches);
    if (!pinching) {
      if (Math.abs(now - spread) < PINCH_START) return;
      // Measure from here, so the size does not jump as the pinch is recognized.
      pinching = true; spread = Math.max(1, now); begin_touch();
    }
    if (event.cancelable) event.preventDefault();
    resize(start * now / spread);
  };
  const touch_end = (event: TouchEvent) => {
    touching = event.touches.length > 0;
    if (pinching && event.cancelable) event.preventDefault();
    finish(); pinching = false; spread = 0;
  };
  const wheel = (event: WheelEvent) => {
    if (!event.ctrlKey || event.defaultPrevented) return;
    event.preventDefault();
    begin();
    // Trackpads send small pixel steps. A mouse wheel's notch is capped at about a tenth.
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
    resize(size * Math.exp(-Math.max(-10, Math.min(10, pixels)) * 0.01));
    clearTimeout(timer); timer = setTimeout(finish, 200);
  };
  // Safari only. On touch screens the touches above already say the same.
  let gesture = false;
  const gesture_start = (event: Event) => {
    gesture = !event.defaultPrevented && !touching;
    event.preventDefault();
    if (gesture) begin();
  };
  const gesture_change = (event: Event) => {
    event.preventDefault();
    if (gesture && start) resize(start * (event as Event & { scale: number }).scale);
  };
  const gesture_end = (event: Event) => { event.preventDefault(); if (gesture) finish(); gesture = false; };

  const root = document.documentElement, touch_action = root.style.touchAction;
  root.style.touchAction = 'pan-x pan-y';
  // iOS magnifies the page around a focused field with small text unless the scale is capped.
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]'), content = meta?.content;
  if (meta && content !== undefined && !/maximum-scale/.test(content)) meta.content = `${content}, maximum-scale=1`;
  const active = { passive: false };
  window.addEventListener('touchstart', touch_start, { passive: true });
  window.addEventListener('touchmove', touch_move, active);
  window.addEventListener('touchend', touch_end, active);
  window.addEventListener('touchcancel', touch_end, active);
  window.addEventListener('wheel', wheel, active);
  window.addEventListener('gesturestart', gesture_start, active);
  window.addEventListener('gesturechange', gesture_change, active);
  window.addEventListener('gestureend', gesture_end, active);
  return () => {
    finish();
    root.style.touchAction = touch_action;
    if (meta && content !== undefined) meta.content = content;
    window.removeEventListener('touchstart', touch_start);
    window.removeEventListener('touchmove', touch_move);
    window.removeEventListener('touchend', touch_end);
    window.removeEventListener('touchcancel', touch_end);
    window.removeEventListener('wheel', wheel);
    window.removeEventListener('gesturestart', gesture_start);
    window.removeEventListener('gesturechange', gesture_change);
    window.removeEventListener('gestureend', gesture_end);
  };
}
