import { min_box } from './layout.svelte.js';
import { cubicOut } from 'svelte/easing';
import { Tween } from 'svelte/motion';
import { get } from 'svelte/store';
import { input_frame_manager, root_input_frame, type InputFrameController } from '../input-frames.js';
import { client_bounds, usable_viewport } from '../viewport.js';

/** The axis a scroll viewport scrolls and pages along. */
export type ScrollDirection = 'vertical' | 'horizontal';

/**
 * One scroll viewport's own tracker: its element, its position and its size. Every `Camera` owns
 * one (see `create_camera`), so any number of viewports scroll and page independently, each by
 * pages of its own size; a viewport only knows itself.
 */
export class ScrollCamera {
  /**
   * An offscreen viewport (printing one page by page, say): its usable area is its own box, not
   * clipped to the window and not covered by overlays.
   */
  offscreen = false;
  /** A smooth page turn in progress, from one position to another. */
  paging: { from: number; to: number; timer: ReturnType<typeof setTimeout> } | undefined = undefined;
  /** The input frame the viewport was mounted in: lockstep gestures follow the topmost frame. */
  frame: InputFrameController = root_input_frame;
  /** Set by `Camera`'s `direction`: paging, `scroll_to` and must_view follow this axis. */
  axis = $state<ScrollDirection>('vertical');
  viewport_width = $state(0);
  viewport = $state<HTMLDivElement>();
  viewport_pixels = $state(0);
  viewport_height = $state(0);
  y = $state(0);
  /** The horizontal scroll position, kept like `y` (the paging position of a horizontal viewport). */
  x = $state(0);
  world_height = $state(0);
  world_pixels = $state(0);
  world = $state<HTMLDivElement>();
  inset_top = $state(0);
  inset_bottom = $state(0);
  inset_left = $state(0);
  inset_right = $state(0);
}
const across = (camera: ScrollCamera) => camera.axis === 'horizontal';
/** The scroll position along the camera's axis. */
const position = (camera: ScrollCamera) => (across(camera) ? camera.x : camera.y);
/** A new, independent scroll tracker: pass it to a `Camera` (and its `ScrollIndicator`). */
export const create_camera = ({ offscreen = false }: { offscreen?: boolean } = {}) => {
  const camera = new ScrollCamera();
  camera.offscreen = offscreen;
  return camera;
};
/**
 * Legacy root camera: the first `Camera` mounted in the root input frame without its own camera
 * uses it while it is free, so single-`Document` apps keep reading `state_viewport`.
 */
export const state_viewport = new ScrollCamera();
/** Cameras held by a mounted `Camera`, in mount order. */
const held = new Set<ScrollCamera>();
/** The camera last held in each input frame: a `ScrollIndicator` given no camera follows it. */
const latest = new WeakMap<InputFrameController, ScrollCamera>();
/**
 * Called by `Camera` as it mounts: holds `camera`, or, given none, the legacy root camera while it
 * is free in the root frame, else a new camera. Release it with `release_camera`.
 */
export function hold_camera(frame: InputFrameController, camera?: ScrollCamera) {
  camera ??= frame === root_input_frame && !held.has(state_viewport) ? state_viewport : create_camera();
  camera.frame = frame;
  held.add(camera);
  latest.set(frame, camera);
  return camera;
}
export function release_camera(camera: ScrollCamera) {
  held.delete(camera);
}
/** The camera last held in `frame` (a `ScrollIndicator` beside its `Camera`). */
export const frame_camera = (frame: InputFrameController) => latest.get(frame);
const live = () => [...held].filter((camera) => camera.viewport?.isConnected);
/** The topmost input frame that has a mounted viewport. */
function top_frame() {
  const frames = new Set(live().map((camera) => camera.frame));
  return [...get(input_frame_manager.stack)].reverse().find((frame) => frames.has(frame));
}
/**
 * Whether pointer gestures may scroll this camera: its frame is the topmost frame with a viewport
 * (an open menu masks the page underneath). Several viewports in that frame are all live.
 */
