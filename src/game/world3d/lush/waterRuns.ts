/** Surface water courses of the vale, as centre-lines. Shared by the water ribbons, the turf and the grass. */
import { HORN_WHITEWATER_HALF, HORN_WHITEWATER_PTS, smoothBankProfile, waterFlowOnRuns } from "../num95bRules";

export const HORN_WHITEWATER: [number, number][] = HORN_WHITEWATER_PTS;
export const RIVER: [number, number][] = [
  [86, 54],
  [86, 40],
  [92, 8],
  [90, -28],
  [88, -62],
  [94, -96],
  [98, -132],
  [92, -168],
  [84, -200],
  [70, -268],
  [48, -340],
  [28, -420],
  [18, -520],
  [12, -680],
  [8, -900],
  [14, -1400],
  [40, -2200],
  [80, -3200],
];

export const STREAM: [number, number][] = [
  [78, 28],
  [82, -8],
  [80, -44],
  [84, -80],
  [88, -118],
  // Bends into the river before the ridge; it used to run on under the rock wall and stop there.
  [95.6, -132],
];

/** Brook between the treehouse and Oakstead. */
export const CREEK = { z: -136.4, x0: -30, x1: -2, half: 1.85 };

/** Short outlet from the village pond. Stops in open grass, clear of every house. */
export const TOWN_DRAIN: [number, number][] = [
  [-94, -174],
  [-86, -168],
  [-80, -164],
];

/**
 * Brook through the West Gate (a "river" opening): rises in a spring inside the valley, runs along one side
 * of the passage so the walkway stays dry, and sinks into stones beyond. Points from the ridge ellipse at
 * angle 0.92π, offset 3–4.6 m to the side of the gate's centre-line.
 */
export const WEST_BROOK: [number, number][] = [
  [-201.0, 39.3],
  [-212.4, 43.0],
  [-224.0, 46.2],
  [-235.6, 49.2],
  [-247.4, 51.8],
  [-259.2, 53.8],
];

export const WATER_RUNS: { pts: [number, number][]; half: number }[] = [
  { pts: RIVER, half: 3.35 },
  { pts: STREAM, half: 1.85 },
  { pts: TOWN_DRAIN, half: 1.25 },
  { pts: WEST_BROOK, half: 1.4 },
  { pts: HORN_WHITEWATER, half: HORN_WHITEWATER_HALF },
];

