/**
 * Run 177 FIDELITY pass: a tiny SDF sculptor for the compendium foes. A part is described as smooth-blended
 * ellipsoids / round-cones / rounded boxes (with carved cavities and paint-only regions), then polygonised once with
 * surface nets into ONE smooth, indexed, vertex-coloured mesh (normals from the field gradient). That gives real
 * sculpted forms (a skull flowing into a snout, a brow ridge, knuckles, a gut) instead of stacked balls and boxes.
 * Built once per species and cached like every other foe geometry (iPad: ~10-40 ms per part, once).
 */
import * as THREE from "three";
import { PBR, type PbrKind } from "./foeGeo";

type V3 = [number, number, number];
export type Prim = {
  /** ellipsoid at c with radii r · round cone from a (radius ra) to b (radius rb) · rounded box half-size h, corner rad */
  kind: "ell" | "cone" | "box";
  c?: V3;
  r?: V3;
  a?: V3;
  b?: V3;
  ra?: number;
  rb?: number;
  h?: V3;
  rad?: number;
  /** euler (XYZ) of ellipsoids / boxes */
  rot?: V3;
  col: string;
  pbr?: PbrKind;
  /** smooth-blend radius with what came before (0 = hard union) */
  k?: number;
  /** carve this shape out (cavity) instead of adding it */
  sub?: boolean;
  /** only paint: recolour the surface inside this shape (soft edge `k`), no shape change */
  paint?: boolean;
  /** lumpy / shaggy surface noise amplitude and frequency */
  lump?: number;
  freq?: number;
  /** colour darkening in noise grooves (fur / bark read) 0..1 */
  groove?: number;
};

type Compiled = { p: Prim; inv: THREE.Matrix4 | null; col: THREE.Color; pbr: readonly [number, number, number] };

function noise3(x: number, y: number, z: number) {
  return (
    Math.sin(x * 1.7 + Math.sin(z * 2.3)) * Math.cos(y * 1.9 + Math.sin(x * 1.1)) * 0.6 +
    Math.sin(x * 3.9 + y * 2.1 - z * 3.3) * 0.25 +
    Math.sin(-x * 6.1 + z * 5.3 + y * 4.7) * 0.15
  );
}

const tv = new THREE.Vector3();
function primD(q: Compiled, x: number, y: number, z: number): number {
  const p = q.p;
  let d: number;
  if (p.kind === "cone") {
    const [ax, ay, az] = p.a!, [bx, by, bz] = p.b!;
    const ra = p.ra!, rb = p.rb!;
    // iq round cone
    const bax = bx - ax, bay = by - ay, baz = bz - az;
    const pax = x - ax, pay = y - ay, paz = z - az;
    const l2 = bax * bax + bay * bay + baz * baz;
    const rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
    const yv = pax * bax + pay * bay + paz * baz;
    const zv = yv - l2;
    const cx = pax * l2 - bax * yv, cy = pay * l2 - bay * yv, cz = paz * l2 - baz * yv;
    const x2 = cx * cx + cy * cy + cz * cz;
    const y2 = yv * yv * l2, z2 = zv * zv * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zv) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il2 - rb;
    else if (Math.sign(yv) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il2 - ra;
    else d = (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
  } else {
    tv.set(x - p.c![0], y - p.c![1], z - p.c![2]);
    if (q.inv) tv.applyMatrix4(q.inv);
    if (p.kind === "ell") {
      const [rx, ry, rz] = p.r!;
      const k0 = Math.hypot(tv.x / rx, tv.y / ry, tv.z / rz);
      const k1 = Math.hypot(tv.x / (rx * rx), tv.y / (ry * ry), tv.z / (rz * rz));
      d = k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
    } else {
      const rad = p.rad ?? 0.02;
      const qx = Math.abs(tv.x) - p.h![0] + rad, qy = Math.abs(tv.y) - p.h![1] + rad, qz = Math.abs(tv.z) - p.h![2] + rad;
      d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rad;
    }
  }
  if (p.lump) {
    const f = p.freq ?? 8;
    d += noise3(x * f, y * f, z * f) * p.lump;
  }
  return d;
}

function smin(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a: number, b: number, k: number) {
  return -smin(-a, -b, k);
}

function compile(prims: Prim[]): Compiled[] {
  return prims.map((p) => {
    let inv: THREE.Matrix4 | null = null;
    if (p.rot && (p.rot[0] || p.rot[1] || p.rot[2])) inv = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.rot)).invert();
    return { p, inv, col: new THREE.Color(p.col), pbr: PBR[p.pbr ?? "skin"] };
  });
}

