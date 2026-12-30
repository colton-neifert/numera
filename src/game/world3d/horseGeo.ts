// Run 158 b28 SMOOTH_HORSE (Payton: the horse "looks boxy"): sculpted sweep geometry for the horse. Each part is an
// elliptical cross-section swept along a smooth centre line in the horse's YZ plane (the body, neck, head, legs, mane,
// tail), with per-vertex colour, so a part is one smooth mesh instead of stacked boxes and cylinders. Built once.
import * as THREE from "three";

/** A sample: centre (y, z), half-width rx (x), half-height ry (perpendicular to the line in YZ), colour. */
export type Ring = { y: number; z: number; rx: number; ry: number; c?: string; x?: number };

function cr(a: number, b: number, c: number, d: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

/**
 * Sweep. `sub` Catmull-Rom steps between samples, `radial` points round each ring. Ends are capped by the first and
 * last samples (give them a tiny radius for a rounded tip). `tint(x, y, z, nx, ny, nz, base)` may change a colour.
 */
export function sweep(
  rings: Ring[],
  radial = 12,
  sub = 3,
  tint?: (p: THREE.Vector3, n: THREE.Vector3, base: THREE.Color) => void,
) {
  const S: Ring[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[Math.max(0, i - 1)]!;
    const b = rings[i]!;
    const c = rings[i + 1]!;
    const d = rings[Math.min(rings.length - 1, i + 2)]!;
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      S.push({
        y: cr(a.y, b.y, c.y, d.y, t),
        z: cr(a.z, b.z, c.z, d.z, t),
        x: cr(a.x ?? 0, b.x ?? 0, c.x ?? 0, d.x ?? 0, t),
        rx: Math.max(0.002, cr(a.rx, b.rx, c.rx, d.rx, t)),
        ry: Math.max(0.002, cr(a.ry, b.ry, c.ry, d.ry, t)),
        c: t < 0.5 ? b.c : c.c,
      });
    }
  }
  S.push(rings[rings.length - 1]!);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color();
  const n = S.length;
  for (let i = 0; i < n; i++) {
    const s = S[i]!;
    const p0 = S[Math.max(0, i - 1)]!;
    const p1 = S[Math.min(n - 1, i + 1)]!;
    let ty = p1.y - p0.y;
    let tz = p1.z - p0.z;
    const tl = Math.hypot(ty, tz) || 1;
    ty /= tl;
    tz /= tl;
    // side = +x; up = t x side, in the YZ plane: (0, tz, -ty).
    const uy = tz;
    const uz = -ty;
    base.set(s.c ?? "#ffffff");
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      pos.push((s.x ?? 0) + cx * s.rx, s.y + uy * sy * s.ry, s.z + uz * sy * s.ry);
      col.push(base.r, base.g, base.b);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      idx.push(a, b, c, b, d, c); // NUM-167: outward winding
    }
  }
  // Caps: a centre point at each end.
  const capAt = (i: number, flip: boolean) => {
    const s = S[i]!;
    const ci = pos.length / 3;
    pos.push(s.x ?? 0, s.y, s.z);
    base.set(s.c ?? "#ffffff");
    col.push(base.r, base.g, base.b);
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      if (flip) idx.push(ci, b, a);
      else idx.push(ci, a, b);
    }
  };
  capAt(0, true);
  capAt(n - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (tint) {
    const P = g.attributes.position as THREE.BufferAttribute;
    const N = g.attributes.normal as THREE.BufferAttribute;
    const C = g.attributes.color as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    const nn = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      nn.fromBufferAttribute(N, i);
      c.setRGB(C.getX(i), C.getY(i), C.getZ(i));
      tint(p, nn, c);
      C.setXYZ(i, c.r, c.g, c.b);
    }
  }
  g.computeBoundingSphere();
  return g;
}

