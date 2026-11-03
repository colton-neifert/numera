/**
 * Brief 20 phase 10: BRINECOIL, THE TIDE SERPENT - the Water Temple's boss. Pure rules (no three.js, no store), so
 * the lake, its platforms and the fight's checks can be unit tested.
 *
 * The arena is the Reed Crypt's last room (room 11): a round lake with five stone platforms (one in the middle, four
 * round it) and four tall pillars standing in the water between them. You come in on the north shore (+z).
 */
export const BRINE_ROOM = 11;
/** roomZ(11) = 16 - 11 * 64 = -688 (dungeonLayout); the lake sits 23 m in front of the room's back. */
export const LAKE = { x: 0, z: -688 + 23, r: 15 };
/** Half-size of the square cut in the deck round the lake (a stone surround fills square-minus-circle). */
export const LAKE_HOLE = LAKE.r + 0.6;
export const LAKE_BED = -0.78;
/** Platform tops: one easy step up out of the water (bed -0.78 -> 0.05 is under the 0.85 m step). */
export const PLAT_TOP = 0.05;
export const PLAT_R = 2.6;
export const PLAT_RING = 9;
/** Five platforms: the middle one and four round it (north, east, south, west). */
export const PLATFORMS = [
  { x: LAKE.x, z: LAKE.z },
  ...[0, 1, 2, 3].map((k) => ({ x: LAKE.x + Math.sin((k * Math.PI) / 2) * PLAT_RING, z: LAKE.z + Math.cos((k * Math.PI) / 2) * PLAT_RING })),
];
export const PILLAR_R = 1.0;
/** Four tall pillars in the water between the outer platforms (cover from the water spout). */
export const PILLARS = [1, 3, 5, 7].map((k) => ({ x: LAKE.x + Math.sin((k * Math.PI) / 4) * PLAT_RING, z: LAKE.z + Math.cos((k * Math.PI) / 4) * PLAT_RING }));
/** Where the serpent comes up: open water between the platforms (inner ring) and out past them (outer ring). */
export const RISE_SPOTS = [
  ...[1, 3, 5, 7].map((k) => ({ x: LAKE.x + Math.sin((k * Math.PI) / 4) * 4.9, z: LAKE.z + Math.cos((k * Math.PI) / 4) * 4.9 })),
  ...[3, 4, 5].map((k) => ({ x: LAKE.x + Math.sin((k * Math.PI) / 4) * 13.2, z: LAKE.z + Math.cos((k * Math.PI) / 4) * 13.2 })),
];
/** It first rises at the far side, facing the door. */
export const HOME = { x: LAKE.x, z: LAKE.z - 13.2 };
export const NECK_R = 1.05;
export const MAX_HP = 6;
export const PHASE2_HP = 3;
/** Ringed shells on its neck; this many popped (in one go) and it slumps. */
export const SHELLS = 4;
export const SHELLS_TO_SLUMP = 2;
export const QUEST = "brinecoil";

export const TIMES = {
  rise: 2.2,
  idle: [2.2, 3.2] as [number, number],
  rear: 0.9,
  ballFly: 1.05,
  sink: 1.0,
  tell: 1.2,
  burst: 1.0,
  roar: 3.4,
  roar2: 2.6,
  slump: 4.0,
  getUp: 1.0,
  defeat: 3.6,
  /** Tail sweep: frill peek above the water, then the tail crosses the row. */
  sweepTell: 0.75,
  sweep: 1.15,
  /** Phase 2 lure trick: lure bobs over a platform, then the jaw snaps up from below. */
  lureTell: 1.55,
  lureSnap: 0.85,
  /** Phase 2 coil squeeze: body loops a platform; jump off before it closes. */
  coilTell: 0.9,
  coil: 1.35,
};
/** Damage in quarter hearts (4 = one heart). */
export const HURT = { burst: 4, wave: 4, touch: 2 };
export const BURST_R = 2.8;
export const WAVE_R = 2.4;

export type Pt = { x: number; z: number };

