/**
 * Hold to repeat, for controls that set a continuous value one step at a time (resize, crop, nudge,
 * zoom). The control acts as its press begins, again after `delay` ms, then every `interval` ms
 * until the press ends, by key or by pointer alike. The activation that would follow the release is
 * skipped, so a tap still acts exactly once.
 */
export type RepeatOption = boolean | {
  /** How long a press waits before it repeats, in ms. */
  delay?: number;
  /** Between two steps, in ms; with `accelerate`, between the first ones. */
  interval?: number;
  /** The longer it is held, the faster it goes: up to this many times the first speed (`true`: 20). */
  accelerate?: boolean | number;
  /**
   * Called instead of the control's own action, with how many steps to take: 1 as the press begins,
   * and with `accelerate` a fraction at every tick while it is held, so the value moves smoothly.
   */
  step?: (steps: number) => void;
};

export const REPEAT_DELAY = 400;
export const REPEAT_INTERVAL = 50;
export const HOLD_FASTEST = 20;
const TICK = 16;

/** How many times its first speed a hold has after some seconds: gentle at first, then ever faster. */
export const hold_speed = (seconds: number, fastest = HOLD_FASTEST) => Math.min(Math.max(1, fastest), 1 + (Math.max(0, seconds) * 1.7) ** 2.2);
/** The most an `accelerate` option allows. */
export const hold_fastest = (accelerate: boolean | number | undefined) => typeof accelerate === 'number' ? accelerate : accelerate ? HOLD_FASTEST : 1;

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
      const { accelerate, step } = typeof option === 'object' ? option : {}, act = step ? () => step(1) : fire;
      clear(); clearTimeout(expire); fired = true;
      act();
      wait = setTimeout(() => {
        if (!accelerate) { tick = setInterval(act, timing.interval); return; }
        const fastest = hold_fastest(accelerate), began = performance.now();
        let last = began, due = 0;
        tick = setInterval(() => {
          // By the time that has passed, however late the tick is; a long pause does not make a leap.
          const now = performance.now(), steps = Math.min(100, now - last) / timing.interval * hold_speed((now - began) / 1000, fastest);
          last = now;
          if (step) { if (steps > 0) step(steps); return; }
          for (due += steps; due >= 1 && tick !== undefined; due--) fire();
        }, TICK);
      }, timing.delay);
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
