/** NUM-181: character wetness and sweat, for looks only. Never writes the puzzle timer live.wetT. */
export const DRY_SECONDS = 18;

export type LookWet = {
  body: number;
  legs: number;
  sweat: number;
  runT: number;
  lastGameplay: number;
  pending: number;
};

export type LookInput = {
  swim: boolean;
  wade: boolean;
  rain: boolean;
  running: boolean;
  gameplay: number;
  splash?: number;
};

export function createLookWet(): LookWet {
  return { body: 0, legs: 0, sweat: 0, runT: 0, lastGameplay: 0, pending: 0 };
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

  if (!i.swim) {
    // A splash observed when the gameplay timer rose above the ordinary wading value.
    const splash = i.splash ?? (i.gameplay > previous + 0.00001 ? i.gameplay : 0);
    if (splash > 0.7001) {
      s.pending = Math.max(s.pending, Math.min(1, 0.4 + splash * 0.22));
    }
    if (s.pending > 0) {
      s.body = rise(s.body, s.pending, dt * 4);
      if (s.body >= s.pending) s.pending = 0;
    }
  } else {
    s.pending = 0;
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

/**
 * Observe writes to the gameplay wetness timer without changing any value or its timing.
 * Only increases above ordinary wading are remembered as possible splashes.
 */
export function observeSplashes(target: { wetT: number }) {
  const descriptor = Object.getOwnPropertyDescriptor(target, "wetT");
  const observed = {
    pending: 0,
    stop() {
      if (!descriptor) return;
      const current = Object.getOwnPropertyDescriptor(target, "wetT");
      if (current?.get === getter) {
        Object.defineProperty(target, "wetT", { ...descriptor, value });
      }
    },
  };
  let value = target.wetT;
  function getter() { return value; }
  if (descriptor && descriptor.configurable && "value" in descriptor && descriptor.writable) {
    Object.defineProperty(target, "wetT", {
      configurable: descriptor.configurable,
      enumerable: descriptor.enumerable,
      get: getter,
      set(next: number) {
        if (next > value && next > 0.7001 && next > observed.pending) observed.pending = next;
        value = next;
      },
    });
  }
  return observed;
}
