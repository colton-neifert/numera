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
