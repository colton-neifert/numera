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

export type RockSnow = { positions: number[]; normals: number[] };
export type ChippedStone = {
  /** Non-indexed triangles: unit height, bottom at y = 0, top at y = 1. */
  name: string;
  positions: number[];
  normals: number[];
  vertices: V3[];
  hx: number;
  hz: number;
  cuts: number;
  top: V3[];
  snow: RockSnow;
  indices: number[];
  bottom: V3[];
  rise: number;
};

type RockDesign = {
  name: string;
  rx: number;
  rz: number;
  peak: [number, number];
  phase: number;
  fall: number;
  /** Upper crown points, in units of the footprint: [x, height, z]. */
  crown: V3[];
  /** Vertical proportion relative to the stone's nominal height. */
  rise: number;
  sides: number;
  /** How far each shoulder draws inward: lower and upper shoulder fractions. */
  shoulders: [number, number];
};

const TAU = Math.PI * 2;
const lerp3 = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
];
function angleGap(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

/** Highest point of the stone directly above or below (x, z). */
function surfaceHeight(positions: readonly number[], x: number, z: number): number {
  let best = -Infinity;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i]!, ay = positions[i + 1]!, az = positions[i + 2]!;
    const bx = positions[i + 3]!, by = positions[i + 4]!, bz = positions[i + 5]!;
    const cx = positions[i + 6]!, cy = positions[i + 7]!, cz = positions[i + 8]!;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-10) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    const w = 1 - u - v;
    if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) best = Math.max(best, u * ay + v * by + w * cy);
  }
  return best;
}

/** Incremental convex hull; the resulting planes give the stone its broad broken faces. */
function convexFaces(points: V3[]): [number, number, number][] {
  type T = [number, number, number];
  let i0 = 0, i1 = 0;
  points.forEach((p, i) => {
    if (p[0] < points[i0]![0]) i0 = i;
    if (p[0] > points[i1]![0]) i1 = i;
  });
  const axis = sub(points[i1]!, points[i0]!);
  let i2 = -1, best = -1;
  points.forEach((p, i) => {
    const d = Math.hypot(...cross(axis, sub(p, points[i0]!)));
    if (d > best) { best = d; i2 = i; }
  });
  const plane = norm(cross(axis, sub(points[i2]!, points[i0]!)));
  let i3 = -1;
  best = -1;
  points.forEach((p, i) => {
    const d = Math.abs(dot(plane, sub(p, points[i0]!)));
    if (d > best) { best = d; i3 = i; }
  });
  const initial = [i0, i1, i2, i3];
  const center: V3 = [0, 0, 0];
  for (const i of initial) for (let k = 0; k < 3; k++) center[k]! += points[i]![k]! / 4;
  let faces: T[] = [[i0, i1, i2], [i0, i1, i3], [i0, i2, i3], [i1, i2, i3]];
  faces = faces.map((f) => {
    const n = cross(sub(points[f[1]]!, points[f[0]]!), sub(points[f[2]]!, points[f[0]]!));
    return dot(n, sub(center, points[f[0]]!)) > 0 ? [f[0], f[2], f[1]] : f;
  });
  points.forEach((p, i) => {
    if (initial.includes(i)) return;
    const visible = new Set<number>();
    faces.forEach((f, j) => {
      const raw = cross(sub(points[f[1]]!, points[f[0]]!), sub(points[f[2]]!, points[f[0]]!));
      if (dot(norm(raw), sub(p, points[f[0]]!)) > 1e-7) visible.add(j);
    });
    if (!visible.size) return;
    const edges = new Set<string>();
    for (const j of visible) {
      const f = faces[j]!;
      for (let k = 0; k < 3; k++) edges.add(f[k] + ":" + f[(k + 1) % 3]);
    }
    const next = faces.filter((_, j) => !visible.has(j));
    for (const e of edges) {
      const [a, b] = e.split(":").map(Number) as [number, number];
      if (!edges.has(b + ":" + a)) next.push([a, b, i]);
    }
    faces = next;
  });
  return faces;
}

