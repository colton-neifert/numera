/**
 * Run 340 KITE_PLAY (Payton, age 11): the rules behind the kite glider, fall damage, lava burns and the deep-lava
 * sink. Pure numbers only (no DOM, no three) so node tests can load it; WorldCanvas / volcanoArt feed it each frame.
 *
 *  - Opens from low heights (a hop off a small rise, or running down a hill with jump held), not only from a cliff.
 *  - Glides much faster than before, and slowly drains its own small kite energy (not the green magic bar, which the
 *    aerial bow slow-mo still uses on its own). Empty bar = the kite closes and you fall. The energy refills smoothly
 *    once you are back on the ground (or swimming). Hot updrafts feed the kite: no drain while one is lifting you.
 *  - Fall damage grows with the drop. Small falls are free, landing in water or while gliding is free, and a fall
 *    never takes the last heart (it just hurts and slows you for a beat). Hearts are quarters: 4 hp = 1 heart.
 *  - Shallow lava burns a little every second. Deep lava (the crater lake, the big pools' cores) sinks the hero.
 */

/** Horizontal run-speed multiplier while gliding (was 0.55: slower than running; now clearly faster). */
/** Run 451 (Payton t1289u: "go a lot faster on your kite than you do right now"): 1.6 -> 3.0, about 1.9x the old kite speed
 *  (run cap 10 m/s x 3.0 = 30 m/s). */
/** Run 514 (NUM-83, Kal t1441u: "flying your kite is a little bit too fast"): 3.0 -> 2.3, about 23% slower
 *  (run cap 10 m/s x 2.3 = 23 m/s), still clearly faster than running. */
/** Run 554A (NUM-95, Kal): slower and easier to steer: 2.3 -> 1.6 (run cap 10 m/s x 1.6 = 16 m/s). */
export const GLIDE_SPEED_MUL = 1.6;
/** Slowest sink rate while gliding (m/s). Run 554A: 3.0 -> 2.6, a gentler float to go with the slower kite. */
export const GLIDE_SINK = 2.6;
/** Run 451 (Payton t1289u: rain = "go down more faster ... but not too much"): sink multiplier while it rains. */
export const GLIDE_RAIN_SINK_MUL = 1.4;
/** Slowest sink rate (m/s) while gliding, faster in the rain (dive / climb stick and hot updrafts are unchanged). */
export function glideSink(raining: boolean): number {
  return GLIDE_SINK * (raining ? GLIDE_RAIN_SINK_MUL : 1);
}
/** Height above the ground (m) at which a falling hero can open the kite by itself. A normal jump peaks ~1.1 m. */
export const GLIDE_OPEN_HEIGHT = 1.45;
/** Lower height when jump is held while running down a hill (the ground drops away ahead). */
export const GLIDE_HILL_HEIGHT = 0.55;
/** The ground ahead must be this far (m) below the hero's ground to count as "going downhill". */
export const GLIDE_HILL_DROP = 1.1;
/** Over a hot updraft the kite may open from a hop. */
export const GLIDE_VENT_HEIGHT = 0.8;
/** Seconds of gliding a full kite-energy bar lasts if nothing refills it. */
export const GLIDE_SECONDS = 12;
/** Per second drain of the bar while the kite is open (0..1 scale). */
export const GLIDE_DRAIN = 1 / GLIDE_SECONDS;
/** Kite energy (0..1) needed to open the kite. */
export const GLIDE_MIN_ENERGY = 0.05;
/** Real seconds a completely empty kite bar takes to refill on the ground. */
export const KITE_REFILL_S = 8;

export type KiteIn = {
  hasGlider: boolean;
  /** Metres above the ground below the hero. */
  height: number;
  /** Vertical speed (m/s, negative = falling). */
  vy: number;
  jumpHeld: boolean;
  /** Metres the ground is lower, a few metres ahead, than under the hero (0 on flat ground). */
  dropAhead: number;
  /** Over a hot vent (live.updraft > 0). */
  updraft: boolean;
  /** Kite energy 0..1 (not magic). */
  energy: number;
  /** The bar ran dry on this air trip: no re-open until the hero is down again. */
  spent: boolean;
};

