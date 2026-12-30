import {
  castleFieldD, CASTLE_FIELD, heightAt, wildBumpAt, wildRock, standingInWater, inIslandSea,
  PATH_RUNS, housePads, STREAM_BRIDGE, WOW_BRIDGE, KEEP_Z, VZ, MOAT_IN, MOAT_OUT,
  PAINT_DOOR, DOOR_FIELD, treeSolids, STONE_RING, type SolidTree,
} from "./field";
import { inTown, TOWN_PATHS, TOWN_HOUSES, doorSpot, sideDir } from "./newTownRules";
import { ISLAND_ON, ROCK_WAYSTONE_SPOTS, lavaAt } from "./island/islandShape";
import { WAYSTONES, arriveAt } from "./island/waystoneRules";
import { stepGroundAt } from "./stepGround";
import { ISLE_SLED_PATH, ISLE_SLED_PATH_HALF } from "./sledShape";
import { ISLE_DEEP_PATH, ISLE_DEEP_PATH_HALF } from "./deepShape";
import { ISLE_WAY_PATH, ISLE_WAY_PATH_HALF, WAY_STONE } from "./waystoneShape";
import { ISLE_OLDROOT_PATH, ISLE_OLDROOT_PATH_HALF, ISLE_MOUTH } from "./oldrootShape";
import { OAK_FOOTPATHS, OAK_FOOTPATH_HALF, oakScatterClearsTree } from "./oakScatterPaths";
import { OAK_SCATTER, scatterDoor } from "./oakScatterLayout";
import { OAK_TERRACES } from "./oakHill";
import { siteCottageLayout, doorPos } from "./townHouseList";
import { HILL_ORIGINS, HILL_KINDS } from "./siteHill";
import { KEEP_BRIDGE, keepBrookZ } from "./keepBrook";
import { onBasaltBridge, BASALT_BRIDGES, volcanoTrails } from "./island/volcanoPolishRules";
import { onDashPlank } from "./dashRules";
import { onDeck, N_WALL, S_WALL, RIVER_Z, NOTCH_X } from "./canyonData";
import { GORGE_SLAB } from "./canyonRiver";

export type V3 = [number, number, number];
export type Q4 = [number, number, number, number];

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function norm(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Deterministic integer hash, stable across loads and at negative coordinates. */
export function rockHash(i: number, j: number, k: number) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

type Cut = [number, number, number, number];
export type ChippedStone = {
  /** Non-indexed triangles: unit height, bottom at y = 0, top at y = 1. */
  positions: number[];
  normals: number[];
  vertices: V3[];
  hx: number;
  hz: number;
  cuts: number;
  top: V3[];
};

function sortRing(pts: V3[], n: V3): V3[] {
  const c: V3 = [0, 0, 0];
  for (const p of pts) for (let k = 0; k < 3; k++) c[k]! += p[k]! / pts.length;
  const u = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const v = cross(n, u);
  return pts.slice().sort((a, b) => {
    const da = sub(a, c), db = sub(b, c);
    return Math.atan2(dot(da, v), dot(da, u)) - Math.atan2(dot(db, v), dot(db, u));
  });
}

function hull(points: V3[]): V3[][] {
  const faces: V3[][] = [];
  const seen: { n: V3; d: number }[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      for (let k = j + 1; k < points.length; k++) {
        const a = points[i]!, b = points[j]!, c = points[k]!;
        const raw = cross(sub(b, a), sub(c, a));
        if (Math.hypot(...raw) < 1e-8) continue;
        let n = norm(raw);
        let d = dot(n, a);
        let pos = false, neg = false;
        for (const p of points) {
          const s = dot(n, p) - d;
          if (s > 1e-6) pos = true;
          if (s < -1e-6) neg = true;
        }
        if (pos && neg) continue;
        if (pos) {
          n = [-n[0], -n[1], -n[2]];
          d = -d;
        }
        if (seen.some((s) => dot(s.n, n) > 0.99999 && Math.abs(s.d - d) < 1e-5)) continue;
        seen.push({ n, d });
        faces.push(sortRing(points.filter((p) => Math.abs(dot(n, p) - d) < 1e-5), n));
      }
  return faces;
}

function cutFaces(faces: V3[][], cut: Cut): V3[][] {
  const n = norm([cut[0], cut[1], cut[2]]);
  const d = cut[3];
  const out: V3[][] = [];
  const cap: V3[] = [];
  const addCap = (p: V3) => {
    if (!cap.some((q) => Math.hypot(...sub(p, q)) < 1e-6)) cap.push(p);
  };
  for (const f of faces) {
    const poly: V3[] = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i]!, b = f[(i + 1) % f.length]!;
      const da = dot(n, a) - d, db = dot(n, b) - d;
      if (da <= 1e-8) {
        poly.push(a);
        if (da >= -1e-8) addCap(a);
      }
      if ((da < -1e-8 && db > 1e-8) || (da > 1e-8 && db < -1e-8)) {
        const t = da / (da - db);
        const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        poly.push(p);
        addCap(p);
      }
    }
    if (poly.length >= 3) out.push(poly);
  }
  if (cap.length >= 3) out.push(sortRing(cap, n));
  return out;
}