export type SculptOpts = {
  /** extra signed-distance term (raised plates, ridges) added to the blended field */
  fieldFn?: (x: number, y: number, z: number) => number;
  /** final per-vertex recolour (cell patterns, scute seams) */
  colorFn?: (x: number, y: number, z: number, c: THREE.Color) => void;
};
let curOpts: SculptOpts = {};

function field(cs: Compiled[], x: number, y: number, z: number): number {
  let d = 1e9;
  for (const q of cs) {
    if (q.p.paint) continue;
    const di = primD(q, x, y, z);
    if (q.p.sub) d = smax(d, -di, q.p.k ?? 0);
    else d = d > 1e8 ? di : smin(d, di, q.p.k ?? 0);
  }
  if (curOpts.fieldFn) d += curOpts.fieldFn(x, y, z);
  return d;
}

function bounds(cs: Compiled[]) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const grow = (c: number[], r: number) => {
    for (let i = 0; i < 3; i++) {
      mn[i] = Math.min(mn[i]!, c[i]! - r);
      mx[i] = Math.max(mx[i]!, c[i]! + r);
    }
  };
  for (const q of cs) {
    const p = q.p;
    if (p.sub || p.paint) continue;
    const pad = (p.k ?? 0) + (p.lump ?? 0) * 1.5 + 0.02;
    if (p.kind === "cone") {
      grow(p.a!, p.ra! + pad);
      grow(p.b!, p.rb! + pad);
    } else if (p.kind === "ell") grow(p.c!, Math.max(...p.r!) + pad);
    else grow(p.c!, Math.hypot(...p.h!) + pad);
  }
  return { mn, mx };
}

