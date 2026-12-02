// Run 389 GROW: Grow is the first of five magics. Cast it near a sleeping plant to wake it.
// The quiet crack west of Oakstead stays shut behind a wilted thicket until Grow opens a living arch;
// that is the only walk-in way, so Grow is needed to continue. Logic lives here so tests can run it
// without the renderer. C-item codes are indexes: new skills must be appended, never inserted.
export const GROW_COST = 1;
export const GROW_CAST_S = 1.2;
export const GROW_RANGE = 4.6;
/** Seconds for an empty magic meter to fill (same smooth refill the other skills use). */
export const GROW_REFILL_S = 40;

/** The quiet crack (Green Forest way in). Kept as numbers so this file stays store-free. */
export const GROVE_MOUTH = { x: -160, z: -70 };
export const GROVE_MOUTH_YAW = Math.atan2(-GROVE_MOUTH.x, -GROVE_MOUTH.z);
/** How far in front of the crack the thicket sits (toward the Field). */
export const GROVE_THICKET_D = 1.9;

export type GrowKind = "arch" | "bloom";
export type GrowSite = {
  id: string;
  x: number;
  z: number;
  kind: GrowKind;
  yaw: number;
  /** Block / stand radius. */
  half: number;
  h: number;
};

export function mouthFront(x: number, z: number, yaw: number, d: number, side = 0) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { x: x + s * d + c * side, z: z + c * d - s * side };
}

const groveThicket = mouthFront(GROVE_MOUTH.x, GROVE_MOUTH.z, GROVE_MOUTH_YAW, GROVE_THICKET_D, 0);

export const GROW_SITES: GrowSite[] = [
  {
    id: "grove-arch",
    x: groveThicket.x,
    z: groveThicket.z,
    kind: "arch",
    yaw: GROVE_MOUTH_YAW,
    half: 1.9,
    h: 3.5,
  },
  // A quieter sleeping shrub west of Oakstead, on the walk toward the crack. Optional, for practice and pictures.
  { id: "field-bloom", x: -64, z: -88, kind: "bloom", yaw: 0.4, half: 1.15, h: 1.7 },
];

export function growQuestKey(id: string) {
  return `grown_${id}`;
}

export function siteGrown(quests: Record<string, number> | null | undefined, id: string) {
  return (quests?.[growQuestKey(id)] ?? 0) >= 1;
}

