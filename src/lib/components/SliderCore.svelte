<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { active_input_frame, claim_pointer, pointer_input_frame } from '../input-frames.js';
  import { get_input_frame } from '../input-frame-context.js';
  import { normalize_slider_value, wrap_value, type SliderCoreProps, type SliderDirection } from '../slider.js';
  import { glide as glideAction } from '../actions/glide.js';
  import { glide_enters_circle, type GlidePoint } from '../glide.js';
  import { hold_fastest, hold_speed, REPEAT_DELAY } from '../repeat.js';
  import { begin_resize_pause } from '../resize-pause.js';

  let { value = $bindable(0), min = 0, max = 100, step = 1, speed, accelerate = false, loop = false,
    orientation = 'horizontal', disabled = false, label = 'slider', valueText,
    onchange, glide = false, terminal = false, class: className = '' }: SliderCoreProps = $props();
  const frame = get_input_frame();
  const enabled = $derived(!disabled && $pointer_input_frame === frame);
  const rate = $derived(speed ?? (max - min) / 2);
  let element: HTMLDivElement;
  let pointer: number | undefined;
  let dragging = $state(false);
  let animation: number | undefined;
  let previousTime: number | undefined;
  let heldSince = 0;
  let raw = 0;
  let lastApplied: number | undefined;
  const held = new Set<SliderDirection>();
  // Text showing the value keeps its size from the first change of a drag or hold to its end.
  let resume: (() => void) | undefined;
  function pauseResize() {
    const adjusting = pointer !== undefined || bound || held.size > 0;
    if (adjusting) resume ??= begin_resize_pause();
    else { resume?.(); resume = undefined; }
  }
  const position = $derived((normalize_slider_value(value, min, max, step, loop) - min) / (max - min) * 100);

  function apply(candidate: number) {
    const next = normalize_slider_value(candidate, min, max, step, loop);
    lastApplied = next;
    if (value !== next) {
      value = next;
      onchange?.(next);
    }
  }
  export function set(candidate: number) {
    if (!enabled) return;
    apply(candidate);
    raw = value;
  }
  export function shift(steps: number) { set(value + steps * step); }
  function direction() { return (held.has(1) ? 1 : 0) - (held.has(-1) ? 1 : 0); }
  function animate(time: number) {
    animation = undefined;
    if (!enabled || !held.size) return stop();
    const elapsed = previousTime === undefined ? 0 : Math.max(0, time - previousTime) / 1000;
    previousTime = time;
    // With acceleration a press waits before it runs on, so that a tap is one step.
    const seconds = (time - heldSince - REPEAT_DELAY) / 1000;
    const pace = !accelerate ? rate : seconds < 0 ? 0 : rate * hold_speed(seconds, hold_fastest(accelerate));
    const next = raw + direction() * pace * elapsed;
    raw = loop ? wrap_value(next, min, max) : Math.max(min, Math.min(max, next));
    apply(raw);
    if (enabled && held.size) animation = requestAnimationFrame(animate);
  }
  export function start(side: SliderDirection) {
    if (!enabled || pointer !== undefined || held.has(side)) return;
    if (side !== -1 && side !== 1) throw new RangeError('Slider direction must be -1 or 1');
    claim_pointer(frame);
    held.add(side);
    pauseResize();
    shift(direction());
    heldSince = performance.now();
    if (animation === undefined) {
      previousTime = undefined;
      animation = requestAnimationFrame(animate);
    }
  }
  export function stop(side?: SliderDirection) {
    if (side === undefined) held.clear(); else held.delete(side);
    if (!held.size) {
      if (animation !== undefined) cancelAnimationFrame(animation);
      animation = undefined;
      previousTime = undefined;
    }
    pauseResize();
  }
  function release() {
    const id = pointer;
    pointer = undefined;
    dragging = false;
    pauseResize();
    if (id !== undefined && element?.hasPointerCapture(id)) element.releasePointerCapture(id);
  }
  function cancel() { stop(); release(); }
  function move(event: PointerEvent) {
    if (!enabled || pointer !== event.pointerId) return;
    set(at({ x: event.clientX, y: event.clientY }));
  }
  /** Value under a viewport point, along the track. */
  function at(point: GlidePoint) {
    const rect = element.getBoundingClientRect();
    const length = orientation === 'horizontal' ? rect.width : rect.height;
    if (!length) return value;
    const ratio = orientation === 'horizontal' ? (point.x - rect.left) / length : (rect.bottom - point.y) / length;
    return min + Math.max(0, Math.min(1, ratio)) * (max - min);
  }
  // Menu glide: a held cursor that touches the thumb binds to it and drags the value until it
  // moves away from the track, perpendicular to it.
  let bound = false;
  function thumb() {
    const rect = element.getBoundingClientRect();
    const ratio = (normalize_slider_value(value, min, max, step, loop) - min) / (max - min);
    const node = element.querySelector<HTMLElement>('.thumb');
    const radius = Math.max(16, (node?.offsetWidth ?? 16) / 2 + 10);
    const center = orientation === 'horizontal'
      ? { x: rect.left + ratio * rect.width, y: rect.top + rect.height / 2 }
      : { x: rect.left + rect.width / 2, y: rect.bottom - ratio * rect.height };
    return { rect, center, radius };
  }
  function bind(from: GlidePoint, to: GlidePoint) {
    if (!enabled || pointer !== undefined) return false;
    const { center, radius } = thumb();
    if (!glide_enters_circle(from, to, center, radius)) return false;
    claim_pointer(frame);
    stop();
    bound = dragging = true;
    pauseResize();
    return true;
  }
  function drag(point: GlidePoint) {
    if (!enabled || !bound) return false;
    const rect = element.getBoundingClientRect();
    const across = orientation === 'horizontal' ? Math.abs(point.y - (rect.top + rect.height / 2)) : Math.abs(point.x - (rect.left + rect.width / 2));
    const limit = Math.max(32, orientation === 'horizontal' ? rect.height : rect.width);
    if (across > limit) return false;
    set(at(point));
    return true;
  }
  function unbind() { if (bound) { bound = false; if (pointer === undefined) dragging = false; pauseResize(); } }
  function press(event: PointerEvent) {
    if (!enabled || pointer !== undefined || event.button !== 0) return;
    event.preventDefault();
    claim_pointer(frame);
    stop();
    pointer = event.pointerId;
    dragging = true;
    pauseResize();
    element.focus({ preventScroll: true });
    element.setPointerCapture(event.pointerId);
    move(event);
  }
  $effect(() => {
    const next = normalize_slider_value(value, min, max, step, loop);
    if (value !== lastApplied) raw = next;
    if (value !== next) untrack(() => apply(next));
  });
  $effect(() => {
    enabled; $active_input_frame; min; max; step; orientation; loop;
    if (!Number.isFinite(rate) || rate < 0) throw new RangeError('Slider speed must be finite and nonnegative');
    untrack(cancel);
  });
  onDestroy(() => { bound = false; cancel(); });
