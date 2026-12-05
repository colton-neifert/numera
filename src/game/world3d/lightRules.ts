// Run 390 LIGHT: Light is the second of five magics. Cast it at the dark root mouth in Mossy Hollow
// after the roots have opened; a warm glow parts the veil so you can walk through. That mouth is the
// only way into the next temple, so Light is needed to go on. Logic lives here so tests can run it
// without the renderer. C-item codes are indexes: new skills must be appended, never inserted.
export const LIGHT_COST = 1;
export const LIGHT_CAST_S = 1.15;
export const LIGHT_RANGE = 5.2;
export const LIGHT_REFILL_S = 40;
export const LIGHT_SITE_ID = "root-veil";

export function lightQuestKey(id = LIGHT_SITE_ID) {
  return `lit_${id === "root-veil" ? "root_veil" : id}`;
}

/** The Mossy Hollow root mouth, matching rootArch.tsx when the island is on (live game). */
export const ISLE_MOSS_GLADE = { x: 45, z: -225, r: 17 };
export const LIGHT_MOUTH_YAW = Math.PI / 2;

export function lightMouth(glade: { x: number; z: number; r: number } = ISLE_MOSS_GLADE) {
  const dirx = Math.sin(LIGHT_MOUTH_YAW);
  const dirz = Math.cos(LIGHT_MOUTH_YAW);
  return { x: glade.x + dirx * (glade.r - 2.2), z: glade.z + dirz * (glade.r - 2.2), yaw: LIGHT_MOUTH_YAW };
}

export type LightCast = { id: string; x: number; z: number; y: number; t: number };

export function siteLit(quests: Record<string, number> | null | undefined, id = LIGHT_SITE_ID) {
  return (quests?.[lightQuestKey(id)] ?? 0) >= 1;
}

/** 0..1 ease-out as the veil parts. */
export function lightProgress(t: number, dur = LIGHT_CAST_S) {
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  const u = t / dur;
  return 1 - (1 - u) * (1 - u);
}

export function siteLightU(
  quests: Record<string, number> | null | undefined,
  lightCast: LightCast | null | undefined,
  id = LIGHT_SITE_ID,
) {
  if (siteLit(quests, id)) return 1;
  if (lightCast?.id === id) return lightProgress(lightCast.t);
  return 0;
}

/** The root mouth can be walked through once Light has finished, or if that temple is already cleared. */
export function lightWayOpen(
  quests: Record<string, number> | null | undefined,
  cleared: readonly string[] | null | undefined,
  lightCast?: LightCast | null,
) {
  if ((cleared ?? []).includes("cavern")) return true;
  return siteLightU(quests, lightCast) >= 0.85;
}

export function isNearLightSite(x: number, z: number, site: { x: number; z: number }, maxR = LIGHT_RANGE) {
  return Math.hypot(x - site.x, z - site.z) <= maxR;
}

/** Run 406 TEACH_REACH: Light is only taught where it can be cast right away (teach radius = cast radius). */
export function canTeachLightAt(x: number, z: number, site: { x: number; z: number }) {
  return isNearLightSite(x, z, site, LIGHT_RANGE);
}

export function canCastLight(args: {
  hasMagic: boolean;
  knows: boolean;
  mp: number;
  x: number;
  z: number;
  site: { x: number; z: number };
  quests?: Record<string, number> | null;
  cleared?: readonly string[] | null;
}): { ok: true } | { ok: false; reason: "no-magic" | "unknown" | "empty" | "no-site" | "lit" } {
  if (!args.hasMagic) return { ok: false, reason: "no-magic" };
  if (!args.knows) return { ok: false, reason: "unknown" };
  if ((args.mp ?? 0) < LIGHT_COST - 1e-6) return { ok: false, reason: "empty" };
  if ((args.cleared ?? []).includes("cavern") || siteLit(args.quests)) return { ok: false, reason: "lit" };
  if (!isNearLightSite(args.x, args.z, args.site)) return { ok: false, reason: "no-site" };
  return { ok: true };
}

/** Smooth linear refill, clamped to 0..1. */
export function refillMp(mp: number, dt: number, refillS = LIGHT_REFILL_S) {
  return Math.min(1, Math.max(0, mp + dt / refillS));
}

/** 0..1 strength of the Light casting pose. `t` is seconds since the cast started. */
export function lightCastPose(t: number) {
  const end = LIGHT_CAST_S + 0.4;
  if (t <= 0 || t >= end) return 0;
  const u = t / end;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  if (u < 0.15) return smooth(u / 0.15);
  if (u < 0.75) return 1;
  return 1 - smooth((u - 0.75) / 0.25);
}

/**
 * Peak joint pitches for the Light reach. Same facing rule as Grow and the flower stoop: the hero mesh
 * faces -z, so NEGATIVE torso/root pitch bows him FORWARD; POSITIVE arm pitch lifts the hands out in front.
 */
export const LIGHT_POSE = {
  torso: -0.16,
  root: -0.06,
  arm: 1.15,
  fore: 0.22,
  head: -0.1,
} as const;
