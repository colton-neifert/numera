/**
 * NUM-184: the three Hearth terrace cottages, rebuilt bigger (about 1.8x) with three different shapes, doors you can
 * enter and roofs you can stand on. Pure data and math (no three.js), shared by the drawing (terraceCottages.tsx),
 * the collision boxes (terraceWalls.ts), the enterable-house list (house.tsx) and the tests.
 *
 * Local space of a cottage: +z is the door side, +x is to the right when you face the door. yaw turns it into the world
 * (0: door faces +z, PI: door faces -z).
 */

export type CottageShape = "porch" | "ell" | "storey";

export type TerraceCottage = {
  id: string;
  name: string;
  shape: CottageShape;
  x: number;
  z: number;
  yaw: number;
  /** Main block: width (x), depth (z), wall top and roof rise above the wall top. */
  w: number;
  d: number;
  wallTop: number;
  rise: number;
  /** Side wing (L shape), in local coordinates. */
  wing?: { x: number; z: number; w: number; d: number; wallTop: number; rise: number };
  /** Front porch depth (porch shape). */
  porch?: number;
  chimney: { x: number; z: number };
};

export const COTTAGE_DOOR = { w: 1.2, h: 2.2 };
export const EAVE = 0.5;
export const PORCH_DEPTH = 1.9;

export const TERRACE_COTTAGE_LIST: TerraceCottage[] = [
  // A: porch cottage, door faces +z, middle terrace (+2.2 m).
  { id: "hearth-a", name: "Porch cottage", shape: "porch", x: -68.6, z: -111.6, yaw: 0, w: 6.0, d: 4.9, wallTop: 3.5, rise: 1.9, porch: PORCH_DEPTH, chimney: { x: 1.7, z: -0.7 } },
  // B: L-shaped cottage with a side wing on its east side, door faces +z, middle terrace.
  { id: "hearth-b", name: "L-shaped cottage", shape: "ell", x: -60.1, z: -112.3, yaw: 0, w: 5.4, d: 4.9, wallTop: 3.4, rise: 1.8, wing: { x: 3.95, z: 0.75, w: 2.7, d: 3.4, wallTop: 2.9, rise: 1.25 }, chimney: { x: -1.5, z: -0.7 } },
  // C: tall two-storey cottage, turned around so its door faces -z, top terrace (+4.0 m).
  { id: "hearth-c", name: "Two-storey cottage", shape: "storey", x: -66.0, z: -86.4, yaw: Math.PI, w: 5.9, d: 4.9, wallTop: 5.7, rise: 1.9, chimney: { x: 1.8, z: -0.6 } },
];

export function terraceCottageById(id: string | null | undefined) {
  return id ? TERRACE_COTTAGE_LIST.find((c) => c.id === id) : undefined;
}

/** Local (lx, lz) -> world. */
export function cottageToWorld(c: { x: number; z: number; yaw: number }, lx: number, lz: number) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  return { x: c.x + lx * cs + lz * sn, z: c.z - lx * sn + lz * cs };
}
/** World -> local. */
export function cottageToLocal(c: { x: number; z: number; yaw: number }, x: number, z: number) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const dx = x - c.x, dz = z - c.z;
  return { x: dx * cs - dz * sn, z: dx * sn + dz * cs };
}

/** The terrace lift a cottage stands on. */
export function cottageLift(c: { z: number }) {
  // Middle terrace (+2.2) holds A and B; the top terrace (+4.0) holds C. Same numbers as terraceLift.
  return c.z < -96 ? 2.2 : 4.0;
}

/** Height of the main roof surface above the terrace at local (lx, lz), including a little tile thickness. */
function mainRoofY(c: TerraceCottage, lx: number, lz: number) {
  const half = c.d / 2 + EAVE;
  const u = Math.min(1, Math.abs(lz) / half);
  return c.wallTop + c.rise * (1 - u) + 0.12;
}
/** Wing roof: ridge runs along z (out from the main wall), slopes fall to +-x. */
function wingRoofY(wg: NonNullable<TerraceCottage["wing"]>, lx: number) {
  const half = wg.w / 2 + 0.35;
  const u = Math.min(1, Math.abs(lx - wg.x) / half);
  return wg.wallTop + wg.rise * (1 - u) + 0.12;
}