function chipped(base: "box" | "ico", scale: V3, cuts: Cut[], lean: [number, number]): ChippedStone {
  let pts: V3[] = [];
  if (base === "box") {
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push([x, y, z]);
  } else {
    const t = (1 + Math.sqrt(5)) / 2;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      pts.push([0, a, b * t], [a, b * t, 0], [b * t, 0, a]);
    }
    // Chunky irregular icosahedrons: retain varied facets while keeping the base broad.
    pts = pts.map((p): V3 => {
      const [x, y, z] = norm(p);
      const h = Math.hypot(x, z);
      if (h < 1e-6) return [0, y, 0];
      const wide = Math.pow(Math.max(0, 1 - y * y * y * y), 0.32);
      return [(x / h) * wide, y, (z / h) * wide];
    });
  }
  let faces = hull(pts);
  for (const c of cuts) faces = cutFaces(faces, c);
  // A broad, level base keeps the underside hidden inside the ground.
  faces = cutFaces(faces, [0, -1, 0, base === "box" ? 0.8 : 0.48]);

  const all = faces.flat();
  const minY = Math.min(...all.map((p) => p[1]));
  const maxY = Math.max(...all.map((p) => p[1]));
  const shaped = faces.map((f) =>
    f.map((p): V3 => {
      const y = (p[1] - minY) / (maxY - minY);
      return [p[0] * scale[0] + lean[0] * y, y, p[2] * scale[2] + lean[1] * y];
    }),
  );
  // Centre on the lower part of the stone, where it meets the ground.
  const vertices: V3[] = [];
  for (const p of shaped.flat()) if (!vertices.some((q) => Math.hypot(...sub(p, q)) < 1e-6)) vertices.push(p);
  const xs = vertices.map((p) => p[0]), zs = vertices.map((p) => p[2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const positions: number[] = [], normals: number[] = [];
  for (const f of shaped) {
    for (let i = 1; i < f.length - 1; i++) {
      const a = f[0]!, b = f[i]!, c = f[i + 1]!;
      const raw = cross(sub(b, a), sub(c, a));
      if (Math.hypot(...raw) < 1e-9) continue;
      const n = norm(raw);
      for (const p of [a, b, c]) {
        positions.push(p[0] - cx, p[1], p[2] - cz);
        normals.push(...n);
      }
    }
  }
  const vs = vertices.map((p): V3 => [p[0] - cx, p[1], p[2] - cz]);
  // The highest nearly horizontal face receives an inset snow cap.
  let top: V3[] = [];
  let bestUp = 0.9;
  for (const f of shaped) {
    if (f.length < 3) continue;
    for (let k = 2; k < f.length; k++) {
      const raw = cross(sub(f[1]!, f[0]!), sub(f[k]!, f[0]!));
      if (Math.hypot(...raw) < 1e-9) continue;
      const n = norm(raw);
      if (n[1] > bestUp) {
        bestUp = n[1];
        top = f.map((q): V3 => [q[0] - cx, q[1], q[2] - cz]);
      }
      break;
    }
  }
  return {
    positions,
    normals,
    vertices: vs,
    hx: (Math.max(...xs) - Math.min(...xs)) / 2,
    hz: (Math.max(...zs) - Math.min(...zs)) / 2,
    cuts: cuts.length,
    top,
  };
}

/** Four angular stones. Each leans toward its local +x, so middle stones can rest against the big one. */
export const CHIPPED_STONES: ChippedStone[] = [
  // Long block with a broken flat top and chipped sides.
  chipped("box", [0.74, 1, 0.49], [
    [0.01, 1, -0.01, 0.64],
    [1, 0.15, 1, 1.18],
    [-1, 0.10, 1, 1.14],
    [1, -0.10, -1, 1.22],
    [-1, 0.15, -1, 1.16],
    [0.10, 0.72, 1, 1.25],
    [-0.25, 0.70, -1, 1.27],
    [-1, 0.65, 0.1, 1.30],
  ], [0.05, 0.02]),
  // One sheer side, with the other sides broken into several facets.
  chipped("ico", [0.66, 1, 0.60], [
    [1, 0, 0.08, 0.70],
    [0.01, 1, 0.01, 0.57],
    [-1, 0.08, 0.45, 0.82],
    [-0.15, 0.10, -1, 0.84],
    [0.25, 0.48, 1, 0.86],
    [-0.65, 0.55, -0.65, 0.88],
    [-0.55, 0.50, 0.85, 0.91],
  ], [0.06, -0.02]),
  // Tall split block, faceted on every side.
  chipped("box", [0.58, 1, 0.52], [
    [-0.01, 1, 0.015, 0.62],
    [1, 0.05, 0.8, 1.12],
    [-0.8, 0.12, 1, 1.10],
    [0.75, 0.0, -1, 1.15],
    [-1, 0.08, -0.7, 1.13],
    [0.05, 0.65, 1, 1.17],
    [1, 0.60, -0.15, 1.22],
    [-0.6, 0.75, -0.55, 1.28],
  ], [0.08, 0.01]),
  // Wide chipped slab.
  chipped("ico", [0.75, 1, 0.57], [
    [0, 1, 0.01, 0.48],
    [-1, 0, 0.12, 0.76],
    [1, 0.12, 0.55, 0.85],
    [0.65, 0.08, -0.72, 0.82],
    [0.05, 0.55, 1, 0.87],
    [-0.20, 0.50, -1, 0.86],
    [1, 0.35, -0.05, 0.87],
    [-0.70, 0.40, 0.70, 0.88],
  ], [0.04, -0.03]),
];

export const WILD_ROCK_CELL = 22;
export const WILD_ROCK_RADIUS = 100;
export const WILD_ROCK_SOLID_HEIGHT = 0.7;

type Seg = { ax: number; az: number; bx: number; bz: number; half: number };
type Kind = "path" | "station" | "door" | "bridge" | "water";
export type WildRockBlock = Kind | "wild" | null;

const BUCKET = 32;
type Index = Map<string, Seg[]>;
function addSeg(index: Index, ax: number, az: number, bx: number, bz: number, half: number) {
  const s = { ax, az, bx, bz, half };
  // Long highways only need buckets near the segment; split them so diagonal roads stay cheap.
  const len = Math.hypot(bx - ax, bz - az);
  const pieces = Math.max(1, Math.ceil(len / BUCKET));
  for (let p = 0; p < pieces; p++) {
    const t0 = p / pieces, t1 = (p + 1) / pieces;
    const q = { ax: ax + (bx - ax) * t0, az: az + (bz - az) * t0, bx: ax + (bx - ax) * t1, bz: az + (bz - az) * t1, half: s.half };
    // Query radius is added by expanding the query, not the stored segment.
    for (let i = Math.floor((Math.min(q.ax, q.bx) - half) / BUCKET); i <= Math.floor((Math.max(q.ax, q.bx) + half) / BUCKET); i++)
      for (let j = Math.floor((Math.min(q.az, q.bz) - half) / BUCKET); j <= Math.floor((Math.max(q.az, q.bz) + half) / BUCKET); j++) {
        const k = i + "," + j;
        const list = index.get(k);
        if (list) list.push(q);
        else index.set(k, [q]);
      }
  }
}

export function segmentDistance(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const l = dx * dx + dz * dz;
  const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function indexed(index: Index, x: number, z: number, r: number) {
  for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i++)
    for (let j = Math.floor((z - r) / BUCKET); j <= Math.floor((z + r) / BUCKET); j++) {
      const list = index.get(i + "," + j);
      if (list) for (const s of list) if (segmentDistance(x, z, s.ax, s.az, s.bx, s.bz) <= s.half + r) return true;
    }
  return false;
}

let features: Record<"path" | "station" | "door", Index> | null = null;
function featureIndex() {
  if (features) return features;
  const path: Index = new Map(), station: Index = new Map(), door: Index = new Map();
  const line = (pts: readonly (readonly [number, number])[], half: number) => {
    for (let i = 1; i < pts.length; i++) addSeg(path, pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1], half);
  };
  for (const p of PATH_RUNS) line(p.pts, p.half);
  for (const p of OAK_FOOTPATHS) line(p.pts, OAK_FOOTPATH_HALF + 0.15);
  for (const p of TOWN_PATHS) line(p.pts, p.half);
  if (ISLAND_ON) {
    line(ISLE_SLED_PATH, ISLE_SLED_PATH_HALF);
    line(ISLE_DEEP_PATH, ISLE_DEEP_PATH_HALF);
    line(ISLE_WAY_PATH, ISLE_WAY_PATH_HALF);
    line(ISLE_OLDROOT_PATH, ISLE_OLDROOT_PATH_HALF);
    line([[-197.6, -96.8], [-212.3, -103.2], [-237.8, -114.8]], 2.6);
    for (const t of volcanoTrails()) line(t.map((p) => [p.x, p.z] as [number, number]), 1.5);
  }
  const road: [number, number][] = [];
  for (let z = VZ + 10; z < KEEP_Z - 8; z += 2) road.push([-Math.sin(z * 0.045) * 1.6, z]);
  road.push([-Math.sin((KEEP_Z - 8) * 0.045) * 1.6, KEEP_Z - 8]);
  line(road, 3.2);

  const point = (idx: Index, x: number, z: number, r: number) => addSeg(idx, x, z, x, z, r);
  for (const w of WAYSTONES) {
    point(station, w.x, w.z, 5.5);
    const a = arriveAt(w);
    addSeg(station, w.x, w.z, a.x, a.z, 2.5);
  }
  for (const [x, z] of ROCK_WAYSTONE_SPOTS) point(station, x, z, 5.5);
  point(station, WAY_STONE.x, WAY_STONE.z, 5);
  point(station, STONE_RING.x, STONE_RING.z, 5);

  const entrance = (x: number, z: number, fx: number, fz: number) => addSeg(door, x, z, x + fx * 3.2, z + fz * 3.2, 1.5);
  for (const h of OAK_SCATTER) {
    const d = scatterDoor(h);
    entrance(d.x, d.z, Math.sin(h.yaw), Math.cos(h.yaw));
  }
  for (const h of OAK_TERRACES) {
    const d = doorPos({ x: h.x, z: h.z, d: h.d });
    entrance(d.x, d.z, 0, 1);
  }
  for (const h of TOWN_HOUSES) {
    const d = doorSpot(h), f = sideDir(h.door);
    entrance(d.x, d.z, f.x, f.z);
  }
  for (const kind of HILL_KINDS) {
    for (const h of siteCottageLayout({ kind, ...HILL_ORIGINS[kind] })) {
      const d = doorPos(h);
      entrance(d.x, d.z, 0, 1);
    }
  }
  for (const p of housePads()) {
    // The pads already include a margin around each house; keep both likely door sides clear.
    entrance(p.x, p.z + p.hz - 1.6, 0, 1);
  }
  point(door, PAINT_DOOR.x, PAINT_DOOR.z, 3);
  point(door, DOOR_FIELD.x, DOOR_FIELD.z, 3);
  point(door, ISLE_MOUTH.x, ISLE_MOUTH.z, 4);

  features = { path, station, door };
  return features;
}

