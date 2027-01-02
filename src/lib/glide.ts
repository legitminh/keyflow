import { get } from 'svelte/store';
import { get_pointer_input_frame, input_frame_manager, root_input_frame, type InputFrameController } from './input-frames.js';

/**
 * Menu glide: press a glide control, keep the mouse button or finger down, and slide.
 * Every glide control the cursor enters is triggered and the menu stays open. Releasing on a
 * terminal control triggers it and closes the menu. A control can be glide, terminal or both.
 * Keyboard routes, focus and ordinary clicks are unchanged.
 */
export interface GlidePoint { x: number; y: number }
export type GlideReason = 'press' | 'enter' | 'release';
export interface GlideEvent {
  /** `press` starts a glide, `enter` is a glide entry, `release` is a terminal release. */
  reason: GlideReason;
  pointer_type: string;
  pointer_id: number;
  original_event: PointerEvent;
}
export interface GlideOptions {
  /** Trigger on the press that starts a glide, and whenever a held cursor glides into it. The menu stays open. */
  glide?: boolean;
  /** Releasing a glide on it triggers it (unless the glide entry already did) and closes the menu. */
  terminal?: boolean;
  disabled?: boolean;
  /** The input frame the control belongs to. When set, the control only reacts while that frame is active. */
  frame?: InputFrameController;
  /** The control's action. Keyflow buttons route this through their input frame. */
  trigger?: (event: GlideEvent) => void;
  /**
   * Drag binding for continuous controls (sliders, color wheels). Called on each move of a held glide
   * from `from` to `to`; return true to bind the cursor to the control. A bound control then receives
   * every move in `drag` and is not triggered by entry; release on it closes the menu when terminal.
   */
  bind?: (from: GlidePoint, to: GlidePoint, event: PointerEvent) => boolean;
  /** Follow the bound cursor. Return false to unbind, after which the glide continues normally. */
  drag?: (point: GlidePoint, event: PointerEvent) => boolean;
  /** The binding ended: the cursor moved away, was released, or the glide was cancelled. */
  unbind?: () => void;
}

interface Target { element: Element; options: () => GlideOptions }
interface Session {
  pointer: number;
  pointer_type: string;
  start: Target;
  start_frame: InputFrameController;
  /**
   * The control the cursor last moved into. Layout changes under a still cursor do not change it,
   * so a release still lands on the control the cursor reached even if it shifted away.
   */
  current?: Target;
  /** `current` was triggered since the cursor entered it. */
  triggered: boolean;
  /** The cursor has left the control where the glide started. */
  glided: boolean;
  bound?: Target;
  last: GlidePoint;
  /** Content may have moved under the cursor since the last move. */
  stale: boolean;
  /** After a layout change: whatever is now under the still cursor. It is not entered until the cursor leaves it. */
  landed?: { target?: Target };
}

const targets = new Map<Element, Target>();
let session: Session | undefined;
let suppress: { until: number } | undefined;
let installed = false;

function enabled(target: Target) {
  const options = target.options();
  if (options.disabled || !target.element.isConnected) return false;
  if (target.element.matches(':disabled') || target.element.getAttribute('aria-disabled') === 'true') return false;
  return !options.frame || get_pointer_input_frame() === options.frame;
}
function target_at(point: GlidePoint): Target | undefined {
  for (let node = document.elementFromPoint(point.x, point.y); node; node = node.parentElement) {
    const target = targets.get(node);
    if (target) return target;
  }
}
function event_for(reason: GlideReason, event: PointerEvent): GlideEvent {
  return { reason, pointer_type: event.pointerType, pointer_id: event.pointerId, original_event: event };
}
function mark_stale() {
  if (!session) return;
  session.stale = true;
  // Menus may open after an async action; check the layout again over the next frames.
  requestAnimationFrame(() => { if (session) { session.stale = true; requestAnimationFrame(() => { if (session) session.stale = true; }); } });
}
function fire(target: Target, reason: GlideReason, event: PointerEvent) {
  target.options().trigger?.(event_for(reason, event));
  mark_stale();
}
function release_binding() {
  const bound = session?.bound;
  if (!session || !bound) return;
  session.bound = undefined;
  bound.options().unbind?.();
}
function end() {
  release_binding();
  session = undefined;
}

/**
 * Plan closing the menu a terminal belongs to: back to where the glide started when that frame is
 * below it in the stack, otherwise out of the terminal's own menu. Planned before the terminal is
 * triggered, because its action may already close its own frame.
 */
function plan_close(frame: InputFrameController, start: InputFrameController) {
  const stack = get(input_frame_manager.stack);
  const from = stack.indexOf(start);
  const back = from >= 0 && from < stack.indexOf(frame);
  return () => {
    if (frame === root_input_frame) return;
    if (!back) frame.deactivate();
    else if (get(input_frame_manager.stack).includes(start)) input_frame_manager.go_to(start);
  };
}

