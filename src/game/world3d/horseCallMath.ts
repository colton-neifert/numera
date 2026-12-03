/** Run 397 HORSE_TROT_IN: pure numbers for the whistle trot-in (unit tests import this file, not the scene). */

/** How long the trot-in cinematic may run before it hands the camera back (she keeps coming after it). */
export const HORSE_CINE_S = 4.2;
/** Called from farther than this, she covers the distance off-screen and the trot-in starts here. */
export const HORSE_CINE_FROM = 30;

/** Answering a call: gallop when far, canter in, trot the last few metres (m/s). */
export function callSpeed(d: number): number {
  if (d > 14) return 15;
  if (d > 6) return 9;
  return 4.5;
}

export type HoofGround = "grass" | "dirt" | "stone" | "water" | "wood";

/** Dust puffs per second off her hooves: dry ground only, more at a gallop, none standing or in water. */
export function horseDustRate(speed: number, ground: HoofGround): number {
  if (ground === "water" || ground === "wood" || speed < 3) return 0;
  const base = ground === "dirt" ? 16 : ground === "stone" ? 8 : 11;
  return base * Math.min(1, (speed - 3) / 10);
}

/**
 * Where a far-away horse picks up the trot-in: on the line from her to the hero, HORSE_CINE_FROM out, on ground
 * she can stand on (not deep water). Null keeps her where she is.
 */
export function trotInStart(
  hx: number,
  hz: number,
  px: number,
  pz: number,
  deep: (x: number, z: number) => boolean,
): { x: number; z: number } | null {
  const dx = hx - px;
  const dz = hz - pz;
  const d = Math.hypot(dx, dz);
  if (!(d > HORSE_CINE_FROM + 2)) return null;
  for (const r of [HORSE_CINE_FROM, 24, 36, 18, 42]) {
    for (const turn of [0, 0.35, -0.35, 0.7, -0.7]) {
      const a = Math.atan2(dx, dz) + turn;
      const x = px + Math.sin(a) * r;
      const z = pz + Math.cos(a) * r;
      if (!deep(x, z)) return { x, z };
    }
  }
  return null;
}
