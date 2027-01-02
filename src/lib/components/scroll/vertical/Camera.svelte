<!-- Camera.svelte
Unlocks scrollability for content within the world. `direction="horizontal"` scrolls and pages
sideways: the world grows as wide as its content, wheel and swipe gestures page left and right
(lockstep), and with native scrolling a vertical wheel scrolls sideways while the viewport has
nothing to scroll vertically.
-->

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ScrollCamera, ScrollDirection } from '../../../stores/camera.svelte.js';
  let { children, class: className = 'viewport', worldClass = 'world', direction = 'vertical', camera: own }: {
    children: Snippet; class?: string; worldClass?: string;
    /** The axis the viewport scrolls and pages along. */
    direction?: ScrollDirection;
    /**
     * This viewport's own tracker (`create_camera()`); share it with its `ScrollIndicator`. Without
     * one the viewport makes its own (the first in the page uses the legacy `state_viewport`).
     */
    camera?: ScrollCamera;
  } = $props();

  import {
    update_viewport,
    sync_native_scroll,
    scroll_to_hash,
    hold_camera, release_camera, camera_live,
    page_down,
    page_up
  } from '../../../stores/camera.svelte.js';
  import { onMount, tick, untrack } from 'svelte';
  import { min_box } from '../../../stores/layout.svelte.js';
  import { lockstep_scrolling } from '../../../stores/scroll.svelte.js';
  import { get_input_frame } from '../../../input-frame-context.js';
  import { observe_viewports, invalidate_viewports } from '../../../viewport.js';
  // Each viewport tracks only itself: its position, its size and so its page step.
  const camera = hold_camera(get_input_frame(), untrack(() => own));
  const measure = () => update_viewport(camera);
  const hash = () => scroll_to_hash(camera);
  const horizontal = $derived(direction === 'horizontal');

  $effect.pre(() => { camera.axis = direction; });
  $effect(() => {
    void min_box.value;
    void direction;
    untrack(measure);
  });

  // Native scrolling in a horizontal viewport: a vertical wheel scrolls sideways, unless the
  // viewport (or a scroller inside it) can scroll vertically itself.
  $effect(() => {
    const viewport = camera.viewport;
    if (!horizontal || lockstep_scrolling.enabled || !viewport) return;
    function wheel(e: WheelEvent) {
      if (!viewport || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      if (e.target instanceof Element && e.target.closest('[data-keyflow-scroll-viewport]') !== viewport) return;
      if (viewport.scrollHeight > viewport.clientHeight + 1 || viewport.scrollWidth <= viewport.clientWidth) return;
      e.preventDefault();
      viewport.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * viewport.clientWidth : e.deltaY;
    }
    viewport.addEventListener('wheel', wheel, { passive: false });
    return () => viewport.removeEventListener('wheel', wheel);
  });

  $effect(() => {
    const viewport = camera.viewport;
    if (!lockstep_scrolling.enabled || !viewport) return;

    function wheelHandler(e: WheelEvent) {
      // A horizontal viewport pages on whichever wheel axis moved most (trackpads swipe sideways).
      const delta = horizontal && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!camera_live(camera) || (e.target instanceof Element && e.target.closest('[data-keyflow-scroll-viewport]') !== viewport) || e.ctrlKey || delta === 0) return;
      e.preventDefault();
      if (Date.now() - last_scroll_time > scroll_delay) {
        if (delta > 0) {
          page_down(camera);
        } else {
          page_up(camera);
        }
        last_scroll_time = Date.now();
      }
    }

    // Touch-based swipe -> trigger single page up/down (left/right) per gesture on mobile.
    const along = (touch: Touch) => (horizontal ? touch.clientX : touch.clientY);
    let touchStartY: number | null = null;
    let lastTouchY: number | null = null;
    const scroll_delay = 400; // ms
    let last_scroll_time = 0;

    function touchStart(e: TouchEvent) {
      if (!camera_live(camera) || (e.target instanceof Element && e.target.closest('[data-keyflow-scroll-viewport]') !== viewport) || !e.touches?.length) return;
      // A second finger makes it a pinch, which changes the box size instead of turning the page.
      if (e.touches.length > 1) return touchCancel();
      touchStartY = along(e.touches[0]);
      lastTouchY = touchStartY;
    }

    function touchMove(e: TouchEvent) {
      if (touchStartY === null || !e.touches.length) return;
      lastTouchY = along(e.touches[0]);

      // If the user has moved enough, prevent native scrolling so we
      // can perform a fixed-step page action on touchend.
      const moved = Math.abs((lastTouchY ?? 0) - touchStartY) > 10;
      if (moved) {
        // preventDefault requires the listener to be non-passive.
        e.preventDefault();
      }
    }

    function touchEnd() {
      if (touchStartY == null || lastTouchY == null) {
        touchStartY = null;
        lastTouchY = null;
        return;
      }

      const delta = touchStartY - lastTouchY;
      const THRESHOLD = 40; // px required to count as a page gesture

      if (Math.abs(delta) >= THRESHOLD) {
        if (Date.now() - last_scroll_time > scroll_delay) {
          if (delta > 0) {
            page_down(camera);
          } else {
            page_up(camera);
          }
          last_scroll_time = Date.now();
        }
      }

      touchStartY = null;
      lastTouchY = null;
    }

    // The browser took the gesture over (a pinch, an edge swipe): it is not a page turn.
    function touchCancel() { touchStartY = lastTouchY = null; }

    viewport.addEventListener('wheel', wheelHandler, { passive: false });
    viewport.addEventListener('touchstart', touchStart, { passive: true });
    viewport.addEventListener('touchmove', touchMove, { passive: false });
    viewport.addEventListener('touchend', touchEnd, { passive: true });
    viewport.addEventListener('touchcancel', touchCancel, { passive: true });

    return () => {
      viewport.removeEventListener('wheel', wheelHandler as EventListener);
      viewport.removeEventListener('touchstart', touchStart as EventListener);
      viewport.removeEventListener('touchmove', touchMove as EventListener);
      viewport.removeEventListener('touchend', touchEnd as EventListener);
      viewport.removeEventListener('touchcancel', touchCancel as EventListener);
    };
  });

  onMount(() => {
    void tick().then(() => {
      measure();
      hash();
    });
    const observer = new ResizeObserver(invalidate_viewports);
    if (camera.viewport) observer.observe(camera.viewport);
    if (camera.world) observer.observe(camera.world);
    const stop = observe_viewports(measure);
    window.addEventListener('hashchange', hash);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      stop();
      window.removeEventListener('hashchange', hash);
      window.removeEventListener('resize', measure);
      camera.viewport = undefined; camera.world = undefined;
      release_camera(camera);
    };
  });