function broken(d: RockDesign, seed: number): ChippedStone {
  let counter = 0;
  const rnd = () => rockHash(seed + 17, ++counter, 210);
  const jitter = (amount: number) => (rnd() * 2 - 1) * amount;
  const input: V3[] = [];
  type Tri = [number, number, number];

  const footprint = (a: number): [number, number] => {
    const wobble = 1 + 0.12 * Math.sin(2 * a + d.phase) + 0.09 * Math.cos(3 * a - d.phase * 1.7);
    return [Math.cos(a) * d.rx * wobble, Math.sin(a) * d.rz * wobble];
  };
  const n = d.sides;
  const angles = Array.from({ length: n }, (_, k) => d.phase * 0.37 + k / n * TAU + jitter(0.16));
  // Buried underside and a broad foot where the stone comes out of the ground.
  for (const a of angles) {
    const [x, z] = footprint(a);
    input.push([x * 0.87, 0, z * 0.87]);
  }
  for (const a of angles) {
    const [x, z] = footprint(a);
    input.push([x, 0.32 + jitter(0.04), z]);
  }
  for (let k = 0; k < n; k++) {
    const a = angles[k]! + 0.18 + jitter(0.12);
    const [x, z] = footprint(a);
    const side = 0.5 + 0.5 * Math.cos(a - d.phase);
    const chip = k % 3 === seed % 3 ? 0.12 : 0;
    const q = d.shoulders[0] - 0.16 * side - chip + jitter(0.035);
    const y = 0.69 - d.fall * 1.2 * side + jitter(0.065);
    input.push([x * q + d.peak[0] * 0.30, y, z * q + d.peak[1] * 0.30]);
  }
  for (let k = 0; k < 5; k++) {
    const a = d.phase * 0.37 + (k + 0.35) / 5 * TAU + jitter(0.20);
    const [x, z] = footprint(a);
    const side = 0.5 + 0.5 * Math.cos(a - d.phase);
    const q = d.shoulders[1] - 0.18 * side + jitter(0.05);
    const y = 0.85 - d.fall * 1.35 * side + jitter(0.045);
    input.push([x * q + d.peak[0] * 0.60, y, z * q + d.peak[1] * 0.60]);
  }
  for (const c of d.crown) input.push([c[0] * d.rx, c[1], c[2] * d.rz]);
  const peakPoint: V3 = [d.peak[0], 1, d.peak[1]];
  input.push(peakPoint);

  const hull = convexFaces(input);
  const used = [...new Set(hull.flat())].sort((a, b) => a - b);
  const remap = new Map(used.map((old, i) => [old, i]));
  const pts: V3[] = used.map((i) => input[i]!.slice() as V3);
  let tris: Tri[] = hull.map((f) => f.map((i) => remap.get(i)!) as Tri);
  const apex = remap.get(input.length - 1)!;
  const bottomCenter = pts.reduce((c, p) => p[1] === 0 ? [c[0] + p[0], c[1] + p[2], c[2] + 1] : c, [0, 0, 0]);
  const first = pts.map((p, i) => ({ p, i })).filter((v) => v.p[1] === 0)
    .sort((a, b) =>
      Math.atan2(a.p[2] - bottomCenter[1]! / bottomCenter[2]!, a.p[0] - bottomCenter[0]! / bottomCenter[2]!)
      - Math.atan2(b.p[2] - bottomCenter[1]! / bottomCenter[2]!, b.p[0] - bottomCenter[0]! / bottomCenter[2]!));

  const faceNormal = (t: Tri): V3 => norm(cross(sub(pts[t[1]]!, pts[t[0]]!), sub(pts[t[2]]!, pts[t[0]]!)));

  // Centre the footprint.
  const minX = Math.min(...pts.map((p) => p[0])), maxX = Math.max(...pts.map((p) => p[0]));
  const minZ = Math.min(...pts.map((p) => p[2])), maxZ = Math.max(...pts.map((p) => p[2]));
  for (const p of pts) {
    p[0] -= (minX + maxX) / 2;
    p[2] -= (minZ + maxZ) / 2;
  }
  const hx = (maxX - minX) / 2, hz = (maxZ - minZ) / 2;
  const width = Math.max(hx, hz) * 2;

  // Break up only the largest visible facets, keeping shared edges closed.
  const edgeKey = (a: number, b: number) => a < b ? a + ":" + b : b + ":" + a;
  for (let pass = 0; pass < 4; pass++) {
    const marked = new Set<string>();
    for (const t of tris) {
      if (t.every((i) => pts[i]![1] < 0.20)) continue;
      let longest = -1, score = 0;
      for (let k = 0; k < 3; k++) {
        const a = pts[t[k]!]!, b = pts[t[(k + 1) % 3]!]!;
        const horizontal = Math.hypot(a[0] - b[0], a[2] - b[2]) / (width * 0.33);
        const length = Math.hypot(...sub(a, b)) / (width * 0.46);
        const s = Math.max(horizontal, length);
        if (s > score) { score = s; longest = k; }
      }
      if (score > 1 && longest >= 0) {
        marked.add(edgeKey(t[longest]!, t[(longest + 1) % 3]!));
        // Split a second long edge now and then to vary the patch sizes.
        if (rnd() < 0.45) {
          for (let k = 0; k < 3; k++) {
            const a = pts[t[k]!]!, b = pts[t[(k + 1) % 3]!]!;
            if (Math.hypot(...sub(a, b)) > width * 0.30) marked.add(edgeKey(t[k]!, t[(k + 1) % 3]!));
          }
        }
      }
    }
    if (!marked.size) break;
    const normals = new Map<string, V3>();
    for (const t of tris) for (let k = 0; k < 3; k++) {
      const key = edgeKey(t[k]!, t[(k + 1) % 3]!);
      if (!marked.has(key)) continue;
      const n = faceNormal(t), old = normals.get(key) ?? [0, 0, 0];
      normals.set(key, [old[0] + n[0], old[1] + n[1], old[2] + n[2]]);
    }
    const mids = new Map<string, number>();
    for (const key of marked) {
      const [ai, bi] = key.split(":").map(Number) as [number, number];
      const a = pts[ai]!, b = pts[bi]!;
      const p = lerp3(a, b, 0.40 + rnd() * 0.20);
      const n = norm(normals.get(key)!);
      if (a[1] > 0.001 || b[1] > 0.001) {
        const amount = 0.008 + rnd() * 0.016;
        for (let k = 0; k < 3; k++) p[k]! += n[k]! * amount;
        p[0] = Math.max(-hx, Math.min(hx, p[0]));
        p[2] = Math.max(-hz, Math.min(hz, p[2]));
        p[1] = Math.max(0.01, Math.min(0.95, p[1]));
        if (a[1] < 0.001 && b[1] < 0.001) p[1] = 0;
      }
      mids.set(key, pts.length);
      pts.push(p);
    }
    const next: Tri[] = [];
    for (const t of tris) {
      const m = [0, 1, 2].map((k) => mids.get(edgeKey(t[k]!, t[(k + 1) % 3]!)));
      const count = m.filter((v) => v !== undefined).length;
      if (count === 0) {
        next.push(t);
      } else if (count === 3) {
        const [a, b, c] = t, ab = m[0]!, bc = m[1]!, ca = m[2]!;
        next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      } else {
        // Rotate so the first edge is split; for two edges, make the first two split.
        let rot = 0;
        for (let k = 0; k < 3; k++) {
          if (m[k] !== undefined && (count === 1 || m[(k + 1) % 3] !== undefined)) { rot = k; break; }
        }
        const a = t[rot]!, b = t[(rot + 1) % 3]!, c = t[(rot + 2) % 3]!;
        const ab = m[rot]!, bc = m[(rot + 1) % 3];
        if (count === 1) next.push([a, ab, c], [ab, b, c]);
        else next.push([ab, b, bc!], [a, ab, bc!], [a, bc!, c]);
      }
    }
    tris = next;
  }

  const positions: number[] = [], normals: number[] = [];
  for (const t of tris) {
    const n = faceNormal(t);
    for (const i of t) {
      positions.push(...pts[i]!);
      normals.push(...n);
    }
  }
  const snow = makeSnow(positions, pts[apex]!, d, seed);
  return { name: d.name, positions, normals, vertices: pts, hx, hz, cuts: d.crown.length + 3, top: [pts[apex]!], snow,
    indices: tris.flat(), bottom: first.map((p) => pts[p.i]!), rise: d.rise };
}

