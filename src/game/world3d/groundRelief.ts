/**
 * Run 331 GROUND_RELIEF (Payton: "I don't want just a bunch of flat earth. There are potholes and all kinds of stuff
 * around the world. All you have that isn't flat is a few mountain type things"): the small and medium scale shape
 * of the ground, laid on top of the big hills. PURE MATH (no three.js / React) so node tests can load it.
 *
 *  roll : gentle rolling bumps and dips (30 m, 13 m and 6 m swells) plus long low ridges, about +-1.2 m in all.
 *  feat : single features on a jittered 18 m grid: shallow potholes / hollows with a low rim, dirt mounds (little
 *         piles) and rocky humps. Each is its own smooth bell, never a spike.
 *
 * field.ts multiplies them by a mask (zero on paths, house pads, water, the keep, points of interest...) so everything
 * authored stays level and walkable. Steepest slope of the sum is about 0.45 (the horse's limit is 0.8).
 */

function h2(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise, 0..1. */
function vn(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz);
  const b = h2(ix + 1, iz);
  const c = h2(ix, iz + 1);
  const d = h2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export const FEAT_CELL = 18;

export type Feat = { kind: "pit" | "mound" | "hump"; x: number; z: number; r: number; h: number };

/** The feature (at most one) owned by grid cell (i, j). Pure and deterministic. */
export function featOfCell(i: number, j: number): Feat | null {
  const k = h2(i * 7 + 13, j * 11 - 5);
  if (k > 0.78) return null;
  const x = (i + 0.2 + 0.6 * h2(i + 101, j - 17)) * FEAT_CELL;
  const z = (j + 0.2 + 0.6 * h2(i - 29, j + 61)) * FEAT_CELL;
  const s = h2(i * 3 - 71, j * 5 + 7);
  if (k < 0.3) return { kind: "pit", x, z, r: 2.3 + s * 2.2, h: -(0.32 + s * 0.34) };
  if (k < 0.58) return { kind: "mound", x, z, r: 1.9 + s * 1.7, h: 0.34 + s * 0.42 };
  return { kind: "hump", x, z, r: 4.5 + s * 3.5, h: 0.5 + s * 0.45 };
}

function bell(d: number, r: number) {
  if (d >= r) return 0;
  const t = 1 - d / r;
  return t * t * (3 - 2 * t);
}

/** Gentle rolling relief, metres (about -1.2 .. +1.3). */
export function reliefRoll(x: number, z: number) {
  const a = (vn(x / 34 + 3.1, z / 34 - 7.3) - 0.5) * 1.5;
  const b = (vn(x / 13 - 9.7, z / 13 + 2.4) - 0.5) * 0.8;
  const c = (vn(x / 6.2 + 5.5, z / 6.2 - 1.8) - 0.5) * 0.24;
  // Long low ridges (ridged noise): thin crests that snake across the plain.
  const rn = 1 - Math.abs(vn(x / 58 + 21.7, z / 58 - 11.3) * 2 - 1);
  const ridge = Math.pow(rn, 4) * 0.8;
  return a + b + c + ridge;
}

/**
 * Run 425 LAND_VARIETY (Payton: more highs and lows): broad, gentle hills and dips (about 60-90 m across, +-1.8 m)
 * round the start and Oakstead. `near` weights it: full within 150 m of (0,-60), gone past 250 m. Pure math; field.ts
 * multiplies it by the feature mask (zero on paths, pads, water and points of interest) so everything authored stays level.
 */
export function reliefSwell(x: number, z: number) {
  const d = Math.hypot(x, z + 60);
  const near = 1 - ramp(150, 250, d);
  if (near <= 0) return 0;
  const a = (vn(x / 78 + 41.3, z / 78 - 17.9) - 0.5) * 2.6;
  const b = (vn(x / 46 - 5.1, z / 46 + 29.7) - 0.5) * 1.0;
  return (a + b) * near;
}

/** Potholes, dirt mounds and rocky humps, metres. */
export function reliefFeat(x: number, z: number) {
  const ci = Math.floor(x / FEAT_CELL);
  const cj = Math.floor(z / FEAT_CELL);
  let y = 0;
  for (let i = ci - 1; i <= ci + 1; i++) {
    for (let j = cj - 1; j <= cj + 1; j++) {
      const f = featOfCell(i, j);
      if (!f) continue;
      const d = Math.hypot(x - f.x, z - f.z);
      if (d >= f.r * 1.25) continue;
      y += f.h * bell(d, f.r);
      // A pothole has a low raised lip of thrown-up earth just outside the bowl.
      if (f.kind === "pit" && d > f.r * 0.8) y += 0.09 * bell(Math.abs(d - f.r * 1.02), f.r * 0.26);
    }
  }
  return y;
}

/** What the ground looks like here, for the colour pass: how pit-like and how mound-like (0..1 each). */
export function reliefFeatLook(x: number, z: number) {
  const ci = Math.floor(x / FEAT_CELL);
  const cj = Math.floor(z / FEAT_CELL);
  let pit = 0;
  let mound = 0;
  let hump = 0;
  for (let i = ci - 1; i <= ci + 1; i++) {
    for (let j = cj - 1; j <= cj + 1; j++) {
      const f = featOfCell(i, j);
      if (!f) continue;
      const d = Math.hypot(x - f.x, z - f.z);
      if (d >= f.r * 1.25) continue;
      const w = bell(d, f.r * 1.15);
      if (f.kind === "pit") pit = Math.max(pit, w);
      else if (f.kind === "mound") mound = Math.max(mound, w);
      else hump = Math.max(hump, w);
    }
  }
  return { pit, mound, hump };
}

/** Smooth 0..1 ramp. */
export function ramp(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export { vn as reliefNoise };
