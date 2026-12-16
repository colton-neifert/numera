/**
 * Run 477 MARKET_HILL (Kal, stage 3): the Market's 12 houses stand on a terraced horseshoe on a hillside round the
 * central square. PURE MATH (no three.js / React) so field.ts, the house list and node tests can load it.
 *
 * Local coordinates are metres from the Market centre (marketShape.MARKET). The square stays flat at MARKET_FLOOR.
 * The hill rises from the square's edge toward the back (north, +z), so the houses on the north side stand highest
 * and the two houses by the south lane lowest. Each house stands on its own level terrace facing the square, with a
 * rock wall on the terrace front and a wooden stair from the square up to its door. Every house has a different
 * size; roofs are set in market.tsx.
 */
import { MARKET_HILL_ON, marketHousePlacements } from "./townHouseList";
export { MARKET_HILL_ON };

const PLAZA = 17.4;
const FRONT_R = 21.0;
const SKIRT = 1.0;

export type MktHouse = { i: number; a: number; w: number; d: number; h: number; yaw: number; lx: number; lz: number; rise: number; ox: number; oz: number };

export const MKT_HOUSES: MktHouse[] = marketHousePlacements({ x: 0, z: 0 }).map((p) => {
  const ox = Math.sin(p.a), oz = Math.cos(p.a);
  const rise = 0.9 + 3.3 * (0.5 + 0.5 * oz);
  return { i: p.i, a: p.a, w: p.w, d: p.d, h: p.h, yaw: p.yaw, lx: p.lx, lz: p.lz, rise, ox, oz };
});

/** Local position of each Market house for the house list (world = MARKET + local). */
export function marketHillHouse(i: number) {
  return MKT_HOUSES[i]!;
}

