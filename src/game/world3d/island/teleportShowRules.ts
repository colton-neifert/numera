/**
 * NUM-148 TELEPORT SHOW (Kal, Dec 29: "telaporting should look wayyy better"). Pure timing, colour and fence rules,
 * no three.js, so node tests can load it and step the whole show.
 *
 *   out     (~2.0 s, short 1.1 s)  the pad's carved marks light up one after another, light rises, wind lifts leaves,
 *                                 the hero rises and turns into glowing motes and light ribbons that streak up.
 *   travel  (~1.0 s, short 0.55 s) a painted cloud tunnel with parallax; the light streak races to the destination.
 *   in      (~1.3 s, short 0.75 s) the streak comes down on the little stone circle, the motes gather into the hero,
 *                                 a soft ring of dust and grass bends outward, the marks glow and fade.
 *   arrive  (~0.5 s)               he stands on the circle; the spring under the pad squashes.
 *   launch  (~2.1 s)               the spring boings and shoots him really high; the camera follows him up.
 */
import { WAYSTONES } from "./waystoneRules";
import { TELEPORT_PADS, FENCE_R, type PadSpot } from "./teleportPadRules";

export type TpPhase = "out" | "travel" | "in" | "arrive" | "launch";

export const TP_TIME = {
  full: { out: 2.0, travel: 1.0, in: 1.3, arrive: 0.5 },
  short: { out: 1.1, travel: 0.55, in: 0.75, arrive: 0.35 },
} as const;

/** Seconds into "out" when the hero starts turning into light (marks light up before that). */
export const OUT_DISSOLVE_AT = 0.42;
/** Seconds into "in" when the motes have gathered and the hero is solid again. */
export const IN_SOLID_AT = 0.62;

export function tpDurations(short: boolean) {
  return short ? TP_TIME.short : TP_TIME.full;
}

/** The phase that follows, or null when the show is over. A destination without a pad ends after "arrive". */
export function nextTpPhase(phase: TpPhase, hasPad: boolean): TpPhase | null {
  if (phase === "out") return "travel";
  if (phase === "travel") return "in";
  if (phase === "in") return "arrive";
  if (phase === "arrive") return hasPad ? "launch" : null;
  return null;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (u: number) => {
  const t = clamp01(u);
  return t * t * (3 - 2 * t);
};

/** How much of the hero is still solid, 0..1, for a phase and its progress u (0..1). */
export function heroSolid(phase: TpPhase, u: number): number {
  if (phase === "out") return 1 - smooth((u - OUT_DISSOLVE_AT) / (1 - OUT_DISSOLVE_AT));
  if (phase === "travel") return 0;
  if (phase === "in") return smooth(u / IN_SOLID_AT);
  return 1;
}

/** How lit carved mark i of n is (0..1): they light one after another through the first part of "out". */
export function markLit(i: number, n: number, phase: TpPhase, u: number): number {
  if (phase === "out") {
    const start = (i / Math.max(1, n)) * 0.4;
    return smooth((u - start) / 0.12);
  }
  if (phase === "travel") return 1;
  if (phase === "in") return 1 - smooth((u - 0.55) / 0.45);
  if (phase === "arrive") return 0.35 * (1 - u);
  if (phase === "launch") return 0.8 * Math.max(0, 1 - u * 1.5);
  return 0;
}

/** Cloud tunnel opacity: fades in at the start of travel and out at the end, never a hard flash. */
export function tunnelAlpha(phase: TpPhase, u: number): number {
  if (phase === "out") return 0.0;
  if (phase === "travel") return smooth(u / 0.22) * (1 - smooth((u - 0.78) / 0.22));
  return 0;
}

export type PlaceTint = "woods" | "snow" | "desert" | "sea" | "home";
export const PLACE_COLORS: Record<PlaceTint, string> = {
  woods: "#6fdc7a",
  snow: "#a9e4ff",
  desert: "#ffc95a",
  sea: "#3fd6cf",
  home: "#ffe08a",
};

const TINTS: Record<string, PlaceTint> = {
  oakstead: "home",
  ringhold: "home",
  alderhaven: "home",
  windcliff: "home",
  westgate: "home",
  pinewood: "woods",
  hushwood: "woods",
  silverleaf: "woods",
  marsh: "woods",
  ferncrest: "woods",
  frost: "snow",
  frostreach: "snow",
  whitehollow: "snow",
  dunes: "desert",
  canyon: "desert",
  sunreach: "desert",
  savanna: "desert",
  ember: "desert",
  beach: "sea",
  mirrormere: "sea",
  farwest: "sea",
  duskspire: "sea",
  lantern: "sea",
  cinderwake: "sea",
  driftwood: "sea",
};

export function placeTint(id: string | null | undefined): PlaceTint {
  return (id && TINTS[id]) || "home";
}
export function placeColor(id: string | null | undefined): string {
  return PLACE_COLORS[placeTint(id)];
}

/** The waystone whose arrival pad or stone is nearest (x, z), for the leaving colour. */
export function nearestWaystoneId(x: number, z: number): string {
  let best = WAYSTONES[0].id;
  let bd = Infinity;
  for (const w of WAYSTONES) {
    const d = Math.hypot(w.x - x, w.z - z);
    if (d < bd) {
      bd = d;
      best = w.id;
    }
  }
  return best;
}

// ---------------- fence collision ----------------

/** Half-width of the opening in the fence, in radians (about 1.9 m wide at the fence ring). */
export const FENCE_GAP_HALF = 0.52;
/** Fence thickness for collision (m). */
const FENCE_THICK = 0.16;
const HERO_R = 0.34;

/**
 * Where the opening faces: away from the waystone, so walking out of the circle leads away from the stone.
 * The pad sits WAY_ARRIVE metres along the stone's yaw, so the outward side is the same yaw.
 */
export function fenceGapAngle(p: PadSpot): number {
  return p.yaw;
}

function angDiff(a: number, b: number) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Push a walker out of the low rail fence round each pad. The opening is always free, so nobody is trapped.
 * Only while on foot near the ground (feetY close to the pad); high up on the kite he passes over it.
 */
export function collideTeleportFence(x: number, z: number, feetY?: number, groundAt?: (x: number, z: number) => number): { x: number; z: number } | null {
  let px = x;
  let pz = z;
  let hit = false;
  for (const p of TELEPORT_PADS) {
    const dx = px - p.x;
    const dz = pz - p.z;
    const d = Math.hypot(dx, dz);
    const lim = FENCE_THICK + HERO_R;
    if (Math.abs(d - FENCE_R) >= lim || d < 1e-4) continue;
    if (feetY != null && groundAt && feetY - groundAt(p.x, p.z) > 1.3) continue;
    const a = Math.atan2(dx, dz);
    if (Math.abs(angDiff(a, fenceGapAngle(p))) < FENCE_GAP_HALF) continue;
    const want = d < FENCE_R ? FENCE_R - lim : FENCE_R + lim;
    px = p.x + (dx / d) * want;
    pz = p.z + (dz / d) * want;
    hit = true;
  }
  return hit ? { x: px, z: pz } : null;
}
