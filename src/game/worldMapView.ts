/**
 * NUM-187 DETAILED MAP: the tilted map camera and the illustrated map features (pure, no DOM / three, so node tests
 * can load them).
 *
 * Camera: the flat map is leaned back by MAP_TILT_DEG around its left-right axis and seen in perspective, so the far
 * (north) edge is a little narrower than the near (south) edge. mapProject / mapUnproject are exact inverses, so a
 * tap, the cursor, the hero marker and labels all land on the same world spot.
 *
 * Features: trees, side-view mountains, town houses and the castle are placed from the shared height, coast, biome,
 * snow and climate functions, so later coast / snow changes show up on the map automatically.
 */
import {
  ALDERHAVEN_SITE,
  BLOCK_RIDGES,
  DUSKSPIRE_SITE,
  SEA_Y,
  VOLCANO,
  WIND_CLIFF,
  vnoise,
  coastQ,
  coreKeep,
  islandBiome,
  islandMacro,
  snowW,
  volcanoW,
} from "./world3d/island/islandShape";
import { MAP_BOUNDS } from "./worldMapRules";
import { WAYSTONES } from "./world3d/island/waystoneRules";
import { OAKSTEAD } from "./worldMapVillage";
export { OAKSTEAD } from "./worldMapVillage";

/** How far the map leans back, in degrees (0 = straight down). Judged by eye: slight, not too much. */
export const MAP_TILT_DEG = 19;
/** Camera distance in map-heights. Larger = weaker perspective. */
const CAM_DIST = 2.6;

export type MapView = {
  /** Baked map size in map pixels. */
  W: number;
  H: number;
  /** Canvas size in device pixels. */
  cw: number;
  ch: number;
  dpr: number;
  tiltDeg?: number;
  /** Zoom 1 = whole map. Pan is the map-pixel point shown at the middle of the view. */
  zoom?: number;
  panU?: number;
  panV?: number;
};

type Fit = { s0: number; ox: number; oy: number; zoom: number; panU: number; panV: number; D: number; ct: number; st: number; W: number; H: number };

function rawProject(u: number, v: number, f: Fit): { x: number; y: number } {
  const mx = u - f.W / 2;
  const my = v - f.H / 2; // + toward the near (south) edge
  const depth = f.D - my * f.st;
  return { x: mx / depth, y: (my * f.ct) / depth };
}

export function mapFit(view: MapView): Fit {
  const { W, H, cw, ch, dpr } = view;
  const tilt = ((view.tiltDeg ?? MAP_TILT_DEG) * Math.PI) / 180;
  const f: Fit = {
    s0: 1,
    ox: 0,
    oy: 0,
    zoom: Math.max(1, view.zoom ?? 1),
    panU: view.panU ?? W / 2,
    panV: view.panV ?? H / 2,
    D: CAM_DIST * H,
    ct: Math.cos(tilt),
    st: Math.sin(tilt),
    W,
    H,
  };
  const m = 30 * dpr;
  const corners = [rawProject(0, 0, f), rawProject(W, 0, f), rawProject(0, H, f), rawProject(W, H, f)];
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  f.s0 = Math.min((cw - 2 * m) / (maxX - minX), (ch - 2 * m) / (maxY - minY));
  // Centre the untilted-fit bounding box in the canvas.
  f.ox = cw / 2 - ((minX + maxX) / 2) * f.s0;
  f.oy = ch / 2 - ((minY + maxY) / 2) * f.s0;
  return f;
}

// Screen = centre + (raw - raw(pan)) * s0 * zoom, where centre is where raw(pan) lands at zoom 1.
function screenOf(f: Fit, u: number, v: number) {
  const p = rawProject(u, v, f);
  const c = rawProject(f.panU, f.panV, f);
  const cx = f.ox + c.x * f.s0;
  const cy = f.oy + c.y * f.s0;
  return { x: cx + (p.x - c.x) * f.s0 * f.zoom, y: cy + (p.y - c.y) * f.s0 * f.zoom };
}

export function mapProject(view: MapView, u: number, v: number): { x: number; y: number } {
  return screenOf(mapFit(view), u, v);
}