const cache = new Map<string, THREE.BufferGeometry>();
function once(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

export const HORSE_COAT = "#4a2c1a"; // Run 318 HORSE_BROWN (Payton 2026-11-26): dark brown coat, white mane (was white with black spots)
const COAT = HORSE_COAT;
const BELLY = "#3c2314";
const DARK = "#1a1612";
const MANE = "#f4f0e8";
const MUZZLE = "#2e1b10";
const BLAZE = "#f7f4ee";
const HORSE_SPOTS = false;
const SPOT = new THREE.Color("#1a1612");

/** Appaloosa-style rounded black patches on the white coat. */
function spotted(p: THREE.Vector3, c: THREE.Color, scale = 2.2) {
  if (!HORSE_SPOTS) return;
  const fx = p.x * scale;
  const fy = p.y * scale;
  const fz = p.z * scale;
  const cx = Math.floor(fx + 10);
  const cy = Math.floor(fy + 10);
  const cz = Math.floor(fz + 10);
  let best = 9;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ix = cx + dx;
        const iy = cy + dy;
        const iz = cz + dz;
        const h = Math.sin(ix * 12.9898 + iy * 78.233 + iz * 37.719) * 43758.5453;
        const r = h - Math.floor(h);
        if (r < 0.58) continue;
        const jx = Math.sin(ix * 3.1 + iy) * 0.28;
        const jy = Math.sin(iy * 5.2 + iz) * 0.28;
        const jz = Math.sin(iz * 4.3 + ix) * 0.28;
        const rad = 0.2 + r * 0.18;
        const d = Math.hypot(fx - (ix + 0.5 + jx), fy - (iy + 0.5 + jy), fz - (iz + 0.5 + jz)) / rad;
        if (d < best) best = d;
      }
    }
  }
  if (best < 1) {
    const k = best < 0.65 ? 1 : 1 - (best - 0.65) / 0.35;
    c.lerp(SPOT, k);
  }
}

/** Body in root space: deep chest, sprung barrel, round rump (top under the saddle at y ~1.28). */
export function horseBodyGeo() {
  return once("body", () =>
    sweep(
      [
        { z: -0.9, y: 0.98, rx: 0.02, ry: 0.02, c: COAT },
        { z: -0.86, y: 0.97, rx: 0.17, ry: 0.22, c: COAT },
        { z: -0.74, y: 0.96, rx: 0.25, ry: 0.32, c: COAT },
        { z: -0.52, y: 0.95, rx: 0.285, ry: 0.34, c: COAT },
        { z: -0.2, y: 0.935, rx: 0.31, ry: 0.335, c: COAT },
        { z: 0.15, y: 0.945, rx: 0.305, ry: 0.32, c: COAT },
        { z: 0.45, y: 0.99, rx: 0.3, ry: 0.32, c: COAT },
        { z: 0.68, y: 0.99, rx: 0.27, ry: 0.29, c: COAT },
        { z: 0.84, y: 0.95, rx: 0.18, ry: 0.21, c: COAT },
        { z: 0.9, y: 0.92, rx: 0.02, ry: 0.02, c: COAT },
      ],
      16,
      4,
      (p, n, c) => {
        if (n.y < -0.35) c.lerp(new THREE.Color(BELLY), Math.min(1, (-n.y - 0.35) * 2));
        spotted(p, c, 2.15);
      },
    ),
  );
}

/** Neck in the neck group's space (rises forward from the withers to the poll). */
export function horseNeckGeo() {
  return once("neck", () =>
    sweep(
      [
        { y: -0.2, z: 0.2, rx: 0.2, ry: 0.3, c: COAT },
        { y: -0.02, z: 0.04, rx: 0.2, ry: 0.29, c: COAT },
        { y: 0.2, z: -0.14, rx: 0.17, ry: 0.24, c: COAT },
        { y: 0.42, z: -0.33, rx: 0.135, ry: 0.19, c: COAT },
        { y: 0.6, z: -0.48, rx: 0.115, ry: 0.15, c: COAT },
        { y: 0.68, z: -0.55, rx: 0.06, ry: 0.06, c: COAT },
      ],
      12,
      3,
      (p, n, c) => spotted(p, c, 2.4),
    ),
  );
}

/** Head (neck-group space): wide cheeks, long tapering face, soft muzzle, white blaze down the front. */
export function horseHeadGeo() {
  return once("head", () =>
    sweep(
      [
        { y: 0.74, z: -0.47, rx: 0.03, ry: 0.03, c: COAT },
        { y: 0.71, z: -0.51, rx: 0.11, ry: 0.11, c: COAT },
        { y: 0.65, z: -0.6, rx: 0.13, ry: 0.15, c: COAT },
        { y: 0.57, z: -0.73, rx: 0.115, ry: 0.13, c: COAT },
        { y: 0.48, z: -0.87, rx: 0.092, ry: 0.105, c: COAT },
        { y: 0.41, z: -0.98, rx: 0.085, ry: 0.092, c: MUZZLE },
        { y: 0.37, z: -1.04, rx: 0.07, ry: 0.07, c: MUZZLE },
        { y: 0.355, z: -1.065, rx: 0.02, ry: 0.02, c: MUZZLE },
      ],
      12,
      3,
      (p, n, c) => {
        if (Math.abs(p.x) < 0.035 && n.z < -0.25 && n.y > 0.15 && p.z < -0.6 && p.z > -0.95) c.set(BLAZE);
        if (p.z > -0.95) spotted(p, c, 2.6);
      },
    ),
  );
}

