/**
 * NUM-162 DUSKSPIRE KEEP (Kal Dec 28):
 * Pure rules & layout for the island castle on Duskspire Isle (a small temperate island in The Middle Sound —
 * NOT a snow island — almost entirely covered by the castle, guarded by purple ghostly spear enemies).
 * Zero DOM/Three imports so Node tests can verify layout, collision, and guard AI/death directly.
 */
import { DUSKSPIRE_SITE } from "./island/islandShape";

export const DUSKSPIRE = {
  x: DUSKSPIRE_SITE.x,
  z: DUSKSPIRE_SITE.z,
  y: DUSKSPIRE_SITE.y,
  /** Outer curtain wall half-extents (116 m x 96 m — covers almost the whole small island). */
  wallHalfX: 58,
  wallHalfZ: 48,
  wallThick: 3.4,
  wallHeight: 11.5,
  /** Western gatehouse opening (facing the landing dock & Middle Sound). */
  gateHalfZ: 5.5,
  /** Central Great Hall footprint. */
  hallHalfX: 16,
  hallHalfZ: 13,
  hallHeight: 18,
  /** Front door of the Great Hall (enters keep-hall with the 3-Jewel Pedestal & Locked Floor Trapdoor). */
  doorX: DUSKSPIRE_SITE.x - 16.8,
  doorZ: DUSKSPIRE_SITE.z,
  doorR: 3.6,
  /** Western wooden landing dock reaching out into The Middle Sound. */
  dockX0: DUSKSPIRE_SITE.x - 114,
  dockX1: DUSKSPIRE_SITE.x - 76,
  dockZ: DUSKSPIRE_SITE.z,
  dockHalfW: 3.2,
} as const;

export type CastleTower = { x: number; z: number; r: number; h: number };

/** Six tall corner & flank towers ringing Duskspire Isle. */
export const DUSKSPIRE_TOWERS: readonly CastleTower[] = [
  { x: DUSKSPIRE.x - DUSKSPIRE.wallHalfX, z: DUSKSPIRE.z - DUSKSPIRE.wallHalfZ, r: 6.2, h: 19 },
  { x: DUSKSPIRE.x + DUSKSPIRE.wallHalfX, z: DUSKSPIRE.z - DUSKSPIRE.wallHalfZ, r: 6.2, h: 19 },
  { x: DUSKSPIRE.x - DUSKSPIRE.wallHalfX, z: DUSKSPIRE.z + DUSKSPIRE.wallHalfZ, r: 6.2, h: 19 },
  { x: DUSKSPIRE.x + DUSKSPIRE.wallHalfX, z: DUSKSPIRE.z + DUSKSPIRE.wallHalfZ, r: 6.2, h: 19 },
  // Flanking gatehouse towers on the west wall
  { x: DUSKSPIRE.x - DUSKSPIRE.wallHalfX, z: DUSKSPIRE.z - DUSKSPIRE.gateHalfZ - 4.2, r: 4.8, h: 17 },
  { x: DUSKSPIRE.x - DUSKSPIRE.wallHalfX, z: DUSKSPIRE.z + DUSKSPIRE.gateHalfZ + 4.2, r: 4.8, h: 17 },
];

type Box2 = { cx: number; cz: number; hx: number; hz: number; topY: number };

function castleBoxes(): Box2[] {
  const { x, z, y, wallHalfX: wx, wallHalfZ: wz, wallThick: wt, wallHeight: wh, gateHalfZ: gh, hallHalfX: hx, hallHalfZ: hz, hallHeight: hh } = DUSKSPIRE;
  const westSegLen = (wz - gh) / 2;
  const westSegOff = gh + westSegLen;
  return [
    // North, South, East curtain walls
    { cx: x, cz: z + wz, hx: wx, hz: wt * 0.5, topY: y + wh },
    { cx: x, cz: z - wz, hx: wx, hz: wt * 0.5, topY: y + wh },
    { cx: x + wx, cz: z, hx: wt * 0.5, hz: wz, topY: y + wh },
    // West curtain wall split by the grand gatehouse opening
    { cx: x - wx, cz: z - westSegOff, hx: wt * 0.5, hz: westSegLen, topY: y + wh },
    { cx: x - wx, cz: z + westSegOff, hx: wt * 0.5, hz: westSegLen, topY: y + wh },
    // Central Great Hall
    { cx: x, cz: z, hx, hz, topY: y + hh },
  ];
}

