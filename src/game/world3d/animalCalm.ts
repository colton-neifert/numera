/**
 * Run 177 ANIMAL_CALM: when ambient animals (hens, sheep, the horse) take fright.
 * Payton: walking up to an animal must never spook it, so you can approach, mount, or pick a hen up. An animal only
 * runs off when you have been RUNNING straight at it without a break for ~1.5 s, starting from a medium distance away,
 * and even then it moves off at a natural pace (callers cap their flee speeds; see henBrain / sheepBrain / N64Horse).
 * Pure (no three.js), unit-tested in scripts/animal-calm.test.mjs.
 */
export type Chase = {
  /** Seconds of unbroken running toward the animal. */
  t: number;
  /** Distance at the start of the current run (m); -1 = no run in progress. */
  startD: number;
  /** Distance last step (m); -1 = unknown. */
  lastD: number;
  /** Seconds since the last qualifying closing-run frame (brief weave grace). */
  breakT: number;
};

export const CALM = {
  /** Planar hero speed that counts as running (walk cap 4.6, run cap 11.5 m/s; horse trot ~6). */
  runSpeed: 7,
  /** Unbroken run time needed. */
  needT: 1.5,
  /** The run must start at least this far away (medium distance). */
  startD: 10,
  /** ...and the animal only reacts once you are inside this. */
  alarmR: 14,
  /**
   * Fraction of the hero speed that must be closing on the animal (running past does not count).
   * 0.5 was too strict with camera-relative stick weave: real approaches often close at ~0.35–0.45 of groundSpeed
   * and never accumulated the 1.5 s chase (hens never fled; see Run 177 animals probe).
   */
  closeK: 0.32,
  /** Allow this much non-closing time before the run is cancelled (one hitch / slight veer). */
  grace: 0.28,
};

export function makeChase(): Chase {
  return { t: 0, startD: -1, lastD: -1, breakT: 0 };
}

/**
 * Step one animal's chase tracker. `d` = hero↔animal distance, `speed` = hero planar ground speed.
 * Returns true when the animal should take fright this step (keeps returning true while the chase holds).
 */
export function chaseStep(c: Chase, dt: number, d: number, speed: number): boolean {
  const closing = c.lastD >= 0 && dt > 0 ? (c.lastD - d) / dt : 0;
  c.lastD = d;
  const sp = Math.abs(speed);
  const running = sp > CALM.runSpeed && closing > sp * CALM.closeK;
  if (running) {
    c.breakT = 0;
    if (c.startD < 0) {
      c.startD = d + closing * dt; // where the run began
      c.t = 0;
    }
    c.t += dt;
  } else if (c.startD >= 0 && c.breakT + dt <= CALM.grace) {
    // Brief veer / hitch: keep the run clock, don't add time.
    c.breakT += dt;
  } else {
    // Any real break (stop, walk, veer off) ends the run.
    c.t = 0;
    c.startD = -1;
    c.breakT = 0;
  }
  return c.t >= CALM.needT && c.startD >= CALM.startD && d < CALM.alarmR;
}

/** Shared hen strike counter: the angry swarm only comes after MANY slashes (not one or two). */
export const HEN_RAGE = { hitsNeeded: 6, forget: 20 };
const strikes = { n: 0, last: -1e9 };
/** Count one slash on any chicken at time `now` (s). Returns true when the swarm should start. */
export function henStrike(now: number): boolean {
  if (now - strikes.last > HEN_RAGE.forget) strikes.n = 0;
  strikes.last = now;
  strikes.n += 1;
  if (strikes.n >= HEN_RAGE.hitsNeeded) {
    strikes.n = 0;
    return true;
  }
  return false;
}
export function henStrikes() {
  return strikes.n;
}
