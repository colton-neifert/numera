import * as THREE from "three";

/**
 * NUM-110 SHAPED_DEBRIS (Kal, Dec 21): "Cutting grass and breaking bottles and boxes and stuff shouldn't leave a bunch
 * of square things like if you cut piece of grass it should be more the right shape".
 *
 * Shared, built-once custom BufferGeometries for break / cut debris, so every burst reuses the same few buffers
 * (no per-burst allocation, iPad-safe). None of them is a box or a flat rectangle:
 *  - blade    : slender tapered grass-blade sliver, thin base -> pointed tip, gently curved and cupped
 *  - glass    : jagged triangular glass shard, thin, slightly curved, pointed tips
 *  - clay     : curved terracotta potsherd (trapezoid-ish, chipped edges, bent like the pot wall)
 *  - plank    : long thin wooden board with splintered, tapered ends
 *  - splinter : short jagged wood splinter, pointed at both ends
 *  - leaf     : pointed leaf with a folded midrib
 *  - chip     : faceted irregular stone chip
 * Each geometry is centred on its middle, roughly unit-sized along its long axis (Y), double-sided friendly, and
 * carries vertex colours (base darker, tip lighter) for materials with vertexColors.
 */
export type DebrisShape = "blade" | "glass" | "clay" | "plank" | "splinter" | "leaf" | "chip";
export type DebrisCategory =
  | "grass" | "bush" | "leaf" | "bottle" | "glass" | "jar" | "pot" | "vase" | "clay"
  | "crate" | "box" | "barrel" | "wood" | "rock" | "stone" | "ore" | "crystal";

/** Which debris shape a broken / cut thing throws. */
export const DEBRIS_FOR: Record<DebrisCategory, DebrisShape> = {
  grass: "blade",
  bush: "leaf",
  leaf: "leaf",
  bottle: "glass",
  glass: "glass",
  jar: "clay",
  pot: "clay",
  vase: "clay",
  clay: "clay",
  crate: "plank",
  box: "plank",
  barrel: "plank",
  wood: "splinter",
  rock: "chip",
  stone: "chip",
  ore: "chip",
  crystal: "glass",
};

export function debrisShapeFor(cat: string): DebrisShape {
  return (DEBRIS_FOR as Record<string, DebrisShape>)[cat] ?? "chip";
}

type V3 = [number, number, number];

class Builder {
  pos: number[] = [];
  col: number[] = [];
  tri(a: V3, b: V3, c: V3, ca: number, cb: number, cc: number, tint: V3 = [1, 1, 1]) {
    for (const [p, k] of [[a, ca], [b, cb], [c, cc]] as [V3, number][]) {
      this.pos.push(p[0], p[1], p[2]);
      this.col.push(k * tint[0], k * tint[1], k * tint[2]);
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, kab: number, kcd: number, tint?: V3) {
    this.tri(a, b, c, kab, kab, kcd, tint);
    this.tri(a, c, d, kab, kcd, kcd, tint);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.userData.shapedDebris = true;
    return g;
  }
}

/** Solid thin shell from a flat outline (x,y) with a per-vertex bend z = bend(x, y) and thickness th. */
function shellFromOutline(outline: [number, number][], th: number, bend: (x: number, y: number) => number, shade: (y: number) => number, tint: V3 = [1, 1, 1]) {
  const b = new Builder();
  const ys = outline.map((p) => p[1]);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const k = (y: number) => shade((y - yMin) / Math.max(1e-6, yMax - yMin));
  // fan centre
  let cx = 0, cy = 0;
  for (const [x, y] of outline) { cx += x; cy += y; }
  cx /= outline.length; cy /= outline.length;
  const F: V3 = [cx, cy, bend(cx, cy) + th / 2];
  const B: V3 = [cx, cy, bend(cx, cy) - th / 2];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = outline[i]!;
    const [x1, y1] = outline[(i + 1) % n]!;
    const f0: V3 = [x0, y0, bend(x0, y0) + th / 2], f1: V3 = [x1, y1, bend(x1, y1) + th / 2];
    const b0: V3 = [x0, y0, bend(x0, y0) - th / 2], b1: V3 = [x1, y1, bend(x1, y1) - th / 2];
    b.tri(F, f0, f1, k(cy), k(y0), k(y1), tint);
    b.tri(B, b1, b0, k(cy) * 0.82, k(y1) * 0.82, k(y0) * 0.82, tint);
    // rim (edge band) so the shard reads as solid glass / clay / wood from the side
    b.quad(f0, b0, b1, f1, k(y0) * 0.7, k(y1) * 0.7, tint);
  }
  return b;
}

function bladeGeo() {
  // Grass blade sliver: 5 segments, width 0.16 at the base tapering to a point, curving forward and a touch sideways,
  // with a cupped V cross-section (midrib) so it flutters like a real clipping.
  const b = new Builder();
  const SEG = 5;
  const ring = (t: number) => {
    const y = t - 0.5;
    const w = 0.08 * Math.pow(1 - t, 0.8) * (0.55 + 0.45 * Math.min(1, t * 6 + 0.35));
    const zc = 0.16 * t * t;
    const xc = 0.05 * Math.sin(t * 2.2);
    return { y, w, zc, xc };
  };
  const shade = (t: number) => 0.55 + 0.6 * t;
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG, t1 = (i + 1) / SEG;
    const a = ring(t0), c = ring(t1);
    const L0: V3 = [a.xc - a.w, a.y, a.zc], R0: V3 = [a.xc + a.w, a.y, a.zc], M0: V3 = [a.xc, a.y, a.zc - a.w * 0.35];
    if (i === SEG - 1) {
      const tip: V3 = [c.xc, c.y, c.zc];
      b.tri(L0, M0, tip, shade(t0), shade(t0) * 0.9, shade(t1));
      b.tri(M0, R0, tip, shade(t0) * 0.9, shade(t0), shade(t1));
      continue;
    }
    const L1: V3 = [c.xc - c.w, c.y, c.zc], R1: V3 = [c.xc + c.w, c.y, c.zc], M1: V3 = [c.xc, c.y, c.zc - c.w * 0.35];
    b.quad(L0, M0, M1, L1, shade(t0), shade(t1));
    b.quad(M0, R0, R1, M1, shade(t0) * 0.92, shade(t1) * 0.92);
  }
  return b.geo();
}

