// lib/actions/must_view.ts
// registers this node with the lock-step scroll while it is on the page,
// so paging down snaps to its start instead of cutting it at the bottom edge.
// While the viewport's edge cuts it, it shows dimmed (must_view_dimming), a hint that paging anchors it next.
import { register_must_view, type MustViewOptions } from '../stores/camera.svelte.js';

export function must_view(node: HTMLElement | SVGElement, options: MustViewOptions = {}) {
  let unregister = register_must_view(node, options);
  return {
    update(next: MustViewOptions = {}) { unregister(); unregister = register_must_view(node, next); },
    destroy: () => unregister()
  };
}