/** A closed, rounded lump of snow draped over the upper slopes. */
function makeSnow(rock: number[], apex: V3, d: RockDesign, seed: number): RockSnow {
  const seg = 20;
  const pts: V3[] = [];
  const tris: [number, number, number][] = [];
  const at = (x: number, z: number, fallback: number) => {
    const y = surfaceHeight(rock, x, z);
    return Number.isFinite(y) ? y : fallback;
  };
  const dips = [
    [d.phase + 2.6, 0.32, 0.125],
    [d.phase + 4.7 + rockHash(seed, 3, 8) * 0.5, 0.25, 0.115],
    [d.phase + 0.5, 0.28, 0.085],
  ];
  const boundary: V3[] = [];
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * TAU;
    let edge = 0.790 + 0.025 * Math.sin(3 * a + seed) + 0.018 * Math.cos(5 * a - seed);
    for (const [c, w, depth] of dips) {
      const g = angleGap(a, c!);
      edge -= depth! * Math.exp(-(g * g) / (2 * w! * w!));
    }
    const dx = Math.cos(a), dz = Math.sin(a);
    let prev = 0, prevY = apex[1];
    let found = false;
    for (let s = 1; s <= 60; s++) {
      const r = s * 0.025;
      const y = surfaceHeight(rock, apex[0] + dx * r, apex[2] + dz * r);
      if (!Number.isFinite(y) || y <= edge) {
        let lo = prev, hi = r;
        for (let b = 0; b < 9; b++) {
          const mid = (lo + hi) / 2;
          const my = surfaceHeight(rock, apex[0] + dx * mid, apex[2] + dz * mid);
          if (Number.isFinite(my) && my > edge) lo = mid;
          else hi = mid;
        }
        const x = apex[0] + dx * lo, z = apex[2] + dz * lo;
        boundary.push([x, at(x, z, prevY), z]);
        found = true;
        break;
      }
      prev = r;
      prevY = y;
    }
    if (!found) boundary.push([apex[0] + dx * prev, prevY, apex[2] + dz * prev]);
  }

  const thick = 0.105 + rockHash(seed, 7, 4) * 0.025;
  const add = (p: V3): number => { pts.push(p); return pts.length - 1; };
    const centerBase = add([apex[0], apex[1] - 0.035, apex[2]]);
  // Upper surface, thick in the middle and curling down over a rounded lip.
  const profile: [number, number][] = [
    [0.23, 1.00],
    [0.45, 0.98],
    [0.64, 0.91],
    [0.78, 0.80],
    [0.88, 0.63],
    [0.95, 0.42],
    [1.00, 0.18],
    [0.995, -1],
  ];
  const topCenter = add([apex[0], apex[1] + thick, apex[2]]);
  const rows: number[][] = [];
  for (const [t, amount] of profile) {
    const row: number[] = [];
    for (let k = 0; k < seg; k++) {
      const b = boundary[k]!, a = (k / seg) * TAU;
      const x = apex[0] + (b[0] - apex[0]) * t;
      const z = apex[2] + (b[2] - apex[2]) * t;
      const y = at(x, z, b[1]);
      const varies = 1 + 0.12 * Math.sin(2 * a + seed) + 0.08 * Math.cos(3 * a - seed);
      // Push the rounded rim slightly outward so its thickness reads from the side.
      const lip = amount < 0 || t >= 0.95 ? 0.018 : 0;
      const lx = x + Math.cos(a) * lip, lz = z + Math.sin(a) * lip;
      row.push(add([lx, amount < 0 ? y - 0.045 : y + thick * amount * varies, lz]));
    }
    rows.push(row);
  }

  // Soften the upper surface while keeping it above the stone.
  for (let pass = 0; pass < 2; pass++) {
    const copy = pts.map((p) => p.slice() as V3);
    for (let r = 0; r < rows.length - 2; r++) {
      for (let k = 0; k < seg; k++) {
        const id = rows[r]![k]!;
        const inner = r === 0 ? topCenter : rows[r - 1]![k]!;
        const outer = rows[r + 1]![k]!;
        const left = rows[r]![(k + seg - 1) % seg]!, right = rows[r]![(k + 1) % seg]!;
        const avg = (copy[inner]![1] + copy[outer]![1] + copy[left]![1] + copy[right]![1]) / 4;
        const p = pts[id]!;
        const below = at(p[0], p[2], copy[id]![1] - 0.04);
        p[1] = Math.max(below + 0.018, copy[id]![1] * 0.55 + avg * 0.45);
      }
    }
  }

  for (let k = 0; k < seg; k++) {
    const n = (k + 1) % seg;
    tris.push([topCenter, rows[0]![n]!, rows[0]![k]!]);
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      const a = rows[r]![k]!, b = rows[r]![n]!, c = rows[r + 1]![k]!, e = rows[r + 1]![n]!;
      tris.push([a, b, c], [b, e, c]);
    }
  }
  // Snow triangles can cut below a stone ridge between their vertices.
  // Lift the covering triangles locally, leaving the buried lower lip alone.
  const topTriangleCount = tris.length - seg * 2;
  const rockCorners: V3[] = [];
  const seenCorners = new Set<string>();
  for (let i = 0; i < rock.length; i += 3) {
    if (rock[i + 1]! < 0.5) continue;
    const key = rock[i] + "," + rock[i + 1] + "," + rock[i + 2];
    if (!seenCorners.has(key)) {
      seenCorners.add(key);
      rockCorners.push([rock[i]!, rock[i + 1]!, rock[i + 2]!]);
    }
  }
  for (let pass = 0; pass < 12; pass++) {
    const lift = new Map<number, number>();
    for (let k = 0; k < topTriangleCount; k++) {
      const t = tris[k]!;
      const a = pts[t[0]]!, b = pts[t[1]]!, c = pts[t[2]]!;
      let deficit = 0;
      for (let u = 0; u <= 3; u++) for (let v = 0; v <= 3 - u; v++) {
        const fu = u / 3, fv = v / 3, fw = 1 - fu - fv;
        const x = a[0] * fu + b[0] * fv + c[0] * fw;
        const y = a[1] * fu + b[1] * fv + c[1] * fw;
        const z = a[2] * fu + b[2] * fv + c[2] * fw;
        const below = surfaceHeight(rock, x, z);
        if (Number.isFinite(below)) deficit = Math.max(deficit, below + 0.012 - y);
      }
      // Sharp corners of the stone may fall between the sampled points.
      const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(det) > 1e-10) for (const v of rockCorners) {
        if (v[0] < Math.min(a[0], b[0], c[0]) || v[0] > Math.max(a[0], b[0], c[0]) ||
            v[2] < Math.min(a[2], b[2], c[2]) || v[2] > Math.max(a[2], b[2], c[2])) continue;
        const u = ((b[2] - c[2]) * (v[0] - c[0]) + (c[0] - b[0]) * (v[2] - c[2])) / det;
        const w = ((c[2] - a[2]) * (v[0] - c[0]) + (a[0] - c[0]) * (v[2] - c[2])) / det;
        if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
        const y = a[1] * u + b[1] * w + c[1] * (1 - u - w);
        deficit = Math.max(deficit, v[1] + 0.012 - y);
      }
      if (deficit > 1e-6) for (const id of t) lift.set(id, Math.max(lift.get(id) ?? 0, deficit));
    }
    if (!lift.size) break;
    for (const [id, amount] of lift) pts[id]![1] += amount;
  }

  const under: number[][] = [];
  for (const t of [0.65, 0.32]) {
    under.push(boundary.map((b) => {
      const x = apex[0] + (b[0] - apex[0]) * t, z = apex[2] + (b[2] - apex[2]) * t;
      return add([x, at(x, z, b[1]) - 0.06, z]);
    }));
  }
  const underside = [rows[rows.length - 1]!, ...under];
  for (let r = 0; r < underside.length - 1; r++) {
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      const a = underside[r]![k]!, b = underside[r]![n]!, c = underside[r + 1]![k]!, e = underside[r + 1]![n]!;
      tris.push([a, c, b], [b, c, e]);
    }
  }
  const innerUnder = under[under.length - 1]!;
  for (let k = 0; k < seg; k++) {
    const n = (k + 1) % seg;
    tris.push([centerBase, innerUnder[k]!, innerUnder[n]!]);
  }

  const smooth: V3[] = pts.map(() => [0, 0, 0]);
  for (const [a, b, c] of tris) {
    const n = cross(sub(pts[b]!, pts[a]!), sub(pts[c]!, pts[a]!));
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) smooth[i]![k]! += n[k]!;
  }
  const positions: number[] = [], normals: number[] = [];
  for (const t of tris) for (const i of t) {
    positions.push(...pts[i]!);
    normals.push(...norm(smooth[i]!));
  }
  return { positions, normals };
}