/** Mane (neck space): a flat ribbon of hair along the crest, falling to the right side. */
export function horseManeGeo() {
  return once("mane", () =>
    sweep(
      [
        { y: 0.08, z: 0.14, x: 0.02, rx: 0.02, ry: 0.02, c: MANE },
        { y: 0.27, z: -0.02, x: 0.05, rx: 0.045, ry: 0.07, c: MANE },
        { y: 0.47, z: -0.21, x: 0.05, rx: 0.045, ry: 0.075, c: MANE },
        { y: 0.65, z: -0.39, x: 0.04, rx: 0.04, ry: 0.065, c: MANE },
        { y: 0.79, z: -0.5, x: 0.02, rx: 0.03, ry: 0.04, c: MANE },
        { y: 0.76, z: -0.62, x: 0, rx: 0.035, ry: 0.03, c: MANE }, // forelock
        { y: 0.68, z: -0.66, x: 0, rx: 0.01, ry: 0.01, c: MANE },
      ],
      8,
      3,
    ),
  );
}

/** Tail (tail-group space): a full dock arching out, then a long switch falling to the hocks. */
export function horseTailGeo() {
  return once("tail", () =>
    sweep(
      [
        { y: 0.0, z: -0.04, rx: 0.07, ry: 0.07, c: MANE },
        { y: -0.02, z: 0.08, rx: 0.075, ry: 0.08, c: MANE },
        { y: -0.16, z: 0.17, rx: 0.1, ry: 0.11, c: MANE },
        { y: -0.42, z: 0.21, rx: 0.12, ry: 0.1, c: MANE },
        { y: -0.66, z: 0.2, rx: 0.1, ry: 0.08, c: MANE },
        { y: -0.82, z: 0.17, rx: 0.04, ry: 0.035, c: MANE },
        { y: -0.86, z: 0.16, rx: 0.01, ry: 0.01, c: MANE },
      ],
      9,
      3,
    ),
  );
}

/**
 * Leg parts (leg group space, origin at the hip/shoulder pivot). Upper: a muscled forearm/gaskin from inside the
 * body to the knee/hock pivot at y -0.36. Lower (knee group space): a slim cannon, a rounder fetlock and the pastern.
 */
export function horseUpperLegGeo(front: boolean) {
  return once(`upper${front}`, () =>
    sweep(
      front
        ? [
            { y: 0.16, z: 0.0, rx: 0.05, ry: 0.05, c: COAT },
            { y: 0.1, z: 0.0, rx: 0.13, ry: 0.15, c: COAT },
            { y: -0.08, z: -0.01, rx: 0.11, ry: 0.13, c: COAT },
            { y: -0.26, z: 0.0, rx: 0.075, ry: 0.085, c: COAT },
            { y: -0.38, z: 0.01, rx: 0.07, ry: 0.075, c: DARK },
            { y: -0.42, z: 0.01, rx: 0.03, ry: 0.03, c: DARK },
          ]
        : [
            { y: 0.16, z: 0.02, rx: 0.06, ry: 0.06, c: COAT },
            { y: 0.1, z: 0.03, rx: 0.15, ry: 0.19, c: COAT },
            { y: -0.08, z: 0.06, rx: 0.12, ry: 0.15, c: COAT },
            { y: -0.26, z: 0.05, rx: 0.075, ry: 0.09, c: COAT },
            { y: -0.38, z: 0.02, rx: 0.068, ry: 0.08, c: DARK },
            { y: -0.42, z: 0.01, rx: 0.03, ry: 0.03, c: DARK },
          ],
      10,
      3,
      (p, n, c) => spotted(p, c, 3.2),
    ),
  );
}
export function horseLowerLegGeo(sock: boolean) {
  return once(`lower${sock}`, () =>
    sweep(
      [
        { y: 0.03, z: 0.01, rx: 0.05, ry: 0.05, c: COAT },
        { y: -0.02, z: 0.01, rx: 0.062, ry: 0.066, c: COAT },
        { y: -0.16, z: 0.01, rx: 0.052, ry: 0.058, c: COAT },
        { y: -0.29, z: 0.012, rx: 0.058, ry: 0.06, c: COAT },
        { y: -0.34, z: 0.02, rx: 0.07, ry: 0.07, c: COAT },
        { y: -0.4, z: 0.03, rx: 0.068, ry: 0.07, c: DARK },
        { y: -0.42, z: 0.03, rx: 0.02, ry: 0.02, c: DARK },
      ],
      10,
      3,
      (p, n, c) => {
        if (p.y > -0.36) spotted(p, c, 3.4);
      },
    ),
  );
}