function distSeg(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((x - ax) * dx + (z - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

/** 1 at the centre-line, 0 at `reach` metres past the bank. */
export function waterU(x: number, z: number, reach = 2.4) {
  let best = 0;
  for (const run of WATER_RUNS) {
    const pts = run.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const pad = run.half + reach;
      if (x < Math.min(a[0], b[0]) - pad || x > Math.max(a[0], b[0]) + pad || z < Math.min(a[1], b[1]) - pad || z > Math.max(a[1], b[1]) + pad) continue;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - Math.max(0, d - run.half * 0.55) / (run.half * 0.45 + reach);
      if (u > best) best = u;
    }
  }
  return Math.max(0, Math.min(1, best));
}

/**
 * Run 116: nearest running water for the ambience: closeness 0..1 (1 within the banks, 0 at `reach` m past them),
 * a level by run size (river > stream > drain/brook) and the nearest point (for stereo pan).
 */
export function runNear(x: number, z: number, reach = 16): { u: number; level: number; px: number; pz: number } {
  let best = { u: 0, level: 0, px: x, pz: z };
  for (const run of WATER_RUNS) {
    const pts = run.pts;
    const pad = run.half + reach;
    const level = run.half > 3 ? 0.5 : run.half > 1.6 ? 0.42 : 0.3;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      if (x < Math.min(a[0], b[0]) - pad || x > Math.max(a[0], b[0]) + pad || z < Math.min(a[1], b[1]) - pad || z > Math.max(a[1], b[1]) + pad) continue;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const px = a[0] + dx * t;
      const pz = a[1] + dz * t;
      const u = Math.max(0, Math.min(1, 1 - Math.max(0, Math.hypot(x - px, z - pz) - run.half) / reach));
      if (u * level > best.u * best.level) best = { u, level, px, pz };
    }
  }
  return best;
}

/** 1 in the creek channel, 0 on the grassy bank. */
export function creekU(x: number, z: number) {
  const pad = CREEK.half + 1.15;
  if (x < CREEK.x0 - pad || x > CREEK.x1 + pad) return 0;
  // Capsule, not a box: the ends round off into the spring and sink pools instead of a sheer 1.3 m cut.
  const dx = Math.max(0, CREEK.x0 - x, x - CREEK.x1);
  const d = Math.hypot(dx * 1.15, z - CREEK.z);
  return Math.max(0, Math.min(1, 1 - d / pad));
}

/** How much to sink the earth so water sits in a bed, not on the grass (Run 556: softer Hermite bank slope). */
export function waterCarve(x: number, z: number) {
  const wu = waterU(x, z, 2.5);
  const ws = smoothBankProfile(wu);
  let y = ws > 0 ? ws * 1.58 : 0;
  const cu = creekU(x, z);
  const cs = smoothBankProfile(cu);
  if (cs > 0) y = Math.max(y, cs * 1.35);
  return y;
}

/** Run 556: downstream water flow velocity at (x, z) on any river/stream/whitewater run or the creek. */
export function waterFlowAt(x: number, z: number) {
  return waterFlowOnRuns(WATER_RUNS, CREEK, x, z);
}

/**
 * Run 93: the drawn river ribbons, so grass can tell when a blade would stand in the water itself. waterU only
 * knows the centre-lines; the ribbon is smoothed and its height follows the banks, so 17 blades stood in the
 * east stream while hundreds of bank blades with the same waterU were dry. LushRiver registers each ribbon here,
 * and SpringHead its welling pool.
 */
const ribbons = new Map<string, { pos: number[]; idx: number[] }>();
let ribbonCells: Map<string, [string, number][]> | null = null;
const RC = 8;
export function registerWaterRibbon(key: string, pos: ArrayLike<number>, idx: ArrayLike<number>, ox = 0, oy = 0, oz = 0) {
  const p = Array.from(pos);
  for (let i = 0; i < p.length; i += 3) {
    p[i]! += ox;
    p[i + 1]! += oy;
    p[i + 2]! += oz;
  }
  ribbons.set(key, { pos: p, idx: Array.from(idx) });
  ribbonCells = null;
}
function cellsOf() {
  if (ribbonCells) return ribbonCells;
  const m = new Map<string, [string, number][]>();
  for (const [k, r] of ribbons) {
    for (let t = 0; t < r.idx.length; t += 3) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let j = 0; j < 3; j++) {
        const v = r.idx[t + j]! * 3;
        x0 = Math.min(x0, r.pos[v]!); x1 = Math.max(x1, r.pos[v]!);
        z0 = Math.min(z0, r.pos[v + 2]!); z1 = Math.max(z1, r.pos[v + 2]!);
      }
      for (let i = Math.floor(x0 / RC); i <= Math.floor(x1 / RC); i++)
        for (let j = Math.floor(z0 / RC); j <= Math.floor(z1 / RC); j++) {
          const c = `${i},${j}`;
          let l = m.get(c);
          if (!l) m.set(c, (l = []));
          l.push([k, t]);
        }
    }
  }
  return (ribbonCells = m);
}
/** Height of a drawn river surface over (x, z), or null if no ribbon covers the point. */
export function waterSurfaceAt(x: number, z: number): number | null {
  if (!ribbons.size) return null;
  const list = cellsOf().get(`${Math.floor(x / RC)},${Math.floor(z / RC)}`);
  if (!list) return null;
  let best: number | null = null;
  for (const [k, t] of list) {
    const r = ribbons.get(k)!;
    const a = r.idx[t]! * 3, b = r.idx[t + 1]! * 3, c = r.idx[t + 2]! * 3;
    const ax = r.pos[a]!, az = r.pos[a + 2]!, bx = r.pos[b]!, bz = r.pos[b + 2]!, cx = r.pos[c]!, cz = r.pos[c + 2]!;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = u * r.pos[a + 1]! + v * r.pos[b + 1]! + (1 - u - v) * r.pos[c + 1]!;
    if (best == null || y > best) best = y;
  }
  return best;
}

// Numeric version for per-impact rain queries: no temporary string keys.
let rainCells: Map<number, [string, number][]> | null = null;
let rainCellsFor: Map<string, [string, number][]> | null = null;
/** -Infinity when no drawn river covers the point. */
export function rainWaterSurfaceAt(x: number, z: number): number {
  if (!ribbons.size) return -Infinity;
  const cells = cellsOf();
  if (!rainCells || rainCellsFor !== cells) {
    rainCells = new Map();
    for (const [k, list] of cells) {
      const comma = k.indexOf(",");
      const i = Number(k.slice(0, comma)), j = Number(k.slice(comma + 1));
      rainCells.set((i + 32768) * 65536 + (j + 32768), list);
    }
    rainCellsFor = cells;
  }
  const list = rainCells.get((Math.floor(x / RC) + 32768) * 65536 + (Math.floor(z / RC) + 32768));
  if (!list) return -Infinity;
  let best = -Infinity;
  for (let n = 0; n < list.length; n++) {
    const entry = list[n]!;
    const r = ribbons.get(entry[0])!;
    const t = entry[1];
    const a = r.idx[t]! * 3, b = r.idx[t + 1]! * 3, c = r.idx[t + 2]! * 3;
    const ax = r.pos[a]!, az = r.pos[a + 2]!, bx = r.pos[b]!, bz = r.pos[b + 2]!, cx = r.pos[c]!, cz = r.pos[c + 2]!;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = u * r.pos[a + 1]! + v * r.pos[b + 1]! + (1 - u - v) * r.pos[c + 1]!;
    if (y > best) best = y;
  }
  return best;
}