export function distLake(x: number, z: number) {
  return Math.hypot(x - LAKE.x, z - LAKE.z);
}
export function inLake(x: number, z: number) {
  return distLake(x, z) < LAKE.r;
}
/** The platform under (x, z), or -1. */
export function platformAt(x: number, z: number, pad = 0) {
  return PLATFORMS.findIndex((p) => Math.hypot(x - p.x, z - p.z) < PLAT_R + pad);
}
export function onPillar(x: number, z: number, pad = 0) {
  return PILLARS.some((p) => Math.hypot(x - p.x, z - p.z) < PILLAR_R + pad);
}
/** Floor height in the lake: platforms stand out of the water, the rest is the lake bed. */
export function lakeFloor(x: number, z: number) {
  if (!inLake(x, z)) return null;
  if (platformAt(x, z) >= 0) return PLAT_TOP;
  return LAKE_BED;
}
/** Deep enough to swim (in the lake, not on a platform, not hugging a platform's edge). */
export function inLakeWater(x: number, z: number) {
  return distLake(x, z) < LAKE.r - 0.3 && platformAt(x, z, 0.3) < 0;
}

/**
 * Dive and rise: where it bursts up near the hero. Swimming: right under him. On a platform: the water at that
 * platform's edge nearest him (so standing in the middle of a platform, or moving off it, keeps you safe).
 */
export function burstSpot(hero: Pt): Pt {
  const i = platformAt(hero.x, hero.z);
  if (i < 0) return { x: hero.x, z: hero.z };
  const p = PLATFORMS[i]!;
  let dx = hero.x - p.x;
  let dz = hero.z - p.z;
  let d = Math.hypot(dx, dz);
  if (d < 0.05) {
    // dead centre: the side facing the lake's middle (or north for the middle platform)
    dx = LAKE.x - p.x || 0;
    dz = LAKE.z - p.z || 1;
    d = Math.hypot(dx, dz);
  }
  return { x: p.x + (dx / d) * (PLAT_R + 0.6), z: p.z + (dz / d) * (PLAT_R + 0.6) };
}
export function burstHits(spot: Pt, hero: Pt & { y: number }) {
  return hero.y < 2.2 && Math.hypot(hero.x - spot.x, hero.z - spot.z) < BURST_R;
}

/** The water ball's arc: start (mouth) -> end (where you stood), u 0..1; it lands at y 0. */
export function ballAt(from: { x: number; y: number; z: number }, to: Pt, u: number) {
  const k = Math.max(0, Math.min(1, u));
  return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, y: from.y * (1 - k) + Math.sin(k * Math.PI) * 3.2 };
}
export function waveHits(at: Pt, hero: Pt & { y: number }) {
  return hero.y < 1.2 && Math.hypot(hero.x - at.x, hero.z - at.z) < WAVE_R;
}
/** A pillar between the spout's landing spot and the hero shelters him from the splash. */
export function pillarShelters(at: Pt, hero: Pt) {
  const dx = hero.x - at.x;
  const dz = hero.z - at.z;
  const len2 = dx * dx + dz * dz || 1;
  return PILLARS.some((p) => {
    const t = Math.max(0, Math.min(1, ((p.x - at.x) * dx + (p.z - at.z) * dz) / len2));
    return Math.hypot(at.x + dx * t - p.x, at.z + dz * t - p.z) < PILLAR_R + 0.15;
  });
}

/** The rise spot to come up at next: not the one it just left, and not right on top of the hero. */
export function nextRise(hero: Pt, from: Pt, pick: number): Pt {
  const ok = RISE_SPOTS.filter((s) => Math.hypot(s.x - from.x, s.z - from.z) > 1 && Math.hypot(s.x - hero.x, s.z - hero.z) > 5.5);
  const list = ok.length ? ok : RISE_SPOTS;
  return list[Math.abs(Math.floor(pick)) % list.length]!;
}

/** After each attack: the move list it walks through (a roar - the weak-spot window - every third move). */
export const PHASE1_SEQ = ["spout", "dive", "roar", "sweep", "spout", "roar", "dive", "spout", "roar"] as const;
/** Phase 2 (hp <= PHASE2_HP): lure trick + coil squeeze join the rotation; still a roar window. */
export const PHASE2_SEQ = ["lure", "coil", "roar", "lure", "spout", "roar", "coil", "dive", "roar"] as const;
export type Move = (typeof PHASE1_SEQ)[number] | (typeof PHASE2_SEQ)[number];

/**
 * Tail sweep rows: platform index triples (N-mid-S, E-mid-W). The frill peeks along the row first; then the tail
 * crosses it. Jump (y >= SWEEP_SAFE_Y) or leave the row to stay safe.
 */