export const camera_live = (camera: ScrollCamera) => { const top = top_frame(); return !top || camera.frame === top; };
/**
 * The default camera for `scroll_to`, `page_down` and `page_up` called without one: the first
 * mounted viewport of the topmost frame (the legacy root camera when nothing is mounted).
 */
export function active_viewport() {
  const top = top_frame();
  return live().find((camera) => camera.frame === top) ?? state_viewport;
}
/** Legacy root position mirror. Use scroll_to() for the active scroll frame. */
export const y_pixels = new Tween(0, { duration: 300, easing: cubicOut });
export interface MustViewOptions {
  /** Opacity while the viewport's edge cuts this block (default `must_view_dimming.opacity`); 1 never dims it. */
  partial_opacity?: number;
}
/**
 * A must_view block that the viewport's edge cuts off shows at this opacity, a hint of which block
 * paging anchors next. While a page turns it fades with the scroll, reaching full opacity as the
 * block settles fully in view (at the viewport's start when paging forward). 1 turns it off.
 */
export const must_view_dimming = $state({ opacity: 0.5 });
const must_views = new Map<HTMLElement | SVGElement, MustViewOptions>();
export const register_must_view = (node: HTMLElement | SVGElement, options: MustViewOptions = {}) => {
  must_views.set(node, options);
  node.setAttribute('data-keyflow-must-view', '');
  refresh_dimming();
  return () => {
    must_views.delete(node);
    node.removeAttribute('data-keyflow-must-view');
    node.style.opacity = '';
  };
};
const must_view_spans = (camera: ScrollCamera) => {
  if (!camera.world) return [];
  const world = camera.world.getBoundingClientRect();
  const start = across(camera) ? world.left + camera.inset_left : world.top + camera.inset_top;
  return [...must_views.keys()].filter((node) => node.closest('[data-keyflow-scroll-viewport]') === camera.viewport)
    .map((node) => {
      const rect = node.getBoundingClientRect();
      return across(camera) ? { node, start: rect.left - start, end: rect.right - start } : { node, start: rect.top - start, end: rect.bottom - start };
    });
};
/** One page along the camera's axis: whole grid cells of the usable viewport. */
const page_pixels = (camera: ScrollCamera) => Math.max(1, (across(camera) ? camera.viewport_width : camera.viewport_height) * min_box.value);
const max_y = (camera: ScrollCamera) => !camera.viewport ? 0 : across(camera)
  ? Math.max(0, camera.viewport.scrollWidth - camera.viewport.clientWidth)
  : Math.max(0, camera.viewport.scrollHeight - camera.viewport.clientHeight);
const resolve_camera = (value: unknown) => value instanceof ScrollCamera ? value : active_viewport();
export const sync_native_scroll = (candidate?: unknown) => {
  const camera = resolve_camera(candidate);
  if (!camera.viewport) return;
  camera.y = camera.viewport.scrollTop;
  camera.x = camera.viewport.scrollLeft;
  if (camera === state_viewport) void y_pixels.set(camera.y, { duration: 0 });
  const paging = camera.paging;
  if (paging && Math.abs(position(camera) - paging.to) < 1) end_paging(camera);
  update_dimming(camera);
};

