// Look pass run303: real meadow wildflowers (Payton). Complete plants — 5–6 shaped petals,
// a raised textured yellow centre, a thin curved green stem and one large leaf per stem — instanced by kind.
// Vertex colours carry the petal gradient, vein and stem green so a plant is never a tinted lollipop.
import * as THREE from "three";
import { roundedLeafWidth } from "./roundedLeaf";

export const FLOWER_KINDS = ["daisy", "buttercup", "pink", "purple", "forget"] as const;
export type FlowerKind = (typeof FLOWER_KINDS)[number];

/** uv.x tags for the lush grass shader: stem / petal / centre / leaf. */
export const FLOWER_PART = { stem: 0, petal: 1, center: 2, leaf: 3 } as const;

type Buf = { pos: number[]; nrm: number[]; col: number[]; uv: number[]; idx: number[] };

function buf(): Buf {
  return { pos: [], nrm: [], col: [], uv: [], idx: [] };
}

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function mixC(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function hash(i: number, s: number) {
  return ((Math.sin(i * 127.1 + s * 311.7) * 43758.5453) % 1 + 1) % 1;
}

/** Teardrop / rounded-oval width: narrow neck, full middle, soft tip. */
function petalWidth(t: number) {
  const neck = 0.22 + 0.78 * Math.min(1, t / 0.16);
  const swell = Math.sin(Math.min(1, t * 1.05) * Math.PI);
  const tip = t < 0.82 ? 1 : 1 - ((t - 0.82) / 0.18) * ((t - 0.82) / 0.18);
  return Math.min(neck, 0.2 + swell * 0.95) * Math.max(0, tip);
}

function pushGrid(
  b: Buf,
  rows: number,
  cols: number,
  at: (u: number, v: number) => { x: number; y: number; z: number; r: number; g: number; bl: number; part: number },
) {
  const base = b.pos.length / 3;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const p = at(u, v);
      b.pos.push(p.x, p.y, p.z);
      b.col.push(p.r, p.g, p.bl);
      b.uv.push(p.part, v);
      b.nrm.push(0, 1, 0);
    }
  }
  const w = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = base + j * w + i;
      const c = a + w;
      b.idx.push(a, a + 1, c + 1, a, c + 1, c);
    }
  }
}

function addPetal(
  b: Buf,
  opt: {
    length: number;
    width: number;
    cup: number;
    open: number;
    yaw: number;
    lift: number;
    ox?: number;
    oz?: number;
    base: [number, number, number];
    tip: [number, number, number];
    vein: number;
    lean?: number;
  },
) {
  const rows = 7;
  const cols = 5;
  const lean = opt.lean ?? 0;
  const tmp = new THREE.Vector3();
  const eul = new THREE.Euler(0, opt.yaw, 0, "YXZ");
  // Built along +Y with cup in +Z, then tipped into a bowl around the stem top.
  eul.x = -Math.PI / 2 + opt.open;
  const quat = new THREE.Quaternion().setFromEuler(eul);
  pushGrid(b, rows, cols, (uu, vv) => {
    const u = uu * 2 - 1;
    const w = petalWidth(vv) * opt.width;
    const x = u * w + lean * vv * vv * 0.01;
    const y = vv * opt.length;
    const z = opt.cup * (1 - vv * vv) * (1 - u * u);
    tmp.set(x, y, z).applyQuaternion(quat);
    tmp.y += opt.lift;
    tmp.x += opt.ox ?? 0;
    tmp.z += opt.oz ?? 0;
    const alongVein = 1 - Math.min(1, Math.abs(u) / 0.32);
    const vein = opt.vein * alongVein * (1 - vv * 0.65);
    let c = mixC(opt.base, opt.tip, vv * vv * 0.35 + vv * 0.65);
    c = [c[0] * (1 - vein * 0.22), c[1] * (1 - vein * 0.18), c[2] * (1 - vein * 0.12)];
    return { x: tmp.x, y: tmp.y, z: tmp.z, r: c[0], g: c[1], bl: c[2], part: FLOWER_PART.petal };
  });
}

function addStem(b: Buf, height: number, r0: number, r1: number, bend: number, yaw: number, sides = 5, segs = 7) {
  const baseC = hex("#2f6a24");
  const tipC = hex("#4ea037");
  const tmp = new THREE.Vector3();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  pushGrid(b, segs, sides, (uu, vv) => {
    const a = uu * Math.PI * 2;
    const rad = r0 + (r1 - r0) * vv;
    // Gentle S-curve so the stalk is never a stiff post.
    const bx = bend * (vv * vv * 0.85 + Math.sin(vv * Math.PI) * 0.2);
    tmp.set(Math.cos(a) * rad + bx, vv * height, Math.sin(a) * rad).applyQuaternion(q);
    const c = mixC(baseC, tipC, vv);
    return { x: tmp.x, y: tmp.y, z: tmp.z, r: c[0], g: c[1], bl: c[2], part: FLOWER_PART.stem };
  });
}

