/** NUM-172: the open river south of Oakstead. Shared by terrain, water, movement and maps. */
import { NOTCH_X, RIVER_Z } from "./canyonData";

export const GORGE_SEGMENTS = [
  { x0: -250, x1: -20, half: 3.15 },
  { x0: 20, x1: 175, half: 3.05 },
] as const;
export const GORGE_FLOW_SPEED = 0.38;
export const GORGE_OUTER = 4.9;

export function gorgeSmooth(a: number, b: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function gorgeSegment(x: number) {
  if (x >= -250 && x <= -20) return GORGE_SEGMENTS[0];
  if (x >= 20 && x <= 175) return GORGE_SEGMENTS[1];
  return null;
}

/** The western reach runs east from the falls; the higher eastern reach runs west toward the vale river. */
export function gorgeFlow(x: number): { x: number; z: number; speed: number } {
  return { x: x < 0 ? 1 : -1, z: 0, speed: GORGE_FLOW_SPEED };
}

/** How fully the channel is cut: rounded ends, and the original fallen-trunk crossing left as it was. */
export function gorgeWeight(x: number) {
  const s = gorgeSegment(x);
  if (!s) return 0;
  return gorgeSmooth(s.x0, s.x0 + 3, x) * gorgeSmooth(s.x1, s.x1 - 3, x) *
    gorgeSmooth(1.3, 4.8, Math.abs(x - NOTCH_X));
}

export function gorgeHalf(x: number, side: number) {
  const s = gorgeSegment(x);
  if (!s) return 0;
  const wave = side < 0
    ? 0.30 * Math.sin(x * 0.16 + 0.7) + 0.16 * Math.sin(x * 0.37 + 2.1)
    : 0.30 * Math.sin(x * 0.13 + 2.8) + 0.16 * Math.sin(x * 0.31 + 0.4);
  const end = 0.35 + 0.65 * Math.min(gorgeSmooth(s.x0, s.x0 + 3, x), gorgeSmooth(s.x1, s.x1 - 3, x));
  return (s.half + wave) * end;
}

export function gorgeDepth(x: number) {
  // Old stepping-stone crossings and a few natural fords stay shallow.
  let ford = 0;
  for (const c of [-86, -62, -165, 105]) ford = Math.max(ford, 1 - gorgeSmooth(1.5, 7, Math.abs(x - c)));
  const deep = 1.28 + 0.04 * Math.sin(x * 0.11);
  return deep + (0.58 - deep) * ford;
}

/** 0 at the centre line, 1 at the water's edge; Infinity away from the two reaches. */
export function gorgeQ(x: number, z: number) {
  const d = z - RIVER_Z;
  if (d <= -GORGE_OUTER || d >= GORGE_OUTER) return Infinity;
  const half = gorgeHalf(x, d);
  return half > 0 ? Math.abs(d) / half : Infinity;
}

/** Cross-section relative to the water surface. */
export function gorgeProfile(x: number, z: number, original: number, surface: number) {
  const q = gorgeQ(x, z);
  if (!Number.isFinite(q)) return original;
  const w = gorgeWeight(x);
  if (w <= 0) return original;
  let y: number;
  if (q < 1) {
    // Broad deep middle, shallow shelves at both banks, flat tangents at centre and shore.
    // Integral of a rounded slope: lower peak grade than a single smoothstep.
    y = surface - gorgeDepth(x) * gorgeRise(q);
  } else {
    const d = Math.abs(z - RIVER_Z);
    const half = gorgeHalf(x, z - RIVER_Z);
    const t = (d - half) / (GORGE_OUTER - half);
    // A low bank contains the water even where the surrounding meadow falls away.
    const rim = surface + 0.10;
    if (t < 0.3) y = surface + 0.10 * gorgeSmooth(0, 0.3, t);
    else y = rim + (original - rim) * gorgeSmooth(0.3, 1, t);
  }
  return original + (y - original) * w;
}

/** 0..1 rise with gentler middle gradient: smooth ramps over the outer thirds, even slope between. */
function gorgeRise(q: number) {
  // Blend an even slope with a smoother curve while retaining zero slope at both ends.
  // Two symmetric halves; derivative starts and ends at zero.
  const a = 0.22;
  const v = 1 / (1 - a); // normalise area
  if (q < a) return v * (q * q) / (2 * a);
  if (q <= 1 - a) return v * (q - a / 2);
  return 1 - v * (1 - q) * (1 - q) / (2 * a);
}