/** Seven broken stones with different outlines, shoulders and offset high points. */
const ROCK_DESIGNS: RockDesign[] = [
  {
    name: "long sloping wedge", rx: 0.69, rz: 0.50, peak: [-0.23, -0.06], phase: 0.1, fall: 0.13,
    rise: 0.94, sides: 7, shoulders: [0.94, 0.75],
    crown: [[-0.52, 0.91, 0.26], [0.08, 0.96, -0.12], [0.38, 0.84, 0.18], [-0.16, 0.91, -0.40]],
  },
  {
    name: "crooked summit", rx: 0.56, rz: 0.52, peak: [0.15, -0.15], phase: 3.9, fall: 0.08,
    rise: 1.13, sides: 6, shoulders: [0.96, 0.84],
    crown: [[-0.20, 0.96, -0.30], [0.43, 0.90, 0.20], [-0.12, 0.88, 0.34], [0.12, 0.93, -0.52]],
  },
  {
    name: "low spread stone", rx: 0.67, rz: 0.60, peak: [-0.12, 0.15], phase: 4.5, fall: 0.16,
    rise: 0.75, sides: 8, shoulders: [0.88, 0.66],
    crown: [[0.30, 0.95, 0.20], [-0.43, 0.91, -0.13], [0.12, 0.91, -0.40], [-0.05, 0.91, 0.45]],
  },
  {
    name: "broken shoulder", rx: 0.61, rz: 0.53, peak: [0.22, 0.08], phase: 3.05, fall: 0.19,
    rise: 0.91, sides: 6, shoulders: [0.92, 0.78],
    crown: [[0.48, 0.92, -0.20], [0.10, 0.96, 0.37], [-0.35, 0.80, -0.20], [0.05, 0.89, -0.43]],
  },
  {
    name: "slanted ridge", rx: 0.68, rz: 0.53, peak: [-0.20, 0.13], phase: 2.1, fall: 0.10,
    rise: 0.83, sides: 7, shoulders: [0.95, 0.70],
    crown: [[0.02, 0.98, -0.08], [0.35, 0.94, -0.30], [-0.48, 0.90, 0.26], [0.30, 0.84, 0.32]],
  },
  {
    name: "chipped corner stone", rx: 0.59, rz: 0.57, peak: [0.08, -0.22], phase: 1.45, fall: 0.15,
    rise: 1.04, sides: 6, shoulders: [0.90, 0.82],
    crown: [[-0.35, 0.94, -0.25], [0.43, 0.95, -0.08], [0.30, 0.86, 0.38], [-0.30, 0.84, 0.30]],
  },
  {
    name: "hunched stone", rx: 0.64, rz: 0.55, peak: [-0.18, -0.17], phase: 5.5, fall: 0.11,
    rise: 0.98, sides: 7, shoulders: [0.97, 0.72],
    crown: [[0.20, 0.95, -0.28], [-0.45, 0.92, 0.10], [0.02, 0.91, 0.30], [0.43, 0.82, 0.05]],
  },
];
export const CHIPPED_STONES: ChippedStone[] = ROCK_DESIGNS.map((d, i) => broken(d, i + 1));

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