function move(event: PointerEvent) {
  const current = session;
  if (!current || event.pointerId !== current.pointer) return;
  const point = { x: event.clientX, y: event.clientY };
  if (current.stale) {
    // Content that moved under a still cursor (a menu opening over it) is not an entry.
    current.stale = false;
    const under = target_at(current.last);
    current.landed = under === current.current ? undefined : { target: under };
  }
  if (current.bound) {
    if (enabled(current.bound) && current.bound.options().drag?.(point, event) !== false) { current.last = point; return; }
    release_binding();
    current.current = undefined;
  }
  for (const target of targets.values()) {
    const options = target.options();
    if (!options.glide || !options.bind || !enabled(target) || !options.bind(current.last, point, event)) continue;
    Object.assign(current, { bound: target, current: target, triggered: true, glided: true, last: point, landed: undefined });
    options.drag?.(point, event);
    return;
  }
  const under = target_at(point);
  current.last = point;
  if (current.landed) {
    if (under === current.landed.target) return;
    current.landed = undefined;
  }
  if (under === current.current) return;
  Object.assign(current, { current: under, triggered: false });
  if (under !== current.start) current.glided = true;
  const options = under?.options();
  if (under && options?.glide && !options.bind && enabled(under)) {
    current.triggered = true;
    fire(under, 'enter', event);
  }
}
function up(event: PointerEvent) {
  const current = session;
  if (!current || event.pointerId !== current.pointer) return;
  move(event);
  if (session !== current) return;
  const target = current.bound ?? current.current;
  const options = target?.options();
  // Bindable controls are terminal only while bound; buttons need the cursor to have moved onto them.
  const reached = current.bound ? true : !!target && !options?.bind;
  if (target && options?.terminal && current.glided && reached && enabled(target)) {
    const close = plan_close(options.frame ?? get_pointer_input_frame(), current.start_frame);
    release_binding();
    if (!current.triggered) options.trigger?.(event_for('release', event));
    close();
  }
  end();
  suppress = { until: performance.now() + 800 };
}
function cancel(event?: PointerEvent) {
  if (!session || (event && event.pointerId !== session.pointer)) return;
  end();
}

/** True when a click is the tail of a finished glide; Keyflow drops it so the glide is not triggered twice. */
export function glide_click_suppressed(event: MouseEvent) {
  return !!suppress && event.isTrusted && event.detail > 0 && performance.now() < suppress.until;
}
/** End a glide without triggering anything, as when its finger becomes part of a pinch. */
export function cancel_glide() { cancel(); }
/** True while a held cursor is gliding. */
export function glide_active() { return !!session; }

function install() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('pointerdown', () => { suppress = undefined; }, true);
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('blur', () => cancel());
  window.addEventListener('click', (event) => {
    if (!glide_click_suppressed(event)) return;
    suppress = undefined;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  // A glide is a gesture, not a text selection or a long-press menu.
  window.addEventListener('selectstart', (event) => { if (session) event.preventDefault(); }, true);
  window.addEventListener('contextmenu', (event) => { if (session) event.preventDefault(); }, true);
}

/** Register a glide/terminal control. Returns the unregister function. Used by the `glide` action. */
export function register_glide_target(element: Element, options: () => GlideOptions) {
  install();
  const target: Target = { element, options };
  targets.set(element, target);
  return () => {
    if (targets.get(element) === target) targets.delete(element);
    if (session?.bound === target) release_binding();
    if (session?.current === target) session.current = undefined;
  };
}
/** Start a glide from a press on a registered glide control, triggering it. */
export function start_glide(element: Element, event: PointerEvent) {
  const target = targets.get(element);
  if (!target || session || event.button !== 0 || !event.isPrimary) return false;
  const options = target.options();
  if (!options.glide || options.bind || !enabled(target)) return false;
  session = {
    pointer: event.pointerId, pointer_type: event.pointerType, start: target, start_frame: get_pointer_input_frame(),
    current: target, triggered: true, glided: false, last: { x: event.clientX, y: event.clientY }, stale: false
  };
  fire(target, 'press', event);
  return true;
}

/** Whether the segment from → to enters a circle it did not start in. Useful in `bind` for slider thumbs and handles. */
export function glide_enters_circle(from: GlidePoint, to: GlidePoint, center: GlidePoint, radius: number) {
  const inside = (p: GlidePoint) => Math.hypot(p.x - center.x, p.y - center.y) <= radius;
  if (inside(from)) return false;
  const dx = to.x - from.x, dy = to.y - from.y, length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((center.x - from.x) * dx + (center.y - from.y) * dy) / length)) : 0;
  return inside({ x: from.x + t * dx, y: from.y + t * dy });
}

/** Props accepted by every Keyflow button, slider and SubKeyframe trigger. */
export interface GlideProps {
  /** Menu glide: trigger on press and when a held cursor glides in; the menu stays open. */
  glide?: boolean;
  /** Menu terminal: releasing a glide here triggers it and closes the menu. */
  terminal?: boolean;
}
