/**
 * NUM-187: hand-drawn fantasy map look. Parchment washes for the ground and a dark teal sea (used by the base paint),
 * plus ink coast lines with fading lines out in the water. Deterministic: only terrain and fixed noise.
 */
import { SEA_Y, islandBiome, snowW, vnoise, volcanoW } from "./world3d/island/islandShape";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

/** Rainy marsh weight (the rain climate spot). */
export function marshW(x: number, z: number) {
  return 1 - sstep(230, 480, Math.hypot(x + 860, z + 860));
}

type RGB = [number, number, number];
const PAPER: RGB = [231, 200, 143];

function wash(c: RGB, to: RGB, f: number) {
  c[0] = mix(c[0], to[0], f);
  c[1] = mix(c[1], to[1], f);
  c[2] = mix(c[2], to[2], f);
}

/** Parchment ground colour at a land pixel. slope = terrain steepness. */
export function parchmentLand(x: number, z: number, h: number, slope: number, kind: number, out: RGB) {
  const c: RGB = [PAPER[0], PAPER[1], PAPER[2]];
  const bio = islandBiome(x, z);
  const sn = snowW(x, z);
  const vol = volcanoW(x, z);
  const marsh = marshW(x, z);
  const n1 = vnoise(x * 0.0045 + 3.1, z * 0.0045 - 1.7);
  const n2 = vnoise(x * 0.013 - 5.3, z * 0.013 + 2.9);

  // Soft grass wash over all low land, a little uneven like watercolour.
  const grass = (1 - sstep(120, 190, h)) * (0.55 + 0.25 * n1);
  wash(c, [198, 177, 108], grass * 0.43);
  // Forest: deeper olive wash.
  wash(c, [139, 135, 77], Math.min(1, bio.pine * 0.95) * 0.55);
  // Desert: warm ochre.
  wash(c, [222, 184, 112], Math.min(1, bio.dry * 1.15) * 0.95);
  // Marsh: dull grey-green with darker pools.
  if (marsh > 0.02) {
    wash(c, [118, 128, 92], marsh * 0.75);
    const pool = vnoise(x * 0.02 + 21, z * 0.02 - 13);
    if (pool > 0.62) wash(c, [86, 104, 92], marsh * (pool - 0.62) * 2.2);
  }
  // High rock: light brown wash.
  wash(c, [176, 150, 112], sstep(90, 170, h) * 0.45);
  // Volcano: dark scorched brown-red.
  wash(c, [104, 70, 54], vol * 0.72);
  // Snow: pale cold wash, still on paper.
  wash(c, [245, 244, 237], sn * 0.96);
  // Beach sand.
  const sand = (1 - sstep(SEA_Y + 0.8, SEA_Y + 2.8, h)) * (1 - sn * 0.6);
  wash(c, [232, 214, 166], sand * 0.85);
  if (kind === 1) wash(c, [196, 168, 116], 0.35);

  // Paper grain and gentle stains.
  const grain = (n2 - 0.5) * 0.07 + (vnoise(x * 0.09, z * 0.09) - 0.5) * 0.05;
  const stain = (vnoise(x * 0.0016 + 9, z * 0.0016 - 4) - 0.5) * 0.08;
  const rock = sstep(0.5, 1.0, slope) * 0.12 * (1 - sand);
  for (let k = 0; k < 3; k++) c[k] = c[k]! * (1 + grain + stain - rock);
  // Soft hillshade from the north-west, kept light so it stays a drawing.
  out[0] = c[0];
  out[1] = c[1];
  out[2] = c[2];
}

/** Dark teal sea, lighter near the shore; rivers and lakes a muted blue-green ink wash. */
export function parchmentWater(h: number, kind: number, out: RGB) {
  if (kind === 2) {
    out[0] = 92;
    out[1] = 128;
    out[2] = 128;
    return;
  }
  const depth = clamp01((SEA_Y - h) / 9);
  out[0] = mix(105, 77, depth);
  out[1] = mix(158, 137, depth);
  out[2] = mix(151, 134, depth);
}

/** Distance (in pixels) from each water pixel to the nearest land pixel, chamfer 3-4. Land = 0. */
export function waterDistance(land: Uint8Array, W: number, H: number): Float32Array {
  const INF = 1e6;
  const d = new Float32Array(W * H);
  for (let n = 0; n < d.length; n++) d[n] = land[n] ? 0 : INF;
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= H ? INF : d[j * W + i]!);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const n = j * W + i;
      if (d[n] === 0) continue;
      d[n] = Math.min(d[n]!, at(i - 1, j) + 3, at(i, j - 1) + 3, at(i - 1, j - 1) + 4, at(i + 1, j - 1) + 4);
    }
  for (let j = H - 1; j >= 0; j--)
    for (let i = W - 1; i >= 0; i--) {
      const n = j * W + i;
      if (d[n] === 0) continue;
      d[n] = Math.min(d[n]!, at(i + 1, j) + 3, at(i, j + 1) + 3, at(i + 1, j + 1) + 4, at(i - 1, j + 1) + 4);
    }
  for (let n = 0; n < d.length; n++) d[n] = d[n]! / 3;
  return d;
}

/**
 * Ink coast: a dark line right on the shore, then 2-3 thinner lines out in the water that fade as they go.
 * Lines wobble slightly with noise so they look penned by hand.
 */