/** Canvas pixel -> map pixel (may be outside the map rectangle). */
export function mapUnproject(view: MapView, sx: number, sy: number): { u: number; v: number } {
  const f = mapFit(view);
  const c = rawProject(f.panU, f.panV, f);
  const cx = f.ox + c.x * f.s0;
  const cy = f.oy + c.y * f.s0;
  const rx = c.x + (sx - cx) / (f.s0 * f.zoom);
  const ry = c.y + (sy - cy) / (f.s0 * f.zoom);
  // ry = my*ct / (D - my*st)  =>  my = ry*D / (ct + ry*st)
  const my = (ry * f.D) / (f.ct + ry * f.st);
  const depth = f.D - my * f.st;
  const mx = rx * depth;
  return { u: mx + f.W / 2, v: my + f.H / 2 };
}

/** Project many map boxes with one camera calculation. */
export function mapBoxProjector(view: MapView): (b: { x0: number; y0: number; x1: number; y1: number }) => { x0: number; y0: number; x1: number; y1: number } {
  const f = mapFit(view);
  const centre = rawProject(f.panU, f.panV, f);
  // The zoomed screen is measured around the projected centre of the base camera.
  const sx = f.s0 * f.zoom;
  const ox = f.ox + centre.x * f.s0 - centre.x * sx;
  const oy = f.oy + centre.y * f.s0 - centre.y * sx;
  return (b) => {
    const dt = f.D - (b.y0 - f.H / 2) * f.st;
    const db = f.D - (b.y1 - f.H / 2) * f.st;
    const xa = (b.x0 - f.W / 2) / dt, xb = (b.x1 - f.W / 2) / dt;
    const xc = (b.x0 - f.W / 2) / db, xd = (b.x1 - f.W / 2) / db;
    return {
      x0: ox + Math.min(xa, xb, xc, xd) * sx,
      x1: ox + Math.max(xa, xb, xc, xd) * sx,
      y0: oy + (((b.y0 - f.H / 2) * f.ct) / dt) * sx,
      y1: oy + (((b.y1 - f.H / 2) * f.ct) / db) * sx,
    };
  };
}

/** Keep the zoomed, tilted map covering the original map area (also on tall phone screens). */
export function clampPan(view: MapView): { panU: number; panV: number } {
  const W = view.W, H = view.H;
  const zoom = Math.max(1, view.zoom ?? 1);
  if (zoom <= 1.001) return { panU: W / 2, panV: H / 2 };
  const cur = { ...view, panU: Number.isFinite(view.panU) ? view.panU! : W / 2, panV: Number.isFinite(view.panV) ? view.panV! : H / 2 };
  const flat = { ...cur, zoom: 1 };
  const o = [mapProject(flat, 0, 0), mapProject(flat, W, 0), mapProject(flat, W, H), mapProject(flat, 0, H)];
  const c = [mapProject(cur, 0, 0), mapProject(cur, W, 0), mapProject(cur, W, H), mapProject(cur, 0, H)];
  const limit = (x: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, x)));
  const dy = limit(0, o[3]!.y - c[3]!.y, o[0]!.y - c[0]!.y);
  const sl = (c[3]!.x - c[0]!.x) / (c[3]!.y - c[0]!.y);
  const sr = (c[2]!.x - c[1]!.x) / (c[2]!.y - c[1]!.y);
  let minX = -Infinity, maxX = Infinity;
  for (const [l, r] of [[o[0]!, o[1]!], [o[3]!, o[2]!]] as const) {
    const left = c[0]!.x + sl * (l.y - c[0]!.y);
    const right = c[1]!.x + sr * (r.y - c[1]!.y);
    maxX = Math.min(maxX, l.x - left + sl * dy);
    minX = Math.max(minX, r.x - right + sr * dy);
  }
  const dx = limit(0, minX, maxX);
  if (Math.abs(dx) < 1e-8 && Math.abs(dy) < 1e-8) return { panU: cur.panU, panV: cur.panV };
  const p = mapProject(flat, cur.panU, cur.panV);
  const pan = mapUnproject(flat, p.x + dx / (1 - zoom), p.y + dy / (1 - zoom));
  return { panU: pan.u, panV: pan.v };
}

// ---------------------------------------------------------------------------------------------------------------
// Illustrated features

