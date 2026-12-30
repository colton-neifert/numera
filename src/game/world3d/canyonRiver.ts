/** NUM-172: the open river south of Oakstead. Shared by terrain, water, movement and maps. */
import { NOTCH_X, RIVER_Z } from "./canyonData";

export const GORGE_SEGMENTS = [
  { x0: -250, x1: -20, half: 3.15 },
  { x0: 20, x1: 175, half: 3.05 },
] as const;
export const GORGE_FLOW_SPEED = 0.38;
export const GORGE_OUTER = 4.9;
/** Length of the rounded pool at each open end of a reach. */
export const GORGE_END_ROUND = 4.5;
// (bank blend distance is GORGE_BANK_OUT below)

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
  // The rounded end pools stay carved (the old 3 m fade left the tips uncut, so the water ended on a flat shelf).
  return gorgeSmooth(s.x0, s.x0 + 1.0, x) * gorgeSmooth(s.x1, s.x1 - 1.0, x) *
    gorgeSmooth(1.3, 4.8, Math.abs(x - NOTCH_X));
}

export function gorgeHalf(x: number, side: number) {
  const s = gorgeSegment(x);
  if (!s) return 0;
  const wave = side < 0
    ? 0.30 * Math.sin(x * 0.16 + 0.7) + 0.16 * Math.sin(x * 0.37 + 2.1)
    : 0.30 * Math.sin(x * 0.13 + 2.8) + 0.16 * Math.sin(x * 0.31 + 0.4);
  // NUM-172: the ends used to stop at 35% width on a straight cross-cut. Round them off into a pool instead:
  // a circular cap over the last GORGE_END_ROUND metres, closing to a point at the very end.
  const dEnd = Math.min(x - s.x0, s.x1 - x);
  const u = Math.max(0, Math.min(1, dEnd / GORGE_END_ROUND));
  const end = Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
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
  if (d <= -GORGE_BANK_OUT || d >= GORGE_BANK_OUT) return Infinity;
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
    // gorgeRise is 0 at the centre and 1 at the shore, so the bed meets the water line at the edge.
    y = surface - gorgeDepth(x) * (1 - gorgeRise(q));
  } else {
    const d = Math.abs(z - RIVER_Z);
    const half = gorgeHalf(x, z - RIVER_Z);
    const t = (d - half) / (GORGE_BANK_OUT - half);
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

/* ---- NUM-172: level water surface per reach, and helpers shared by terrain, water, movement ---- */

/** Distance from the centre line where the banks have fully blended back into the meadow. */
export const GORGE_BANK_OUT = 8.2;
const SURF_STEP = 0.5;
const SURF_X0 = -252;
const SURF_N = Math.round((178 - SURF_X0) / SURF_STEP) + 1;
let surfTable: Float32Array | null = null;

/**
 * Build the water level once from the ground as it was before the bed was carved: the average of the two banks
 * 3.4 m either side of the centre line, smoothed along the river so the surface never steps. Each reach is its own.
 */
export function buildGorgeSurface(open: (x: number, z: number) => number) {
  const raw = new Float32Array(SURF_N);
  for (let i = 0; i < SURF_N; i++) {
    const x = SURF_X0 + i * SURF_STEP;
    raw[i] = (open(x, RIVER_Z - 3.4) + open(x, RIVER_Z + 3.4)) / 2;
  }
  const out = new Float32Array(SURF_N);
  for (let i = 0; i < SURF_N; i++) {
    const x = SURF_X0 + i * SURF_STEP;
    const seg = gorgeSegment(x) ?? (x < 0 ? GORGE_SEGMENTS[0] : GORGE_SEGMENTS[1]);
    let s = 0, w = 0;
    for (let k = -8; k <= 8; k++) {
      const xx = Math.max(seg.x0, Math.min(seg.x1, x + k * SURF_STEP));
      const j = Math.max(0, Math.min(SURF_N - 1, Math.round((xx - SURF_X0) / SURF_STEP)));
      const ww = 9 - Math.abs(k);
      s += raw[j]! * ww;
      w += ww;
    }
    out[i] = s / w;
  }
  bridgeJunction(out);
  surfTable = out;
  return out;
}

export function gorgeSurfaceReady() {
  return surfTable != null;
}

/** Level (across the channel) water height at x. */
export function gorgeSurface(x: number) {
  const t = surfTable;
  if (!t) return 0;
  const f = Math.max(0, Math.min(SURF_N - 1, (x - SURF_X0) / SURF_STEP));
  const i = Math.min(SURF_N - 2, Math.floor(f));
  const u = f - i;
  return t[i]! * (1 - u) + t[i + 1]! * u;
}

/** Inside the drawn water (bed below the surface), with the channel fully cut. */
export function gorgeInWater(x: number, z: number) {
  if (Math.abs(z - RIVER_Z) >= GORGE_OUTER) return false;
  if (gorgeWeight(x) < 0.5) return false;
  return gorgeQ(x, z) < 1;
}

/** Half-width of the water at x on the side of z (for drawing the ribbon). */
export function gorgeWaterHalf(x: number, z: number) {
  return gorgeHalf(x, z - RIVER_Z);
}

/** Depth of water over the carved bed (0 on dry ground or outside the cut channel). */
export function gorgeWaterDepth(x: number, z: number, ground: number) {
  if (!gorgeInWater(x, z)) return 0;
  return Math.max(0, gorgeSurface(x) - ground);
}

/** Deeper than this and the hero swims instead of wading. */
export const GORGE_SWIM_DEPTH = 1.0;

/** The slab puzzle's stone (canyon.tsx): 3.2 m wide, 4.4 m across the river, 0.4 m thick. */
export const GORGE_SLAB = { x: -40, hx: 1.6, hz: 2.2, top: 0.12 };
export function onGorgeSlab(x: number, z: number) {
  return Math.abs(x - GORGE_SLAB.x) < GORGE_SLAB.hx && Math.abs(z - RIVER_Z) < GORGE_SLAB.hz;
}
/** Top of the raised slab: just above the water, so it is a dry way across. */
export function gorgeSlabDeckY() {
  return gorgeSurface(GORGE_SLAB.x) + GORGE_SLAB.top;
}

/**
 * NUM-172: where the north-south vale river crosses the east reach (x ~ 63.6), its carved channel pulled the
 * bank samples down, so the gorge surface sagged to about -0.98 and rose again: a dip with a dry gap where the
 * vale water sank and faded. Carry one steady level across the crossing instead: from the west shoulder the
 * surface never drops, and it climbs gently (well under 5 cm per metre) to meet the east shoulder.
 */
export const GORGE_JOIN_W = 54.5;
export const GORGE_JOIN_E = 73.5;
function bridgeJunction(out: Float32Array) {
  const at = (x: number) => {
    const f = Math.max(0, Math.min(SURF_N - 1, (x - SURF_X0) / SURF_STEP));
    const i = Math.min(SURF_N - 2, Math.floor(f));
    return out[i]! * (1 - (f - i)) + out[i + 1]! * (f - i);
  };
  const yw = at(GORGE_JOIN_W);
  const ye = at(GORGE_JOIN_E);
  for (let i = 0; i < SURF_N; i++) {
    const x = SURF_X0 + i * SURF_STEP;
    if (x <= GORGE_JOIN_W || x >= GORGE_JOIN_E) continue;
    const t = (x - GORGE_JOIN_W) / (GORGE_JOIN_E - GORGE_JOIN_W);
    const line = yw + (ye - yw) * t;
    if (line > out[i]!) out[i] = line;
  }
}

/** NUM-172: perpendicular distance from the vale river near its crossing with the gorge river by Oakstead. */
export function oaksteadValeDistance(x: number, z: number) {
  const cx = 70 + (z + 268) * (22 / 72);
  return Math.abs(x - cx) / Math.hypot(1, 22 / 72);
}

/** True where a trunk or stone of the given radius would stand in either river near Oakstead. */
export function riverChannelBlocked(x: number, z: number, margin = 0) {
  if (gorgeWeight(x) > 0) {
    const half = gorgeHalf(x, z - RIVER_Z) * 1.04;
    if (Math.abs(z - RIVER_Z) <= half + margin) return true;
  }
  if (x > 48 && x < 82 && z > -310 && z < -268) {
    // The vale ribbon is 7 m wide, varying by up to 8%.
    if (oaksteadValeDistance(x, z) <= 3.5 * 1.08 + margin) return true;
  }
  return false;
}
