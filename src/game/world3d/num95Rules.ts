/**
 * Run 554A (NUM-95 wave 1, Kal): small pure rules (no three, no DOM) so node tests can load them.
 *  - village chickens are heard across the village,
 *  - the sword stays sheathed on a horse, on the kite, on a pig and while holding a chicken,
 *  - no grass under campfires and their log seats,
 *  - the hero's round contact shadow stays on the ground under a jump / backflip (t1603u),
 *  - cutting grass never drops coins or gems (t1604u).
 */

/** Metres within which you hear the village hens: 16 m out in the wild, up to 40 m inside a village. */
export function chickenHearR(village: number): number {
  const v = Math.max(0, Math.min(1, Number.isFinite(village) ? village : 0));
  return 16 + 24 * v;
}
/** Seconds to the next cluck: livelier inside a village (4-9 s) than outside (7-16 s). rnd in 0..1. */
export function chickenCluckGap(village: number, rnd: number): number {
  const r = Math.max(0, Math.min(1, rnd));
  return village > 0.3 ? 4 + r * 5 : 7 + r * 9;
}

export type SwordLockIn = { mounted: boolean; gliding: boolean; carryHen: boolean; pigRide: number; raft: number };
/** True when a sword swing must not happen (horse / bike, kite or chicken glide, pig ride, raft, holding a chicken). */
export function swordLocked(i: SwordLockIn): boolean {
  return Boolean(i.mounted || i.gliding || i.carryHen || i.pigRide > 0 || i.raft >= 0);
}

/** Radius (m) of bare ground round every campfire and its log seats. */
export const CAMPFIRE_BARE_R = 3.2;
export function campfireDiscs(fires: { x: number; z: number }[], r = CAMPFIRE_BARE_R): { x: number; z: number; r: number }[] {
  return fires.filter((f) => Number.isFinite(f.x) && Number.isFinite(f.z)).map((f) => ({ x: f.x, z: f.z, r }));
}

/** Kal t1610u: no boulder or scattered rock within this of a campfire centre (it buried a fire between its seats). */
export const CAMPFIRE_ROCK_CLEAR = 4.0;
/** True when a rock of radius rockR centred at (x, z) would sit on a campfire or its log seats. */
export function onCampfire(x: number, z: number, fires: { x: number; z: number }[], rockR = 0, clear = CAMPFIRE_ROCK_CLEAR): boolean {
  for (const f of fires) if (Math.hypot(x - f.x, z - f.z) < clear + Math.max(0, rockR)) return true;
  return false;
}

/** Contact shadow height above the ground under the hero. */
export const SHADOW_LIFT = 0.03;
/**
 * The hero's round shadow while he is up in the air: it stays ON THE GROUND (y = ground + SHADOW_LIFT, never at his
 * feet), and gently shrinks and fades as he rises.
 */
export function heroShadow(groundY: number, feetY: number): { y: number; scale: number; opacity: number; visible: boolean } {
  const airH = Math.max(0, feetY - groundY);
  const fade = Math.max(0, 1 - airH / 12);
  const scale = Math.max(0.35, 1 / (1 + airH * 0.28));
  const opacity = 0.32 * (0.45 + 0.55 * fade * fade);
  return { y: groundY + SHADOW_LIFT, scale, opacity: airH > 11 ? opacity * fade : opacity, visible: fade > 0.04 };
}

/** Kal t1604u: cutting grass gives clippings only, never coins or gems. */
export const GRASS_CUT_COINS = 0;
export const GRASS_CUT_GEMS = 0;
