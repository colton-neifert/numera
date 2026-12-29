/**
 * NUM-163 WORLD-EDGE WATERFALLS (Kal Dec 28: "On the water bits, yes."):
 * The floating world's outer rim follows the coast's general shape, about 330-450 m beyond the outer coasts, and is
 * entirely water. Where the sea reaches the rim it pours off as a giant waterfall into darkness. Past the rim the hero
 * falls and is put back at his last safe spot with a half-heart bump. Rafts and the kite stop at the rim, and a wall
 * 30 ft (9.144 m) past the rim stops anything from flying or sailing off forever.
 * Pure rules (no three / DOM) so node tests can check the edge, the wall and the respawn.
 */
import { ISLAND_ON, SEA_Y, islandMacro } from "./island/islandShape";

export { SEA_Y };

/** Grid covering the whole world plus a margin. */
export const EDGE_GRID = { x0: -7000, z0: -5500, step: 40, nx: 351, nz: 326 } as const;
/** Morphological closing radius that bridges The Middle Sound so the rim only goes round the outside. */
export const EDGE_CLOSE_R = 800;
/** How far past the closed outer silhouette the rim sits. */
export const EDGE_RIM_OUT = 350;
/** 30 ft wall past the rim. */
export const EDGE_WALL_M = 9.144;
/** How far below the sea the fall counts as "gone" and respawns him. */
export const EDGE_FALL_DROP = 16;
/** Half a heart (one heart = 4 hp). */
export const EDGE_FALL_HP = 2;

type Grid = { sd: Float32Array; land: Uint8Array };
let grid: Grid | null = null;

function chamfer(mask: Uint8Array, target: number) {
  const { nx: NX, nz: NZ, step: S } = EDGE_GRID;
  const D = new Float32Array(NX * NZ).fill(1e9);
  for (let k = 0; k < NX * NZ; k++) if (mask[k] === target) D[k] = 0;
  const idx = (i: number, j: number) => j * NX + i;
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const k = idx(i, j);
      let v = D[k]!;
      if (i > 0) v = Math.min(v, D[idx(i - 1, j)]! + S);
      if (j > 0) v = Math.min(v, D[idx(i, j - 1)]! + S);
      if (i > 0 && j > 0) v = Math.min(v, D[idx(i - 1, j - 1)]! + S * 1.414);
      if (i < NX - 1 && j > 0) v = Math.min(v, D[idx(i + 1, j - 1)]! + S * 1.414);
      D[k] = v;
    }
  for (let j = NZ - 1; j >= 0; j--)
    for (let i = NX - 1; i >= 0; i--) {
      const k = idx(i, j);
      let v = D[k]!;
      if (i < NX - 1) v = Math.min(v, D[idx(i + 1, j)]! + S);
      if (j < NZ - 1) v = Math.min(v, D[idx(i, j + 1)]! + S);
      if (i < NX - 1 && j < NZ - 1) v = Math.min(v, D[idx(i + 1, j + 1)]! + S * 1.414);
      if (i > 0 && j < NZ - 1) v = Math.min(v, D[idx(i - 1, j + 1)]! + S * 1.414);
      D[k] = v;
    }
  return D;
}

function build(): Grid {
  const { x0, z0, step: S, nx: NX, nz: NZ } = EDGE_GRID;
  const land = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) land[j * NX + i] = islandMacro(x0 + i * S, z0 + j * S) > SEA_Y + 0.3 ? 1 : 0;
  const dl = chamfer(land, 1);
  const dil = new Uint8Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) dil[k] = dl[k]! <= EDGE_CLOSE_R ? 1 : 0;
  const dd = chamfer(dil, 0);
  const closed = new Uint8Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) closed[k] = dd[k]! > EDGE_CLOSE_R ? 1 : 0;
  const dc = chamfer(closed, 1);
  const outside = new Uint8Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) outside[k] = dc[k]! - EDGE_RIM_OUT > 0 ? 1 : 0;
  const din = chamfer(outside, 1);
  const sd = new Float32Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) sd[k] = outside[k] ? dc[k]! - EDGE_RIM_OUT : -din[k]!;
  return { sd, land };
}

function g(): Grid {
  if (!grid) grid = build();
  return grid;
}

/** Signed distance (m) to the world rim: negative inside the world, 0 on the rim, positive past it. */
export function edgeSD(x: number, z: number): number {
  if (!ISLAND_ON) return -1e6;
  const { x0, z0, step: S, nx: NX, nz: NZ } = EDGE_GRID;
  const sd = g().sd;
  const fx = Math.max(0, Math.min(NX - 1.001, (x - x0) / S));
  const fz = Math.max(0, Math.min(NZ - 1.001, (z - z0) / S));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const a = sd[j * NX + i]!;
  const b = sd[j * NX + i + 1]!;
  const c = sd[(j + 1) * NX + i]!;
  const d = sd[(j + 1) * NX + i + 1]!;
  let s = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  // Outside the baked grid the world is certainly past the rim.
  const ox = Math.max(x0 - x, x - (x0 + (NX - 1) * S), 0);
  const oz = Math.max(z0 - z, z - (z0 + (NZ - 1) * S), 0);
  if (ox > 0 || oz > 0) s += Math.hypot(ox, oz);
  return s;
}

/** True once (x, z) is past the waterfall rim. */
export function pastEdge(x: number, z: number, margin = 0) {
  return ISLAND_ON && edgeSD(x, z) > margin;
}

/** Unit direction pointing out of the world (down the rim's outward slope) at (x, z). */
export function edgeOutward(x: number, z: number) {
  const e = 12;
  const gx = edgeSD(x + e, z) - edgeSD(x - e, z);
  const gz = edgeSD(x, z + e) - edgeSD(x, z - e);
  const l = Math.hypot(gx, gz) || 1;
  return { x: gx / l, z: gz / l };
}

