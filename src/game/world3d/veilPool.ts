import { VEIL, VEIL_ISLE, VEIL_STONES } from "./hidden";

/**
 * NUM-189: The Veil Pool keeps its pond. The island had grown into a steep lump where wild relief piled on top,
 * and the pond bowl followed the uneven land. One level serves the drawn water, the bed and the swimmer.
 */
export const VEIL_WATER_Y = -0.25;
export const VEIL_OUT = 27.5;

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const veilSmooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function nearVeil(x: number, z: number) {
  const dx = x - VEIL.x, dz = z - VEIL.z;
  return dx * dx + dz * dz < VEIL_OUT * VEIL_OUT;
}

/** Radius of the drawn LushPond surface in direction a. */
export function veilWaterRadius(a: number) {
  return VEIL.r * 0.96 * 0.86 * (1 + 0.06 * Math.sin(a * 3 + VEIL.x));
}

/** 1 on the rocky back (west) of the island, 0 on the gentle grassy front. */
export function veilRocky(x: number, z: number) {
  const a = Math.atan2(z - VEIL_ISLE.z, x - VEIL_ISLE.x);
  const c = Math.max(0, Math.cos(a - 3.55));
  return c * c * c;
}

/** Distance from the island's water line: negative on the island. */
export function veilIsleEdge(x: number, z: number) {
  const dx = x - VEIL_ISLE.x, dz = z - VEIL_ISLE.z;
  const a = Math.atan2(dz, dx);
  const shore = 6.15 + 0.42 * Math.sin(2 * a + 0.7) + 0.25 * Math.cos(3 * a - 0.4) - 0.85 * veilRocky(x, z);
  return Math.hypot(dx, dz) - shore;
}

export function veilGround(x: number, z: number, original: number) {
  if (!nearVeil(x, z)) return original;
  const dx = x - VEIL.x, dz = z - VEIL.z;
  const d = Math.hypot(dx, dz);
  const a = Math.atan2(dz, dx);
  // The bank crosses the water line inside the drawn disc, so no gap shows at the disc's edge.
  const shore = veilWaterRadius(a) - 1.15;
  const W = VEIL_WATER_Y;
  let bed: number;
  if (d <= shore) {
    const depth = 0.22 * veilSmooth(0, 1.25, shore - d) + 1.33 * veilSmooth(1.0, 4.8, shore - d);
    bed = W - depth;
  } else {
    const bank = 0.48 + 0.035 * Math.sin(a * 3 + 1.2) + 0.025 * Math.cos(a * 5);
    bed = W + bank * veilSmooth(shore, shore + 2.6, d);
  }

  const e = veilIsleEdge(x, z);
  const id = Math.hypot(x - VEIL_ISLE.x, z - VEIL_ISLE.z);
  let y = bed;
  if (e < 2.6) {
    let isle: number;
    if (e < 0) {
      const t = clamp((id - 2.75) / Math.max(0.1, id - e - 2.75));
      const rock = veilRocky(x, z);
      // Smooth descent; the back side has a soft rocky bench part way down.
      const base = t * t * (3 - 2 * t);
      const bench = 0.055 * Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI) ** 2 * rock;
      const h = 1.28 + 0.035 * Math.sin(x * 0.8) * Math.cos(z * 0.7) * (1 - t);
      isle = W + Math.max(0, h * (1 - base) + bench) * (t >= 1 ? 0 : 1);
    } else {
      isle = lerp(W, bed, veilSmooth(0, 2.6, e));
    }
    // Meet the outer shallows continuously if profiles overlap (they do not on the present layout).
    y = e < 0 ? isle : Math.max(bed, isle);
  }

  // Blend the outer bank back into the surrounding meadow before the end of the cliff trail.
  const blend = 1 - veilSmooth(20.2, VEIL_OUT, d);
  return lerp(original, y, blend);
}

/** Radius of the flat top of a crossing stone. */
export const VEIL_STONE_R = 0.78;

export function veilStoneTop(x: number, z: number): number | null {
  if (!nearVeil(x, z)) return null;
  for (const [sx, sz] of VEIL_STONES) {
    if (Math.hypot(x - sx, z - sz) < VEIL_STONE_R) return VEIL_WATER_Y + 0.2;
  }
  return null;
}