/** A block's opacity with the viewport at `top`: dimmed while an edge cuts it, unless it is longer than the view. */
function view_opacity(span: { start: number; end: number }, top: number, length: number, partial: number) {
  const EPS = 1;
  if (span.end - span.start > length + EPS) return 1;
  if (span.end <= top + EPS || span.start >= top + length - EPS) return 1;
  return span.start >= top - EPS && span.end <= top + length + EPS ? 1 : partial;
}
/** Sets each must_view block's opacity for where the camera is (during a page turn, how far it has turned). */
export function update_dimming(camera: ScrollCamera) {
  if (camera.offscreen || !camera.world || !camera.viewport) return;
  const length = camera.viewport_pixels, now = position(camera), paging = camera.paging;
  const t = !paging ? 1 : Math.max(0, Math.min(1, (now - paging.from) / (paging.to - paging.from)));
  for (const span of must_view_spans(camera)) {
    const partial = must_views.get(span.node)?.partial_opacity ?? must_view_dimming.opacity;
    const at = (top: number) => view_opacity(span, top, length, partial);
    const opacity = paging ? at(paging.from) + (at(paging.to) - at(paging.from)) * t : at(now);
    const next = opacity >= 0.999 ? '' : String(Math.round(opacity * 1000) / 1000);
    if (span.node.style.opacity !== next) span.node.style.opacity = next;
  }
}
let refreshing = 0;
/** Re-dims every mounted viewport on the next frame (a block was added or removed). */
function refresh_dimming() {
  if (refreshing || typeof requestAnimationFrame === 'undefined') return;
  refreshing = requestAnimationFrame(() => { refreshing = 0; for (const camera of live()) update_dimming(camera); });
}
function end_paging(camera: ScrollCamera) {
  clearTimeout(camera.paging?.timer);
  camera.paging = undefined;
  camera.viewport?.removeAttribute('data-keyflow-paging');
}
/** Scrolls to a clamped pixel position along the viewport's axis (from the left, in a horizontal viewport). */
export const scroll_to = (y: number, behavior: ScrollBehavior = 'smooth', camera = active_viewport()) => {
  if (!Number.isFinite(y)) return;
  update_viewport(camera);
  const target = Math.max(0, Math.min(y, max_y(camera)));
  // A smooth page turn: must_view blocks fade with its progress (see update_dimming).
  end_paging(camera);
  if (behavior === 'smooth' && camera.viewport && Math.abs(target - position(camera)) >= 1) {
    camera.paging = { from: position(camera), to: target, timer: setTimeout(() => { end_paging(camera); update_dimming(camera); }, 1500) };
    camera.viewport.setAttribute('data-keyflow-paging', '');
  }
  camera.viewport?.scrollTo(across(camera) ? { left: target, behavior } : { top: target, behavior });
  sync_native_scroll(camera);
};
export const scroll_to_hash = (candidate?: unknown) => {
  const camera = resolve_camera(candidate);
  const { viewport, world } = camera;
  if (!viewport || !world || !window.location.hash) return;
  let id: string;
  try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (!target || !world.contains(target)) return;
  const [rect, origin] = [target.getBoundingClientRect(), world.getBoundingClientRect()];
  scroll_to(across(camera) ? rect.left - origin.left - camera.inset_left : rect.top - origin.top - camera.inset_top, 'instant', camera);
};
const paddings = new WeakMap<HTMLElement, { top: number; bottom: number; left: number; right: number }>();
/** Height a camera currently adds to its world to keep the content clear of what covers the viewport's edges. */
export const reserved_height = (world: HTMLElement) => {
  const base = paddings.get(world);
  return base ? (parseFloat(world.style.paddingTop) || 0) - base.top + (parseFloat(world.style.paddingBottom) || 0) - base.bottom : 0;
};
export const update_viewport = (candidate?: unknown) => {
  const camera = resolve_camera(candidate);
  const { viewport, world } = camera;
  if (!viewport || !world) return;
  let base = paddings.get(world);
  if (!base) {
    const style = getComputedStyle(world);
    base = { top: parseFloat(style.paddingTop) || 0, bottom: parseFloat(style.paddingBottom) || 0,
      left: parseFloat(style.paddingLeft) || 0, right: parseFloat(style.paddingRight) || 0 };
    paddings.set(world, base);
  }
  const rect = client_bounds(viewport);
  const usable = camera.offscreen ? rect : usable_viewport(viewport), reservation = camera.offscreen ? rect : usable_viewport(viewport, true);
  const top = Math.max(0, usable.top - rect.top), bottom = Math.max(0, rect.bottom - usable.bottom);
  const left = Math.max(0, usable.left - rect.left), right = Math.max(0, rect.right - usable.right);
  for (const [property, value] of [['paddingTop', base.top + Math.max(0, reservation.top - rect.top)], ['paddingBottom', base.bottom + Math.max(0, rect.bottom - reservation.bottom)],
    ['paddingLeft', base.left + Math.max(0, reservation.left - rect.left)], ['paddingRight', base.right + Math.max(0, rect.right - reservation.right)]] as const) {
    const next = `${value}px`;
    if (world.style[property] !== next) world.style[property] = next;
  }
  camera.inset_top = top; camera.inset_bottom = bottom;
  camera.inset_left = left; camera.inset_right = right;
  // viewport_pixels and world_pixels are lengths along the camera's axis.
  const usable_width = Math.max(0, usable.right - usable.left), usable_height = Math.max(0, usable.bottom - usable.top);
  camera.viewport_pixels = across(camera) ? usable_width : usable_height;
  camera.viewport_width = Math.max(across(camera) ? 1 : 0, Math.floor(usable_width / min_box.value));
  camera.viewport_height = Math.max(1, Math.floor(usable_height / min_box.value));
  const world_rect = world.getBoundingClientRect();
  camera.world_pixels = across(camera) ? Math.max(0, world_rect.width - left - right) : Math.max(0, world_rect.height - top - bottom);
  camera.world_height = Math.ceil(camera.world_pixels / page_pixels(camera));
  sync_native_scroll(camera);
};
/** Where paging forward from `top` lands (unclamped). */
function next_page(camera: ScrollCamera, top: number) {
  const page = page_pixels(camera), bottom = top + page;
  let target = bottom;
  // A must_view block cut off by the bottom edge is aligned to the top edge instead of paging past it,
  // but only when the hidden part is shorter than a page; taller blocks page normally. Requiring
  // start > top keeps the alignment moving in the requested direction.
  for (const { start, end } of must_view_spans(camera)) if (start > top && start < bottom && end > bottom && end - bottom < page) target = Math.min(target, start);
  return target;
}
/** Pages forward: down, or right in a horizontal viewport. */
export const page_down = (candidate?: unknown) => {
  const camera = resolve_camera(candidate);
  update_viewport(camera);
  const top = position(camera);
  if (top >= max_y(camera)) return;
  scroll_to(next_page(camera, top), 'smooth', camera);
};
/** One page of a viewport: [start, end) along its axis, in px from the start of its content. */
export interface PageWindow { start: number; end: number }
/**
 * Every page of a viewport, as paging forward from the start visits them, without the last one
 * clamped to the end of the content: the viewport cut into pages (for printing it, say). Each is
 * one page of the viewport's own size, and must_view blocks start a page instead of being cut.
 */
export function page_windows(candidate?: unknown): PageWindow[] {
  const camera = resolve_camera(candidate);
  update_viewport(camera);
  const page = page_pixels(camera), length = camera.world_pixels, windows: PageWindow[] = [];
  for (let start = 0; start < length - 0.5 && windows.length < 100000;) {
    windows.push({ start, end: start + page });
    const next = next_page(camera, start);
    if (next <= start) break;
    start = next;
  }
  return windows;
}
/** Pages back: up, or left in a horizontal viewport. */
export const page_up = (candidate?: unknown) => {
  const camera = resolve_camera(candidate);
  update_viewport(camera);
  const page = page_pixels(camera), top = position(camera), bottom = top + page;
  let target = top - page;
  // Mirror of page_down: align a block cut off by the top edge to the bottom edge when its hidden part is shorter than a page.
  for (const { start, end } of must_view_spans(camera)) if (end < bottom && end > top && start < top && top - start < page) target = Math.max(target, end - page);
  scroll_to(target, 'smooth', camera);
};
