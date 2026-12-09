/**
 * Run 426 BIG_LAKES (Payton): three big inland lakes out in open meadow, away from the towns. Turquoise water in a
 * real basin, chunky grey-blue cobblestones stepping down to it and bright grass draping over the top (bigLakes.tsx).
 * Pure shape here (no field import, so field.ts can use it while carving); the surface and basin live in field.ts.
 */
export type BigLake = { id: string; name: string; x: number; z: number; r: number; ph: number };
export const BIG_LAKES: BigLake[] = [
  { id: "bluemere", name: "Bluemere", x: 410, z: -230, r: 26, ph: 0.4 },
  { id: "northmere", name: "Northmere", x: -130, z: 505, r: 24, ph: 2.1 },
  { id: "willowmere", name: "Willowmere", x: -265, z: 195, r: 21, ph: 4.0 },
];

/** Shore radius multiplier at angle a (a soft, natural outline). */
export function lakeWob(L: BigLake, a: number) {
  return 1 + 0.11 * Math.sin(a * 2 + L.ph) + 0.06 * Math.cos(a * 3 + L.ph * 1.7) + 0.035 * Math.sin(a * 5 - L.ph);
}
/** 0 at the lake's centre, 1 on its shore line. */
export function bigLakeQ(L: BigLake, x: number, z: number) {
  const dx = x - L.x;
  const dz = z - L.z;
  return Math.hypot(dx, dz) / (L.r * lakeWob(L, Math.atan2(dz, dx)));
}
/** The lake whose basin (out to q = pad) holds (x, z), with its q. */
export function bigLakeNear(x: number, z: number, pad = 1.6): { L: BigLake; q: number } | null {
  for (const L of BIG_LAKES) {
    if (Math.abs(x - L.x) > L.r * 1.25 * pad || Math.abs(z - L.z) > L.r * 1.25 * pad) continue;
    const q = bigLakeQ(L, x, z);
    if (q < pad) return { L, q };
  }
  return null;
}
/** pondU-style wetness: 0 past the stone rim (q 1.25), ~0.4 on the water line, 1 by q 0.65 (swim water). */
export function bigLakeU(x: number, z: number) {
  const n = bigLakeNear(x, z, 1.25);
  if (!n) return 0;
  return Math.max(0, Math.min(1, (1.25 - n.q) / 0.6));
}