function worldSupport(r: WildRock, dx: number, dz: number) {
  let best = 0;
  for (const p of CHIPPED_STONES[r.shape]!.vertices) {
    const w = rockPoint(r, p);
    best = Math.max(best, (w[0] - r.x) * dx + (w[2] - r.z) * dz);
  }
  return best;
}

function makeRock(
  id: string, x: number, z: number, height: number, shape: number, yaw: number,
  role: RockRole, stretch: number, burialSeed: number, tint: number, lean = 0, sideways = 0,
): WildRock | null {
  const g = CHIPPED_STONES[shape]!;
  // Deterministic depth variation keeps the collision shape consistent with the mesh.
  const depth = 0.86 + tint * 0.28;
  const sx = height * stretch, sy = height * g.rise, sz = height * depth;
  // Negative rotation about local z tips the top toward local +x.
  const tilt = qMul(
    [0, 0, Math.sin(-lean / 2), Math.cos(lean / 2)],
    [Math.sin(sideways / 2), 0, 0, Math.cos(sideways / 2)],
  );
  const quaternion = qMul(slopeQuaternion(x, z, yaw, Math.max(0.6, height * 0.6)), tilt);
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
    x, y: groundY - sy * burial * up[1], z, height, sx, sy, sz, quaternion, yaw,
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
  for (const p of g.vertices) if (p[1] <= 0.08 || (lean !== 0 && p[1] <= 0.001)) check(p);
  // Check between the corners of the underside as well, for curved slopes.
  for (let k = 0; k < g.bottom.length; k++) {
    const a = g.bottom[k]!, b = g.bottom[(k + 1) % g.bottom.length]!;
    check(lerp3(a, b, 0.5));
    check(lerp3([0, 0, 0], a, 0.5));
  }
  if (drop > 0) {
    const extra = drop / up[1];
    if (burial + extra / sy > 0.4) return null;
    r.x -= up[0] * extra;
    r.y -= up[1] * extra;
    r.z -= up[2] * extra;
    if (wildRockBlock(r.x, r.z, radius)) return null;
  }
  const actual = (heightAt(r.x, r.z) - r.y) / (sy * up[1]);
  if (actual < 0.25 || actual > 0.4) return null;
  r.burial = actual;
  return r;
}

/** Centres of larger outcrops, made of several neighbouring rock groups. */
function rockOutcrop(x: number, z: number) {
  const size = WILD_ROCK_CELL * 2;
  const zi = Math.floor(x / size), zj = Math.floor(z / size);
  let best = { x, z, distance: Infinity, radius: 1 };
  for (let i = zi - 1; i <= zi + 1; i++) for (let j = zj - 1; j <= zj + 1; j++) {
    const cx = (i + 0.12 + rockHash(i, j, 401) * 0.76) * size;
    const cz = (j + 0.12 + rockHash(i, j, 402) * 0.76) * size;
    const rx = 0.85 + rockHash(i, j, 403) * 0.4;
    const distance = Math.hypot((x - cx) / rx, (z - cz) * rx);
    if (distance < best.distance) best = { x: cx, z: cz, distance, radius: 17 + rockHash(i, j, 404) * 12 };
  }
  return best;
}

const cache = new Map<string, WildRockGroup | null>();