function bridgePoint(x: number, z: number) {
  const B = STREAM_BRIDGE;
  if (x > B.x0 - 2.5 && x < B.x1 + 2.5 && Math.abs(z - B.z) < B.half + 0.8) return true;
  const kz = keepBrookZ(KEEP_BRIDGE.x);
  if (Math.abs(x - KEEP_BRIDGE.x) < KEEP_BRIDGE.half + 0.8 && Math.abs(z - kz) < KEEP_BRIDGE.span + 2.5) return true;
  if (Math.hypot(x - WOW_BRIDGE.x, z - WOW_BRIDGE.z) < 5) return true;
  if (Math.abs(x) < 4.8 && z < KEEP_Z - MOAT_IN + 3 && z > KEEP_Z - MOAT_OUT - 3) return true;
  if (onDeck(x, z) || (Math.abs(x) < 4.2 && z < N_WALL + 22 && z > S_WALL - 22)) return true;
  if (Math.abs(x - NOTCH_X) < 2 && Math.abs(z - RIVER_Z) < 6) return true;
  if (Math.abs(x - GORGE_SLAB.x) < GORGE_SLAB.hx + 0.6 && Math.abs(z - RIVER_Z) < GORGE_SLAB.hz + 1.5) return true;
  if (onDashPlank(x, z)) return true;
  if (ISLAND_ON) {
    if (onBasaltBridge(x, z, 1.5)) return true;
    for (const b of BASALT_BRIDGES) {
      const dx = x - b.x, dz = z - b.z;
      const u = dx * b.nx + dz * b.nz, v = -dx * b.nz + dz * b.nx;
      if (Math.abs(v) < b.halfW + 0.8 && u > b.lo - b.ramp - 4 && u < b.hi + b.ramp + 4) return true;
    }
  }
  return false;
}