const CASTLE_BOXES = castleBoxes();

/** Solid collision for Duskspire Keep walls, towers, and Great Hall. Returns pushed (x, z) or null. */
export function collideDuskspireCastle(px: number, pz: number, py: number = DUSKSPIRE.y, heroR = 0.65): { x: number; z: number } | null {
  if (Math.abs(px - DUSKSPIRE.x) > DUSKSPIRE.wallHalfX + 12 || Math.abs(pz - DUSKSPIRE.z) > DUSKSPIRE.wallHalfZ + 12) return null;
  let x = px;
  let z = pz;
  let hit = false;
  for (const b of CASTLE_BOXES) {
    if (py >= b.topY) continue;
    const dx = x - b.cx;
    const dz = z - b.cz;
    const ox = b.hx + heroR - Math.abs(dx);
    const oz = b.hz + heroR - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) x += dx >= 0 ? ox : -ox;
      else z += dz >= 0 ? oz : -oz;
      hit = true;
    }
  }
  for (const t of DUSKSPIRE_TOWERS) {
    if (py >= DUSKSPIRE.y + t.h) continue;
    const dx = x - t.x;
    const dz = z - t.z;
    const d = Math.hypot(dx, dz);
    const minD = t.r + heroR;
    if (d < minD) {
      const k = d > 1e-4 ? minD / d : 1;
      x = t.x + (d > 1e-4 ? dx * k : minD);
      z = t.z + (d > 1e-4 ? dz * k : 0);
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

/** True when standing right at Duskspire Keep's Great Hall door. */
export function nearDuskspireDoor(px: number, pz: number): boolean {
  return Math.hypot(px - DUSKSPIRE.doorX, pz - DUSKSPIRE.doorZ) <= DUSKSPIRE.doorR;
}

// ----------------------------------------------------------------------------- Purple Ghostly Spear Guards
export type GhostGuardSpot = { id: string; x: number; z: number; patrolR: number; phase: number };

export const GHOST_GUARD_SPOTS: readonly GhostGuardSpot[] = [
  { id: "dusk-guard-0", x: DUSKSPIRE.x - 42, z: DUSKSPIRE.z - 10, patrolR: 8, phase: 0.2 },
  { id: "dusk-guard-1", x: DUSKSPIRE.x - 42, z: DUSKSPIRE.z + 10, patrolR: 8, phase: 1.9 },
  { id: "dusk-guard-2", x: DUSKSPIRE.x - 28, z: DUSKSPIRE.z - 26, patrolR: 9, phase: 3.1 },
  { id: "dusk-guard-3", x: DUSKSPIRE.x - 28, z: DUSKSPIRE.z + 26, patrolR: 9, phase: 4.5 },
  { id: "dusk-guard-4", x: DUSKSPIRE.x + 26, z: DUSKSPIRE.z - 22, patrolR: 10, phase: 0.9 },
  { id: "dusk-guard-5", x: DUSKSPIRE.x + 26, z: DUSKSPIRE.z + 22, patrolR: 10, phase: 2.6 },
];

export const GUARD_MAX_HP = 3;
export const GUARD_AGGRO_R = 17;
export const GUARD_SPEAR_R = 2.6;
export const GUARD_FALL_S = 0.55;
export const GUARD_CLOUD_S = 0.85;

export type GhostGuardState = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  phase: "patrol" | "chase" | "fall" | "cloud" | "gone";
  timer: number;
  hurtFlash: number;
  attackCd: number;
  lungeT: number;
  hitCd: number;
  boomPending: boolean;
};

export function createGhostGuards(): GhostGuardState[] {
  return GHOST_GUARD_SPOTS.map((s) => ({
    id: s.id,
    x: s.x,
    z: s.z,
    yaw: Math.PI / 2,
    hp: GUARD_MAX_HP,
    phase: "patrol",
    timer: s.phase,
    hurtFlash: 0,
    attackCd: 0,
    lungeT: 0,
    hitCd: 0,
    boomPending: false,
  }));
}

/** Apply a hit to a ghostly spear guard; returns true if the hit landed. */
export function damageGhostGuard(g: GhostGuardState, fromX: number, fromZ: number, dmg = 1): boolean {
  if (g.phase === "fall" || g.phase === "cloud" || g.phase === "gone" || g.hitCd > 0) return false;
  g.hp = Math.max(0, g.hp - dmg);
  g.hurtFlash = 0.22;
  g.hitCd = 0.34;
  const dx = g.x - fromX;
  const dz = g.z - fromZ;
  const d = Math.hypot(dx, dz) || 1;
  g.x += (dx / d) * 1.4;
  g.z += (dz / d) * 1.4;
  if (g.hp <= 0) {
    g.phase = "fall";
    g.timer = 0;
  }
  return true;
}

/** Step one ghostly spear guard forward by dt seconds. Returns true if it lands a spear strike on the hero. */
export function stepGhostGuard(
  g: GhostGuardState,
  spot: GhostGuardSpot,
  heroX: number,
  heroZ: number,
  heroAirborneHigh: boolean,
  dt: number,
): boolean {
  g.hurtFlash = Math.max(0, g.hurtFlash - dt);
  g.attackCd = Math.max(0, g.attackCd - dt);
  g.lungeT = Math.max(0, g.lungeT - dt);
  g.hitCd = Math.max(0, g.hitCd - dt);
  g.boomPending = false;

  if (g.phase === "gone") return false;
  if (g.phase === "fall") {
    g.timer += dt;
    if (g.timer >= GUARD_FALL_S) {
      g.phase = "cloud";
      g.timer = 0;
      g.boomPending = true;
    }
    return false;
  }
  if (g.phase === "cloud") {
    g.timer += dt;
    if (g.timer >= GUARD_CLOUD_S) g.phase = "gone";
    return false;
  }

  const dxH = heroX - g.x;
  const dzH = heroZ - g.z;
  const distH = Math.hypot(dxH, dzH);
  const distHome = Math.hypot(g.x - spot.x, g.z - spot.z);

  if (!heroAirborneHigh && distH < GUARD_AGGRO_R && distHome < 28) {
    g.phase = "chase";
    g.yaw = Math.atan2(-dxH, -dzH);
    const speed = g.lungeT > 0 ? 5.6 : 3.2;
    if (distH > 1.8) {
      g.x += (dxH / distH) * speed * dt;
      g.z += (dzH / distH) * speed * dt;
    }
    if (distH <= GUARD_SPEAR_R && g.attackCd <= 0) {
      g.attackCd = 1.45;
      g.lungeT = 0.28;
      return true;
    }
  } else {
    g.phase = "patrol";
    g.timer += dt * 0.65;
    const tx = spot.x + Math.cos(g.timer) * spot.patrolR;
    const tz = spot.z + Math.sin(g.timer * 0.7) * (spot.patrolR * 0.6);
    const dx = tx - g.x;
    const dz = tz - g.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.1) {
      const sp = Math.min(d, 2.2 * dt);
      g.x += (dx / d) * sp;
      g.z += (dz / d) * sp;
      g.yaw = Math.atan2(-dx, -dz);
    }
  }
  return false;
}