function addLeaf(
  b: Buf,
  opt: { length: number; width: number; y: number; yaw: number; droop: number; bend: number; stemYaw?: number; stemBend?: number },
) {
  const dark = hex("#2c5a20");
  const lit = hex("#4a8a32");
  const tmp = new THREE.Vector3();
  const eul = new THREE.Euler(opt.droop, opt.yaw, 0, "YXZ");
  const quat = new THREE.Quaternion().setFromEuler(eul);
  pushGrid(b, 16, 2, (uu, kk) => {
    const vv = (1 - Math.cos(kk * Math.PI)) * 0.5;
    const u = uu * 2 - 1;
    const w = roundedLeafWidth(vv) * opt.width;
    const z = opt.length * (0.07 * (1 - u * u) * Math.sin(vv * Math.PI) - 0.16 * vv * vv);
    tmp.set(u * w, vv * opt.length, z);
    tmp.applyQuaternion(quat);
    const sy = opt.stemYaw ?? 0;
    const sb = opt.stemBend;
    tmp.x += sb === undefined ? opt.bend : sb * Math.cos(sy);
    tmp.z -= sb === undefined ? 0 : sb * Math.sin(sy);
    tmp.y += opt.y;
    const vein = uu === 0.5 ? 1.1 : 1;
    const c = mixC(dark, lit, vv);
    return { x: tmp.x, y: tmp.y, z: tmp.z, r: c[0] * vein, g: c[1] * vein, bl: c[2] * vein, part: FLOWER_PART.leaf };
  });
}

function addCenter(
  b: Buf,
  opt: { y: number; x?: number; z?: number; radius: number; height: number; color: [number, number, number]; pips: number; seed: number },
) {
  const rings = 4;
  const segs = 10;
  const dark = mixC(opt.color, [0.35, 0.22, 0.04], 0.45);
  pushGrid(b, rings, segs, (uu, vv) => {
    const a = uu * Math.PI * 2;
    const r = opt.radius * vv;
    const bump = 0.55 + 0.45 * hash(Math.floor(uu * segs + 2), opt.seed + Math.floor(vv * rings + 3));
    const h = opt.height * (1 - vv * vv) * bump;
    const c = mixC(opt.color, dark, vv * 0.35 + (1 - bump) * 0.4);
    return {
      x: (opt.x ?? 0) + Math.cos(a) * r,
      y: opt.y + h,
      z: (opt.z ?? 0) + Math.sin(a) * r,
      r: c[0],
      g: c[1],
      bl: c[2],
      part: FLOWER_PART.center,
    };
  });
  // Tiny raised florets so the centre reads as textured, not a flat button.
  for (let i = 0; i < opt.pips; i++) {
    const a = hash(i, opt.seed) * Math.PI * 2;
    const rad = (0.15 + hash(i, opt.seed + 4) * 0.75) * opt.radius * 0.92;
    const px = (opt.x ?? 0) + Math.cos(a) * rad;
    const pz = (opt.z ?? 0) + Math.sin(a) * rad;
    const py = opt.y + opt.height * (1 - (rad / opt.radius) * (rad / opt.radius)) * 0.85 + 0.004;
    const pr = 0.0035 + hash(i, opt.seed + 9) * 0.003;
    const c = mixC(opt.color, dark, hash(i, opt.seed + 2) * 0.4);
    const bi = b.pos.length / 3;
    // Small 4-point pip (no sphere primitive).
    b.pos.push(px, py + pr * 0.7, pz, px + pr, py, pz, px - pr * 0.5, py, pz + pr, px - pr * 0.5, py, pz - pr);
    for (let k = 0; k < 4; k++) {
      b.col.push(c[0], c[1], c[2]);
      b.uv.push(FLOWER_PART.center, 1);
      b.nrm.push(0, 1, 0);
    }
    b.idx.push(bi, bi + 1, bi + 2, bi, bi + 2, bi + 3, bi, bi + 3, bi + 1);
  }
}