function wet(x: number, z: number) {
  return heightAt(x, z) < 0.6 || standingInWater(x, z) || (ISLAND_ON && (inIslandSea(x, z) || lavaAt(x, z) != null));
}

/** Why a rock footprint cannot go here, or null when the whole footprint is open wild land. */
export function wildRockBlock(x: number, z: number, r = 0): WildRockBlock {
  const f = featureIndex();
  const clear = r + 0.25;
  if (indexed(f.path, x, z, clear)) return "path";
  if (indexed(f.station, x, z, clear)) return "station";
  if (indexed(f.door, x, z, clear)) return "door";

  const samples: [number, number][] = [[x, z]];
  if (r > 0) {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      samples.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    }
  }
  for (const [sx, sz] of samples) {
    if (wildBumpAt(sx, sz) < 0.6) return "wild";
    if (castleFieldD(sx, sz) < CASTLE_FIELD.r + 8) return "wild";
    if (inTown(sx, sz, 6)) return "wild";
    if (bridgePoint(sx, sz)) return "bridge";
    if (wet(sx, sz)) return "water";
  }
  if (oakScatterClearsTree(x, z, clear)) return "door";
  for (const p of housePads()) {
    const dx = Math.max(0, Math.abs(x - p.x) - p.hx);
    const dz = Math.max(0, Math.abs(z - p.z) - p.hz);
    if (Math.hypot(dx, dz) < clear) return "door";
  }
  return null;
}

