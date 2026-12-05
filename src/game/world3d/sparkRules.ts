// Run 393 SPARK: Spark jump is the fourth of five magics. After Blue Lake is cleared, a high
// stone shelf on the south bank of the woods pond holds the swirl asleep until you leap onto it.
// A normal hop cannot reach the top. After the first landing a vine stair stays so you can climb
// back even with an empty meter. Old saves that already finished the Reed Crypt stay open.
// Logic lives here so tests can run it without the renderer. C-item codes are indexes: append only.
export const SPARK_COST = 1;
export const SPARK_S = 0.78;
export const SPARK_EXTRA = 3.7;
export const SPARK_REFILL_S = 40;
export const SPARK_SITE_ID = "pond-shelf";
export const SPARK_RANGE = 2.4;

/** South bank of the woods pond, a little east so the water stays in frame. Facing is yaw 0 (north, toward the pond). */
export const SHELF = { x: -99, z: -164.2 };
export const FOOT = { x: -99, z: -159.6 };
export const SHELF_H = 3.3;
export const SHELF_HALF = 1.7;
export const FACE_YAW = 0;
export const STAIR_HALF = 0.7;

export type SparkCast = {
  id: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  fromY: number;
  toY: number;
  yaw: number;
  t: number;
};

export function sparkQuestKey(id = SPARK_SITE_ID) {
  return `sparked_${id === "pond-shelf" ? "pond_shelf" : id}`;
}

export function siteSparked(quests: Record<string, number> | null | undefined, id = SPARK_SITE_ID) {
  return (quests?.[sparkQuestKey(id)] ?? 0) >= 1;
}

export function sparkProgress(t: number, dur = SPARK_S) {
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  const u = t / dur;
  return u * u * (3 - 2 * u);
}

export function sparkPath(cast: Pick<SparkCast, "fromX" | "fromZ" | "toX" | "toZ" | "fromY" | "toY">, t: number) {
  const u = sparkProgress(t);
  return {
    x: cast.fromX + (cast.toX - cast.fromX) * u,
    z: cast.fromZ + (cast.toZ - cast.fromZ) * u,
    y: cast.fromY + (cast.toY - cast.fromY) * u + Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * SPARK_EXTRA,
    u,
  };
}

/** Peak height above the foot, in metres. A normal hop is about 0.81 m (JUMP 8.8, GRAV 48). */
export function sparkPeakH() {
  return SHELF_H * 0.5 + SPARK_EXTRA;
}

export function sparkWayOpen(
  quests: Record<string, number> | null | undefined,
  cleared: readonly string[] | null | undefined,
  sparkCast?: SparkCast | null,
) {
  if ((cleared ?? []).includes("marsh")) return true;
  if (siteSparked(quests)) return true;
  if (sparkCast?.id === SPARK_SITE_ID && sparkProgress(sparkCast.t) >= 0.85) return true;
  return false;
}

export function isNearSparkPad(x: number, z: number, pad: { x: number; z: number }, maxR = SPARK_RANGE) {
  return Math.hypot(x - pad.x, z - pad.z) <= maxR;
}

export function isNearSparkSite(x: number, z: number, maxR = 9) {
  return Math.hypot(x - SHELF.x, z - SHELF.z) <= maxR;
}

export function onSparkShelf(x: number, z: number) {
  return Math.abs(x - SHELF.x) <= SHELF_HALF && Math.abs(z - SHELF.z) <= SHELF_HALF;
}

/** East-side vine stair, only used after the first Spark jump (caller checks open). */
export function onSparkStairs(x: number, z: number) {
  if (Math.abs(x - (SHELF.x + SHELF_HALF + STAIR_HALF * 0.35)) > STAIR_HALF + 0.2) return false;
  const z0 = FOOT.z;
  const z1 = SHELF.z;
  const lo = Math.min(z0, z1) - 0.25;
  const hi = Math.max(z0, z1) + 0.25;
  return z >= lo && z <= hi;
}

export function sparkStairY(bankY: number, z: number) {
  const z0 = FOOT.z;
  const z1 = SHELF.z;
  const u = Math.min(1, Math.max(0, (z - z0) / (z1 - z0 || 1)));
  return bankY + SHELF_H * u + 0.06;
}

export function sparkDest(x: number, z: number): { from: { x: number; z: number }; to: { x: number; z: number }; yaw: number } | null {
  const nearFoot = isNearSparkPad(x, z, FOOT);
  const onTop = onSparkShelf(x, z);
  if (nearFoot && !onTop) {
    return { from: FOOT, to: SHELF, yaw: FACE_YAW };
  }
  return null;
}

/** Run 406 TEACH_REACH: Spark jump is only taught at the shelf foot where it can be cast right away. */
export function canTeachSparkAt(x: number, z: number) {
  return sparkDest(x, z) !== null;
}

export function canCastSpark(args: {
  hasMagic: boolean;
  knows: boolean;
  mp: number;
  x: number;
  z: number;
  casting?: boolean;
}): { ok: true; dest: NonNullable<ReturnType<typeof sparkDest>> } | { ok: false; reason: "no-magic" | "unknown" | "empty" | "no-site" | "busy" } {
  if (!args.hasMagic) return { ok: false, reason: "no-magic" };
  if (!args.knows) return { ok: false, reason: "unknown" };
  if ((args.mp ?? 0) < SPARK_COST - 1e-6) return { ok: false, reason: "empty" };
  if (args.casting) return { ok: false, reason: "busy" };
  const dest = sparkDest(args.x, args.z);
  if (!dest) return { ok: false, reason: "no-site" };
  return { ok: true, dest };
}

export function refillMp(mp: number, dt: number, refillS = SPARK_REFILL_S) {
  return Math.min(1, Math.max(0, mp + dt / refillS));
}

/** 0..1 strength of the Spark jump pose. `t` is seconds since the burst started. */
export function sparkCastPose(t: number) {
  const end = SPARK_S + 0.22;
  if (t <= 0 || t >= end) return 0;
  const u = t / end;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  if (u < 0.14) return smooth(u / 0.14);
  if (u < 0.78) return 1;
  return 1 - smooth((u - 0.78) / 0.22);
}

/**
 * Peak joint pitches for the Spark jump. Same facing rule as Grow, Light and Dash: the hero mesh
 * faces -z, so NEGATIVE torso/root pitch leans him a little FORWARD into the leap. POSITIVE arm
 * pitch reaches up and in front; a slight POSITIVE head pitch looks up.
 */
export const SPARK_POSE = {
  torso: -0.2,
  root: -0.1,
  arm: 0.95,
  fore: -0.32,
  head: 0.22,
} as const;

/**
 * Collision: a tall stone column. While a Spark jump is in the air, no block.
 * Once the way is open, the east stair and the top pad are walkable.
 */
export function collideSparkShelf(
  nx: number,
  nz: number,
  open: boolean,
  casting: boolean,
): { x: number; z: number } | null {
  if (casting) return null;
  if (onSparkShelf(nx, nz)) {
    if (open) return null;
    const dx = nx - SHELF.x;
    const dz = nz - SHELF.z;
    const sx = Math.sign(dx) || 1;
    const sz = Math.sign(dz) || 1;
    if (Math.abs(dx) / SHELF_HALF > Math.abs(dz) / SHELF_HALF) return { x: SHELF.x + sx * SHELF_HALF, z: nz };
    return { x: nx, z: SHELF.z + sz * SHELF_HALF };
  }
  if (open && onSparkStairs(nx, nz)) return null;
  return null;
}
