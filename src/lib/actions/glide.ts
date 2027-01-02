import { register_glide_target, start_glide, type GlideOptions } from '../glide.js';

/**
 * Make any element a menu glide and/or terminal control:
 * use:glide={{ glide: true, terminal: true, trigger: () => choose(color) }}.
 * With neither `glide` nor `terminal` it does nothing, so it can be applied unconditionally.
 */
export function glide(element: HTMLElement, initial: GlideOptions = {}) {
  let options = initial;
  let unregister: (() => void) | undefined;
  let touchAction: string | undefined;
  const sync = () => {
    const active = !!(options.glide || options.terminal);
    if (active && !unregister) unregister = register_glide_target(element, () => options);
    if (!active && unregister) { unregister(); unregister = undefined; }
    // A touch glide must not pan the page. Only glide controls start a glide, so only they opt out.
    const starts = !!options.glide && !options.bind;
    if (starts && touchAction === undefined) { touchAction = element.style.touchAction; element.style.touchAction = 'none'; element.toggleAttribute('data-keyflow-glide', true); }
    if (!starts && touchAction !== undefined) { element.style.touchAction = touchAction; touchAction = undefined; element.removeAttribute('data-keyflow-glide'); }
  };
  const down = (event: PointerEvent) => { if (unregister) start_glide(element, event); };
  element.addEventListener('pointerdown', down);
  sync();
  return {
    update(next: GlideOptions) { options = next; sync(); },
    destroy() {
      element.removeEventListener('pointerdown', down);
      options = {};
      sync();
    }
  };
}
