/**
 * Brief 20 phase 12: THORNMANTIS — Forest Temple (Sun Hollow) boss. Pure rules (no three.js, no store), so the
 * glade, roots, swipe/chop cones, eye-arrow check and seed walls can be unit tested.
 *
 * The arena is the Sun Hollow's last room (room 11): a round jungle glade ringed by giant trunks, with low roots
 * to duck behind. You come in from the north (+z). Thornmantis stands ~7 m tall with its scythes up.
 */
export const THORN_ROOM = 11;
/** roomZ(11) = 16 - 11 * 64 = -688 (dungeonLayout); the glade sits 22 m in front of the room's back. */
export const ARENA = { x: 0, z: -688 + 22 };
export const GLADE_R = 14;
/** Walkable soft floor radius (a little inside the trunk ring). */
export const FLOOR_R = 12.5;
export const TRUNK_R = 1.55;
/** Six trunks around the glade (cover + ring dress). */
export const TRUNKS = [0.3, 1.35, 2.4, 3.45, 4.5, 5.55].map((a) => ({
  x: ARENA.x + Math.sin(a) * 12.2,
  z: ARENA.z + Math.cos(a) * 12.2,
}));
/** Low root mounds you can duck behind from a swipe. */
export const ROOTS = [
  { x: ARENA.x - 5.4, z: ARENA.z + 4.2, r: 1.8 },
  { x: ARENA.x + 5.8, z: ARENA.z + 3.6, r: 1.7 },
  { x: ARENA.x - 6.2, z: ARENA.z - 3.4, r: 1.6 },
  { x: ARENA.x + 6.4, z: ARENA.z - 2.8, r: 1.65 },
];
/** It first stands at the far side, facing the door. */
export const HOME = { x: ARENA.x, z: ARENA.z - 7.2 };
export const BODY_R = 1.7;
export const MAX_HP = 6;
export const PHASE2_HP = 3;
export const QUEST = "thornmantis";

export const TIMES = {
  wake: 1.4,
  idle: [1.8, 2.8] as [number, number],
  swipeTell: 0.8,
  swipe: 0.45,
  chopTell: 0.7,
  chop: 0.4,
  stuck: 3.0,
  stuck2: 1.4,
  reel: 2.6,
  spit: 1.1,
  walls: 4.5,
  canopy: 0.6,
  shadow: 1.2,
  land: 0.5,
  wind: 1.6,
  getUp: 0.9,
  defeat: 3.4,
};

/** Damage in quarter hearts (4 = one heart). */
export const HURT = { swipe: 4, chop: 4, seed: 2, drop: 4, touch: 2 };

export const SWIPE = { reach: 7.2, half: 0.95, band: 2.4 };
export const CHOP = { reach: 5.4, half: 0.42 };
export const EYE_R = 1.35;
export const SEED_R = 1.5;
export const WALL_LIFE = 4.2;
export const WALL_R = 1.1;
export const DROP_R = 3.2;
export const WIND_PUSH = 5.5;

export type Pt = { x: number; z: number };

export function distArena(x: number, z: number) {
  return Math.hypot(x - ARENA.x, z - ARENA.z);
}
export function inGlade(x: number, z: number) {
  return distArena(x, z) < GLADE_R;
}
export function onFloor(x: number, z: number) {
  return distArena(x, z) < FLOOR_R;
}

/** Keep Thornmantis inside the walkable circle. */
export function clampBoss(p: Pt): Pt {
  const dx = p.x - ARENA.x;
  const dz = p.z - ARENA.z;
  const d = Math.hypot(dx, dz);
  if (d <= FLOOR_R - 1.2) return p;
  const r = FLOOR_R - 1.2;
  return { x: ARENA.x + (dx / d) * r, z: ARENA.z + (dz / d) * r };
}

/** A trunk between `from` and the hero blocks a swipe (duck / cover). */
export function trunkBlocks(from: Pt, hero: Pt) {
  const dx = hero.x - from.x;
  const dz = hero.z - from.z;
  const len2 = dx * dx + dz * dz || 1;
  return TRUNKS.some((p) => {
    const t = Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.z - from.z) * dz) / len2));
    return Math.hypot(from.x + dx * t - p.x, from.z + dz * t - p.z) < TRUNK_R + 0.25;
  });
}

