/**
 * Run 455 XBOX_ESCAPE (Payton t1361u area, t1362u): stuck in Xbox / gamepad control mode, the player switches back to
 * touch / keyboard controls by tapping the middle of the screen 5 times quickly, or tapping D-pad UP 5 times quickly.
 * Only short D-pad-up taps count (a hold is left alone for the planned hold-up quick-select). Pure, no DOM.
 */
export const ESCAPE_TAPS = 5;
export const ESCAPE_WINDOW_MS = 2000;
/** A D-pad up press released within this long is a tap; longer is a hold and never counts. */
export const DPAD_TAP_MAX_MS = 300;

export type TapRun = { times: number[] };
export const freshRun = (): TapRun => ({ times: [] });

/** Record one tap at `now` (ms). True when this tap makes ESCAPE_TAPS taps inside ESCAPE_WINDOW_MS. */
export function noteTap(run: TapRun, now: number): boolean {
  run.times = run.times.filter((t) => now - t <= ESCAPE_WINDOW_MS);
  run.times.push(now);
  if (run.times.length >= ESCAPE_TAPS) {
    run.times = [];
    return true;
  }
  return false;
}

/** Middle of the screen: the central 40% of width and height. */
export function isMiddleOfScreen(x: number, y: number, w: number, h: number): boolean {
  if (!(w > 0 && h > 0)) return false;
  return Math.abs(x / w - 0.5) <= 0.2 && Math.abs(y / h - 0.5) <= 0.2;
}

export type UpTracker = { downAt: number; held: boolean };
export const freshUp = (): UpTracker => ({ downAt: -1, held: false });

/**
 * Feed D-pad UP state each frame. Returns true on the release of a short tap only.
 * A press held past DPAD_TAP_MAX_MS is a hold: its release returns false.
 */
export function trackUpTap(tr: UpTracker, wasDown: boolean, down: boolean, now: number): boolean {
  if (down && !wasDown) {
    tr.downAt = now;
    tr.held = false;
    return false;
  }
  if (down && tr.downAt >= 0 && now - tr.downAt > DPAD_TAP_MAX_MS) tr.held = true;
  if (!down && wasDown) {
    const tap = tr.downAt >= 0 && !tr.held && now - tr.downAt <= DPAD_TAP_MAX_MS;
    tr.downAt = -1;
    tr.held = false;
    return tap;
  }
  return false;
}