</script>

<svelte:window onblur={cancel} />
<svelte:document onvisibilitychange={() => { if (document.hidden) cancel(); }} />
<div bind:this={element} role="slider" tabindex={enabled && $active_input_frame === frame ? 0 : -1}
  aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
  aria-valuetext={valueText?.(value)} aria-orientation={orientation} aria-disabled={!enabled}
  class="keyflow-slider-core {orientation} {className}" class:dragging
  style:--slider-position={`${position}%`}
  use:glideAction={{ glide, terminal, disabled: !enabled, bind, drag, unbind }}
  onpointerdown={press} onpointermove={move}
  onpointerup={(event) => { if (pointer === event.pointerId) { move(event); release(); } }}
  onpointercancel={(event) => { if (pointer === event.pointerId) release(); }}
  onlostpointercapture={(event) => { if (pointer === event.pointerId) release(); }}>
  <span class="track" aria-hidden="true"></span>
  <span class="thumb" aria-hidden="true"></span>
</div>

<style>
  .keyflow-slider-core { position: relative; flex: 1 1 auto; touch-action: none; user-select: none; cursor: pointer; color: var(--slider-color, currentColor); }
  .horizontal { width: var(--slider-length, 12rem); min-width: 3rem; height: var(--slider-hit-size, 2rem); }
  .vertical { height: var(--slider-length, 12rem); min-height: 3rem; width: var(--slider-hit-size, 2rem); }
  .track, .thumb { position: absolute; display: block; pointer-events: none; background: currentColor; }
  .track { opacity: .4; border-radius: 1rem; }
  .horizontal .track { left: 0; right: 0; height: var(--slider-track-size, 2px); top: 50%; transform: translateY(-50%); }
  .vertical .track { top: 0; bottom: 0; width: var(--slider-track-size, 2px); left: 50%; transform: translateX(-50%); }
  .thumb { width: var(--slider-thumb-size, 1rem); height: var(--slider-thumb-size, 1rem); border-radius: 50%; }
  .horizontal .thumb { left: var(--slider-position); top: 50%; transform: translate(-50%, -50%); }
  .vertical .thumb { bottom: var(--slider-position); left: 50%; transform: translate(-50%, 50%); }
  .keyflow-slider-core:focus-visible { outline: 2px solid currentColor; outline-offset: .3rem; }
  .keyflow-slider-core[aria-disabled="true"] { opacity: .4; cursor: default; }
  .dragging .thumb { box-shadow: 0 0 0 .2rem color-mix(in srgb, currentColor 20%, transparent); }
</style>
