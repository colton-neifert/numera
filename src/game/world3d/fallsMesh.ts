/**
 * Run 376: waterfall meshes — irregular falling-water ribbons and a short lip shelf.
 * The Oakstead cliff itself uses the accepted 371d cliffMesh in fieldLedgeArt.
 */
import * as THREE from "three";
import { smoothByPosition, subdivideRock } from "./rockMat";

function hash01(a: number, b: number) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Several staggered, jagged ribbons of falling water. Edges break, widths pinch and bulge,
 * some strands stop short — not one even rectangle.
 */
export function curtainGeo(w: number, h: number, seed = 1, ribbons?: number) {
  const n = ribbons ?? Math.max(4, Math.min(7, Math.round(3 + w * 0.4)));
  const pos: number[] = [];
  const uv: number[] = [];
  const rows = Math.min(22, Math.max(10, Math.round(10 + h * 0.25)));
  const push = (x: number, y: number, z: number, u: number, v: number) => {
    pos.push(x, y, z);
    uv.push(u, v);
  };
  const quad = (
    x0: number, y0: number, z0: number, u0: number, v0: number,
    x1: number, y1: number, z1: number, u1: number, v1: number,
    x2: number, y2: number, z2: number, u2: number, v2: number,
    x3: number, y3: number, z3: number, u3: number, v3: number,
  ) => {
    push(x0, y0, z0, u0, v0); push(x1, y1, z1, u1, v1); push(x2, y2, z2, u2, v2);
    push(x0, y0, z0, u0, v0); push(x2, y2, z2, u2, v2); push(x3, y3, z3, u3, v3);
  };
  for (let r = 0; r < n; r++) {
    const cx = (r / Math.max(1, n - 1) - 0.5) * w * 0.7 + (hash01(r, seed + 1) - 0.5) * w * 0.1;
    const hw = w * (0.08 + hash01(r, seed + 2) * 0.15);
    const top = h * 0.5 - hash01(r, seed + 3) * h * 0.03;
    // some ribbons hang short or split before the foot
    const short = hash01(r, seed + 4) > 0.62 ? 0.12 + hash01(r, seed + 14) * 0.2 : 0.02;
    const bot = -h * 0.5 + short * h;
    const zBase = 0.04 + hash01(r, seed + 5) * 0.28;
    const bow = 0.18 + hash01(r, seed + 6) * 0.5;
    const freq = 1.1 + hash01(r, seed + 7) * 1.4;
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows;
      const t1 = (i + 1) / rows;
      const y0 = top + (bot - top) * t0;
      const y1 = top + (bot - top) * t1;
      const jag0 = 0.7 + hash01(r * 17 + i, seed) * 0.7;
      const jag1 = 0.7 + hash01(r * 17 + i + 1, seed) * 0.7;
      const pinch0 = 0.7 + 0.45 * Math.sin(t0 * Math.PI * freq) + (hash01(i, r + 20) - 0.5) * 0.25;
      const pinch1 = 0.7 + 0.45 * Math.sin(t1 * Math.PI * freq) + (hash01(i + 1, r + 20) - 0.5) * 0.25;
      const xL0 = cx - hw * jag0 * Math.max(0.35, pinch0);
      const xR0 = cx + hw * jag0 * Math.max(0.35, pinch0);
      const xL1 = cx - hw * jag1 * Math.max(0.35, pinch1);
      const xR1 = cx + hw * jag1 * Math.max(0.35, pinch1);
      const z0 = zBase + Math.sin(t0 * Math.PI) * bow + (hash01(i, r + 30) - 0.5) * 0.1;
      const z1 = zBase + Math.sin(t1 * Math.PI) * bow + (hash01(i + 1, r + 30) - 0.5) * 0.1;
      const v0 = 1 - t0;
      const v1 = 1 - t1;
      quad(xL0, y0, z0, 0, v0, xR0, y0, z0, 1, v0, xR1, y1, z1, 1, v1, xL1, y1, z1, 0, v1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Thin strands that stay closer to the rock, with a little wander. */
export function rivuletGeo(w: number, h: number, seed = 11, n = 3) {
  return curtainGeo(w * 0.55, h * (0.72 + hash01(seed, 2) * 0.12), seed + 9, n);
}

/** A short water run sitting on land, pts are world (x,y,z). */
export function runStripGeo(pts: [number, number, number][], half: number) {
  const pos: number[] = [];
  const edge: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const l0x = a[0] + nx * half, l0z = a[2] + nz * half;
    const r0x = a[0] - nx * half, r0z = a[2] - nz * half;
    const l1x = b[0] + nx * half, l1z = b[2] + nz * half;
    const r1x = b[0] - nx * half, r1z = b[2] - nz * half;
    const y0 = a[1], y1 = b[1];
    pos.push(l0x, y0, l0z, r0x, y0, r0z, r1x, y1, r1z, l0x, y0, l0z, r1x, y1, r1z, l1x, y1, l1z);
    edge.push(1, 1, 1, 1, 1, 1);
    // a thin inner strip so the middle isn't all shoreline
    const ih = half * 0.35;
    const il0x = a[0] + nx * ih, il0z = a[2] + nz * ih;
    const ir0x = a[0] - nx * ih, ir0z = a[2] - nz * ih;
    const il1x = b[0] + nx * ih, il1z = b[2] + nz * ih;
    const ir1x = b[0] - nx * ih, ir1z = b[2] - nz * ih;
    pos.push(il0x, y0 + 0.01, il0z, ir0x, y0 + 0.01, ir0z, ir1x, y1 + 0.01, ir1z, il0x, y0 + 0.01, il0z, ir1x, y1 + 0.01, ir1z, il1x, y1 + 0.01, il1z);
    edge.push(0, 0, 0, 0, 0, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.computeVertexNormals();
  return g;
}

const GRASS_TOP = new THREE.Color("#5c8a38");
const TAN = new THREE.Color("#a8875c");
const TAN2 = new THREE.Color("#8f6f48");

const R_LIGHT = new THREE.Color("#c4a678");
const R_DARK = new THREE.Color("#6a5238");
const R_RUST = new THREE.Color("#a0583a");
const R_EARTH = new THREE.Color("#a67a4e");

/** Catmull-Rom through xz control points, ~step m apart, with a wandering half-width. */
export function oakCreekPath(): { x: number; z: number; hw: number }[] {
  const C: [number, number][] = [
    [59.6, -24.9], [62.0, -24.1], [64.6, -24.6], [67.0, -25.9], [69.6, -26.0], [72.0, -24.8], [74.2, -24.4], [76.2, -25.0], [78.4, -25.0], [79.4, -25.0],
  ];
  const out: { x: number; z: number; hw: number }[] = [];
  const P = (i: number) => C[Math.max(0, Math.min(C.length - 1, i))]!;
  let along = 0;
  let last: [number, number] | null = null;
  for (let i = 0; i < C.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < 6; k++) {
      const t = k / 6, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      const x = f(p0[0], p1[0], p2[0], p3[0]), z = f(p0[1], p1[1], p2[1], p3[1]);
      if (last) along += Math.hypot(x - last[0], z - last[1]);
      last = [x, z];
      // pinches and bulges, a wider mouth at the pool and a broader sheet where it goes over the lip
      let hw = 0.82 + 0.26 * Math.sin(along * 0.55 + 1.2) + 0.14 * Math.sin(along * 1.7) + (hash01(i * 6 + k, 3) - 0.5) * 0.16;
      if (x < 61.5) hw = Math.max(hw, 0.95 + (61.5 - x) * 0.18);
      if (x > 76.3) hw = Math.max(hw, 1.1 + (x - 76.3) * 0.12);
      out.push({ x, z, hw: Math.max(0.62, hw) });
    }
  }
  out.push({ x: C[C.length - 1]![0], z: C[C.length - 1]![1], hw: 1.3 });
  return out;
}

/**
 * An irregular soft-edged blob (pond, shallows, foam). rx/rz are its largest radii; colorAt(t, a) gives
 * [r, g, b, alpha] for t = 0 (middle) … 1 (rim), so the edge can fade softly into the grass.
 */
export function blobGeo(rx: number, rz: number, seed: number, colorAt: (t: number, ang: number) => [number, number, number, number], N = 30) {
  const rings = [0, 0.4, 0.7, 0.88, 1];
  const pos: number[] = [0, 0, 0];
  const col: number[] = [...colorAt(0, 0)];
  const m = (a: number) =>
    1 + 0.17 * Math.sin(a * 2 + seed) + 0.11 * Math.sin(a * 3 + seed * 1.7) + 0.07 * Math.sin(a * 5 + seed * 2.9) + (hash01(Math.round(a * 4 + seed * 10), 9) - 0.5) * 0.1;
  for (let r = 1; r < rings.length; r++)
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const k = rings[r]! * m(a);
      pos.push(Math.cos(a) * rx * k, 0, Math.sin(a) * rz * k);
      col.push(...colorAt(rings[r]!, a));
    }
  const idx: number[] = [];
  const at = (r: number, i: number) => 1 + (r - 1) * N + (i % N);
  for (let i = 0; i < N; i++) idx.push(0, at(1, i + 1), at(1, i));
  for (let r = 1; r < rings.length - 1; r++)
    for (let i = 0; i < N; i++) {
      idx.push(at(r, i), at(r, i + 1), at(r + 1, i));
      idx.push(at(r, i + 1), at(r + 1, i + 1), at(r + 1, i));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute("normal")!;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

const hex = (h: string) => new THREE.Color(h);
export const POND_WATER = (t: number): [number, number, number, number] => {
  const deep = hex("#2a5c7e"), mid = hex("#4d88a8"), shal = hex("#93c0c8");
  const c = t < 0.7 ? deep.clone().lerp(mid, t / 0.7) : mid.clone().lerp(shal, (t - 0.7) / 0.3);
  return [c.r, c.g, c.b, t < 0.82 ? 0.94 : 0.94 * (1 - (t - 0.82) / 0.18) + 0.06];
};
export const POND_BANK = (t: number, a: number): [number, number, number, number] => {
  const wet = hex("#5d4e34"), sand = hex("#a89468"), grass = hex("#6b8a40");
  const c = t < 0.55 ? wet.clone().lerp(sand, t / 0.55) : sand.clone().lerp(grass, (t - 0.55) / 0.45);
  c.lerp(hex("#8a7a58"), (hash01(Math.round(a * 8), Math.round(t * 5)) - 0.5) * 0.25 + 0.05);
  return [c.r, c.g, c.b, t < 0.5 ? 0.95 : 0.95 * Math.max(0, 1 - (t - 0.5) / 0.5)];
};

/**
 * A natural creek ribbon along `path`: kind "water" is a soft-edged shallow ribbon (clear at the rim, deeper in the
 * middle), kind "bank" is a wider, irregular strip of wet dirt and sand that fades into the grass.
 * yAt gives the surface height at an x/z.
 */
export function creekRibbonGeo(path: { x: number; z: number; hw: number }[], yAt: (x: number, z: number) => number, kind: "water" | "bank") {
  const S = kind === "water" ? [-1, -0.55, 0, 0.55, 1] : [-1, -0.72, -0.42, 0, 0.42, 0.72, 1];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const wet = hex("#5a4b32"), sand = hex("#a89468"), grass = hex("#6b8a40"), deep = hex("#2d628a"), lite = hex("#8cbccb"), mid = hex("#4a86a8");
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    const p = path[i]!;
    for (let j = 0; j < S.length; j++) {
      const s = S[j]!;
      const side = s < 0 ? 0 : 1;
      const wide = kind === "bank" ? 2.0 + 0.9 * hash01(i, 5 + side) : 1;
      // the water edge wobbles on its own so the rim isn't a ruler line
      const wob = kind === "water" ? 1 + (hash01(i, 11 + j) - 0.5) * 0.18 : 1;
      const x = p.x + nx * s * p.hw * wide * wob, z = p.z + nz * s * p.hw * wide * wob;
      pos.push(x, yAt(x, z) + (kind === "bank" ? 0 : 0.045), z);
      const e = Math.abs(s), r = hash01(i * 7 + j, 2);
      if (kind === "water") {
        c.copy(deep).lerp(mid, e * 0.9).lerp(lite, Math.max(0, e - 0.55) * 1.8 + (r > 0.82 && e < 0.7 ? 0.28 : 0));
        col.push(c.r, c.g, c.b, e > 0.95 ? 0.22 : e > 0.5 ? 0.82 : 0.94);
      } else {
        const t = e;
        c.copy(wet).lerp(sand, Math.min(1, Math.max(0, (t - 0.3) / 0.45))).lerp(grass, Math.max(0, (t - 0.72) / 0.28) * 0.9).lerp(hex("#8a7a58"), (r - 0.5) * 0.25);
        col.push(c.r, c.g, c.b, t < 0.45 ? 0.95 : 0.95 * Math.max(0, 1 - (t - 0.45) / 0.55));
      }
    }
  }
  const W = S.length;
  for (let i = 0; i < path.length - 1; i++)
    for (let j = 0; j < W - 1; j++) {
      const a = i * W + j, b = i * W + j + 1, d = (i + 1) * W + j, e = (i + 1) * W + j + 1;
      idx.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute("normal")!;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

/** Soft translucent materials (vertex alpha) that sit just above the ground without z-fighting it. */
const creekMats: { bed?: THREE.Material; water?: THREE.Material; foam?: THREE.Material } = {};
export function creekBedMaterial() {
  return (creekMats.bed ??= new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
export function creekWaterMaterial() {
  return (creekMats.water ??= new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    side: THREE.DoubleSide,
    emissive: new THREE.Color("#12304a"),
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));
}
export function creekFoamMaterial() {
  return (creekMats.foam ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: true }));
}
export const FOAM = (t: number): [number, number, number, number] => [1, 1, 1, 0.85 * Math.max(0, 1 - t * t * 1.15)];

/** Water spilling over a lip: a ribbon following pts (world), uv.v runs 1 at the top to 0 at the bottom. */
export function spillGeo(pts: [number, number, number][], half: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1], pts[i + 1]![2] - pts[i]![2]);
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    const seg = Math.hypot(dx, b[1] - a[1], dz);
    const v0 = 1 - run / total, v1 = 1 - (run + seg) / total;
    const h0 = half * (1 + 0.15 * Math.sin(i * 1.7)), h1 = half * (1 + 0.15 * Math.sin((i + 1) * 1.7));
    const q = [
      [a[0] - nx * h0, a[1], a[2] - nz * h0, 0, v0],
      [a[0] + nx * h0, a[1], a[2] + nz * h0, 1, v0],
      [b[0] + nx * h1, b[1], b[2] + nz * h1, 1, v1],
      [b[0] - nx * h1, b[1], b[2] - nz * h1, 0, v1],
    ];
    for (const j of [0, 1, 2, 0, 2, 3]) {
      pos.push(q[j]![0]!, q[j]![1]!, q[j]![2]!);
      uv.push(q[j]![3]!, q[j]![4]!);
    }
    run += seg;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function lipShelfGeo(w: number, d: number, thick = 0.85) {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const NU = 8, NV = 4;
  const paint = (ny: number, rnd: number) => {
    if (ny > 0.65) tmp.copy(GRASS_TOP).lerp(TAN, rnd * 0.3);
    else tmp.copy(TAN).lerp(TAN2, rnd * 0.6);
  };
  const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const ny = e1z * e2x - e1x * e2z;
    const nx = e1y * e2z - e1z * e2y;
    const nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    paint(Math.abs(ny / len), hash01(ax * 2, cz * 2));
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };
  const xAt = (i: number) => (i / NU - 0.5) * w + (hash01(i, 3) - 0.5) * 0.35;
  const zAt = (j: number) => -d + (j / NV) * (d + 0.25) + (hash01(j, 8) - 0.5) * 0.12;
  const yTop = (i: number, j: number) => (hash01(i, j + 4) - 0.5) * 0.1;
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const x0 = xAt(i), x1 = xAt(i + 1);
      const z0 = zAt(j), z1 = zAt(j + 1);
      tri(x0, yTop(i, j), z0, x1, yTop(i + 1, j), z0, x0, yTop(i, j + 1), z1);
      tri(x1, yTop(i + 1, j), z0, x1, yTop(i + 1, j + 1), z1, x0, yTop(i, j + 1), z1);
    }
  }
  // short front and side walls so the shelf has a lip, not a paper top
  for (let i = 0; i < NU; i++) {
    const x0 = xAt(i), x1 = xAt(i + 1);
    const z = zAt(NV);
    const y0 = yTop(i, NV), y1 = yTop(i + 1, NV);
    tri(x0, y0, z, x1, y1, z, x0, -thick, z + 0.05);
    tri(x1, y1, z, x1, -thick, z + 0.05, x0, -thick, z + 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return smoothByPosition(subdivideRock(g, { amp: 0.08, freq: 0.35 }), 48);
}