function buildCell(i: number, j: number): WildRockGroup | null {
  const h = (k: number) => rockHash(i, j, k);
  if (!ISLAND_ON || h(0) >= 0.97) return null;
  const id = i + "," + j;
  const C = WILD_ROCK_CELL;

  for (let attempt = 0; attempt < 4; attempt++) {
    const k = 100 + attempt * 17;
    let px = (i + 0.08 + h(1 + k) * 0.84) * C;
    let pz = (j + 0.08 + h(2 + k) * 0.84) * C;
    const centerX = (i + 0.5) * C, centerZ = (j + 0.5) * C;
    const outcrop = rockOutcrop(centerX, centerZ);
    const ox = px - outcrop.x, oz = pz - outcrop.z;
    const od = Math.hypot(ox, oz);
    if (od > 5) {
      const target = 5 + (od - 5) * (0.48 + h(210) * 0.22);
      px = outcrop.x + ox / od * target;
      pz = outcrop.z + oz / od * target;
    }
    px = Math.max((i + 0.04) * C, Math.min((i + 0.96) * C, px));
    pz = Math.max((j + 0.04) * C, Math.min((j + 0.96) * C, pz));
    if (wildBumpAt(px, pz) < 0.6) continue;
    const sl = Math.hypot(heightAt(px + 1.5, pz) - heightAt(px - 1.5, pz), heightAt(px, pz + 1.5) - heightAt(px, pz - 1.5)) / 3;
    const rocky = Math.min(1, wildRock(px, pz, sl));
    const near = Math.max(0, 1 - outcrop.distance / (outcrop.radius + WILD_ROCK_CELL * 0.45));
    const chance = Math.min(0.97, 0.13 + near * 1.05 + 0.10 * rocky);
    if (h(0) >= chance) return null;

    const N = CHIPPED_STONES.length;
    const shape = Math.floor(h(3) * N);
    const height = 1.2 + h(4);
    const yaw = h(5) * Math.PI * 2;
    const big = makeRock(id, px, pz, height, shape, yaw, "big", 0.76 + h(6) * 0.52, h(7), h(8));
    if (!big) continue;
    const rocks: WildRock[] = [big];

    const side = h(9) * Math.PI * 2;
    const mids = h(10) < 0.5 ? 1 : 2;
    const turn = h(90) < 0.5 ? -1 : 1;
    // Wrap neighbouring stones around the main one instead of lining them up.
    const first = side + turn * (1.35 + (h(11) - 0.5) * 0.35);
    for (let m = 0; m < mids; m++) {
      let placed: WildRock | null = null;
      const base = m === 0 ? first : first + turn * (1.65 + h(12) * 0.5);
      for (let t = 0; t < 6 && !placed; t++) {
        const a = base + [0, 0.25, -0.25, 0.12, -0.12, 0][t]!;
        const ms = (shape + 1 + m * 3 + Math.floor(h(13 + m) * 2)) % N;
        const mh = Math.min(1.15, Math.max(0.72, height * (0.48 + h(15 + m) * 0.12))) * (m === 1 ? 0.88 : 1);
        const middleHeight = Math.max(0.72, mh);
        // Local +x turns toward the big stone.
        const sideways = (h(70 + m) - 0.5) * 0.22;
        const my = -(a + Math.PI) + (h(72 + m) - 0.5) * 0.65;
        const middleStretch = 0.76 + h(200 + m) * 0.5;
        const lean = t >= 4 ? (m === 0 ? 0.18 : 0.12) : (m === 0 ? 0.22 + h(74) * 0.08 : 0.33 + h(75) * 0.09);
        const dx = Math.cos(a), dz = Math.sin(a);
        const msStone = CHIPPED_STONES[ms]!;
        const mq = qMul(
          slopeQuaternion(big.x, big.z, my, Math.max(0.6, middleHeight * 0.6)),
          qMul([0, 0, Math.sin(-lean / 2), Math.cos(lean / 2)],
            [Math.sin(sideways / 2), 0, 0, Math.cos(sideways / 2)]),
        );
        // Distance between the lower bodies, before the leaning tops meet.
        let midBack = 0;
        for (const p of msStone.vertices) {
          if (p[1] > 0.62) continue;
          const v = rotateRock(mq, [p[0] * middleHeight * middleStretch, p[1] * middleHeight * msStone.rise, p[2] * middleHeight * (0.86 + h(19 + m) * 0.28)]);
          // Remove the shift caused by height: measure relative to the point at burial depth.
          const axis = rotateRock(mq, [0, 0.34 * middleHeight * msStone.rise, 0]);
          midBack = Math.max(midBack, -(v[0] - axis[0]) * dx - (v[2] - axis[2]) * dz);
        }
        let bigFront = 0;
        for (const p of CHIPPED_STONES[big.shape]!.vertices) {
          if (p[1] > 0.65) continue;
          const w = rockPoint(big, p);
          bigFront = Math.max(bigFront, (w[0] - big.x) * dx + (w[2] - big.z) * dz);
        }
        const axis = rotateRock(mq, [0, 0.34 * middleHeight * msStone.rise, 0]);
        const shift = axis[0] * dx + axis[2] * dz;
        const dist = bigFront * 0.90 + midBack * 0.82 - shift - Math.min(0.08, middleHeight * 0.06);
        const x = big.x + dx * dist, z = big.z + dz * dist;
        placed = makeRock(id, x, z, middleHeight, ms, my, "middle", middleStretch, h(17 + m), h(19 + m), lean, sideways);
      }
      if (placed) rocks.push(placed);
    }

    if (rocks.length === 1) {
      // Keep a leaning companion when the first directions are blocked.
      for (let t = 0; t < 8 && rocks.length === 1; t++) {
        const a = side + turn * (1.2 + t * 0.72);
        const ms = (shape + 2 + t) % N;
        const mh = 0.78;
        const dx = Math.cos(a), dz = Math.sin(a);
        const dist = worldSupport(big, dx, dz) * 0.86 + CHIPPED_STONES[ms]!.hx * mh * 0.65;
        const p = makeRock(id, big.x + dx * dist, big.z + dz * dist, mh, ms, -(a + Math.PI), "middle", 1, h(17), h(19), 0.18, 0);
        if (p) rocks.push(p);
      }
    }

    const smallCount = 2 + Math.floor(h(21) * 3);
    for (let s = 0; s < smallCount; s++) {
      let placed: WildRock | null = null;
      for (let t = 0; t < 4 && !placed; t++) {
        const spread = (s / (smallCount - 1)) * 2 - 1;
        const a = side + spread * 0.52 + (h(22 + s) - 0.5) * 0.35 + (t === 0 ? 0 : (t - 2) * 0.18);
        const ss = Math.floor(h(27 + s) * N);
        const sh = 0.22 + h(32 + s) * 0.3;
        const syaw = h(37 + s) * Math.PI * 2;
        const dx = Math.cos(a), dz = Math.sin(a);
        const edge = worldSupport(big, dx, dz);
        const g = CHIPPED_STONES[ss]!;
        const inner = edge + Math.max(g.hx, g.hz) * sh * 0.65 + 0.05;
        const stagger = (s % 2 === 0 ? 0.06 : 0.32) + h(42 + s) * 0.28;
        const dist = Math.min(2.95, inner + stagger * Math.max(0, 2.9 - inner) - t * 0.08);
        const x = big.x + dx * dist, z = big.z + dz * dist;
        const crowded = rocks.some((o) => o.role === "small" && Math.hypot(o.x - x, o.z - z) < (o.height + sh) * 0.65);
        if (crowded && t < 3) continue;
        const lean = (0.10 + h(80 + s) * 0.20) * (t === 3 ? 0 : 1);
        placed = makeRock(id, x, z, sh, ss, syaw, "small", 0.72 + h(47 + s) * 0.62, h(52 + s), h(57 + s), lean, (h(85 + s) - 0.5) * 0.2);
        if (placed && Math.hypot(placed.x - big.x, placed.z - big.z) > 3) placed = null;
      }
      if (placed) rocks.push(placed);
    }

    let drift: WildDrift | null = null;
    if (big.ground === "snow") {
      let sx = Math.max(0.48, big.height * 0.34);
      let sz = Math.max(0.72, big.height * 0.58);
      // Choose the open side that least covers the other stones.
      let a = side - turn * (0.95 + (h(63) - 0.5) * 0.5);
      let bestScore = Infinity;
      for (let k = 0; k < 16; k++) {
        const candidate = side - turn * 0.95 + (h(63) - 0.5) * 0.5 + k * TAU / 16;
        const cx = Math.cos(candidate), cz = Math.sin(candidate);
        const edge = worldSupport(big, cx, cz);
        const x0 = big.x + cx * (edge + sx * 0.12), z0 = big.z + cz * (edge + sx * 0.12);
        let score = k * 0.015;
        for (const o of rocks) {
          if (o === big) continue;
          const ox = o.x - x0, oz = o.z - z0;
          const along = ox * cx + oz * cz, across = -ox * cz + oz * cx;
          const spreadX = sx + CHIPPED_STONES[o.shape]!.hx * o.height;
          const spreadZ = sz + CHIPPED_STONES[o.shape]!.hz * o.height;
          const distance = Math.hypot(along / spreadX, across / spreadZ);
          score += Math.max(0, 1.25 - distance) * (o.role === "middle" ? 3 : 1);
        }
        if (wildRockBlock(x0, z0, Math.max(sx, sz) * 1.14)) score += 20;
        if (score < bestScore) { bestScore = score; a = candidate; }
      }
      const dx = Math.cos(a), dz = Math.sin(a);
      const edge = worldSupport(big, dx, dz);
      // The high part of the mound is tucked into the side of the main stone.
      let x = big.x + dx * (edge + sx * 0.12), z = big.z + dz * (edge + sx * 0.12);
      const sy = 0.11 + big.height * 0.065;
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

type P2 = [number, number];

function hull2d(points: P2[]): P2[] {
  const ps = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (ps.length < 3) return ps;
  const turn = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P2[] = [], hi: P2[] = [];
  for (const p of ps) {
    while (lo.length >= 2 && turn(lo[lo.length - 2]!, lo[lo.length - 1]!, p) <= 1e-9) lo.pop();
    lo.push(p);
  }
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]!;
    while (hi.length >= 2 && turn(hi[hi.length - 2]!, hi[hi.length - 1]!, p) <= 1e-9) hi.pop();
    hi.push(p);
  }
  lo.pop(); hi.pop();
  return lo.concat(hi);
}

/** Outline of the transformed stone above the ground at its centre. */
export function wildRockOutline(r: WildRock): P2[] {
  const g = CHIPPED_STONES[r.shape]!;
  const ground = heightAt(r.x, r.z);
  const world = g.vertices.map((p) => rockPoint(r, p));
  const out: P2[] = [];
  for (const p of world) if (p[1] >= ground) out.push([p[0], p[2]]);
  for (let i = 0; i < g.indices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = world[g.indices[i + k]!]!, b = world[g.indices[i + (k + 1) % 3]!]!;
      if ((a[1] >= ground) === (b[1] >= ground)) continue;
      const p = lerp3(a, b, (ground - a[1]) / (b[1] - a[1]));
      out.push([p[0], p[2]]);
    }
  }
  return hull2d(out);
}

