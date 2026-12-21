// NUM-105 (Kal, Dec 19 t1772u-t1777u): grass is shorter, thinner and brighter across most of the map; sword swings
// only trim a small neat bit; richer, slightly darker green patches sit around trees and in meadow/woodland spots;
// little clusters of stem-with-a-side-leaf plants and scattered wildflowers. Pure data + placement (no three.js),
// so the rules are unit-testable; the drawing lives in meadowFoliage105.tsx.
import { TREES, fieldHeight, pathU, pondU, standingInWater } from "./field";
import { grassBlock, sampleGrass, vnoise } from "./lush/grid";
import { landW } from "./lands";

/** Blade shape multipliers vs the old look (height 0.66x, width 0.64x). */
export const BLADE_HEIGHT_K = 0.66;
export const BLADE_WIDTH_K = 0.64;
// NUM-105 follow-up (Kal, Dec 21 t1784u-t1787u): "more grass like every place thats not rocky", "brighter to",
// "thinner", "every thing brighter pls!". Blades are ~0.70x of the previous width again (0.64 x 0.70 = 0.45 of the
// original), and dirt / earth patches on non-rocky ground grow grass again (rock, water banks, roads, snow, desert
// stay as they were).
export const BLADE_WIDTH_K_PREV = 0.64;
export const BLADE_WIDTH_THIN = 0.7;
/** Density multiplier for the blade tiers (desktop / iPad). */
export const GRASS_DENSITY_K = { high: 1.35, low: 1.15 } as const;
/** Previous sunlit greens (NUM-105 first pass), kept for tests. */
export const PREV_GREENS = { dark: "#477a2c", base: "#6faa36", light: "#a8cc46", sun: "#c2d24c", tip: "#d2dc5e" } as const;

/** Old tier sizes, kept so tests can prove the new blades are shorter and thinner. */
export const OLD_TIERS = {
  high: [
    { id: "a", width: 0.045, height: 0.44 },
    { id: "b", width: 0.075, height: 0.52 },
    { id: "c", width: 0.12, height: 0.6 },
  ],
  low: [
    { id: "a", width: 0.055, height: 0.38 },
    { id: "b", width: 0.085, height: 0.46 },
  ],
} as const;

/** Sword trim: was a 1.7 m circle mown down to 20% height. Now a small neat trim. */
export const OLD_CUT = { radius: 1.7, shorten: 0.8 } as const;
export const GRASS_TRIM = {
  /** Radius (m) of one swing's trim. */
  radius: 0.8,
  /** How much of the blade height a full trim takes off (0.42 => blades keep ~58% of their height). */
  shorten: 0.42,
  /** How much of the blade width a full trim takes off. */
  narrow: 0.15,
  /** Grass clippings thrown per swing. */
  clippings: 4,
} as const;

/** Brighter, livelier sunlit greens (old -> new), shared by the ground turf and the blade roots. */
export const OLD_GREENS = { dark: "#3b6428", base: "#5f8a34", light: "#9aaf42", sun: "#b3b84a", tip: "#c4c85a" } as const;
export const BRIGHT_GREENS = { dark: "#549129", base: "#7cbb34", light: "#b6da45", sun: "#d0e04e", tip: "#e0ea62" } as const;

/** Richer, slightly darker green for patches round trees and in meadow/woodland spots. */
export const DARK_PATCH_GREEN: [number, number, number] = [0.2, 0.43, 0.15];
export const DARK_PATCH_MAX = 0.55;