export function nearestGrowSite(x: number, z: number, maxR = GROW_RANGE): GrowSite | null {
  let best: GrowSite | null = null;
  let bestD = maxR;
  for (const s of GROW_SITES) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d <= bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** 0..1 ease-out as the plant wakes. */
export function growProgress(t: number, dur = GROW_CAST_S) {
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  const u = t / dur;
  return 1 - (1 - u) * (1 - u);
}

export type GrowCast = { id: string; x: number; z: number; y: number; t: number };

export function siteWakeU(site: GrowSite, quests: Record<string, number> | null | undefined, growCast: GrowCast | null | undefined) {
  if (siteGrown(quests, site.id)) return 1;
  if (growCast?.id === site.id) return growProgress(growCast.t);
  return 0;
}

/** The crack can be walked into once the arch is mostly open (or already saved as grown). */
export function groveWayOpen(quests: Record<string, number> | null | undefined, growCast?: GrowCast | null) {
  const site = GROW_SITES.find((s) => s.id === "grove-arch")!;
  return siteWakeU(site, quests, growCast) >= 0.85;
}

/**
 * Collision for the wilted thicket. While asleep: one fat bush in front of the crack.
 * As it wakes, the middle opens and two side stems remain as a frame.
 */
export function thicketSolids(u: number): { x: number; z: number; r: number }[] {
  const site = GROW_SITES.find((s) => s.id === "grove-arch")!;
  if (u < 0.7) return [{ x: site.x, z: site.z, r: site.half }];
  const left = mouthFront(GROVE_MOUTH.x, GROVE_MOUTH.z, GROVE_MOUTH_YAW, GROVE_THICKET_D, -1.55);
  const right = mouthFront(GROVE_MOUTH.x, GROVE_MOUTH.z, GROVE_MOUTH_YAW, GROVE_THICKET_D, 1.55);
  return [
    { x: left.x, z: left.z, r: 0.72 },
    { x: right.x, z: right.z, r: 0.72 },
  ];
}

export function canCastGrow(args: {
  hasMagic: boolean;
  knows: boolean;
  mp: number;
  x: number;
  z: number;
  quests?: Record<string, number> | null;
}): { ok: true; site: GrowSite } | { ok: false; reason: "no-magic" | "unknown" | "empty" | "no-site" | "grown" } {
  if (!args.hasMagic) return { ok: false, reason: "no-magic" };
  if (!args.knows) return { ok: false, reason: "unknown" };
  if ((args.mp ?? 0) < GROW_COST - 1e-6) return { ok: false, reason: "empty" };
  const site = nearestGrowSite(args.x, args.z);
  if (!site) return { ok: false, reason: "no-site" };
  if (siteGrown(args.quests, site.id)) return { ok: false, reason: "grown" };
  return { ok: true, site };
}

/** Smooth linear refill, clamped to 0..1. */
export function refillMp(mp: number, dt: number, refillS = GROW_REFILL_S) {
  return Math.min(1, Math.max(0, mp + dt / refillS));
}

/** Clear doorway of the grown arch, in the plant's local space. */
export const ARCH_DOOR = { half: 0.92, top: 2.22 };

export function inArchDoorway(x: number, y: number) {
  return Math.abs(x) < ARCH_DOOR.half && y > 0.15 && y < ARCH_DOOR.top;
}

export type ArchPoint = { x: number; y: number; z: number };

/** Points along the living arch (0 = left foot, 0.5 = crown, 1 = right foot). */
export function archVinePoints(u: number, n = 9): ArchPoint[] {
  const out: ArchPoint[] = [];
  for (let i = 0; i < n; i++) {
    const t = n <= 1 ? 0.5 : i / (n - 1);
    const ang = Math.PI * (1 - t);
    const half = 1.1 + u * 0.16;
    const tall = 2.2 - (1 - u) * 0.8;
    const mid = Math.sin(ang);
    const x = Math.cos(ang) * half;
    const y = 0.28 + Math.sin(ang) * tall - (1 - u) * 0.65 * mid * mid;
    out.push({ x, y, z: 0 });
  }
  return out;
}

export function archTrunks(u: number) {
  const x = 1.05 + u * 0.1;
  const h = 1.65 + u * 0.2;
  const lean = 0.1 + (1 - u) * 0.16;
  return [
    { x: -x, y: h * 0.48, z: 0, rz: -lean, h, r: 0.1 },
    { x: x, y: h * 0.48, z: 0, rz: lean, h, r: 0.1 },
  ];
}

/** Wilted sticks that drape across the door and lift away as the arch wakes. Gone once the way is open. */
export function archCrossBars(u: number) {
  if (u >= 0.72) return [];
  const lift = u / 0.72;
  return [
    { x: 0, y: 1.05 + lift * 0.95, z: 0.04, rz: 0.72 - lift * 0.58, h: 2.05 - lift * 0.25, r: 0.07 },
    { x: 0, y: 1.28 + lift * 0.7, z: -0.04, rz: -0.68 + lift * 0.52, h: 1.95 - lift * 0.2, r: 0.065 },
  ];
}

export type ArchSpot = ArchPoint & { s: number; kind: "leaf" | "flower" };

/**
 * Foliage for the arch. Once the plant is mostly awake, every leaf and flower stays out of the doorway
 * so the way reads as open from the front.
 */
export function archLeafSpots(u: number): ArchSpot[] {
  if (u < 0.18) return [];
  const spots: ArchSpot[] = [];
  const vines = archVinePoints(u, 11);
  for (let i = 0; i < vines.length; i++) {
    const p = vines[i]!;
    const side = Math.sign(p.x || (i < vines.length / 2 ? -1 : 1));
    const leaf: ArchSpot = {
      x: p.x + side * 0.2,
      y: p.y - 0.04,
      z: ((i % 2) * 2 - 1) * 0.15,
      s: 0.15,
      kind: "leaf",
    };
    if (!(u >= 0.7 && inArchDoorway(leaf.x, leaf.y))) spots.push(leaf);
    if (Math.abs(p.x) > 0.55) {
      const leaf2: ArchSpot = {
        x: p.x + side * 0.34,
        y: p.y - 0.18,
        z: -leaf.z,
        s: 0.11,
        kind: "leaf",
      };
      if (!(u >= 0.7 && inArchDoorway(leaf2.x, leaf2.y))) spots.push(leaf2);
    }
  }
  if (u > 0.5) {
    for (const x of [-0.42, 0, 0.42]) {
      const f: ArchSpot = { x, y: 2.48 - (1 - u) * 0.18, z: 0.1, s: 0.1, kind: "flower" };
      if (!inArchDoorway(f.x, f.y)) spots.push(f);
    }
  }
  return spots;
}

/**
 * 0..1 strength of the Grow casting pose. `t` is seconds since the cast started.
 * Eases in, holds while the plant wakes, then eases out.
 */
export function growCastPose(t: number) {
  const end = GROW_CAST_S + 0.4;
  if (t <= 0 || t >= end) return 0;
  const u = t / end;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  if (u < 0.15) return smooth(u / 0.15);
  if (u < 0.75) return 1;
  return 1 - smooth((u - 0.75) / 0.25);
}

/**
 * Peak joint pitches for the Grow reach. Same facing rule as the flower stoop: the hero mesh faces -z, so
 * NEGATIVE torso/root pitch bows him FORWARD; POSITIVE arm pitch reaches out in front of him.
 */
export const GROW_POSE = {
  torso: -0.22,
  root: -0.08,
  arm: 0.9,
  fore: 0.32,
  head: -0.14,
} as const;