export type RockGround = "snow" | "sand" | "other";
export function wildRockGround(x: number, z: number): RockGround {
  const g = stepGroundAt(x, z, "meadow");
  return g === "snow" ? "snow" : g === "sand" ? "sand" : "other";
}

export type RockRole = "big" | "middle" | "small";
export type WildRock = {
  x: number; y: number; z: number;
  /** Full height along the rock's own axis. */
  height: number;
  sx: number; sy: number; sz: number;
  quaternion: Q4;
  yaw: number;
  shape: number;
  role: RockRole;
  ground: RockGround;
  tint: number;
  burial: number;
  radius: number;
  group: string;
};
export type WildDrift = { x: number; y: number; z: number; sx: number; sy: number; sz: number; quaternion: Q4; radius: number };
export type WildRockGroup = { id: string; x: number; z: number; rocks: WildRock[]; drift: WildDrift | null };

function qMul(a: Q4, b: Q4): Q4 {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** Yaw, then tilt to the terrain normal. */
export function slopeQuaternion(x: number, z: number, yaw: number, e = 1): Q4 {
  const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
  const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const n = norm([-dx, 1, -dz]);
  const tilt: Q4 = [n[2], 0, -n[0], 1 + n[1]];
  const l = Math.hypot(...tilt);
  const t = tilt.map((v) => v / l) as Q4;
  return qMul(t, [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]);
}

export function rotateRock(q: Q4, p: V3): V3 {
  const u: V3 = [q[0], q[1], q[2]];
  const c = cross(u, p);
  const c2 = cross(u, c);
  return [
    p[0] + 2 * (q[3] * c[0] + c2[0]),
    p[1] + 2 * (q[3] * c[1] + c2[1]),
    p[2] + 2 * (q[3] * c[2] + c2[2]),
  ];
}

export function rockPoint(r: WildRock, p: V3): V3 {
  const v = rotateRock(r.quaternion, [p[0] * r.sx, p[1] * r.sy, p[2] * r.sz]);
  return [r.x + v[0], r.y + v[1], r.z + v[2]];
}

function support(shape: number, yaw: number, sx: number, sz: number, dx: number, dz: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let best = 0;
  for (const p of CHIPPED_STONES[shape]!.vertices) {
    const lx = p[0] * sx, lz = p[2] * sz;
    best = Math.max(best, (c * lx + s * lz) * dx + (-s * lx + c * lz) * dz);
  }
  return best;
}

function makeRock(
  id: string, x: number, z: number, height: number, shape: number, yaw: number,
  role: RockRole, stretch: number, burialSeed: number, tint: number,
): WildRock | null {
  const g = CHIPPED_STONES[shape]!;
  const sx = height * stretch, sy = height, sz = height;
  const quaternion = slopeQuaternion(x, z, yaw, Math.max(0.6, height * 0.6));
  let radius = 0;
  for (const p of g.vertices) {
    const v = rotateRock(quaternion, [p[0] * sx, p[1] * sy, p[2] * sz]);
    radius = Math.max(radius, Math.hypot(v[0], v[2]));
  }
  if (wildRockBlock(x, z, radius)) return null;
  const groundY = heightAt(x, z);
  const up = rotateRock(quaternion, [0, 1, 0]);
  if (up[1] < 0.72) return null;
  const surface = stepGroundAt(x, z, "meadow");
  if (surface === "water") return null;
  const burial = 0.32 + burialSeed * 0.055;
  const r: WildRock = {
    x, y: groundY - height * burial * up[1], z, height, sx, sy, sz, quaternion, yaw,
    shape, role, ground: surface === "snow" ? "snow" : surface === "sand" ? "sand" : "other",
    tint, burial, radius, group: id,
  };

  // Keep every part of the base underground where the terrain curves.
  let drop = 0;
  const lift = Math.min(0.06, height * 0.12);
  const check = (p: V3) => {
    const w = rockPoint(r, p);
    drop = Math.max(drop, w[1] - heightAt(w[0], w[2]) + lift);
  };
  for (const p of g.vertices) if (p[1] <= 0.08) check(p);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    check([Math.cos(a) * g.hx * 0.65, 0, Math.sin(a) * g.hz * 0.65]);
  }
  if (drop > 0) {
    const extra = drop / up[1];
    if (burial + extra / height > 0.4) return null;
    r.x -= up[0] * extra;
    r.y -= up[1] * extra;
    r.z -= up[2] * extra;
    if (wildRockBlock(r.x, r.z, radius)) return null;
  }
  const actual = (heightAt(r.x, r.z) - r.y) / (height * up[1]);
  if (actual < 0.25 || actual > 0.4) return null;
  r.burial = actual;
  return r;
}