function finish(b: Buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  const nrm = g.getAttribute("normal") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < nrm.count; i++) {
    const part = uv.getX(i);
    if (part !== FLOWER_PART.petal && part !== FLOWER_PART.leaf) continue;
    v.fromBufferAttribute(nrm, i);
    if (v.y < 0) v.negate();
    v.y = Math.max(0.35, v.y) + 0.55;
    v.normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  nrm.needsUpdate = true;
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

type KindSpec = {
  petals: number;
  length: number;
  width: number;
  cup: number;
  open: number;
  stemH: number;
  stemR0: number;
  stemR1: number;
  bend: number;
  base: [number, number, number];
  tip: [number, number, number];
  vein: number;
  heart: [number, number, number];
  heartR: number;
  heartH: number;
  pips: number;
  leaves: number;
};

const KIND: Record<FlowerKind, KindSpec> = {
  daisy: {
    petals: 6,
    length: 0.055,
    width: 0.022,
    cup: 0.006,
    open: 0.28,
    stemH: 0.2,
    stemR0: 0.0055,
    stemR1: 0.0032,
    bend: 0.03,
    base: hex("#f2ead8"),
    tip: hex("#ffffff"),
    vein: 0.55,
    heart: hex("#f0c22a"),
    heartR: 0.02,
    heartH: 0.007,
    pips: 14,
    leaves: 1,
  },
  buttercup: {
    petals: 5,
    length: 0.042,
    width: 0.024,
    cup: 0.016,
    open: 0.82,
    stemH: 0.17,
    stemR0: 0.005,
    stemR1: 0.003,
    bend: 0.028,
    base: hex("#e0a018"),
    tip: hex("#ffe84a"),
    vein: 0.35,
    heart: hex("#f0b820"),
    heartR: 0.012,
    heartH: 0.01,
    pips: 10,
    leaves: 1,
  },
  pink: {
    petals: 5,
    length: 0.048,
    width: 0.02,
    cup: 0.01,
    open: 0.5,
    stemH: 0.19,
    stemR0: 0.005,
    stemR1: 0.003,
    bend: 0.034,
    base: hex("#c45070"),
    tip: hex("#f4b0c8"),
    vein: 0.6,
    heart: hex("#f0c230"),
    heartR: 0.011,
    heartH: 0.009,
    pips: 10,
    leaves: 1,
  },
  purple: {
    petals: 6,
    length: 0.046,
    width: 0.018,
    cup: 0.01,
    open: 0.48,
    stemH: 0.2,
    stemR0: 0.005,
    stemR1: 0.003,
    bend: 0.032,
    base: hex("#5a3898"),
    tip: hex("#c8a0e8"),
    vein: 0.55,
    heart: hex("#e8c040"),
    heartR: 0.011,
    heartH: 0.009,
    pips: 10,
    leaves: 1,
  },
  forget: {
    petals: 5,
    length: 0.022,
    width: 0.012,
    cup: 0.004,
    open: 0.38,
    stemH: 0.15,
    stemR0: 0.0042,
    stemR1: 0.0026,
    bend: 0.022,
    base: hex("#2a5ca8"),
    tip: hex("#7eb6f5"),
    vein: 0.35,
    heart: hex("#f0d848"),
    heartR: 0.0032,
    heartH: 0.0016,
    pips: 3,
    leaves: 1,
  },
};

function addBloom(b: Buf, spec: KindSpec, y: number, yaw: number, scale: number, seed: number, ox = 0, oz = 0) {
  const n = spec.petals;
  for (let i = 0; i < n; i++) {
    const jitter = (hash(i, seed) - 0.5) * 0.18;
    addPetal(b, {
      length: spec.length * scale * (0.9 + hash(i, seed + 1) * 0.2),
      width: spec.width * scale * (0.9 + hash(i, seed + 2) * 0.2),
      cup: spec.cup * scale,
      open: spec.open + (hash(i, seed + 3) - 0.5) * 0.1,
      yaw: yaw + (i / n) * Math.PI * 2 + jitter,
      lift: y,
      ox,
      oz,
      base: spec.base,
      tip: spec.tip,
      vein: spec.vein,
      lean: (hash(i, seed + 4) - 0.5) * 0.4,
    });
  }
  addCenter(b, {
    y,
    x: ox,
    z: oz,
    radius: spec.heartR * scale,
    height: spec.heartH * scale,
    color: spec.heart,
    pips: spec.pips,
    seed,
  });
}

function buildPlant(kind: FlowerKind, variant: number) {
  const spec = KIND[kind];
  const b = buf();
  const seed = variant * 17 + kind.length * 9;
  const stemYaw = hash(3, seed) * Math.PI * 2;
  const bend = spec.bend * (variant % 2 === 0 ? 1 : -1);
  addStem(b, spec.stemH, spec.stemR0, spec.stemR1, bend, stemYaw);
  const top = spec.stemH + 0.002;
  addBloom(b, spec, top, stemYaw * 0.2, 1, seed);
  const leafY = spec.stemH;
  const nL = spec.leaves;
  for (let i = 0; i < nL; i++) {
    addLeaf(b, {
      length: spec.stemH * (0.57 + hash(i, seed + 8) * 0.06),
      width: spec.stemH * (0.23 + hash(i, seed + 9) * 0.02),
      y: leafY * (0.32 + i * 0.22),
      yaw: stemYaw + 0.7 + i * 2.4,
      droop: 0.55 + hash(i, seed + 10) * 0.3,
      bend: 0,
      stemYaw,
      stemBend: bend * (0.32 ** 2 * 0.85 + Math.sin(0.32 * Math.PI) * 0.2),
    });
  }
  return finish(b);
}

// Forget-me-not sprigs were incorrectly rooted at y=0. Build that kind in a dedicated pass.
function buildForget(variant: number) {
  const spec = KIND.forget;
  const b = buf();
  const seed = variant * 17 + 41;
  const stemYaw = hash(3, seed) * Math.PI * 2;
  const bend = spec.bend * (variant % 2 === 0 ? 1 : -1);
  addStem(b, spec.stemH, spec.stemR0, spec.stemR1, bend, stemYaw);
  const n = 4 + (variant % 2);
  for (let i = 0; i < n; i++) {
    const a = stemYaw + (i / n) * Math.PI * 2 + hash(i, seed) * 0.35;
    const y = spec.stemH * (0.72 + hash(i, seed + 6) * 0.28);
    const reach = 0.028 + hash(i, seed + 5) * 0.024;
    const sprigStart = b.pos.length;
    addStem(b, reach, 0.0022, 0.0014, 0.01, a);
    const pos = b.pos;
    const bx = bend * ((y / spec.stemH) * (y / spec.stemH) * 0.85);
    for (let k = sprigStart / 3; k < pos.length / 3; k++) {
      pos[k * 3] += bx * Math.cos(stemYaw);
      pos[k * 3 + 1] += y;
    }
    const ox = Math.cos(a) * reach * 0.85 + bx * Math.cos(stemYaw);
    const oz = Math.sin(a) * reach * 0.85;
    addBloom(b, spec, y + reach * 0.7, a, 1, seed + i * 3, ox, oz);
  }
  for (let i = 0; i < spec.leaves; i++) {
    addLeaf(b, {
      length: spec.stemH * (0.57 + hash(i, seed + 8) * 0.06),
      width: spec.stemH * 0.23,
      y: spec.stemH * (0.3 + i * 0.2),
      yaw: stemYaw + 0.8 + i * 2.3,
      droop: 0.6,
      bend: 0,
      stemYaw,
      stemBend: bend * (0.3 ** 2 * 0.85 + Math.sin(0.3 * Math.PI) * 0.2),
    });
  }
  return finish(b);
}

const cache = new Map<string, THREE.BufferGeometry>();

/** A complete instanced plant. `variant` is 0 or 1 for a second lean/petal jitter. */
export function wildflowerPlantGeo(kind: FlowerKind, variant = 0) {
  const key = `${kind}:${variant | 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const g = kind === "forget" ? buildForget(variant) : buildPlant(kind, variant);
  cache.set(key, g);
  return g;
}

/** Head only (petals + centre), for path / verge blooms that already have their own stem. */
export function wildflowerHeadGeo(kind: FlowerKind = "daisy") {
  const key = `head:${kind}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spec = KIND[kind];
  const b = buf();
  addBloom(b, spec, 0, 0, 1, 3);
  const g = finish(b);
  cache.set(key, g);
  return g;
}

/** Thin curved stem with one large rounded, pointed leaf, vertex-coloured green. */
export function wildflowerStemGeo() {
  const key = "stem";
  const hit = cache.get(key);
  if (hit) return hit;
  const b = buf();
  addStem(b, 0.18, 0.004, 0.0022, 0.028, 0.4);
  addLeaf(b, { length: 0.11, width: 0.044, y: 0.06, yaw: 0.6, droop: 1.05, bend: 0, stemYaw: 0.4, stemBend: 0.028 * ((1 / 3) ** 2 * 0.85 + Math.sin(Math.PI / 3) * 0.2) });
  const g = finish(b);
  cache.set(key, g);
  return g;
}

export const FLOWER_BED = { x: 58.2, z: -15.4, spacing: 0.62 };
