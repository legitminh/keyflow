/**
 * Hold to repeat, for controls that set a continuous value one step at a time (resize, crop, nudge,
 * zoom). The control acts as its press begins, again after `delay` ms, then every `interval` ms
 * until the press ends, by key or by pointer alike. The activation that would follow the release is
 * skipped, so a tap still acts exactly once.
 */
export type RepeatOption = boolean | { delay?: number; interval?: number };

export const REPEAT_DELAY = 400;
export const REPEAT_INTERVAL = 50;

export function repeat_timing(option: RepeatOption | undefined) {
  if (!option) return undefined;
  const { delay = REPEAT_DELAY, interval = REPEAT_INTERVAL } = option === true ? {} : option;
  return { delay: Math.max(0, delay), interval: Math.max(16, interval) };
}

export function create_repeater(fire: () => void) {
  let wait: ReturnType<typeof setTimeout> | undefined, tick: ReturnType<typeof setInterval> | undefined;
  let expire: ReturnType<typeof setTimeout> | undefined, fired = false;
  const clear = () => { clearTimeout(wait); clearInterval(tick); wait = tick = undefined; };
  return {
    /** A press began: act now, then keep acting while it is held. */
    start(option: RepeatOption | undefined) {
      const timing = repeat_timing(option);
      if (!timing) return;
      clear(); clearTimeout(expire); fired = true;
      fire();
      wait = setTimeout(() => { tick = setInterval(fire, timing.interval); }, timing.delay);
    },
    /** The press ended or was cancelled. The release's own activation may still arrive (a click after pointerup). */
    stop() {
      clear();
      if (fired) { clearTimeout(expire); expire = setTimeout(() => { fired = false; }, 500); }
    },
    /** True (once) when this press already acted, so its activation must not act again. */
    consume() {
      if (!fired) return false;
      fired = false; clearTimeout(expire);
      return true;
    },
    destroy() { clear(); clearTimeout(expire); }
  };
}