/** May the kite open (or stay open) right now? Height and bar only; the caller checks the hero's state. */
export function kiteCanOpen(i: KiteIn): boolean {
  if (!i.hasGlider || i.spent || !(i.energy >= GLIDE_MIN_ENERGY) && !i.updraft) return false;
  if (i.updraft) return i.height > GLIDE_VENT_HEIGHT;
  if (i.height >= GLIDE_OPEN_HEIGHT) return true;
  return i.jumpHeld && i.vy < -0.2 && i.height >= GLIDE_HILL_HEIGHT && i.dropAhead >= GLIDE_HILL_DROP;
}

/**
 * NUM-129 KITE_REOPEN: after deliberately letting go of the kite mid-air (spent === true), pressing Jump while still
 * falling reopens it as many times as desired, as long as stamina did not run completely dry (`empty`).
 */
export const KITE_REOPEN_MIN_H = 0.45;
export function kiteCanReopen(i: { hasGlider: boolean; height: number; energy: number; empty: boolean; updraft: boolean }): boolean {
  if (!i.hasGlider || i.empty) return false;
  if (!(i.energy >= GLIDE_MIN_ENERGY) && !i.updraft) return false;
  return i.height > KITE_REOPEN_MIN_H;
}

/**
 * NUM-129 HERO_ALOFT_FOE (Kal): enemies on the ground should not notice a hero gliding on the kite or falling high overhead.
 */
export const FOE_ALOFT_H = 5.5;
export const FOE_ALOFT_GLIDE_H = 4.0;
export function heroAloftForFoe(heroY: number, foeY: number, gliding: boolean): boolean {
  const dy = heroY - foeY;
  return dy >= (gliding ? FOE_ALOFT_GLIDE_H : FOE_ALOFT_H);
}

/** New kite energy after `dt` seconds with the kite open. Hot updrafts feed the kite, so no drain over one. */
/** NUM-89 Run 552 KITE_STAMINA (Kal): a glide spends the green stamina wheel, about 1/14 of a wheel a second. */
export const KITE_STAMINA_PER_S = 1 / 20; // NUM-132 (Kal: use less stamina): kite ~30% cheaper (was 1/14)
/** Stamina (wheels) one frame of gliding costs; nothing while a hot updraft carries the kite. */
export function kiteStaminaCost(dt: number, updraft: boolean): number {
  if (updraft || !(dt > 0)) return 0;
  return dt * KITE_STAMINA_PER_S;
}
export function kiteDrain(energy: number, dt: number, updraft: boolean): number {
  if (updraft || !(dt > 0)) return energy;
  return Math.max(0, energy - dt * GLIDE_DRAIN);
}

/** New kite energy after `dt` seconds on the ground (or swimming). Airborne, it holds still. */
export function kiteRefill(energy: number, dt: number, onGround: boolean): number {
  if (!onGround || !(dt > 0)) return energy;
  return Math.min(1, energy + dt / KITE_REFILL_S);
}

/* ---------------- fall damage ---------------- */

/** Drops up to this many metres cost nothing. Run 451 (Payton t1289u): "only hurt you if you drop from ... higher than
 *  ... 20 feet" = 6 m (was 5 m, about 16 ft). */
export const FALL_SAFE = 6;
/** Quarter-hearts lost per metre past the safe drop. */
export const FALL_PER_M = 0.5;
/** The most a single fall can cost (7 hearts' worth: it hurts a lot, never a one-hit end). */
export const FALL_MAX = 28;

/** Hearts-in-quarters lost for a fall of `h` metres (integer, 0 for a small fall). */
export function fallDamage(h: number): number {
  if (!Number.isFinite(h) || h <= FALL_SAFE) return 0;
  return Math.min(FALL_MAX, Math.max(1, Math.round(1 + (h - FALL_SAFE) * FALL_PER_M)));
}

/**
 * The damage actually taken when landing. No damage when gliding, landing in water, swimming, riding, in a hop that
 * was a scripted arc, or flying; and a fall never takes the last quarter-heart.
 */
export function landingDamage(o: { fallH: number; hp: number; gliding: boolean; glidedRecently: boolean; water: boolean; exempt: boolean }): number {
  if (o.gliding || o.glidedRecently || o.water || o.exempt) return 0;
  const raw = fallDamage(o.fallH);
  if (raw <= 0) return 0;
  return Math.max(0, Math.min(raw, Math.floor(o.hp) - 1));
}