/** Ducking behind a root: hero near a root and the root sits between them and the boss. */
export function rootShelters(boss: Pt, hero: Pt) {
  return ROOTS.some((r) => {
    if (Math.hypot(hero.x - r.x, hero.z - r.z) > r.r + 0.55) return false;
    const dx = hero.x - boss.x;
    const dz = hero.z - boss.z;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((r.x - boss.x) * dx + (r.z - boss.z) * dz) / len2));
    return Math.hypot(boss.x + dx * t - r.x, boss.z + dz * t - r.z) < r.r + 0.2;
  });
}

/**
 * Scythe swipe: a wide horizontal band in front of the boss along `yaw`.
 * Shield blocks (caller); roots / trunks shelter.
 */
export function inSwipe(boss: Pt, yaw: number, hero: Pt, reach = SWIPE.reach, half = SWIPE.half) {
  const dx = hero.x - boss.x;
  const dz = hero.z - boss.z;
  const d = Math.hypot(dx, dz);
  if (d > reach || d < 0.8) return d < 0.8;
  const a = Math.atan2(dx, dz);
  let diff = a - yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < half;
}

/** Double chop: narrow cone straight ahead, close range. Step back to clear. */
export function inChop(boss: Pt, yaw: number, hero: Pt, reach = CHOP.reach, half = CHOP.half) {
  const dx = hero.x - boss.x;
  const dz = hero.z - boss.z;
  const d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 1.0) return true;
  const a = Math.atan2(dx, dz);
  let diff = a - yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < half;
}

/** A bow arrow into the open eye (close sideways, not sailing over). */
export function eyeCatch(eye: { x: number; y: number; z: number }, arrow: { x: number; y: number; z: number }) {
  return Math.hypot(arrow.x - eye.x, arrow.z - eye.z) < EYE_R && arrow.y > eye.y - 1.2 && arrow.y < eye.y + 1.6;
}

/** Seed spit landing spots: three walls that split the arena for a few seconds. */
export function seedWallSpots(boss: Pt, hero: Pt): Pt[] {
  const dx = hero.x - boss.x;
  const dz = hero.z - boss.z;
  const d = Math.hypot(dx, dz) || 1;
  const fx = dx / d;
  const fz = dz / d;
  const sx = fz;
  const sz = -fx;
  const mid = 4.2;
  return [
    { x: boss.x + fx * mid + sx * 3.2, z: boss.z + fz * mid + sz * 3.2 },
    { x: boss.x + fx * (mid + 0.4), z: boss.z + fz * (mid + 0.4) },
    { x: boss.x + fx * mid - sx * 3.2, z: boss.z + fz * mid - sz * 3.2 },
  ].map((p) => {
    const ox = p.x - ARENA.x;
    const oz = p.z - ARENA.z;
    const od = Math.hypot(ox, oz);
    if (od < FLOOR_R - 1.5) return p;
    const r = FLOOR_R - 1.5;
    return { x: ARENA.x + (ox / od) * r, z: ARENA.z + (oz / od) * r };
  });
}

export function wallBlocks(walls: Pt[], a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  return walls.some((w) => {
    const t = Math.max(0, Math.min(1, ((w.x - a.x) * dx + (w.z - a.z) * dz) / len2));
    return Math.hypot(a.x + dx * t - w.x, a.z + dz * t - w.z) < WALL_R + 0.35;
  });
}

/** Canopy drop: leaf circle / growing shadow under the landing spot. */
export function dropHits(spot: Pt, hero: Pt & { y: number }, r = DROP_R) {
  return hero.y < 1.4 && Math.hypot(hero.x - spot.x, hero.z - spot.z) < r;
}

/** Phase 1 move list: a double-chop (weak-spot window) every third beat; spit fills gaps. */
export const PHASE1_SEQ = ["swipe", "swipe", "chop", "spit", "swipe", "chop", "spit", "swipe", "chop"] as const;
export type Move = (typeof PHASE1_SEQ)[number];

/** Phase 2: canopy drops join; eye still opens after landing / after a chop. */
export const PHASE2_SEQ = ["canopy", "swipe", "chop", "wind", "canopy", "spit", "chop", "wind"] as const;
export type Phase2Move = (typeof PHASE2_SEQ)[number];

/** Old saves: a temple already finished (jewel taken / cleared) has no Thornmantis. */
export function thornmantisGone(q: Record<string, number> | undefined, emeraldTaken: boolean, cleared: boolean) {
  return emeraldTaken || cleared || (q?.[QUEST] ?? 0) >= 1;
}
