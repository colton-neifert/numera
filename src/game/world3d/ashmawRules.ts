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

/** A bomb flies into the open mouth: close to it sideways, and not sailing over its head. */
export function mouthCatch(mouth: { x: number; y: number; z: number }, bomb: { x: number; y: number; z: number }) {
  return Math.hypot(bomb.x - mouth.x, bomb.z - mouth.z) < 2.3 && bomb.y < mouth.y + 1.4;
}

/** Old saves: a temple already finished (jewel taken / cleared) has no Ashmaw. */
export function ashmawGone(q: Record<string, number> | undefined, rubyTaken: boolean, cleared: boolean) {
  return rubyTaken || cleared || (q?.[QUEST] ?? 0) >= 1;
}
