/** NUM-233: hold to pull the spear back, release for a long flurry, then stop to catch his breath. */
export const SPEAR_CHARGE_S = 0.3;
export const FLURRY_STAB_S = 0.1;
export const FLURRY_STABS = 25;
export const FLURRY_S = FLURRY_STAB_S * FLURRY_STABS;
export const BREATH_S = 1.5;

export type SpearFlurryState = {
  phase: "idle" | "charge" | "flurry" | "breath";
  hold: number;
  t: number;
  count: number;
  released: boolean;
  /** After recovery or an interruption, wait until the attack button is released. */
  locked: boolean;
};

export const createSpearFlurry = (): SpearFlurryState => ({
  phase: "idle", hold: 0, t: 0, count: 0, released: false, locked: false,
});
export const spearFlurry = createSpearFlurry();
export const spearFlurryP2 = createSpearFlurry();

export function resetSpearFlurry(s: SpearFlurryState = spearFlurry, held = false) {
  s.phase = "idle";
  s.hold = 0;
  s.t = 0;
  s.count = 0;
  s.released = false;
  s.locked = held;
}

export function flurryBlocksAttack(s: SpearFlurryState = spearFlurry): boolean {
  return s.phase === "flurry" || s.phase === "breath";
}

/** Called when one flurry stab completes. Returns true when recovery begins. */
export function completeFlurryStab(s: SpearFlurryState = spearFlurry): boolean {
  if (s.phase !== "flurry") return false;
  s.count++;
  if (s.count >= FLURRY_STABS) {
    s.phase = "breath";
    s.t = 0;
    s.hold = 0;
    return true;
  }
  return false;
}

/** Advance charge input. Returns true when a flurry starts. */
export function stepSpearFlurry(
  s: SpearFlurryState,
  i: { dt: number; held: boolean; spear: boolean; allowed: boolean; swinging: boolean },
): boolean {
  const dt = Math.max(0, i.dt);
  if (s.phase === "breath") {
    s.t += dt;
    if (s.t >= BREATH_S - 1e-9) resetSpearFlurry(s, i.held);
    return false;
  }
  if (!i.allowed || !i.spear) {
    if (s.phase !== "idle") resetSpearFlurry(s, i.held);
    if (!i.held) {
      s.locked = false;
      s.hold = 0;
    } else if (!i.allowed && i.spear) {
      s.locked = true;
      s.hold = 0;
    }
    return false;
  }
  if (s.phase === "flurry") return false;
  if (s.locked) {
    if (!i.held) s.locked = false;
    return false;
  }
  if (i.held && !s.released) {
    s.hold += dt;
    if (s.hold >= SPEAR_CHARGE_S - 1e-9) s.phase = "charge";
    return false;
  }
  if (s.phase === "charge") {
    s.released = true;
    if (i.swinging) return false;
    s.phase = "flurry";
    s.t = 0;
    s.count = 0;
    s.hold = 0;
    s.released = false;
    return true;
  }
  s.hold = 0;
  return false;
}
