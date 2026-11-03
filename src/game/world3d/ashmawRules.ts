/**
 * Brief 20 phase 7: ASHMAW, THE CINDER WOLF - the Fire Temple's boss. Pure rules (no three.js, no store), so the
 * arena shape, the lava ring, the fire-breath cone and the bomb-in-the-mouth check can be unit tested.
 *
 * The arena is the Cinder Pit's last room (room 9): a round basalt island in a ring of lava, one stone bridge from
 * the boss door (north), four tall rock pillars to hide behind. Ashmaw is ~5 m at the head; the hero is 1.4 m.
 */
export const ASHMAW_ROOM = 9;
/** roomZ(9) = 16 - 9 * 64 = -560 (dungeonLayout); the island sits 22 m in front of the room's back. */
export const ARENA = { x: 0, z: -560 + 22 };
export const ISLE_R = 13;
export const RING_OUT = 17;
export const BRIDGE_HALF = 1.9;
export const PILLAR_R = 1.5;
export const PILLARS = [0.785, 2.356, 3.927, 5.498].map((a) => ({ x: ARENA.x + Math.sin(a) * 9.4, z: ARENA.z + Math.cos(a) * 9.4 }));
/** Ashmaw stays inside this radius (he never steps in his own lava). */
export const WOLF_R = 10.2;
export const BODY_R = 2.4;
export const MAX_HP = 8;
export const PHASE2_HP = 4;
export const QUEST = "ashmaw";

export const TIMES = {
  crouch: 1.0,
  pounce: 0.75,
  land: 0.6,
  rear: 0.8,
  breath: 1.7,
  stun: 4,
  stun2: 3,
  getUp: 0.9,
  prowl: [2.2, 3.4] as [number, number],
};
/** Damage in quarter hearts (4 = one heart). */
export const HURT = { pounce: 4, breath: 4, touch: 2 };

export type Pt = { x: number; z: number };

export function distArena(x: number, z: number) {
  return Math.hypot(x - ARENA.x, z - ARENA.z);
}

/** On the stone bridge over the lava ring (north side, toward the boss door). */
export function onBridge(x: number, z: number) {
  return Math.abs(x - ARENA.x) < BRIDGE_HALF && z > ARENA.z;
}

/** Standing in the lava ring (a little inside the visible rim so brushing the edge is forgiven). */
export function inLavaRing(x: number, z: number) {
  const d = distArena(x, z);
  return d > ISLE_R + 0.3 && d < RING_OUT - 0.3 && !onBridge(x, z);
}

export function onIsland(x: number, z: number) {
  return distArena(x, z) < ISLE_R;
}

/** Keep a point inside Ashmaw's walkable circle. */
export function clampWolf(p: Pt): Pt {
  const dx = p.x - ARENA.x;
  const dz = p.z - ARENA.z;
  const d = Math.hypot(dx, dz);
  if (d <= WOLF_R) return p;
  return { x: ARENA.x + (dx / d) * WOLF_R, z: ARENA.z + (dz / d) * WOLF_R };
}

/** True when the straight line a->b passes through a standing pillar (the hero is hiding behind it). */
export function pillarBlocks(a: Pt, b: Pt, standing: boolean[]) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  return PILLARS.some((p, i) => {
    if (!standing[i]) return false;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
    return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < PILLAR_R + 0.2;
  });
}

/**
 * Fire breath: a cone from the mouth along `yaw` (forward = (sin yaw, cos yaw)), `reach` m long, `half` radians wide.
 */
export function inBreath(mouth: Pt, yaw: number, hero: Pt, reach = 9.5, half = 0.3) {
  const dx = hero.x - mouth.x;
  const dz = hero.z - mouth.z;
  const d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 1.2) return true;
  const a = Math.atan2(dx, dz);
  let diff = a - yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < half;
}

/** A bomb (or Run 177 backup: seed/arrow) into the open mouth: close sideways, not sailing over its head. */
export function mouthCatch(mouth: { x: number; y: number; z: number }, bomb: { x: number; y: number; z: number }) {
  // Slightly roomier than the old bomb-only radius so a seed/arrow into the open jaws still reads as a hit.
  return Math.hypot(bomb.x - mouth.x, bomb.z - mouth.z) < 2.55 && bomb.y > mouth.y - 1.8 && bomb.y < mouth.y + 1.6;
}

/** Old saves: a temple already finished (jewel taken / cleared) has no Ashmaw. */
export function ashmawGone(q: Record<string, number> | undefined, rubyTaken: boolean, cleared: boolean) {
  return rubyTaken || cleared || (q?.[QUEST] ?? 0) >= 1;
}

/** Phase 2 (half health down): the attack order after each prowl (pounce/breath stay; slam + ember rain join). */
export const PHASE2_SEQ = ["slam", "breath", "howl", "pounce", "breath", "slam", "pounce", "howl"] as const;
export type Phase2Move = (typeof PHASE2_SEQ)[number];
export const SLAM = { r0: 2.6, speed: 6.5, tell: 0.75, band: 0.55, jumpY: 0.45 };
export const RAIN = { n: 7, warn: 1.0, spread: 1.2, hitR: 1.25, minFromHero: 2.2 };

/** Lava slam: the crack ring's radius `t` s after it starts (null once it has run off the island). */
export function slamRadius(t: number) {
  const r = SLAM.r0 + SLAM.speed * t;
  return r > ISLE_R + 0.5 ? null : r;
}

/** The ring hits a hero on the ground standing on its line; jumping (feet above SLAM.jumpY) clears it. */
export function slamHits(r: number, hero: { x: number; z: number; y: number }, center: Pt = ARENA) {
  return hero.y < SLAM.jumpY && Math.abs(Math.hypot(hero.x - center.x, hero.z - center.z) - r) < SLAM.band;
}

/**
 * Ember rain spots: `n` spots on the island (radius 2..ISLE_R-1.5), none within RAIN.minFromHero of the hero
 * when they are picked (they are not aimed at you), each with a staggered landing time.
 */
export function rainSpots(hero: Pt, rnd: () => number, n = RAIN.n) {
  const out: { x: number; z: number; at: number }[] = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 2 + rnd() * (ISLE_R - 3.5);
    const x = ARENA.x + Math.sin(a) * r;
    const z = ARENA.z + Math.cos(a) * r;
    if (Math.hypot(x - hero.x, z - hero.z) < RAIN.minFromHero) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 2.2)) continue;
    out.push({ x, z, at: RAIN.warn + (out.length / Math.max(1, n - 1)) * RAIN.spread });
  }
  return out;
}