export function drawInkCoast(px: Uint8ClampedArray, land: Uint8Array, W: number, H: number, seaOnly?: Uint8Array) {
  const dist = waterDistance(land, W, H);
  const lines: [number, number, number][] = [
    [1.2, 2.5, 1.0],
    [4.0, 1.0, 0.62],
    [7.2, 0.9, 0.38],
    [10.6, 0.8, 0.2],
  ];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const n = j * W + i;
      if (land[n]) continue;
      if (seaOnly && !seaOnly[n]) continue;
      const wob = (vnoise(i * 0.08, j * 0.08) - 0.5) * 0.9;
      const dd = dist[n]! + wob;
      let a = 0;
      for (const [c, wdt, al] of lines) {
        const t = 1 - Math.abs(dd - c) / wdt;
        if (t > 0) a = Math.max(a, al * Math.min(1, t * 1.6));
      }
      if (a <= 0) continue;
      const o = n * 4;
      px[o] = mix(px[o]!, 22, a);
      px[o + 1] = mix(px[o + 1]!, 26, a);
      px[o + 2] = mix(px[o + 2]!, 26, a);
    }
  }
  // Darken the land edge itself a touch so the coast reads as drawn.
  for (let j = 1; j < H - 1; j++) {
    for (let i = 1; i < W - 1; i++) {
      const n = j * W + i;
      if (!land[n]) continue;
      if (!(land[n - 1] && land[n + 1] && land[n - W] && land[n + W])) {
        const o = n * 4;
        px[o] = mix(px[o]!, 40, 0.45);
        px[o + 1] = mix(px[o + 1]!, 34, 0.45);
        px[o + 2] = mix(px[o + 2]!, 24, 0.45);
      }
    }
  }
}

/**
 * Rivers and lakes in ink: pale blue-grey wash with a dark bank line. Narrow streams (few pixels across) are drawn
 * darker so thin creeks still read, which makes rivers look like they taper toward their sources.
 * Paths: dotted ink trail along road pixels.
 */
export function drawInkRiversAndPaths(px: Uint8ClampedArray, kinds: Uint8Array, W: number, H: number, idx: (i: number, j: number) => number) {
  const river = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) river[j * W + i] = kinds[idx(i, j)] === 2 ? 1 : 0;
  // Distance from river edge inward.
  const inv = new Uint8Array(W * H);
  for (let n = 0; n < inv.length; n++) inv[n] = river[n] ? 0 : 1;
  const din = waterDistance(inv, W, H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const n = j * W + i;
      const o = n * 4;
      if (river[n]) {
        // local width estimate: look across up to 6 px
        let wdt = 0;
        for (let d = 1; d <= 6; d++) {
          if ((i - d >= 0 && river[n - d]) || (i + d < W && river[n + d])) wdt++;
          if ((j - d >= 0 && river[n - d * W]) || (j + d < H && river[n + d * W])) wdt++;
        }
        const thin = wdt < 5;
        const edge = din[n]! <= 1.2;
        let c: RGB = thin ? [70, 104, 112] : [120, 150, 150];
        if (edge) c = [34, 40, 36];
        px[o] = c[0];
        px[o + 1] = c[1];
        px[o + 2] = c[2];
        continue;
      }
    }
  }
}

/** Dotted ink trails along the dirt paths (pathU), dots spaced along the map grid. */
export function drawDottedPaths(g: CanvasRenderingContext2D, W: number, H: number, pathU: (x: number, z: number) => number, toWorld: (i: number, j: number) => [number, number], land: Uint8Array) {
  g.save();
  g.fillStyle = "rgba(70, 48, 24, 0.85)";
  for (let j = 1; j < H - 1; j++) {
    for (let i = 1; i < W - 1; i++) {
      if (!land[j * W + i]) continue;
      const [x, z] = toWorld(i, j);
      const u = pathU(x, z);
      if (u < 0.55) continue;
      // Keep only the middle of the path so the dots form one line.
      const [xl] = [pathU(x - 9, z)];
      if (pathU(x - 9, z) > u + 0.02 || pathU(x + 9, z) > u + 0.02 || pathU(x, z - 9) > u + 0.02 || pathU(x, z + 9) > u + 0.02) continue;
      void xl;
      if ((i + j) % 3 !== 0) continue;
      g.beginPath();
      g.arc(i + 0.5, j + 0.5, 0.75, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

/**
 * NUM-187: dotted ink trails drawn straight along the path lines (PATH_RUNS), since sampling pixels misses thin paths.
 * Dots are spaced evenly along each run and only placed on dry land.
 */
export function drawDottedPathRuns(
  g: CanvasRenderingContext2D,
  runs: { pts: [number, number][]; half: number }[],
  toPx: (x: number, z: number) => [number, number],
  land: Uint8Array,
  W: number,
  H: number,
) {
  g.save();
  g.fillStyle = "rgba(66, 44, 22, 0.88)";
  const spacing = 3.6;
  for (const run of runs) {
    if (run.half < 0.8) continue; // tiny animal trails stay off the map
    let carry = spacing * 0.5;
    for (let i = 0; i < run.pts.length - 1; i++) {
      const [ax, az] = run.pts[i]!;
      const [bx, bz] = run.pts[i + 1]!;
      const a = toPx(ax, az);
      const b = toPx(bx, bz);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      for (let d = carry; d < len; d += spacing) {
        const t = d / len;
        const x = a[0] + (b[0] - a[0]) * t;
        const y = a[1] + (b[1] - a[1]) * t;
        const ii = Math.floor(x), jj = Math.floor(y);
        if (ii < 0 || jj < 0 || ii >= W || jj >= H || !land[jj * W + ii]) continue;
        g.beginPath();
        g.arc(x, y, 0.8, 0, Math.PI * 2);
        g.fill();
      }
      carry = (carry - len) % spacing;
      while (carry < 0) carry += spacing;
    }
  }
  g.restore();
}