export type MapTree = { x: number; z: number; kind: "pine" | "leaf" | "snowpine"; s: number; tone: number; scattered?: boolean };
export type MapPeak = {
  x: number;
  z: number;
  h: number;
  size: number;
  snow: number;
  volcano: boolean;
  seed: number;
  /** Actual terrain peak, before a small visual stagger. */
  sourceX?: number;
  sourceZ?: number;
  squeeze?: number;
  /** One separate summit of a staggered range. */
  solitary?: boolean;
  /** Small single foothill beside a larger group. */
  foothill?: boolean;
};
export type MapHouse = { x: number; z: number; s: number; roof: string; town: string };
export type MapFeatures = { trees: MapTree[]; peaks: MapPeak[]; houses: MapHouse[]; castle: { x: number; z: number } };

function hash2(ix: number, iz: number) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export type HeightFn = (x: number, z: number) => number;

/** Ground height the map uses: the detailed field inside the heartland, the island shape outside. */
export function mapHeightWith(fieldHeight: HeightFn): HeightFn {
  return (x, z) => (coreKeep(x, z) > 0.01 ? fieldHeight(x, z) : islandMacro(x, z));
}

const B = MAP_BOUNDS;

function isLand(h: HeightFn, x: number, z: number, above = 2.2) {
  return h(x, z) > SEA_Y + above && coastQ(x, z) < 0.97;
}

/** Where woods really are: pine biome, the forest climate, leafy woods on the wooded islands and peninsula. */
export function woodAt(x: number, z: number): { pine: number; leaf: number } {
  const b = islandBiome(x, z);
  let pine = b.pine;
  let leaf = 0;
  // Silverleaf Woods and the wooded isles read as leafy trees.
  const leafy = Math.max(
    disc(x, z, 3240, 560, 520, 900) * (x > 2400 ? 1 : 0),
    disc(x, z, 1860, 920, 150, 230),
    disc(x, z, 3760, 1680, 140, 220),
    disc(x, z, 860, -1520, 220, 380),
  );
  if (leafy > 0.05) {
    leaf = Math.max(leaf, Math.max(pine, 0.55) * leafy);
    pine *= 1 - leafy;
  }
  // Heartland woods (Pinewood / forest climate) are leafy-green with some pines.
  return { pine, leaf };
}

function disc(x: number, z: number, cx: number, cz: number, rIn: number, rOut: number) {
  const t = Math.max(0, Math.min(1, (Math.hypot(x - cx, z - cz) - rIn) / (rOut - rIn)));
  return 1 - t * t * (3 - 2 * t);
}

export function* placeTreesSteps(h: HeightFn, step = 62): Generator<void, MapTree[], void> {
  const out: MapTree[] = [];
  for (let gz = B.z0; gz <= B.z1; gz += step) {
    yield;
    for (let gx = B.x0; gx <= B.x1; gx += step) {
      const ix = Math.round(gx / step), iz = Math.round(gz / step);
      const x = gx + (hash2(ix, iz) - 0.5) * step * 1.05;
      const z = gz + (hash2(iz + 17, ix - 5) - 0.5) * step * 1.05;
      const w = woodAt(x, z);
      const core = coreKeep(x, z);
      // Inside the heartland, woods follow the forest climate spot (Pinewood) and the rainy woods edges.
      let pine = w.pine, leaf = w.leaf;
      if (core > 0.02) {
        const pw = disc(x, z, -1080, -80, 200, 470);
        pine = Math.max(pine, pw * 0.8);
        leaf = Math.max(leaf, disc(x, z, -300, -230, 60, 150) * 0.7);
      }
      const snow = snowW(x, z);
      // A few snow-dusted pines at the snow edge, none deep in the snow.
      const dens = Math.max(pine, leaf) * (1 - snow * 0.55);
      if (dens < 0.12) continue;
      const clump = 0.45 + 0.55 * smooth(hash2(Math.floor(x / 190) + 3, Math.floor(z / 190) - 7));
      if (hash2(ix * 3 + 1, iz * 5 - 2) > dens * (0.55 + 0.6 * clump)) continue;
      if (!isLand(h, x, z, 3)) continue;
      const y = h(x, z);
      if (y > 120) continue;
      const sl = Math.abs(h(x + 6, z) - h(x - 6, z)) + Math.abs(h(x, z + 6) - h(x, z - 6));
      if (sl > 9) continue;
      if (volcanoW(x, z) > 0.25) continue;
      if (Math.hypot(x - OAKSTEAD.x, z - OAKSTEAD.z) < 100) continue;
      if (Math.hypot(x - ALDERHAVEN_SITE.x, z - ALDERHAVEN_SITE.z) < ALDERHAVEN_SITE.rIn) continue;
      if (Math.hypot(x - DUSKSPIRE_SITE.x, z - DUSKSPIRE_SITE.z) < DUSKSPIRE_SITE.rOut) continue;
      const kind: MapTree["kind"] = snow > 0.35 && pine >= leaf ? "snowpine" : leaf > pine ? "leaf" : "pine";
      out.push({ x, z, kind, s: 0.8 + hash2(ix - 9, iz + 4) * 0.45, tone: hash2(ix + 31, iz - 11) });
    }
  }
  if (step === 62) out.push(...(yield* placeScatteredTreesSteps(h, out)));
  return out.sort((a, b) => a.z - b.z || a.x - b.x);
}

