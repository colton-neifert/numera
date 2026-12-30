/** NUM-233: hero melee timing and one-hit-per-attack tracking. */

/** Legacy light / knife swing rate (progress per second). */
export const LIGHT_SWING_RATE = 6.2;
/** One spear stab, including pulling back and returning to ready. */
export const STAB_RATE = 8;

export function isSpearGear(g: { type: string } | null | undefined): boolean {
  return g?.type === "spear";
}

export function meleeRate(spear: boolean, kind: number, heavy: boolean, bladeRate = 1, heavyRates: readonly number[] = []): number {
  if (spear) return STAB_RATE;
  if (kind === 3) return 3.2 * bladeRate;
  return (heavy ? heavyRates[kind] ?? 3 : LIGHT_SWING_RATE) * bladeRate;
}

/** A buffered follow-up may start once the current swing has finished its active hit window. */
export const CHAIN_AT = 0.78;
export const COMBO_WINDOW_S = 1.5;

export function canBufferSwing(holding: string | null | undefined, kind: number): boolean {
  return (holding === "sword" || holding === "axe") && kind !== 3;
}

export function canChainSwing(buffered: boolean, u: number, hitShown: boolean, swingingWeapon: boolean, bounced: boolean): boolean {
  return buffered && swingingWeapon && hitShown && !bounced && u >= CHAIN_AT;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/** Draw back (negative), jab straight forward to 1, hold briefly, then return to the ready grip. */
export function stabCurve(u: number): { thrust: number; level: number } {
  const t = clamp(u);
  if (t < 0.16) {
    const k = smooth(t / 0.16);
    return { thrust: -k, level: k };
  }
  if (t < 0.36) {
    const k = (t - 0.16) / 0.2;
    return { thrust: -1 + 2 * (1 - (1 - k) * (1 - k)), level: 1 };
  }
  if (t < 0.55) return { thrust: 1, level: 1 };
  const k = smooth((t - 0.55) / 0.45);
  return { thrust: 1 - k, level: 1 - k };
}

export const melee = {
  seq: 0,
  active: false,
  spear: false,
  /** The current attack has already shown its hit window at least once. */
  hitShown: false,
};

export function beginMelee(spear: boolean) {
  melee.seq++;
  melee.active = true;
  melee.spear = spear;
  melee.hitShown = false;
}

/** Each distinct melee attack can hit a given target once, even if the previous attack's cooldown remains. */
const marks = new WeakMap<object, number>();

export function currentMeleeId(): number | undefined {
  return melee.active ? melee.seq : undefined;
}

/** True when this target was already struck by the same tracked attack. */
export function sameMeleeHit(target: object, id: number | undefined): boolean {
  return id !== undefined && marks.get(target) === id;
}

/** True when the target's previous hit came from an earlier tracked melee attack. */
export function newMeleeHit(target: object, id: number | undefined): boolean {
  const prev = marks.get(target);
  return id !== undefined && prev !== undefined && prev !== id;
}

export function markMeleeHit(target: object, id: number | undefined) {
  if (id === undefined) marks.delete(target);
  else marks.set(target, id);
}

const worldMarks = new Map<string, { id: number; t: number }>();

export function markWorldMelee(target: string, id: number | undefined, t: number) {
  if (id === undefined) worldMarks.delete(target);
  else worldMarks.set(target, { id, t });
}

export function worldMeleeBlocked(target: string, id: number | undefined, now: number, last: number | undefined): boolean {
  const prev = worldMarks.get(target);
  if (id !== undefined && prev && prev.t === last) return prev.id === id;
  return now - (last ?? -9) < 0.42;
}
