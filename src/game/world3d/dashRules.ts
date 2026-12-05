// Run 391 DASH: Dash is the third of five magics. A dry ravine sits in front of the blue-lit arch
// (Blue Lake's way in). The gap is too wide to jump; Dash bursts you across. After the first crossing
// a stone plank stays so you can walk back. Old saves that already finished Blue Lake keep the plank.
// Logic lives here so tests can run it without the renderer. C-item codes are indexes: append only.
export const DASH_COST = 1;
export const DASH_S = 0.55;
export const DASH_HOP = 1.15;
export const DASH_REFILL_S = 40;
export const DASH_SITE_ID = "lake-gap";
export const DASH_RANGE = 2.4;

export const LAKE_ARCH = { x: -116, z: -118 };
/** Same facing as village.mouthYaw: the arch looks toward the Field. */
export const LAKE_ARCH_YAW = Math.atan2(-LAKE_ARCH.x, -LAKE_ARCH.z);

/** Distance in front of the arch (meters toward the Field). */
export const GAP_ALONG = 5.0;
export const GAP_HALF = 3.2; // 6.4 m across — longer than a normal hop
export const GAP_LEN = 7.6; // half-width of the gully, so you cannot just walk around
export const PAD_EXTRA = 0.55;
export const PLANK_HALF = 0.75;

export const NEAR_ALONG = GAP_ALONG + GAP_HALF + PAD_EXTRA;
export const FAR_ALONG = GAP_ALONG - GAP_HALF - PAD_EXTRA;

export type DashCast = {
  id: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  yaw: number;
  y: number;
  t: number;
  /** Run 406 DASH_LAND: set once the hero has been placed on the far pad. */
  landed?: boolean;
};

export function dashQuestKey(id = DASH_SITE_ID) {
  return `dashed_${id === "lake-gap" ? "lake_gap" : id}`;
}

export function siteDashed(quests: Record<string, number> | null | undefined, id = DASH_SITE_ID) {
  return (quests?.[dashQuestKey(id)] ?? 0) >= 1;
}

export function alongPoint(along: number, side = 0, origin = LAKE_ARCH, yaw = LAKE_ARCH_YAW) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { x: origin.x + s * along + c * side, z: origin.z + c * along - s * side };
}

export function alongSide(x: number, z: number, origin = LAKE_ARCH, yaw = LAKE_ARCH_YAW) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const lx = x - origin.x;
  const lz = z - origin.z;
  return { along: lx * s + lz * c, side: lx * c - lz * s };
}

export const NEAR_PAD = alongPoint(NEAR_ALONG, 0);
export const FAR_PAD = alongPoint(FAR_ALONG, 0);
export const GAP_CENTER = alongPoint(GAP_ALONG, 0);

/** 0..1 ease across the burst. */
export function dashProgress(t: number, dur = DASH_S) {
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  const u = t / dur;
  return u * u * (3 - 2 * u);
}

export function dashPath(cast: Pick<DashCast, "fromX" | "fromZ" | "toX" | "toZ" | "y">, t: number) {
  const u = dashProgress(t);
  return {
    x: cast.fromX + (cast.toX - cast.fromX) * u,
    z: cast.fromZ + (cast.toZ - cast.fromZ) * u,
    hop: Math.sin(Math.PI * Math.min(1, Math.max(0, t / DASH_S))) * DASH_HOP,
    u,
  };
}

/** The ravine can be walked (plank) once Dash has crossed, or if Blue Lake is already cleared. */
export function dashWayOpen(
  quests: Record<string, number> | null | undefined,
  cleared: readonly string[] | null | undefined,
  dashCast?: DashCast | null,
) {
  if ((cleared ?? []).includes("lake")) return true;
  if (siteDashed(quests)) return true;
  if (dashCast?.id === DASH_SITE_ID && dashProgress(dashCast.t) >= 0.85) return true;
  return false;
}

export function isNearDashPad(x: number, z: number, pad: { x: number; z: number }, maxR = DASH_RANGE) {
  return Math.hypot(x - pad.x, z - pad.z) <= maxR;
}

export function isNearDashSite(x: number, z: number, maxR = 8.5) {
  return Math.hypot(x - GAP_CENTER.x, z - GAP_CENTER.z) <= maxR;
}

export function dashDest(x: number, z: number): { from: { x: number; z: number }; to: { x: number; z: number }; yaw: number } | null {
  const near = isNearDashPad(x, z, NEAR_PAD);
  const far = isNearDashPad(x, z, FAR_PAD);
  if (near && !far) {
    const yaw = Math.atan2(-(FAR_PAD.x - NEAR_PAD.x), -(FAR_PAD.z - NEAR_PAD.z));
    return { from: NEAR_PAD, to: FAR_PAD, yaw };
  }
  if (far && !near) {
    const yaw = Math.atan2(-(NEAR_PAD.x - FAR_PAD.x), -(NEAR_PAD.z - FAR_PAD.z));
    return { from: FAR_PAD, to: NEAR_PAD, yaw };
  }
  return null;
}