</script>

<div
  bind:this={camera.viewport}
  data-keyflow-scroll-viewport
  onscroll={() => { sync_native_scroll(camera); invalidate_viewports(); }}
  class:native-scroll={!lockstep_scrolling.enabled}
  data-keyflow-scroll-direction={direction}
  class={className}
>
  <div bind:this={camera.world} class={worldClass} data-keyflow-scroll-world>
    {@render children()}
  </div>
</div>

<style>
  [data-keyflow-scroll-world] {
    box-sizing: border-box;
    display: flow-root;
    position: relative;
    z-index: 1;
  }
  /* must_view blocks fade in and out of their dimmed, cut-off state; during a page turn they follow the scroll instead. */
  [data-keyflow-scroll-viewport] :global([data-keyflow-must-view]) { transition: opacity .2s; }
  [data-keyflow-scroll-viewport]:global([data-keyflow-paging]) :global([data-keyflow-must-view]) { transition: none; }
  [data-keyflow-scroll-viewport] {
    overscroll-behavior: contain;
    flex-grow: 1;
    min-height: 0;
    overflow-y: auto;
  }
  /* Horizontal: the world is as wide as its content (at least the viewport) and as tall as the viewport. */
  [data-keyflow-scroll-direction='horizontal'] {
    min-width: 0;
    overflow-x: auto;
  }
  [data-keyflow-scroll-direction='horizontal'] > [data-keyflow-scroll-world] {
    width: max-content;
    min-width: 100%;
    min-height: 100%;
  }
</style>
