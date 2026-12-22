/**
 * Run 294 STAMINA (Payton): a stamina wheel. Pure rules, no DOM / three.
 *
 * Units are "wheels". A new hero has 1 wheel; hard challenges, minigames and quests can grant more in half-wheel
 * steps up to 3 wheels (saved as `staminaMax`). A stamina potion adds a temporary outer ring (`bonus`, up to one
 * wheel) that is spent first and fades when its timer runs out.
 *
 * Sprinting drains it. When it hits zero the hero is winded: slow, no sprint, until the wheel has refilled.
 * Refill is "pretty quick, but not too quick": a short pause after you stop, then about 3.2 s for a full wheel
 * (winded refills are a bit slower, about 4.2 s).
 */

export const STAMINA_MIN = 1;
export const STAMINA_MAX = 3;
export const STAMINA_STEP = 0.5;
/** Seconds of sprinting one wheel lasts. */
export const SPRINT_SECONDS_PER_WHEEL = 9.3; // NUM-132 (Kal: use less stamina): sprint ~30% cheaper (was 6.5 s per wheel)
/** Seconds after the last drain before refill starts. */
export const REFILL_DELAY = 0.55;
/** Wheels per second refilled (normal / winded). */
export const REFILL_RATE = 1 / 3.2;
export const REFILL_RATE_WINDED = 1 / 4.2;
/** Stamina potion: one extra outer ring that lasts this long (seconds). */
export const POTION_BONUS = 1;
export const POTION_SECONDS = 120;
/** Speed multipliers. */
export const SPRINT_SPEED_MUL = 1.38;
export const WINDED_SPEED_MUL = 0.5;

/** Saved max stamina: 1.0 .. 3.0 in 0.5 steps; anything else (old saves, junk) becomes 1. */
export function normStaminaMax(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return STAMINA_MIN;
  const snapped = Math.round(v / STAMINA_STEP) * STAMINA_STEP;
  return Math.max(STAMINA_MIN, Math.min(STAMINA_MAX, snapped));
}

/** A gift from a challenge: +0.5 (or any half-step amount), capped at 3 wheels. */
export function grantedMax(cur: unknown, amount = STAMINA_STEP): number {
  return normStaminaMax(normStaminaMax(cur) + amount);
}

export type Stamina = {
  /** Current stamina in wheels (0..max). */
  cur: number;
  /** Max from the save (wheels). */
  max: number;
  /** Potion ring left (wheels, 0..POTION_BONUS); spent before `cur`. */
  bonus: number;
  /** Seconds left on the potion ring. */
  bonusT: number;
  /** Out of breath: no sprint, slow walk, until fully refilled. */
  winded: boolean;
  /** Seconds since stamina was last spent. */
  rest: number;
  /** 0..1 how visible the wheel is (fades in while it changes, out a moment after it is full). */
  show: number;
  /** Seconds the wheel has been full (for the fade-out). */
  fullT: number;
  /** Counts up while winded (drives the red flash). */
  flashT: number;
};

export function freshStamina(max = STAMINA_MIN): Stamina {
  const m = normStaminaMax(max);
  return { cur: m, max: m, bonus: 0, bonusT: 0, winded: false, rest: 99, show: 0, fullT: 99, flashT: 0 };
}

/** Change the cap (a gift, or a save loaded). A bigger cap fills the new part right away. */
export function setStaminaMax(s: Stamina, max: number): void {
  const m = normStaminaMax(max);
  if (m > s.max) s.cur += m - s.max;
  s.max = m;
  s.cur = Math.min(s.cur, m);
}

/** Drink a stamina potion: refill, end winded, and add the temporary outer ring. */
export function drinkStaminaPotion(s: Stamina): void {
  s.cur = s.max;
  s.winded = false;
  s.bonus = POTION_BONUS;
  s.bonusT = POTION_SECONDS;
  s.fullT = 0;
}

/** Can the hero start / keep sprinting right now? */
export function canSprint(s: Stamina): boolean {
  return !s.winded && s.cur + s.bonus > 0.001;
}

/** Spend `amt` wheels (potion ring first). Goes winded on empty. */
export function spend(s: Stamina, amt: number): void {
  if (amt <= 0) return;
  s.rest = 0;
  s.fullT = 0;
  const fromBonus = Math.min(s.bonus, amt);
  s.bonus -= fromBonus;
  s.cur -= amt - fromBonus;
  if (s.cur <= 0.001) {
    s.cur = 0;
    if (s.bonus <= 0.0001) {
      s.winded = true;
      s.flashT = 0;
    }
  }
}

/**
 * One frame. `sprinting` = the hero really is sprinting this frame (moving, sprint held, allowed).
 * `still` = standing still refills a touch faster.
 */
export function stepStamina(s: Stamina, dt: number, sprinting: boolean, still = false): void {
  if (dt <= 0) return;
  dt = Math.min(dt, 0.25);
  if (s.bonusT > 0) {
    s.bonusT -= dt;
    if (s.bonusT <= 0) {
      s.bonusT = 0;
      s.bonus = 0;
    }
  }
  if (sprinting && canSprint(s)) spend(s, dt / SPRINT_SECONDS_PER_WHEEL);
  else {
    s.rest += dt;
    if (s.rest >= REFILL_DELAY && s.cur < s.max) {
      const rate = (s.winded ? REFILL_RATE_WINDED : REFILL_RATE) * (still ? 1.2 : 1);
      s.cur = Math.min(s.max, s.cur + rate * dt);
    }
    if (s.cur >= s.max - 1e-4) {
      s.cur = s.max;
      s.winded = false;
    }
  }
  if (s.winded) s.flashT += dt;
  const full = s.cur >= s.max - 1e-4 && !s.winded && s.bonus <= 0;
  s.fullT = full ? s.fullT + dt : 0;
  const want = full && s.fullT > 1.1 ? 0 : 1;
  s.show += (want - s.show) * Math.min(1, dt * (want ? 8 : 3));
  if (s.show < 0.002) s.show = 0;
}

/** Speed multiplier for this frame. */
export function staminaSpeedMul(s: Stamina, sprinting: boolean): number {
  if (s.winded) return WINDED_SPEED_MUL;
  return sprinting && canSprint(s) ? SPRINT_SPEED_MUL : 1;
}

/**
 * How to draw the wheel: one entry per ring (inner first). Each ring holds up to 1 wheel; `cap` is how much of that
 * ring exists (0.5 for a half-wheel upgrade) and `fill` how much of it is full (0..cap). The potion ring is last.
 */
export type RingDraw = { cap: number; fill: number; potion: boolean };
export function wheelRings(s: Stamina): RingDraw[] {
  const out: RingDraw[] = [];
  let left = s.cur;
  for (let i = 0; i < Math.ceil(s.max - 1e-6); i++) {
    const cap = Math.min(1, s.max - i);
    const fill = Math.max(0, Math.min(cap, left));
    left -= fill;
    out.push({ cap, fill, potion: false });
  }
  if (s.bonus > 0 || s.bonusT > 0) out.push({ cap: POTION_BONUS, fill: Math.max(0, s.bonus), potion: true });
  return out;
}