function sat(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Tree spots bucketed into 12 m cells: TREES (r is a random 0..pi there, so the canopy uses scale s) plus every
// registered tree solid list (LushForest groves, variety trees, ancient trees...). Rebuilt when the lists change.
const CELL = 12;
let treeGrid: Map<string, { x: number; z: number; r: number }[]> | null = null;
let treeSig = "";
let treeChecked = -1e9;
type Solids = Map<string, { x: number; z: number; r: number }[]>;
let solidsRef: Solids | null = null;

function signature(solids: Solids | null) {
  if (!solids) return "t" + TREES.length;
  let s = "t" + TREES.length;
  for (const [k, list] of solids) s += "|" + k + ":" + list.length;
  return s;
}

function buildTreeGrid(solids: Solids | null) {
  const g = new Map<string, { x: number; z: number; r: number }[]>();
  const add = (x: number, z: number, r: number) => {
    const k = Math.floor(x / CELL) + "," + Math.floor(z / CELL);
    const l = g.get(k) ?? [];
    l.push({ x, z, r });
    g.set(k, l);
  };
  for (const t of TREES) add(t.x, t.z, 2.6 + t.s * 1.3);
  if (solids) for (const [key, list] of solids) {
    if (/rock|archery|sunRing|ruins|mossHouse|woodsCave|farTower|teepee/i.test(key)) continue;
    for (const t of list) if (t.r > 0.15 && t.r < 2.5) add(t.x, t.z, 2.4 + t.r * 4.5);
  }
  return g;
}

/** 0..1 how much a spot is inside a tree's shaded, richer-green ring. */
export function treePatch(x: number, z: number, solids?: Solids | null) {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  if (solids !== undefined) solidsRef = solids;
  if (!treeGrid || (now - treeChecked > 1500 && signature(solidsRef) !== treeSig)) {
    treeChecked = now;
    treeSig = signature(solidsRef);
    treeGrid = buildTreeGrid(solidsRef);
  }
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  let best = 0;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const list = treeGrid.get(cx + i + "," + (cz + j));
      if (!list) continue;
      for (const t of list) {
        const d = Math.hypot(x - t.x, z - t.z);
        if (d < t.r * 0.35) best = Math.max(best, 1);
        else if (d < t.r) best = Math.max(best, 1 - sat(t.r * 0.35, t.r, d));
      }
    }
  return best;
}

/** 0..1 soft darker-green spots in meadows and woodland (~7-14 m across), independent of trees. */
export function spotPatch(x: number, z: number) {
  const n = vnoise(x * 0.085 + 5.7, z * 0.085 - 2.9) * 0.65 + vnoise(x * 0.16 - 8.1, z * 0.16 + 4.3) * 0.35;
  return sat(0.6, 0.74, n);
}

/** Lands where the turf is not green meadow: keep their own look (snow, sand, rock, ruins, swamp). */
export function nonGreenLand(x: number, z: number) {
  return Math.min(1, landW(x, z, "snow") * 2 + landW(x, z, "desert") * 2 + landW(x, z, "mount") * 1.5 + landW(x, z, "ruins") * 1.5 + landW(x, z, "swamp") * 1.2);
}

/** 0..DARK_PATCH_MAX strength of the darker green patch at (x, z). */
export function darkGrassPatch(x: number, z: number, solids?: Solids | null) {
  const green = 1 - nonGreenLand(x, z);
  if (green <= 0.01) return 0;
  const p = Math.max(treePatch(x, z, solids) * 0.9, spotPatch(x, z) * 0.7);
  return Math.min(DARK_PATCH_MAX, p * DARK_PATCH_MAX * 1.6) * green;
}

/** Tint an rgb triple toward the richer darker green by the patch strength. */
export function applyDarkPatch(x: number, z: number, c: { r: number; g: number; b: number }, solids?: Solids | null) {
  const a = darkGrassPatch(x, z, solids);
  if (a <= 0.005) return c;
  const [pr, pg, pb] = DARK_PATCH_GREEN;
  // Keep brightness mostly, shift hue to a deeper green: multiply so lighting/mottle stays.
  const lum = (c.r + c.g + c.b) / 3;
  const tr = pr * (0.55 + lum * 1.1), tg = pg * (0.55 + lum * 1.1), tb = pb * (0.55 + lum * 1.1);
  c.r += (tr - c.r) * a;
  c.g += (tg - c.g) * a;
  c.b += (tb - c.b) * a;
  return c;
}

// ---- Foliage placement -------------------------------------------------------------------------------------------

export type FoliageSpot = { x: number; z: number; y: number; s: number; yaw: number; kind: number };