/** Tracks the top of an air trip so a landing knows how far it fell. Call each frame the hero is airborne. */
export function fallTop(prevTop: number, y: number, airborne: boolean): number {
  if (!airborne || !Number.isFinite(prevTop)) return y;
  return Math.max(prevTop, y);
}

/* ---------------- lava ---------------- */

/** Shallow lava: one quarter-heart every this many seconds (about 0.4 heart per second). */
export const LAVA_BURN_EVERY = 0.62;
/** Burn timer: returns the new timer and how many quarter-hearts to take this frame. */
export function lavaBurnStep(timer: number, dt: number, touching: boolean): { timer: number; hp: number } {
  if (!touching) return { timer: Math.min(timer, LAVA_BURN_EVERY * 0.5), hp: 0 };
  let t = timer - Math.max(0, dt);
  let hp = 0;
  while (t <= 0 && hp < 3) {
    hp++;
    t += LAVA_BURN_EVERY;
  }
  return { timer: t, hp };
}

/** Deep lava sink: total seconds from touching to the fade-out, and when the hand goes under / fade starts. */
export const SINK_STRUGGLE = 2.1;
export const SINK_FADE_AT = 1.9;
export const SINK_TOTAL = 2.9;
/** 0..1 how far down he is at time t (a slow sink, a little faster at the end). */
export function sinkDepthU(t: number): number {
  const u = Math.max(0, Math.min(1, t / SINK_STRUGGLE));
  return u * u * (3 - 2 * u) * 0.85 + u * 0.15;
}
/** Metres below the lava surface the hero's feet sit at time t (the one raised hand stays just above the surface). */
export function sinkFeetBelow(t: number): number {
  // He goes down to about chest-deep in the struggle, with the raised hand clear of the surface, then the last
  // half metre while the screen fades to black.
  return 0.1 + sinkDepthU(Math.min(t, SINK_STRUGGLE)) * 1.5 + 0.55 * Math.max(0, Math.min(1, (t - SINK_STRUGGLE) / (SINK_TOTAL - SINK_STRUGGLE)));
}
/** 0..1 black fade for the sink. */
export function sinkFade(t: number): number {
  return Math.max(0, Math.min(1, (t - SINK_FADE_AT) / (SINK_TOTAL - SINK_FADE_AT)));
}

/* ---------------- hot updrafts ---------------- */

/** Fastest climb (m/s) in the strongest part of a hot column. */
export const VENT_CLIMB_MAX = 17;
/**
 * The vertical speed a gliding hero is pulled toward over a vent. `lift` is the vent's strength (islandShape.ventLift:
 * big low down, easing to 0 at the top of the column). Strong lift = a fast climb; it fades to a tiny sink at the cap,
 * so he settles and hovers at the top for as long as the vent keeps heating.
 */
export function ventTargetVy(lift: number): number {
  if (!(lift > 0)) return 0;
  return Math.min(VENT_CLIMB_MAX, lift * 0.45) - 0.6;
}

/* ---------------- NUM-103: kite / state-overlap rules ---------------- */

/** What the hero is doing, for deciding whether the kite may be open. */
export type GlideBlockIn = {
  raft: number;
  mounted: boolean;
  wildRide: number;
  swim: boolean;
  climbing: unknown;
  ledge: unknown;
  carry: string | null;
  hurtT: number;
  knock: unknown;
  winded: boolean;
  stamina: number;
};

/**
 * NUM-103: true when the kite must stay packed (and an open kite closes): on a raft (or fanning its Gale Leaf),
 * riding a horse, swimming, climbing or on a ledge, carrying a chicken, right after a hit / knockback, or out of
 * breath (winded) / no stamina left.
 */
export function kiteBlocked(i: GlideBlockIn): boolean {
  if (i.raft >= 0) return true;
  if (i.mounted || i.wildRide >= 0) return true;
  if (i.swim) return true;
  if (i.climbing || i.ledge) return true;
  if (i.carry === "cucco") return true;
  if (i.hurtT > 0 || i.knock) return true;
  if (i.winded || !(i.stamina > 1e-6)) return true;
  return false;
}

/** NUM-103: stamina never refills while the kite is open (gliding spends it until it closes or lands). */
export function staminaHoldsWhileGliding(gliding: boolean, henGlide: boolean): boolean {
  return gliding && !henGlide;
}