const cache = new Map<string, WildRockGroup | null>();

function buildCell(i: number, j: number): WildRockGroup | null {
  const h = (k: number) => rockHash(i, j, k);
  if (!ISLAND_ON || h(0) >= 0.70) return null;
  const id = i + "," + j;
  const C = WILD_ROCK_CELL;

  for (let attempt = 0; attempt < 4; attempt++) {
    const k = 100 + attempt * 17;
    const px = (i + 0.22 + h(1 + k) * 0.56) * C;
    const pz = (j + 0.22 + h(2 + k) * 0.56) * C;
    if (wildBumpAt(px, pz) < 0.6) continue;
    const sl = Math.hypot(heightAt(px + 1.5, pz) - heightAt(px - 1.5, pz), heightAt(px, pz + 1.5) - heightAt(px, pz - 1.5)) / 3;
    const rocky = Math.min(1, wildRock(px, pz, sl));
    if (h(0) >= 0.54 + 0.16 * rocky) return null;

    const shape = Math.floor(h(3) * 4);
    const height = 1.2 + h(4);
    const yaw = h(5) * Math.PI * 2;
    const big = makeRock(id, px, pz, height, shape, yaw, "big", 0.9 + h(6) * 0.2, h(7), h(8));
    if (!big) continue;
    const rocks: WildRock[] = [big];

    const side = h(9) * Math.PI * 2;
    const mids = h(10) < 0.5 ? 1 : 2;
    for (let m = 0; m < mids; m++) {
      let placed: WildRock | null = null;
      const base = side + (m === 0 ? 1.65 : -1.55) + (h(11 + m) - 0.5) * 0.5;
      for (let t = 0; t < 3 && !placed; t++) {
        const a = base + (t === 0 ? 0 : t === 1 ? 0.45 : -0.45);
        const ms = (shape + 1 + m + Math.floor(h(13 + m) * 2)) % 4;
        const mh = Math.min(1.15, Math.max(0.72, height * (0.48 + h(15 + m) * 0.12)));
        // Every shape leans toward local +x, here turned toward the big stone.
        const my = -(a + Math.PI);
        const dx = Math.cos(a), dz = Math.sin(a);
        const dist = support(big.shape, big.yaw, big.sx, big.sz, dx, dz)
          + support(ms, my, mh, mh, -dx, -dz) * 0.78;
        const overlap = Math.min(0.28, mh * 0.25);
        placed = makeRock(id, big.x + dx * (dist - overlap), big.z + dz * (dist - overlap), mh, ms, my, "middle", 1, h(17 + m), h(19 + m));
      }
      if (placed) rocks.push(placed);
    }

    const smallCount = 2 + Math.floor(h(21) * 3);
    for (let s = 0; s < smallCount; s++) {
      let placed: WildRock | null = null;
      for (let t = 0; t < 4 && !placed; t++) {
        const spread = (s / (smallCount - 1)) * 2 - 1;
        const a = side + spread * 0.72 + (h(22 + s) - 0.5) * 0.2 + (t === 0 ? 0 : (t - 2) * 0.18);
        const ss = Math.floor(h(27 + s) * 4);
        const sh = 0.22 + h(32 + s) * 0.3;
        const syaw = -(a + Math.PI + (h(37 + s) - 0.5));
        const dx = Math.cos(a), dz = Math.sin(a);
        const edge = support(big.shape, big.yaw, big.sx, big.sz, dx, dz);
        const g = CHIPPED_STONES[ss]!;
        const inner = edge + Math.max(g.hx, g.hz) * sh * 0.8 + 0.08;
        const dist = Math.min(2.95, inner + h(42 + s) * Math.max(0, 2.9 - inner) * 0.8 - t * 0.08);
        const x = big.x + dx * dist, z = big.z + dz * dist;
        const crowded = rocks.some((o) => o.role === "small" && Math.hypot(o.x - x, o.z - z) < (o.height + sh) * 0.65);
        if (crowded && t < 3) continue;
        placed = makeRock(id, x, z, sh, ss, syaw, "small", 1 + h(47 + s) * 0.2, h(52 + s), h(57 + s));
        if (placed && Math.hypot(placed.x - big.x, placed.z - big.z) > 3) placed = null;
      }
      if (placed) rocks.push(placed);
    }

    let drift: WildDrift | null = null;
    if (big.ground === "snow") {
      const a = side + Math.PI * 0.72 + (h(63) - 0.5) * 0.35;
      const dx = Math.cos(a), dz = Math.sin(a);
      const edge = support(big.shape, big.yaw, big.sx, big.sz, dx, dz);
      let x = big.x + dx * edge * 0.78, z = big.z + dz * edge * 0.78;
      let sx = Math.max(0.75, big.height * 0.62);
      let sz = Math.max(0.95, big.height * 0.88);
      const sy = 0.22 + big.height * 0.15;
      let radius = Math.max(sx, sz) * 1.14;
      if (wildRockBlock(x, z, radius)) {
        x = big.x; z = big.z;
        sx = big.radius / 1.14; sz = sx;
        radius = big.radius;
      }
      if (!wildRockBlock(x, z, radius)) {
        const quaternion = slopeQuaternion(x, z, -a, 1);
        // Lower the drift if its rim would float over uneven snow.
        let sink = 0;
        for (let q = 0; q < 12; q++) {
          const b = (q / 12) * Math.PI * 2;
          const lx = Math.cos(b) * sx, lz = Math.sin(b) * sz;
          const v = rotateRock(quaternion, [lx, 0, lz]);
          sink = Math.max(sink, heightAt(x, z) + v[1] - heightAt(x + v[0], z + v[2]) - 0.02);
        }
        drift = { x, y: heightAt(x, z) - 0.04 - Math.min(sink, sy * 0.7), z, sx, sy, sz, quaternion, radius };
      }
    }
    return { id, x: big.x, z: big.z, rocks, drift };
  }
  return null;
}