function hash(ix: number, iz: number, k: number) {
  let h = (ix * 374761393 + iz * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function grassy(x: number, z: number, min: number) {
  if (sampleGrass(x, z) < min || grassBlock(x, z) === 0) return false;
  if (pathU(x, z) > 0.05 || pondU(x, z) > 0.05 || standingInWater(x, z)) return false;
  return true;
}

export const FOLIAGE_CELL = 9;

/**
 * Leafy stem plants: a jittered 9 m grid picks cluster centres (some cells), each with 4-8 little plants.
 * They like tree patches and woodland edges a bit more, and skip snow / sand / rock lands.
 */
export function stemClusters(cx: number, cz: number, radius: number, low = false): FoliageSpot[] {
  const out: FoliageSpot[] = [];
  const i0 = Math.floor((cx - radius) / FOLIAGE_CELL), i1 = Math.floor((cx + radius) / FOLIAGE_CELL);
  const j0 = Math.floor((cz - radius) / FOLIAGE_CELL), j1 = Math.floor((cz + radius) / FOLIAGE_CELL);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const px = (i + 0.2 + hash(i, j, 1) * 0.6) * FOLIAGE_CELL;
      const pz = (j + 0.2 + hash(i, j, 2) * 0.6) * FOLIAGE_CELL;
      if (Math.hypot(px - cx, pz - cz) > radius) continue;
      const like = 0.16 + treePatch(px, pz) * 0.3 + spotPatch(px, pz) * 0.2;
      if (hash(i, j, 3) > like * (low ? 0.7 : 1)) continue;
      if (nonGreenLand(px, pz) > 0.3 || !grassy(px, pz, 0.35)) continue;
      const n = (low ? 3 : 4) + Math.floor(hash(i, j, 4) * (low ? 3 : 5));
      for (let k = 0; k < n; k++) {
        const a = hash(i, j, 10 + k) * Math.PI * 2;
        const d = Math.sqrt(hash(i, j, 30 + k)) * 0.9;
        const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
        if (!grassy(x, z, 0.25)) continue;
        out.push({ x, z, y: fieldHeight(x, z) - 0.02, s: 0.8 + hash(i, j, 50 + k) * 0.5, yaw: hash(i, j, 70 + k) * Math.PI * 2, kind: 0 });
      }
    }
  return out;
}

export const FLOWER_CELL = 11;
export const FLOWER_KINDS_105 = 4; // daisy, buttercup, pink, purple

/** Scattered wildflower spots in sunny grassy areas: small drifts of 3-7 blooms, one main colour each. */
export function flowerSpots(cx: number, cz: number, radius: number, low = false): FoliageSpot[] {
  const out: FoliageSpot[] = [];
  const i0 = Math.floor((cx - radius) / FLOWER_CELL), i1 = Math.floor((cx + radius) / FLOWER_CELL);
  const j0 = Math.floor((cz - radius) / FLOWER_CELL), j1 = Math.floor((cz + radius) / FLOWER_CELL);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const px = (i + 0.15 + hash(i, j, 101) * 0.7) * FLOWER_CELL;
      const pz = (j + 0.15 + hash(i, j, 102) * 0.7) * FLOWER_CELL;
      if (Math.hypot(px - cx, pz - cz) > radius) continue;
      if (hash(i, j, 103) > (low ? 0.3 : 0.42)) continue;
      if (nonGreenLand(px, pz) > 0.25 || !grassy(px, pz, 0.45)) continue;
      if (treePatch(px, pz) > 0.6) continue; // sunny spots, not deep under a canopy
      const kind = Math.floor(hash(i, j, 104) * FLOWER_KINDS_105) % FLOWER_KINDS_105;
      const n = (low ? 3 : 3) + Math.floor(hash(i, j, 105) * (low ? 3 : 5));
      for (let k = 0; k < n; k++) {
        const a = hash(i, j, 110 + k) * Math.PI * 2;
        const d = Math.sqrt(hash(i, j, 130 + k)) * 1.3;
        const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
        if (!grassy(x, z, 0.3)) continue;
        // mostly the drift's colour, now and then a neighbour colour
        const kk = hash(i, j, 150 + k) < 0.8 ? kind : (kind + 1) % FLOWER_KINDS_105;
        out.push({ x, z, y: fieldHeight(x, z) - 0.02, s: 1.25 + hash(i, j, 170 + k) * 0.55, yaw: hash(i, j, 190 + k) * Math.PI * 2, kind: kk });
      }
    }
  return out;
}