export function placeTrees(h: HeightFn, step = 62): MapTree[] {
  const it = placeTreesSteps(h, step);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

// Same lattice and noise rules as islandPines(lite), sampled sparsely so each added tree is an actual game tree.
function pineHash(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function* placeScatteredTreesSteps(h: HeightFn, existing: MapTree[] = []): Generator<void, MapTree[], void> {
  const out: MapTree[] = [];
  const st = 17;
  // Visit small groups of lattice cells across the outer lands.
  for (let row = 0; -2900 + row * st <= 3750; row += 12) {
    yield;
    for (let col = 0; -4650 + col * st <= 4200; col += 12) {
      if (col % 48 === 0) yield;
      let found = 0;
      const offset = Math.floor(hash2(col + 91, row - 37) * 144);
      for (let n = 0; n < 32 && found < 1; n++) {
        const qn = (offset + n * 37) % 144;
        const rr = row + Math.floor(qn / 12), cc = col + (qn % 12);
        const gx = -4650 + cc * st, gz = -2900 + rr * st;
        if (gx > 4200 || gz > 3750) continue;
        if (!(gx < -1800 || gx > 2200)) continue;
        if (((Math.round(gx / st) & 1) || (Math.round(gz / st) & 1))) continue;
        const ix = Math.round(gx / st), iz = Math.round(gz / st);
        const x = gx + (pineHash(ix, iz) - 0.5) * st * 0.9;
        const z = gz + (pineHash(iz + 7, ix - 3) - 0.5) * st * 0.9;
        if (n === 0) {
          // Open meadows and deep sea have no pines; skip the whole group cheaply.
          const near = woodAt(gx + 100, gz + 100);
          const b0 = islandBiome(gx + 100, gz + 100);
          if (near.pine < 0.001 && b0.mount < 0.001) break;
        }
        const chance = pineHash(ix * 3 + 1, iz * 5 - 2);
        if (chance > 0.65) continue;
        const b = islandBiome(x, z);
        let want = b.pine * (0.35 + 0.65 * sstepMap(0.35, 0.62, vnoise(x * 0.012, z * 0.012)));
        want = Math.max(want, b.mount * 0.28 * sstepMap(0.5, 0.7, vnoise(x * 0.02 + 4, z * 0.02)));
        want *= (1 - b.dry) * (1 - b.mesa * 0.85) * (1 - volcanoW(x, z));
        if (chance > want || want < 0.001) continue;
        if (coreKeep(x, z) > 0.02 || coastQ(x, z) > 0.9) continue;
        const y = h(x, z);
        if (y < SEA_Y + 2.6 || y > 150) continue;
        const sl = Math.abs(h(x + 2, z) - h(x - 2, z)) + Math.abs(h(x, z + 2) - h(x, z - 2));
        if (sl > 3.2) continue;
        if (Math.hypot(x - WIND_CLIFF.x, z - WIND_CLIFF.z) < WIND_CLIFF.rOut + 8) continue;
        if (Math.hypot(x - ALDERHAVEN_SITE.x, z - ALDERHAVEN_SITE.z) < ALDERHAVEN_SITE.rOut) continue;
        if (Math.hypot(x - DUSKSPIRE_SITE.x, z - DUSKSPIRE_SITE.z) < DUSKSPIRE_SITE.rOut) continue;
        found++;
        if (snowW(x, z) > 0.5) continue;
        if (existing.some((t) => Math.abs(t.x - x) < 110 && Math.abs(t.z - z) < 110)) continue;
        out.push({ x, z, kind: "pine", s: 0.8 + pineHash(ix - 9, iz + 4) * 0.3, tone: hash2(ix + 31, iz - 11), scattered: true });
      }
    }
  }
  return out;
}

export function placeScatteredTrees(h: HeightFn, existing: MapTree[] = []): MapTree[] {
  const it = placeScatteredTreesSteps(h, existing);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

function sstepMap(a: number, b: number, x: number) {
  return smooth(Math.max(0, Math.min(1, (x - a) / (b - a))));
}

function smooth(v: number) {
  return v * v * (3 - 2 * v);
}

/** Side-view mountains at the real high points: local maxima of the shared height, plus points along the ridges. */
export function* placePeaksSteps(h: HeightFn): Generator<void, MapPeak[], void> {
  const st = 40, R = 230;
  const cand: MapPeak[] = [];
  for (let z = B.z0; z <= B.z1; z += st) {
    yield;
    for (let x = B.x0; x <= B.x1; x += st) {
      const y = h(x, z);
      if (y < 58) continue;
      let best = true;
      for (let dz = -R; dz <= R && best; dz += st) {
        for (let dx = -R; dx <= R && best; dx += st) {
          if (dx * dx + dz * dz > R * R) continue;
          if (h(x + dx, z + dz) > y + 0.01) best = false;
        }
      }
      if (!best) continue;
      if (!isLand(h, x, z)) continue;
      cand.push(mkPeak(x, z, y, cand.length));
    }
  }
  // Ridges: add a peak every ~260 m along each blocking ridge if none is already close.
  for (const r of BLOCK_RIDGES) {
    yield;
    for (let k = 0; k < r.pts.length; k++) {
      yield;
      const [x, z] = r.pts[k]!;
      let bx = x, bz = z, by = h(x, z);
      for (let dz = -80; dz <= 80; dz += 20) for (let dx = -80; dx <= 80; dx += 20) {
        const y = h(x + dx, z + dz);
        if (y > by) { by = y; bx = x + dx; bz = z + dz; }
      }
      if (by < 50) continue;
      if (cand.some((p) => Math.hypot(p.x - bx, p.z - bz) < 240)) continue;
      cand.push(mkPeak(bx, bz, by, cand.length + 50));
    }
  }
  cand.sort((a, b) => a.z - b.z || a.x - b.x);
  // Neighbouring samples on the same Eastreach crest are one mountain.
  const kept: MapPeak[] = [];
  for (const p of cand) {
    if (p.x > 3000 && p.x < 3400 && p.z < 800) {
      const near = kept.findIndex((q) => q.x > 3000 && q.x < 3400 && Math.hypot(q.x - p.x, q.z - p.z) < 140);
      if (near >= 0) {
        if (p.h > kept[near]!.h) kept[near] = p;
        continue;
      }
    }
    kept.push(p);
  }
  let east = 0;
  for (const p of kept) {
    p.sourceX = p.x;
    p.sourceZ = p.z;
    if (p.x > 3000 && p.x < 3400 && p.z < 800) {
      const offsets = [-95, 105, -110, 115, 135, -80];
      let off = offsets[east++ % offsets.length]!;
      // Keep the southern ridge safely clear of the woods label to its west.
      if (p.z > 600) off = 145;
      if (isLand(h, p.x + off, p.z, 3)) p.x += off;
    }
  }

  // The central spine below Frost Lookout and Wind Cliff: one continuous chain of overlapping drawn summits.
  const spine = (p: MapPeak) => !p.volcano && p.x >= -650 && p.x <= 1000 && p.z >= 700 && p.z <= 1250;
  if (kept.some(spine)) {
    const rest = kept.filter((p) => !spine(p));
    const range: [number, number, number][] = [
      [-500, 1190, 0.88],
      [-20, 1240, 0.88],
      [230, 1200, 1.10],
      [650, 1080, 0.86],
      [-330, 1230, 0.82],
      [70, 1260, 0.90],
      [490, 1150, 0.88],
      [850, 1060, 0.86],
    ];
    const crest = (x: number) => 1160 - 100 * sstepMap(150, 850, x);
    // Connecting saddles between the existing summits.
    for (let x = -600, i = 0; x <= 1080; x += 140, i++) {
      range.push([x, crest(x) + [-35, 25, 0][i % 3]!, [0.76, 0.94, 0.84, 1.0][i % 4]!]);
    }
    range.sort((a, b) => a[0] - b[0]);
    const originals = new Map<number, number>([-500, -20, 230, 650, -330, 70, 490, 850].map((x, i) => [x, 200 + i]));
    range.forEach(([x0, z0, size0], i) => {
      let x = x0, z = z0, size = size0;
      if (!isLand(h, x, z, 3)) {
        // Nudge an end summit inward rather than breaking off the chain.
        x = x0 > 0 ? x0 - 150 : x0 + 150;
        if (!isLand(h, x, z, 3)) return;
      }
      const end = x < -600 || x > 1060;
      if (end) size *= 0.82;
      const y = h(x, z);
      rest.push({ x, z, h: y, size, snow: 1, volcano: false, seed: originals.get(x0) ?? 400 + i, sourceX: x, sourceZ: z, squeeze: 1.12 + (i % 3) * 0.06, solitary: true });
    });
    kept.splice(0, kept.length, ...rest);
  }

  // A handful of small foothills around the big groups, always on dry land and clear of named places.
  const added: MapPeak[] = [];
  const spots: [number, number, number][] = [
    [-2980, 620, 0.43], [-2260, 850, 0.36], [-2860, 1000, 0.3],
    [3560, -430, 0.4], [3650, 180, 0.46], [3500, 570, 0.32], [3000, -1080, 0.34],
    [-1320, 2430, 0.43], [-1330, 2180, 0.32], [240, 2210, 0.44], [-520, 2680, 0.3],
    [850, 1370, 0.42], [-650, 1330, 0.38], [300, 1480, 0.32],
  ];
  for (const [x, z, size] of spots) {
    if (!kept.some((p) => !p.volcano && p.size >= 0.85 && Math.hypot(p.x - x, p.z - z) < 1100)) continue;
    if (!isLand(h, x, z, 3) || !isLand(h, x - 150, z, 3) || !isLand(h, x + 150, z, 3) || !isLand(h, x, z - 220, 3)) continue;
    if (volcanoW(x, z) > 0.3) continue;
    if (WAYSTONES.some((w) => Math.abs(w.x - x) < 260 && z - w.z < 360 && w.z - z < 150)) continue;
    if (Math.hypot(x - 300, z - 460) < 350) continue;
    const y = h(x, z);
    added.push({ x, z, h: y, size, snow: Math.max(snowW(x, z), y > 175 ? 0.6 : 0), volcano: false, seed: 300 + added.length, sourceX: x, sourceZ: z, foothill: true });
  }
  kept.push(...added);

  // Far (north, small z) first so nearer mountains overlap them.
  kept.sort((a, b) => a.z - b.z || a.x - b.x);
  return kept;
}

export function placePeaks(h: HeightFn): MapPeak[] {
  const it = placePeaksSteps(h);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

function mkPeak(x: number, z: number, y: number, seed: number): MapPeak {
  const vol = volcanoW(x, z) > 0.5 || Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < VOLCANO.r * 0.45;
  const snow = Math.max(snowW(x, z), y > 175 ? 0.6 : 0);
  const size = Math.max(0.55, Math.min(1.35, (y - 30) / 120));
  return { x, z, h: y, size, snow: vol ? 0 : snow, volcano: vol, seed };
}

export function placeHouses(oakstead: { x: number; z: number }[] = []): MapHouse[] {
  const out: MapHouse[] = [];
  // Actual Oakstead lots, converted to world space by the field's village transform.
  oakstead.forEach((p, i) => out.push({ x: p.x, z: p.z, s: 1, roof: i % 3 === 0 ? "#c46a3c" : "#b5563a", town: "oakstead" }));
  // Ringhold: houses in rings inside the round wall.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    out.push({ x: 500 + Math.cos(a) * 40, z: 30 + Math.sin(a) * 40, s: 0.9, roof: "#8a4a3a", town: "ringhold" });
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    out.push({ x: 500 + Math.cos(a) * 24, z: 30 + Math.sin(a) * 24, s: 0.85, roof: "#9a5638", town: "ringhold" });
  }
  return out;
}

export function buildMapFeatures(h: HeightFn, oakstead: { x: number; z: number }[] = []): MapFeatures {
  const it = buildMapFeatureSteps(h, oakstead);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

export function* buildMapFeatureSteps(h: HeightFn, oakstead: { x: number; z: number }[] = []): Generator<void, MapFeatures, void> {
  const peaks = yield* placePeaksSteps(h);
  const trees = yield* placeTreesSteps(h);
  return { trees, peaks, houses: placeHouses(oakstead), castle: { x: DUSKSPIRE_SITE.x, z: DUSKSPIRE_SITE.z } };
}
