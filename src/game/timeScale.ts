/**
 * Run 338 AIR_SLOWMO (Payton, age 11): aim the bow while you are in the air (after a jump or off a ledge, or while
 * kite-gliding) and time slows down. Pure rules, no DOM / three: the game loop (world3d/timeScaleLoop.ts) feeds it
 * the real frame time and a few flags, and multiplies every frame's delta by `scale`.
 *
 * Starts: bow held + string drawn + really airborne (>= SLOWMO_MIN_HEIGHT above the ground) or gliding.
 * Costs: the green magic bar, SLOWMO_SECONDS of real time for a full bar. At most SLOWMO_SECONDS per air trip.
 * Ends: bar empty, landing / leaving the air, or SLOWMO_LINGER seconds after the string is let go.
 */
export const SLOWMO_SCALE = 0.27;
/** Real seconds a full magic bar (and one air trip) lasts. */
export const SLOWMO_SECONDS = 5;
/** Real seconds the slow-mo holds after the shot is released (about 8 frames at 60 fps). */
export const SLOWMO_LINGER = 0.14;
/** Metres above the ground before an aim counts as "in the air" (a hop on flat ground does not). */
export const SLOWMO_MIN_HEIGHT = 0.9;
/** Magic (0..1) needed to start. */
export const SLOWMO_MIN_START_MP = 0.1;
/** Per real second the bar drains while active. */
export const SLOWMO_DRAIN = 1 / SLOWMO_SECONDS;
/** Ease in / out (1/s). */
export const SLOWMO_RATE_IN = 14;
export const SLOWMO_RATE_OUT = 8;
/** Arrows in slow-mo still travel at this fraction of their normal real-time speed. */
export const ARROW_REAL_SPEED = 0.62;

export type Slowmo = {
  /** Frame-time multiplier now (1 = normal). */
  scale: number;
  /** In the slow-mo state (the scale eases toward SLOWMO_SCALE). */
  active: boolean;
  /** 0..1 how much slow-mo is showing (for the blur / vignette). */
  u: number;
  /** Real seconds spent in slow-mo this air trip. */
  used: number;
  /** Real seconds of linger left after the string was let go. */
  linger: number;
  /** Emptied or capped this air trip: no restart until the hero is down again. */
  spent: boolean;
  /** Edge flags for the loop (sound): set on the frame it began / ended, cleared by the reader. */
  justStarted: boolean;
  justEnded: boolean;
};

export type SlowmoIn = {
  /** Bow in hand with arrows allowed (not the sling, not items away). */
  bow: boolean;
  /** String being drawn right now. */
  aiming: boolean;
  /** Not on the ground. */
  airborne: boolean;
  gliding: boolean;
  /** Metres above the ground below the hero. */
  height: number;
  /** Mounted, swimming, climbing, riding, in a cutscene, house, etc. */
  blocked: boolean;
  /** Menu / quiz / talk covering the game: freeze the state. */
  paused: boolean;
  /** Magic meter 0..1 (before this step). */
  mp: number;
};

export function freshSlowmo(): Slowmo {
  return { scale: 1, active: false, u: 0, used: 0, linger: 0, spent: false, justStarted: false, justEnded: false };
}

/** Slow-mo wanted by the hero's state, ignoring the bar. */
export function inAirAim(i: SlowmoIn): boolean {
  if (!i.bow || i.blocked) return false;
  return i.gliding || (i.airborne && i.height >= SLOWMO_MIN_HEIGHT);
}

/** Frame-time multiplier for a thing that should keep flying at near real speed (arrows). */
export function arrowTimeMul(scale: number): number {
  if (!(scale > 0) || scale >= 0.999) return 1;
  return Math.min(4, Math.max(1, ARROW_REAL_SPEED / scale));
}

function endIt(s: Slowmo, spent: boolean): void {
  if (s.active) s.justEnded = true;
  s.active = false;
  s.linger = 0;
  if (spent) s.spent = true;
}

/**
 * Advance by `dt` REAL seconds. Returns the new magic value (the bar after any drain).
 * Call once per frame, before the frame's delta is scaled.
 */
export function stepSlowmo(s: Slowmo, dt: number, i: SlowmoIn): number {
  let mp = Number.isFinite(i.mp) ? i.mp : 0;
  const d = Math.min(0.1, Math.max(0, Number.isFinite(dt) ? dt : 0));
  if (i.paused) return mp;
  const down = !i.airborne && !i.gliding;
  if (down) {
    // Landed (or never left the ground): a new air trip next time.
    endIt(s, false);
    s.used = 0;
    s.spent = false;
  }
  const air = inAirAim(i);
  if (s.active) {
    if (!air) endIt(s, false);
    else {
      if (i.aiming) s.linger = SLOWMO_LINGER;
      else {
        s.linger -= d;
        if (s.linger <= 0) endIt(s, false);
      }
    }
  } else if (air && i.aiming && !s.spent && mp >= SLOWMO_MIN_START_MP && s.used < SLOWMO_SECONDS - 1e-6) {
    s.active = true;
    s.justStarted = true;
    s.linger = SLOWMO_LINGER;
  }
  if (s.active) {
    mp = Math.max(0, mp - d * SLOWMO_DRAIN);
    if (mp <= 1e-6) mp = 0;
    s.used += d;
    if (mp <= 1e-6 || s.used >= SLOWMO_SECONDS - 1e-6) endIt(s, true);
  }
  const target = s.active ? SLOWMO_SCALE : 1;
  const rate = s.active ? SLOWMO_RATE_IN : SLOWMO_RATE_OUT;
  s.scale += (target - s.scale) * (1 - Math.exp(-rate * d));
  if (Math.abs(s.scale - target) < 0.004) s.scale = target;
  s.u = Math.max(0, Math.min(1, (1 - s.scale) / (1 - SLOWMO_SCALE)));
  return mp;
}