/** Run 406 TEACH_REACH: Dash is only taught at a ravine edge where it can be cast right away. */
export function canTeachDashAt(x: number, z: number) {
  return dashDest(x, z) !== null;
}

export function canCastDash(args: {
  hasMagic: boolean;
  knows: boolean;
  mp: number;
  x: number;
  z: number;
  casting?: boolean;
}): { ok: true; dest: NonNullable<ReturnType<typeof dashDest>> } | { ok: false; reason: "no-magic" | "unknown" | "empty" | "no-site" | "busy" } {
  if (!args.hasMagic) return { ok: false, reason: "no-magic" };
  if (!args.knows) return { ok: false, reason: "unknown" };
  if ((args.mp ?? 0) < DASH_COST - 1e-6) return { ok: false, reason: "empty" };
  if (args.casting) return { ok: false, reason: "busy" };
  const dest = dashDest(args.x, args.z);
  if (!dest) return { ok: false, reason: "no-site" };
  return { ok: true, dest };
}

/** Smooth linear refill, clamped to 0..1. */
export function refillMp(mp: number, dt: number, refillS = DASH_REFILL_S) {
  return Math.min(1, Math.max(0, mp + dt / refillS));
}

/** 0..1 strength of the Dash lean. `t` is seconds since the burst started. */
export function dashCastPose(t: number) {
  const end = DASH_S + 0.28;
  if (t <= 0 || t >= end) return 0;
  const u = t / end;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  if (u < 0.12) return smooth(u / 0.12);
  if (u < 0.72) return 1;
  return 1 - smooth((u - 0.72) / 0.28);
}

/**
 * Peak joint pitches for the Dash lean. Same facing rule as Grow and Light: the hero mesh
 * faces -z, so NEGATIVE torso/root pitch leans him FORWARD. Arm pitch is NEGATIVE so the
 * hands trail behind, like a speed burst (positive would reach out in front).
 */
export const DASH_POSE = {
  torso: -0.32,
  root: -0.16,
  arm: -0.7,
  fore: 0.28,
  head: -0.1,
} as const;

/**
 * Collision: a gully across the approach. While a dash is in the air, no block.
 * Once the way is open, a narrow plank down the middle is walkable; the sides stay a pit wall.
 */
export function collideDashGap(
  nx: number,
  nz: number,
  open: boolean,
  casting: boolean,
): { x: number; z: number } | null {
  if (casting) return null;
  const { along, side } = alongSide(nx, nz);
  if (Math.abs(side) > GAP_LEN) return null;
  const lo = GAP_ALONG - GAP_HALF;
  const hi = GAP_ALONG + GAP_HALF;
  if (along <= lo || along >= hi) return null;
  if (open && Math.abs(side) <= PLANK_HALF) return null;
  const lip = along < GAP_ALONG ? lo : hi;
  const p = alongPoint(lip, side);
  return p;
}

/** How deep the terrain drops in the ravine, in metres. */
export const PIT_DEPTH = 2.85;
/** Soft rim outside the hard cut, so the bank stays walkable. */
export const PIT_FEATHER = 0.4;

/** 0..1: 1 is the open pit, 0 is the bank. */
export function dashGapCover(x: number, z: number) {
  const { along, side } = alongSide(x, z);
  const dAlong = Math.abs(along - GAP_ALONG) - GAP_HALF;
  const dSide = Math.abs(side) - GAP_LEN;
  const d = Math.max(dAlong, dSide);
  if (d >= PIT_FEATHER) return 0;
  if (d <= 0) return 1;
  const u = 1 - d / PIT_FEATHER;
  return u * u * (3 - 2 * u);
}

/** Drop the height field into a real ravine. Pads just outside stay at natural height. */
export function dashGapCut(x: number, z: number, y: number) {
  const u = dashGapCover(x, z);
  if (u <= 0) return y;
  return y - PIT_DEPTH * u;
}

/** Grass, blades and clutter keep out of the hole and its crumbly lip. */
export function inDashPit(x: number, z: number, pad = 0.45) {
  const { along, side } = alongSide(x, z);
  return Math.abs(side) < GAP_LEN + pad && Math.abs(along - GAP_ALONG) < GAP_HALF + pad;
}

/** Narrow walkway down the middle, only used after the first Dash (caller checks open). */
export function onDashPlank(x: number, z: number) {
  const { along, side } = alongSide(x, z);
  return (
    Math.abs(side) <= PLANK_HALF + 0.08 &&
    along > GAP_ALONG - GAP_HALF - 0.2 &&
    along < GAP_ALONG + GAP_HALF + 0.2
  );
}

export function dashPlankDeckY(heightFn: (x: number, z: number) => number) {
  return (heightFn(NEAR_PAD.x, NEAR_PAD.z) + heightFn(FAR_PAD.x, FAR_PAD.z)) * 0.5 + 0.08;
}