const collisionCache = new WeakMap<WildRock, SolidTree[]>();

/** One to three overlapping circles fitted to the visible outline. */
export function wildRockCircles(r: WildRock): SolidTree[] {
  if (r.height < WILD_ROCK_SOLID_HEIGHT) return [];
  const cached = collisionCache.get(r);
  if (cached) return cached.map((c) => ({ ...c }));
  const poly = wildRockOutline(r);
  const g = CHIPPED_STONES[r.shape]!;
  let top = -Infinity;
  for (const p of g.vertices) top = Math.max(top, rockPoint(r, p)[1]);

  let mx = 0, mz = 0;
  for (const p of poly) { mx += p[0] / poly.length; mz += p[1] / poly.length; }
  let xx = 0, xz = 0, zz = 0;
  for (const p of poly) {
    const x = p[0] - mx, z = p[1] - mz;
    xx += x * x; xz += x * z; zz += z * z;
  }
  const angle = 0.5 * Math.atan2(2 * xz, xx - zz);
  const ux = Math.cos(angle), uz = Math.sin(angle);
  const local: P2[] = poly.map((p) => {
    const x = p[0] - mx, z = p[1] - mz;
    return [x * ux + z * uz, -x * uz + z * ux];
  });
  const u0 = Math.min(...local.map((p) => p[0])), u1 = Math.max(...local.map((p) => p[0]));
  const v0 = Math.min(...local.map((p) => p[1])), v1 = Math.max(...local.map((p) => p[1]));
  const long = (u1 - u0) / 2, short = (v1 - v0) / 2;
  const ratio = long / Math.max(0.01, short);

  let orientation = 0;
  for (let i = 1; i + 1 < local.length && orientation === 0; i++) {
    const a = local[0]!, b = local[i]!, c = local[i + 1]!;
    orientation = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  }
  const inside = (u: number, v: number) => {
    for (let i = 0; i < local.length; i++) {
      const a = local[i]!, b = local[(i + 1) % local.length]!;
      if (((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) * orientation < -1e-8) return false;
    }
    return true;
  };
  type Sample = { u: number; v: number; inside: boolean };
  const samples: Sample[] = [];
  const pad = Math.max(long, short) * 0.22;
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) {
    const u = u0 - pad + (u1 - u0 + 2 * pad) * (i + 0.5) / 11;
    const v = v0 - pad + (v1 - v0 + 2 * pad) * (j + 0.5) / 11;
    samples.push({ u, v, inside: inside(u, v) });
  }

  // Centre of each cross-section, so tilted and lopsided stones are followed.
  const section = (u: number) => {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < local.length; i++) {
      const a = local[i]!, b = local[(i + 1) % local.length]!;
      if ((a[0] <= u && b[0] >= u) || (b[0] <= u && a[0] >= u)) {
        if (Math.abs(b[0] - a[0]) < 1e-9) {
          lo = Math.min(lo, a[1], b[1]); hi = Math.max(hi, a[1], b[1]);
        } else {
          const v = a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]);
          lo = Math.min(lo, v); hi = Math.max(hi, v);
        }
      }
    }
    return Number.isFinite(lo) ? { v: (lo + hi) / 2, half: (hi - lo) / 2 } : { v: (v0 + v1) / 2, half: short };
  };

  type Circle = { u: number; v: number; r: number };
  let best: Circle[] = [], bestScore = Infinity;
  const counts = ratio >= 1.85 ? [2, 3] : ratio >= 1.16 || r.shape === 0 ? [1, 2] : [1, 2];
  for (const n of counts) {
    const spans = n === 1 ? [0] : [0.30, 0.43, 0.55, 0.66];
    for (const span of spans) {
      const centers = Array.from({ length: n }, (_, k) => {
        const u = n === 1 ? (u0 + u1) / 2 : (u0 + u1) / 2 + long * span * (-1 + 2 * k / (n - 1));
        const s = section(u);
        return { u, v: s.v, half: s.half };
      });
      for (const scale of [0.84, 0.93, 1.02]) {
        const cs = centers.map((c, k) => {
          let rad: number;
          if (n === 1) rad = (long + short) * 0.5;
          else {
            const edge = Math.min(c.u - u0, u1 - c.u);
            const end = k === 0 || k === n - 1;
            rad = end ? (c.half + edge) * 0.5 : Math.max(c.half, long * span / (n - 1));
            rad = Math.max(rad, long * span / (n - 1) * 0.85);
          }
          return { u: c.u, v: c.v, r: Math.max(0.03, rad * scale) };
        });
        let score = (n - 1) * 1.5;
        for (const s of samples) {
          let hit = false;
          for (const c of cs) if ((s.u - c.u) ** 2 + (s.v - c.v) ** 2 <= c.r * c.r) { hit = true; break; }
          if (hit !== s.inside) score += 1;
        }
        if (score < bestScore) { bestScore = score; best = cs; }
      }
    }
  }
  const out: SolidTree[] = best.map((c) => {
    const x = mx + c.u * ux - c.v * uz;
    const z = mz + c.u * uz + c.v * ux;
    return { x, z, r: c.r, h: Math.max(0.1, top - heightAt(x, z)) };
  });
  collisionCache.set(r, out);
  return out.map((c) => ({ ...c }));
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