function glassGeo() {
  // Jagged triangular shard with a chipped notch and pointed corners, slightly curved.
  const outline: [number, number][] = [
    [-0.2, -0.42], [0.2, -0.34], [0.13, -0.12], [0.24, 0.02], [0.03, 0.5], [-0.06, 0.16], [-0.22, 0.06], [-0.15, -0.16],
  ];
  return shellFromOutline(outline, 0.035, (x, y) => 0.12 * (x * x + y * y * 0.4), (t) => 0.8 + 0.3 * t).geo();
}

function clayGeo() {
  // Curved terracotta potsherd: irregular trapezoid, chipped top edge, bent like the wall of the pot.
  const outline: [number, number][] = [
    [-0.34, -0.3], [0.3, -0.34], [0.38, -0.02], [0.26, 0.08], [0.3, 0.3], [0.05, 0.24], [-0.12, 0.34], [-0.3, 0.2], [-0.38, -0.06],
  ];
  return shellFromOutline(outline, 0.07, (x) => 0.55 * x * x, (t) => 0.82 + 0.22 * t).geo();
}

function plankGeo() {
  // Long thin board with splintered tapered ends (a broken crate slat).
  const outline: [number, number][] = [
    [-0.11, -0.5], [-0.02, -0.4], [0.05, -0.52], [0.11, -0.44],
    [0.1, 0.2], [0.12, 0.42], [0.03, 0.36], [-0.03, 0.5], [-0.1, 0.4],
    [-0.11, -0.1],
  ];
  return shellFromOutline(outline, 0.06, () => 0, (t) => 0.86 + 0.18 * Math.abs(t - 0.5) * 2).geo();
}

function splinterGeo() {
  // Short jagged splinter, pointed both ends, slightly twisted.
  const outline: [number, number][] = [
    [0, -0.5], [0.07, -0.2], [0.05, 0.05], [0.09, 0.2], [0.0, 0.5], [-0.05, 0.18], [-0.08, -0.05], [-0.04, -0.25],
  ];
  return shellFromOutline(outline, 0.07, (x, y) => 0.08 * y * x * 4, (t) => 0.8 + 0.3 * t).geo();
}

function leafGeo() {
  // Pointed leaf: widest in the middle, pointed tip, short stalk end, folded along the midrib.
  const b = new Builder();
  const SEG = 4;
  const half = (t: number) => 0.24 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) ** 0.9;
  const pt = (t: number, s: number): V3 => {
    const w = half(t);
    return [s * w, t - 0.5, -Math.abs(s) * w * 0.35 + 0.05 * t * t];
  };
  const shade = (t: number) => 0.7 + 0.4 * t;
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG, t1 = (i + 1) / SEG;
    const m0 = pt(t0, 0), m1 = pt(t1, 0);
    b.quad(pt(t0, -1), m0, m1, pt(t1, -1), shade(t0), shade(t1));
    b.quad(m0, pt(t0, 1), pt(t1, 1), m1, shade(t0) * 0.9, shade(t1) * 0.9);
  }
  return b.geo();
}

function chipGeo() {
  // Faceted irregular stone chip: a squashed, jittered octahedron (8 triangular faces), not a cube.
  const g = new THREE.OctahedronGeometry(0.5, 0).toNonIndexed();
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const seen = new Map<string, V3>();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join(",");
    let q = seen.get(key);
    if (!q) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const j = 1 + 0.22 * Math.sin(x * 17.3 + y * 9.1 + z * 5.7 + 1.3);
      q = [x * 0.85 * j + 0.04 * y, y * 1.15 * j, z * 0.55 * j];
      seen.set(key, q);
    }
    p.setXYZ(i, q[0], q[1], q[2]);
  }
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + 0.3 * (p.getY(i) + 0.5);
    col.push(k, k, k * 0.97);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.userData.shapedDebris = true;
  return g;
}

const cache = new Map<DebrisShape, THREE.BufferGeometry>();
const makers: Record<DebrisShape, () => THREE.BufferGeometry> = {
  blade: bladeGeo, glass: glassGeo, clay: clayGeo, plank: plankGeo, splinter: splinterGeo, leaf: leafGeo, chip: chipGeo,
};

/** Shared geometry for a debris shape (built once, reused by every burst). */
export function debrisGeo(shape: DebrisShape): THREE.BufferGeometry {
  let g = cache.get(shape);
  if (!g) {
    g = makers[shape]();
    g.userData.shape = shape;
    cache.set(shape, g);
  }
  return g;
}

/** Wood debris for crates / boxes / barrels: alternate long planks and short splinters by index. */
export function woodDebrisShape(i: number): DebrisShape {
  return i % 3 === 2 ? "splinter" : "plank";
}