function sm(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** House-local coordinates of a local point: u along the outward axis from the centre, v sideways. */
function uv(h: MktHouse, lx: number, lz: number) {
  return { u: lx * h.ox + lz * h.oz, v: lx * h.oz - lz * h.ox };
}

const STAIR_HALF = 1.05;
const TERR_HALF_EXTRA = 1.3;

/** Terrace height above the square floor for house i. */
export function mktRise(i: number) {
  return MKT_HOUSES[i]!.rise;
}

/**
 * Market ground height at local (lx, lz), given the flat floor. Terraces, stairs and the hillside behind.
 */
export function marketHillHeight(lx: number, lz: number, floor: number): number {
  if (!MARKET_HILL_ON) return floor;
  const r = Math.hypot(lx, lz);
  if (r < PLAZA - 0.6 || r > 46) return floor;
  // Hillside behind the terraces: rises outward and toward the north.
  const north = 0.5 + 0.5 * (lz / (r || 1));
  let out = floor + (0.6 + 4.2 * north) * sm(PLAZA + 0.2, 31, r) * (1 - sm(36, 46, r));
  for (const h of MKT_HOUSES) {
    const { u, v } = uv(h, lx, lz);
    const back = FRONT_R + 1.3 + h.d + 1.3;
    const half = h.w / 2 + TERR_HALF_EXTRA;
    const T = floor + h.rise;
    // Stair: from the square edge (radius PLAZA - 0.4) to the terrace front.
    if (Math.abs(v) <= STAIR_HALF + 0.35 && u >= PLAZA - 0.6 && u <= FRONT_R + 0.1) {
      const t = Math.max(0, Math.min(1, (u - (PLAZA - 0.4)) / (FRONT_R - (PLAZA - 0.4))));
      const sy = floor + (T - floor) * t;
      const k = 1 - sm(STAIR_HALF, STAIR_HALF + 0.35, Math.abs(v));
      out = out + (sy - out) * k;
      continue;
    }
    if (u < FRONT_R - SKIRT || u > back + SKIRT || Math.abs(v) > half + SKIRT) continue;
    const du = Math.max(0, FRONT_R - u, u - back);
    const dv = Math.max(0, Math.abs(v) - half);
    const dd = Math.hypot(du, dv);
    if (dd <= 0) return T;
    const k = 1 - sm(0, SKIRT, dd);
    out = out + (T - out) * k;
  }
  return out;
}

export type MktWall = { i: number; ax: number; az: number; bx: number; bz: number; nx: number; nz: number; kind: "front" | "side" };

/** Wall segments (local) along terrace fronts (stair gap open) and sides. */
export const MKT_WALLS: { i: number; kind: "front" | "side"; u0: number; u1: number; v0: number; v1: number }[] = (() => {
  const out: { i: number; kind: "front" | "side"; u0: number; u1: number; v0: number; v1: number }[] = [];
  for (const h of MKT_HOUSES) {
    const half = h.w / 2 + TERR_HALF_EXTRA;
    const back = FRONT_R + 1.3 + h.d + 1.3;
    out.push({ i: h.i, kind: "front", u0: FRONT_R - 0.05, u1: FRONT_R + SKIRT + 0.1, v0: -half - SKIRT, v1: -STAIR_HALF - 0.15 });
    out.push({ i: h.i, kind: "front", u0: FRONT_R - 0.05, u1: FRONT_R + SKIRT + 0.1, v0: STAIR_HALF + 0.15, v1: half + SKIRT });
    out.push({ i: h.i, kind: "side", u0: FRONT_R - 0.05, u1: back, v0: -half - SKIRT - 0.1, v1: -half - 0.05 });
    out.push({ i: h.i, kind: "side", u0: FRONT_R - 0.05, u1: back, v0: half + 0.05, v1: half + SKIRT + 0.1 });
  }
  return out;
})();

export const MKT_GEOM = { PLAZA, FRONT_R, SKIRT, STAIR_HALF, TERR_HALF_EXTRA };

/** Is a local point on a terrace top or its stair (walkable)? */
export function mktWalkable(lx: number, lz: number) {
  for (const h of MKT_HOUSES) {
    const { u, v } = uv(h, lx, lz);
    const back = FRONT_R + 1.3 + h.d + 1.3;
    const half = h.w / 2 + TERR_HALF_EXTRA;
    if (Math.abs(v) <= STAIR_HALF + 0.1 && u >= PLAZA - 0.6 && u <= FRONT_R + 0.1) return true;
    if (u >= FRONT_R - 0.05 && u <= back && Math.abs(v) <= half) return true;
  }
  return false;
}

/** Inside a wall segment? Push out sideways (toward the square for fronts). */
export function collideMarketHill(lx: number, lz: number, rad = 0.3): { x: number; z: number } | null {
  if (!MARKET_HILL_ON) return null;
  const r = Math.hypot(lx, lz);
  if (r < PLAZA - 1 || r > 40) return null;
  for (const w of MKT_WALLS) {
    const h = MKT_HOUSES[w.i]!;
    const { u, v } = uv(h, lx, lz);
    if (u <= w.u0 - rad || u >= w.u1 + rad || v <= w.v0 - rad || v >= w.v1 + rad) continue;
    let nu = u, nv = v;
    if (w.kind === "front") {
      // push to the nearer u side
      nu = u - (w.u0 - rad) < w.u1 + rad - u ? w.u0 - rad : w.u1 + rad;
    } else {
      nv = v - (w.v0 - rad) < w.v1 + rad - v ? w.v0 - rad : w.v1 + rad;
    }
    return { x: nu * h.ox + nv * h.oz, z: nu * h.oz - nv * h.ox };
  }
  return null;
}

/** Local <-> house uv helper for art. */
export function mktUV(i: number, lx: number, lz: number) {
  return uv(MKT_HOUSES[i]!, lx, lz);
}
export function mktLocal(i: number, u: number, v: number): [number, number] {
  const h = MKT_HOUSES[i]!;
  return [u * h.ox + v * h.oz, u * h.oz - v * h.ox];
}