function inMainRoof(c: TerraceCottage, lx: number, lz: number, inset: number) {
  return Math.abs(lx) < c.w / 2 + EAVE - inset && Math.abs(lz) < c.d / 2 + EAVE - inset;
}
function inWingRoof(wg: NonNullable<TerraceCottage["wing"]>, lx: number, lz: number, inset: number) {
  return Math.abs(lx - wg.x) < wg.w / 2 + 0.35 - inset && Math.abs(lz - wg.z) < wg.d / 2 + EAVE - inset;
}

/** World Y of the standable roof at (x, z), or 0 if not over one of these roofs. ground = terrain height at the cottage. */
export function terraceCottageRoofAt(x: number, z: number, groundAt: (x: number, z: number) => number) {
  let best = 0;
  for (const c of TERRACE_COTTAGE_LIST) {
    const l = cottageToLocal(c, x, z);
    let top = -Infinity;
    if (inMainRoof(c, l.x, l.z, 0.05)) top = Math.max(top, mainRoofY(c, l.x, l.z));
    if (c.wing && inWingRoof(c.wing, l.x, l.z, 0.05)) top = Math.max(top, wingRoofY(c.wing, l.x));
    if (top === -Infinity) continue;
    best = Math.max(best, groundAt(c.x, c.z) + cottageLift(c) + top);
  }
  return best;
}

/** Where a climber is put when he pulls over the wall: inside the roof edge, on the tiles. */
export function terraceCottageRoofTop(c: TerraceCottage) {
  return cottageLift(c) + c.wallTop + 0.35;
}

/** Solid wall boxes (world, axis aligned; all three cottages are turned by 0 or PI). */
export function terraceCottageBoxes() {
  const out: { x: number; z: number; hx: number; hz: number }[] = [];
  for (const c of TERRACE_COTTAGE_LIST) {
    const p = cottageToWorld(c, 0, 0);
    out.push({ x: p.x, z: p.z, hx: c.w / 2 + 0.1, hz: c.d / 2 + 0.1 });
    if (c.wing) {
      const q = cottageToWorld(c, c.wing.x, c.wing.z);
      out.push({ x: q.x, z: q.z, hx: c.wing.w / 2 + 0.1, hz: c.wing.d / 2 + 0.1 });
    }
  }
  return out;
}

/** Footprint outline in local coords for spacing checks: [minX, maxX, minZ, maxZ] including porch and eaves. */
export function cottageExtent(c: TerraceCottage) {
  let minX = -c.w / 2 - EAVE, maxX = c.w / 2 + EAVE;
  let minZ = -c.d / 2 - EAVE, maxZ = c.d / 2 + EAVE;
  if (c.wing) {
    maxX = Math.max(maxX, c.wing.x + c.wing.w / 2 + 0.35);
    minZ = Math.min(minZ, c.wing.z - c.wing.d / 2 - EAVE);
    maxZ = Math.max(maxZ, c.wing.z + c.wing.d / 2 + EAVE);
  }
  if (c.porch) maxZ = Math.max(maxZ, c.d / 2 + c.porch + 0.2);
  const corners = [cottageToWorld(c, minX, minZ), cottageToWorld(c, maxX, minZ), cottageToWorld(c, minX, maxZ), cottageToWorld(c, maxX, maxZ)];
  return {
    minX: Math.min(...corners.map((p) => p.x)),
    maxX: Math.max(...corners.map((p) => p.x)),
    minZ: Math.min(...corners.map((p) => p.z)),
    maxZ: Math.max(...corners.map((p) => p.z)),
  };
}
