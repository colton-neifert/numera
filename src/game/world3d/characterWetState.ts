/** NUM-181: character wetness and sweat, for looks only. Never writes the puzzle timer live.wetT. */
export const DRY_SECONDS = 18;

export type LookWet = {
  body: number;
  legs: number;
  sweat: number;
  runT: number;
  lastGameplay: number;
};

export type LookInput = {
  swim: boolean;
  wade: boolean;
  rain: boolean;
  running: boolean;
  gameplay: number;
};

export function createLookWet(): LookWet {
  return { body: 0, legs: 0, sweat: 0, runT: 0, lastGameplay: 0 };
}

const rise = (v: number, target: number, amount: number) => (v < target ? Math.min(target, v + amount) : v);
const dry = (v: number, dt: number) => Math.max(0, v - dt / DRY_SECONDS);

export function faceShine(s: Readonly<LookWet>) {
  return Math.max(s.sweat, Math.min(1, s.body * 1.35));
}

export function stepLookWet(s: LookWet, i: Readonly<LookInput>, dt: number) {
  if (!(dt > 0)) return;
  const w = i.gameplay;
  const previous = s.lastGameplay;
  s.lastGameplay = w;

  if (i.swim) {
    s.body = rise(s.body, 1, dt * 5);
    s.legs = rise(s.legs, 1, dt * 5);
  } else if (i.rain) {
    // Rain soaks him gradually, rather than instantly like falling into a pond.
    s.body = rise(s.body, 0.85, dt * 0.28 * Math.max(0.35, 1 - s.body));
    s.legs = Math.max(dry(s.legs, dt), s.body);
  } else {
    s.body = dry(s.body, dt);
    s.legs = dry(s.legs, dt);
  }

  if (i.wade && !i.swim) s.legs = rise(s.legs, 1, dt * 3);

  // Other scenes only raise the short gameplay timer when they splash the hero.
  // Read it; do not change it. Wading itself is a leg-only value (0.7).
  if (!i.swim) {
    const refreshed = w > previous + 0.00001;
    if (i.wade) {
      if (w > 0.7001 && (refreshed || w >= 1.0)) {
        const target = Math.min(1, 0.45 + w * 0.2);
        s.body = rise(s.body, target, dt * 3);
      }
    } else if (w > 0) {
      // Leaving the water keeps the residual wading timer below 0.7 for a moment.
      // Only values no ordinary wade can produce, or a rise from a new splash, count.
      if (w > 0.7001 || (refreshed && w <= 0.7001 && previous > 0)) {
        // 1.4 is also the timer left behind when exiting deep water; it is harmless to add it
        // after leaving deep water because the whole body is already wet.
        s.body = rise(s.body, Math.min(1, 0.4 + w * 0.22), dt * 3.5);
      }
    }
  }

  if (s.legs < s.body) s.legs = s.body;

  if (i.running) {
    s.runT += dt;
    // A couple of steps shouldn't make him sweaty; sustained running does.
    if (s.runT > 1.5) s.sweat = Math.min(1, s.sweat + dt / 6);
  } else {
    s.runT = 0;
    s.sweat = Math.max(0, s.sweat - dt / 10);
  }
}

export function dripRate(s: Readonly<LookWet>, legsOnly: boolean): number {
  const w = legsOnly ? s.legs : s.body;
  if (w <= 0.015) return 0;
  return 19 * Math.pow(w, 1.8);
}