export function wildRockCell(i: number, j: number): WildRockGroup | null {
  const k = i + "," + j;
  if (cache.has(k)) return cache.get(k)!;
  if (cache.size > 5000) cache.clear();
  const g = buildCell(i, j);
  cache.set(k, g);
  return g;
}

export function wildRockGroupsNear(x: number, z: number, radius = WILD_ROCK_RADIUS): WildRockGroup[] {
  const out: WildRockGroup[] = [];
  const C = WILD_ROCK_CELL;
  for (let i = Math.floor((x - radius) / C); i <= Math.floor((x + radius) / C); i++)
    for (let j = Math.floor((z - radius) / C); j <= Math.floor((z + radius) / C); j++) {
      const g = wildRockCell(i, j);
      if (g && Math.hypot(g.x - x, g.z - z) <= radius) out.push(g);
    }
  return out;
}

/** Circles covering a rock. Long stones use two or three overlapping circles. */
export function wildRockCircles(r: WildRock): SolidTree[] {
  if (r.height < WILD_ROCK_SOLID_HEIGHT) return [];
  const g = CHIPPED_STONES[r.shape]!;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let top = -Infinity;
  for (const p of g.vertices) {
    top = Math.max(top, rockPoint(r, p)[1]);
    if (p[1] < 0.15) continue;
    minX = Math.min(minX, p[0] * r.sx); maxX = Math.max(maxX, p[0] * r.sx);
    minZ = Math.min(minZ, p[2] * r.sz); maxZ = Math.max(maxZ, p[2] * r.sz);
  }
  const alongX = maxX - minX >= maxZ - minZ;
  const long = alongX ? (maxX - minX) / 2 : (maxZ - minZ) / 2;
  const short = alongX ? (maxZ - minZ) / 2 : (maxX - minX) / 2;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const ratio = long / Math.max(0.01, short);
  const n = ratio >= 2.15 ? 3 : ratio >= 1.3 || r.shape === 0 ? 2 : 1;
  const rad = n === 1 ? (long + short) * 0.48 : Math.max(short, long / (n === 2 ? 1.55 : 1.9)) * 0.94;
  const span = n === 1 ? 0 : Math.max(0, long * 0.94 - rad);
  const out: SolidTree[] = [];
  for (let k = 0; k < n; k++) {
    const off = n === 1 ? 0 : -span + (2 * span * k) / (n - 1);
    const v = rotateRock(r.quaternion, [cx + (alongX ? off : 0), r.burial * r.sy, cz + (alongX ? 0 : off)]);
    const x = r.x + v[0], z = r.z + v[2];
    out.push({ x, z, r: rad, h: Math.max(0.1, top - heightAt(x, z)) });
  }
  return out;
}

export const WILD_ROCKS_SOLIDS = "wildRocks";

/** Register loaded groups and remove those that moved out of range. */
export function syncWildRockSolids(groups: readonly WildRockGroup[]) {
  const keep = new Set<string>();
  for (const g of groups) {
    const key = WILD_ROCKS_SOLIDS + ":" + g.id;
    keep.add(key);
    if (!treeSolids.has(key)) {
      const circles = g.rocks.flatMap(wildRockCircles);
      if (circles.length) treeSolids.set(key, circles);
    }
  }
  for (const key of [...treeSolids.keys()]) {
    if (key.startsWith(WILD_ROCKS_SOLIDS + ":") && !keep.has(key)) treeSolids.delete(key);
  }
}

export function clearWildRockSolids() {
  syncWildRockSolids([]);
}
