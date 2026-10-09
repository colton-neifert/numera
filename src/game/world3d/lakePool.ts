/** Blue Lake's entry-room pool: shape shared by the scenery (biome.tsx) and the hero (wading, boulder collision). */
export const LAKE = { x: -15, z: 17, rx: 10.5, rz: 6.4 };
export const lakeWob = (a: number) => 1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.cos(5 * a);
/** Local shoreline point at angle a, scaled by s and pushed d metres out past the waterline. */
export const lakeEdge = (a: number, s = 1, d = 0): [number, number] => {
  const w = lakeWob(a);
  return [(LAKE.rx * w * s + d) * Math.cos(a), (LAKE.rz * w * s + d) * Math.sin(a)];
};
/** 0 at the pool middle, 1 at the waterline (and above 1 outside). */
export function lakeU(x: number, z: number) {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dz = (z - LAKE.z) / LAKE.rz;
  return Math.hypot(dx, dz) / lakeWob(Math.atan2(dz, dx));
}
/** Big boulders half in the water (local to the pool centre): the solid ones. */
export const LAKE_BOULDERS = [1.25, 2.3, 3.55, 4.6].map((a, i) => {
  const [x, z] = lakeEdge(a, 0.97, 0);
  return { x, z, s: 0.55 + (i % 2) * 0.35, r: i * 1.7 };
});
/** Push a point out of the boulders (world space). Reeds stay soft. */
export function collideLakeRocks(nx: number, nz: number): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  for (const b of LAKE_BOULDERS) {
    const bx = LAKE.x + b.x;
    const bz = LAKE.z + b.z;
    const r = b.s * 1.15 + 0.32;
    const dx = x - bx;
    const dz = z - bz;
    const d = Math.hypot(dx, dz);
    if (d >= r) continue;
    const k = d || 0.001;
    x = bx + (dx / k) * r;
    z = bz + (dz / k) * r;
    hit = true;
  }
  return hit ? { x, z } : null;
}

/** Standing in the pool (not on the dock landing or the walkway out over it). */
export function lakeWadeAt(x: number, z: number) {
  if (lakeU(x, z) >= 0.96) return false;
  const dz = Math.abs(z - 16);
  if (x > -10.6 && x < 4.2 && dz < (x > -4.1 ? 1.15 : 0.78)) return false;
  return true;
}