/** Pull (x, z) back to signed distance <= target (only if it is past it). */
export function pullInside(x: number, z: number, target: number): { x: number; z: number } | null {
  let s = edgeSD(x, z);
  if (s <= target) return null;
  let px = x;
  let pz = z;
  for (let n = 0; n < 6 && s > target; n++) {
    const o = edgeOutward(px, pz);
    const step = s - target + 0.05;
    px -= o.x * step;
    pz -= o.z * step;
    s = edgeSD(px, pz);
  }
  return { x: px, z: pz };
}

/**
 * Movement limits for the hero. Rafts and the kite may not cross the rim; everyone is stopped by the wall 30 ft past it.
 * Returns a replacement (x, z) or null.
 */
export function edgeMoveLimit(x: number, z: number, opts: { raft: boolean; kite: boolean }): { x: number; z: number } | null {
  if (!ISLAND_ON) return null;
  if (opts.raft || opts.kite) {
    const p = pullInside(x, z, -1.5);
    if (p) return p;
  }
  return pullInside(x, z, EDGE_WALL_M);
}

export type SafeSpotLike = { x: number; y: number; z: number; set: boolean };

/**
 * Falling off the edge: once he is past the rim and has dropped EDGE_FALL_DROP below the sea, put him back at the last
 * safe spot (or, if that is missing or itself past the rim, at the nearest spot just inside the rim).
 */
export function edgeFallRespawn(
  pos: { x: number; y: number; z: number },
  safe: SafeSpotLike,
  groundAt: (x: number, z: number) => number,
): { x: number; y: number; z: number; hpLoss: number } | null {
  if (!ISLAND_ON) return null;
  if (!(edgeSD(pos.x, pos.z) > 0)) return null;
  if (!(pos.y < SEA_Y - EDGE_FALL_DROP)) return null;
  let rx = safe.set && Number.isFinite(safe.x) ? safe.x : pos.x;
  let rz = safe.set && Number.isFinite(safe.z) ? safe.z : pos.z;
  if (edgeSD(rx, rz) > -6) {
    const p = pullInside(rx, rz, -12) ?? { x: rx, z: rz };
    rx = p.x;
    rz = p.z;
  }
  const gy = groundAt(rx, rz);
  const ry = Math.max(Number.isFinite(gy) ? gy : 0, safe.set && Number.isFinite(safe.y) && edgeSD(safe.x, safe.z) <= -6 ? safe.y : -1e9);
  return { x: rx, y: ry, z: rz, hpLoss: EDGE_FALL_HP };
}


/**
 * NUM-163: may this spot become the last safe spot used when falling off the world edge?
 * Only dry land, or standing on a raft, and never deep water past the old outer sea ring.
 */
export function edgeSafeSpotOk(x: number, z: number, groundY: number, o: { raft: boolean; onFoot: boolean }) {
  if (!ISLAND_ON) return true;
  if (edgeSD(x, z) > -1.5) return false;
  if (o.raft) return true;
  if (!o.onFoot) return false;
  // Dry land only: the ground under his feet is at or above the sea, never the seabed.
  return Number.isFinite(groundY) && groundY >= SEA_Y - 0.35;
}

/** 0..1 loudness of the rim waterfall at (x, z): loud at the lip, fading out ~260 m in. */
export function edgeFallLoudness(x: number, z: number) {
  if (!ISLAND_ON) return 0;
  const d = Math.abs(edgeSD(x, z));
  const t = Math.max(0, Math.min(1, 1 - (d - 20) / 240));
  return t * t * (3 - 2 * t);
}

/** Rim polyline(s) for the waterfall art: marching squares on the baked signed-distance grid. */
export function edgeRimSegments(): [number, number, number, number][] {
  const { x0, z0, step: S, nx: NX, nz: NZ } = EDGE_GRID;
  const sd = g().sd;
  const out: [number, number, number, number][] = [];
  const P = (i: number, j: number) => sd[j * NX + i]!;
  const lerp = (a: number, b: number) => (Math.abs(b - a) < 1e-9 ? 0.5 : (0 - a) / (b - a));
  for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const v = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      const pts: [number, number][] = [];
      const X = (ii: number) => x0 + ii * S;
      const Z = (jj: number) => z0 + jj * S;
      const cross = (a: number, b: number) => (a < 0) !== (b < 0);
      if (cross(v[0]!, v[1]!)) pts.push([X(i) + lerp(v[0]!, v[1]!) * S, Z(j)]);
      if (cross(v[1]!, v[2]!)) pts.push([X(i + 1), Z(j) + lerp(v[1]!, v[2]!) * S]);
      if (cross(v[2]!, v[3]!)) pts.push([X(i + 1) - lerp(v[2]!, v[3]!) * S, Z(j + 1)]);
      if (cross(v[3]!, v[0]!)) pts.push([X(i), Z(j + 1) - lerp(v[3]!, v[0]!) * S]);
      if (pts.length === 2) out.push([pts[0]![0], pts[0]![1], pts[1]![0], pts[1]![1]]);
      else if (pts.length === 4) {
        out.push([pts[0]![0], pts[0]![1], pts[1]![0], pts[1]![1]]);
        out.push([pts[2]![0], pts[2]![1], pts[3]![0], pts[3]![1]]);
      }
    }
  return out;
}

/** The baked signed-distance grid, for shaders (texture). */
export function edgeGridData() {
  return { ...EDGE_GRID, sd: g().sd };
}