/** Polygonise the prims (surface nets) into one smooth indexed mesh with color + pbr attributes. vox = cell size. */
export function sculpt(prims: Prim[], vox = 0.03, opts: SculptOpts = {}): THREE.BufferGeometry {
  curOpts = opts;
  const cs = compile(prims);
  const { mn, mx } = bounds(cs);
  // keep the grid bounded (cost) — grow the voxel if the part is big
  let nx = Math.ceil((mx[0]! - mn[0]!) / vox), ny = Math.ceil((mx[1]! - mn[1]!) / vox), nz = Math.ceil((mx[2]! - mn[2]!) / vox);
  const cap = 90 * 90 * 90;
  if (nx * ny * nz > cap) {
    const s = Math.cbrt((nx * ny * nz) / cap);
    vox *= s;
    nx = Math.ceil((mx[0]! - mn[0]!) / vox);
    ny = Math.ceil((mx[1]! - mn[1]!) / vox);
    nz = Math.ceil((mx[2]! - mn[2]!) / vox);
  }
  nx += 2; ny += 2; nz += 2;
  const ox = mn[0]! - vox, oy = mn[1]! - vox, oz = mn[2]! - vox;
  const sx = nx + 1, sy = ny + 1;
  const F = new Float32Array(sx * sy * (nz + 1));
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) F[i + sx * (j + sy * k)] = field(cs, ox + i * vox, oy + j * vox, oz + k * vox);
  const cellV = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cd = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) {
      const v = F[i + (c & 1) + sx * (j + ((c >> 1) & 1) + sy * (k + ((c >> 2) & 1)))]!;
      cd[c] = v;
      if (v < 0) m |= 1 << c;
    }
    if (m === 0 || m === 255) continue;
    let ax = 0, ay = 0, az = 0, n = 0;
    for (const [e0, e1] of E) {
      const a = cd[e0!]!, b = cd[e1!]!;
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      ax += (e0! & 1) + t * ((e1! & 1) - (e0! & 1));
      ay += ((e0! >> 1) & 1) + t * (((e1! >> 1) & 1) - ((e0! >> 1) & 1));
      az += ((e0! >> 2) & 1) + t * (((e1! >> 2) & 1) - ((e0! >> 2) & 1));
      n++;
    }
    cellV[i + nx * (j + ny * k)] = pos.length / 3;
    pos.push(ox + (i + ax / n) * vox, oy + (j + ay / n) * vox, oz + (k + az / n) * vox);
  }
  const idx: number[] = [];
  const C = (i: number, j: number, k: number) => cellV[i + nx * (j + ny * k)]!;
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, d, c, a, c, b);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = F[i + sx * (j + sy * k)]!, b = F[i + 1 + sx * (j + sy * k)]!;
    if (a < 0 === b < 0) continue;
    quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k), a < 0);
  }
  for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) {
    const a = F[i + sx * (j + sy * k)]!, b = F[i + sx * (j + 1 + sy * k)]!;
    if (a < 0 === b < 0) continue;
    quad(C(i - 1, j, k - 1), C(i - 1, j, k), C(i, j, k), C(i, j, k - 1), a < 0);
  }
  for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const a = F[i + sx * (j + sy * k)]!, b = F[i + sx * (j + sy * (k + 1))]!;
    if (a < 0 === b < 0) continue;
    quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k), a < 0);
  }
  // normals from the field gradient; colour = soft blend of the nearest prims (+ paint regions, groove darkening)
  const nv = pos.length / 3;
  const nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pb = new Float32Array(nv * 3);
  const h = vox * 0.5;
  const c = new THREE.Color();
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3]!, y = pos[v * 3 + 1]!, z = pos[v * 3 + 2]!;
    let gx = field(cs, x + h, y, z) - field(cs, x - h, y, z);
    let gy = field(cs, x, y + h, z) - field(cs, x, y - h, z);
    let gz = field(cs, x, y, z + h) - field(cs, x, y, z - h);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz;
    let wr = 0, wg = 0, wb = 0, ws = 0, p0 = 0, p1 = 0, p2 = 0, groove = 0;
    for (const q of cs) {
      if (q.p.sub || q.p.paint) continue;
      const di = Math.abs(primD(q, x, y, z));
      const w = 1 / Math.pow(di + vox * 0.35, 4);
      wr += q.col.r * w; wg += q.col.g * w; wb += q.col.b * w; ws += w;
      p0 += q.pbr[0] * w; p1 += q.pbr[1] * w; p2 += q.pbr[2] * w;
      if (q.p.groove && q.p.lump) groove += w * q.p.groove * (0.5 - 0.5 * noise3(x * (q.p.freq ?? 8), y * (q.p.freq ?? 8), z * (q.p.freq ?? 8)));
    }
    c.setRGB(wr / ws, wg / ws, wb / ws);
    let r0 = p0 / ws, r1 = p1 / ws, r2 = p2 / ws;
    // carved cavities read dark inside (mouths, sockets)
    for (const q of cs) {
      if (!q.p.sub && !q.p.paint) continue;
      const di = primD(q, x, y, z);
      const edge = Math.max(vox, q.p.k ?? vox);
      const u = Math.min(1, Math.max(0, 1 - di / edge));
      if (u <= 0) continue;
      c.lerp(q.col, u);
      r0 += (q.pbr[0] - r0) * u; r1 += (q.pbr[1] - r1) * u; r2 += (q.pbr[2] - r2) * u;
    }
    if (opts.colorFn) opts.colorFn(x, y, z, c);
    const gk = 1 - Math.min(0.6, groove / ws);
    const j = 1 + (Math.sin(x * 91.3 + y * 47.1 + z * 13.7) * 0.5) * 0.06;
    col[v * 3] = c.r * gk * j; col[v * 3 + 1] = c.g * gk * j; col[v * 3 + 2] = c.b * gk * j;
    pb[v * 3] = r0; pb[v * 3 + 1] = r1; pb[v * 3 + 2] = r2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("pbr", new THREE.BufferAttribute(pb, 3));
  g.setIndex(idx);
  // winding check against the field normals: flip everything if the first faces point inward
  let dot = 0;
  for (let t = 0; t < Math.min(idx.length, 600); t += 3) {
    const a = idx[t]!, b = idx[t + 1]!, cc = idx[t + 2]!;
    const e1 = [pos[b * 3]! - pos[a * 3]!, pos[b * 3 + 1]! - pos[a * 3 + 1]!, pos[b * 3 + 2]! - pos[a * 3 + 2]!];
    const e2 = [pos[cc * 3]! - pos[a * 3]!, pos[cc * 3 + 1]! - pos[a * 3 + 1]!, pos[cc * 3 + 2]! - pos[a * 3 + 2]!];
    const fx = e1[1]! * e2[2]! - e1[2]! * e2[1]!, fy = e1[2]! * e2[0]! - e1[0]! * e2[2]!, fz = e1[0]! * e2[1]! - e1[1]! * e2[0]!;
    dot += fx * nor[a * 3]! + fy * nor[a * 3 + 1]! + fz * nor[a * 3 + 2]!;
  }
  if (dot < 0) {
    const ix = g.index!.array as Uint32Array | Uint16Array;
    for (let t = 0; t < ix.length; t += 3) {
      const tmp = ix[t + 1]!;
      ix[t + 1] = ix[t + 2]!;
      ix[t + 2] = tmp;
    }
  }
  g.userData.keepNormals = true;
  curOpts = {};
  return g;
}

/** Shorthands. */
export const ell = (c: V3, r: V3, col: string, o: Partial<Prim> = {}): Prim => ({ kind: "ell", c, r, col, ...o });
export const cone = (a: V3, b: V3, ra: number, rb: number, col: string, o: Partial<Prim> = {}): Prim => ({ kind: "cone", a, b, ra, rb, col, ...o });
export const box = (c: V3, h: V3, col: string, o: Partial<Prim> = {}): Prim => ({ kind: "box", c, h, col, ...o });