export const SWEEP_ROWS: readonly (readonly number[])[] = [
  [1, 0, 3],
  [2, 0, 4],
];
/** Standing below this during the sweep gets hit (a hop clears it). */
export const SWEEP_SAFE_Y = 1.15;
export const SWEEP_HURT = 4;

/** Which sweep row to use next (not the one just used when possible). */
export function nextSweepRow(prev: number, pick: number) {
  if (SWEEP_ROWS.length < 2) return 0;
  const other = (prev + 1 + (Math.abs(Math.floor(pick)) % (SWEEP_ROWS.length - 1))) % SWEEP_ROWS.length;
  return other === prev ? (prev + 1) % SWEEP_ROWS.length : other;
}

/**
 * Tail sweep hit: hero is on a platform in the row, the sweep has reached that platform (u 0..1 across the row),
 * and they have not jumped clear.
 */
export function sweepHits(row: readonly number[], hero: Pt & { y: number }, u: number) {
  const k = Math.max(0, Math.min(1, u));
  const i = platformAt(hero.x, hero.z, 0.15);
  if (i < 0 || !row.includes(i)) return false;
  if (hero.y >= SWEEP_SAFE_Y) return false;
  const slot = row.indexOf(i);
  // the tail reaches each platform in order; a short window once it arrives
  const reach = slot / Math.max(1, row.length - 1);
  return k >= reach - 0.02 && k <= reach + 0.38;
}

/** Phase 2: lake surface drops this far (platforms stay; the lure reads brighter against the darker water). */
export const LAKE_DROP = -0.55;
export const LURE_HURT = 4;
export const COIL_HURT = 4;
/** Soft lure glow radius cue (unlit MeshBasic — no PointLight / lightBudget slot). */
export const LURE_GLOW_R = 1.8;

/** Which platform the lure bobs over next (prefer one the hero is on, else a ring platform). */
export function nextLurePlat(hero: Pt, prev: number, pick: number) {
  const under = platformAt(hero.x, hero.z);
  if (under >= 0 && under !== prev) return under;
  // outer platforms 1..4, skip the one just used
  const ring = [1, 2, 3, 4].filter((i) => i !== prev);
  return ring[Math.abs(Math.floor(pick)) % ring.length] ?? 1;
}

/**
 * Lure snap hit: hero is still on the baited platform when the jaw bursts up (a hop or leave clears it).
 * Watch the lure's shadow on the stones — the light itself is the decoy.
 */
export function lureHits(plat: number, hero: Pt & { y: number }) {
  if (plat < 0) return false;
  if (hero.y >= SWEEP_SAFE_Y) return false;
  return platformAt(hero.x, hero.z, 0.2) === plat;
}

/** Which platform the coil squeezes next (not the one just used when possible). */
export function nextCoilPlat(prev: number, pick: number) {
  const ring = [0, 1, 2, 3, 4];
  if (ring.length < 2) return 0;
  const other = (prev + 1 + (Math.abs(Math.floor(pick)) % (ring.length - 1))) % ring.length;
  return other === prev ? (prev + 1) % ring.length : other;
}

/**
 * Coil squeeze hit: still standing on the coiled platform once the loop has closed (u past ~0.55).
 * Jump to a neighbour before it closes.
 */
export function coilHits(plat: number, hero: Pt & { y: number }, u: number) {
  if (plat < 0) return false;
  if (u < 0.55) return false;
  if (hero.y >= SWEEP_SAFE_Y + 0.35) return false;
  return platformAt(hero.x, hero.z, 0.25) === plat;
}

/**
 * Brief 20 phase 10 polish: after the Water Jewel, a water spout lifts you out of the lake onto the village pond
 * dock (WorldCanvas live.liftUp + DOCK). Timing matches Ashmaw stone / Thornmantis roots.
 */
export const SPOUT_LIFT = { riseMax: 5.2, speed: 1.85, warpAt: 2.8 };

/** Old saves: a temple already finished (jewel taken / cleared) has no Brinecoil. */
export function brinecoilGone(q: Record<string, number> | undefined, sapphireTaken: boolean, cleared: boolean) {
  return sapphireTaken || cleared || (q?.[QUEST] ?? 0) >= 1;
}
