// NUM-165 stage 1: soldier archers. Pure rules so the hit/miss behaviour can be unit tested.
// An archer stands still, draws the bow, holds its aim a moment, then shoots at where the hero is AT RELEASE
// (no leading). The arrow flies to that spot, so a hero who kept moving has walked out of the way.

/** Soldier ids that are archers: one in the first camp of each soldier region (never a sleeper). */
export const ARCHER_IDS: ReadonlySet<string> = new Set(["rb1-0", "tk1-0", "cj1-0", "dj1-0", "fm1-0"]);
export const isArcherId = (id: string) => ARCHER_IDS.has(id);

/** Draw the bow, then hold the aim. */
export const ARCHER_DRAW_S = 0.6;
export const ARCHER_AIM_S = 0.4;
export const ARCHER_WINDUP_S = ARCHER_DRAW_S + ARCHER_AIM_S;
/** Shooting lane: closer than this and the archer backs off; farther and it walks in. */
export const ARCHER_MIN_R = 5;
export const ARCHER_MAX_R = 16;
export const ARCHER_ARROW_SPEED = 17;
/** Arrow hits the hero within this horizontal distance (hero body ~0.35 m + arrow). */
export const ARCHER_HIT_R = 0.7;
export const ARCHER_DMG = 1;

export type ArcherArrow = { x: number; y: number; z: number; vx: number; vy: number; vz: number; tx: number; tz: number; t: number; T: number };

/** Aim at (tx, tz): the hero's position at release. Straight, slightly rising flight. */
export function makeArcherArrow(sx: number, sy: number, sz: number, tx: number, ty: number, tz: number): ArcherArrow {
  const dist = Math.hypot(tx - sx, tz - sz);
  const T = Math.max(0.2, dist / ARCHER_ARROW_SPEED);
  return { x: sx, y: sy, z: sz, vx: (tx - sx) / T, vy: (ty - sy) / T, vz: (tz - sz) / T, t: 0, T, tx, tz };
}

/** True when the arrow is close enough to the hero this frame. */
export function arrowHitsHero(a: { x: number; y: number; z: number }, hero: { x: number; y: number; z: number }): boolean {
  return Math.hypot(a.x - hero.x, a.z - hero.z) < ARCHER_HIT_R && a.y > hero.y + 0.15 && a.y < hero.y + 2.0;
}

/** Draw amount 0..1 for the pose: pulls back over the draw, held through the aim. */
export function archerDrawU(age: number): number {
  return Math.max(0, Math.min(1, age / ARCHER_DRAW_S));
}