// ----------------------------------------------------------------------------- Middle Sound Shore Ferries
export type SoundFerry = {
  id: string;
  label: string;
  x: number;
  z: number;
  toX: number;
  toZ: number;
  toYaw: number;
  destName: string;
};

/** Three shore ferry boats letting players sail across The Middle Sound between Westland, Duskspire Isle, and Alderhaven. */
export const SOUND_FERRIES: readonly SoundFerry[] = [
  {
    id: "ferry-west-sound",
    label: "Sail to Duskspire Isle",
    x: 1588,
    z: -220,
    toX: DUSKSPIRE.dockX1 - 2,
    toZ: DUSKSPIRE.dockZ,
    toYaw: -Math.PI / 2,
    destName: "Duskspire Isle",
  },
  {
    id: "ferry-dusk-west",
    label: "Sail to Alderhaven Harbor",
    x: DUSKSPIRE.dockX0 + 4,
    z: DUSKSPIRE.dockZ,
    toX: 2560,
    toZ: -420,
    toYaw: -Math.PI / 2,
    destName: "Alderhaven Harbor",
  },
  {
    id: "ferry-alderhaven",
    label: "Sail to Duskspire Isle",
    x: 2548,
    z: -420,
    toX: DUSKSPIRE.dockX1 - 2,
    toZ: DUSKSPIRE.dockZ,
    toYaw: -Math.PI / 2,
    destName: "Duskspire Isle",
  },
];

export function nearSoundFerry(px: number, pz: number): SoundFerry | null {
  for (const f of SOUND_FERRIES) {
    if (Math.hypot(px - f.x, pz - f.z) <= 5.5) return f;
  }
  return null;
}
