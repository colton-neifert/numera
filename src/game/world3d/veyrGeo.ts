/**
 * Run 160 (brief 19): sculpting helpers for the villain model. Every body part is a lofted surface: a chain of
 * cross-sections (superellipses: n=2 round, n>2 squarer, n<2 diamond) blended with Catmull-Rom, so limbs taper and
 * curve like anatomy instead of stacking boxes. Optional displacement (muscle, abs) and vertex colour (creases, seams).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** One cross-section. y = position along the axis; w = half width (x); d = half depth to the front (+z), db = to the back. */
export type Sec = { y: number; w: number; d: number; db?: number; x?: number; z?: number; n?: number };
type Num = Exclude<keyof Sec, never>;
const KEYS: Num[] = ["y", "w", "d", "db", "x", "z", "n"];

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const full = (s: Sec): Required<Sec> => ({ y: s.y, w: s.w, d: s.d, db: s.db ?? s.d, x: s.x ?? 0, z: s.z ?? 0, n: s.n ?? 2 });

/** The section at parameter t in [0, secs.length - 1] (smooth Catmull-Rom through every section). */
export function secAt(secs: Sec[], t: number): Required<Sec> {
  const F = secs.map(full);
  const i = Math.min(F.length - 2, Math.max(0, Math.floor(t)));
  const u = t - i;
  const a = F[Math.max(0, i - 1)]!, b = F[i]!, c = F[i + 1]!, d = F[Math.min(F.length - 1, i + 2)]!;
  const o = {} as Required<Sec>;
  for (const k of KEYS) o[k] = cr(a[k], b[k], c[k], d[k], u);
  o.w = Math.max(0.0005, o.w);
  o.d = Math.max(0.0005, o.d);
  o.db = Math.max(0.0005, o.db);
  o.n = Math.max(0.6, o.n);
  return o;
}
const spow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
/** Angle a: 0 = +x, pi/2 = front (+z), -pi/2 = back. */
export function secPoint(s: Required<Sec>, a: number, out = new THREE.Vector3()) {
  const e = 2 / s.n;
  const c = Math.cos(a), sn = Math.sin(a);
  return out.set(s.x + s.w * spow(c, e), s.y, s.z + (sn >= 0 ? s.d : s.db) * spow(sn, e));
}

export type LoftOpts = {
  radial?: number;
  sub?: number;
  caps?: boolean;
  flat?: boolean;
  /** outward offset (radial, in xz) for a point p on the base surface; a = angle, v = 0..1 along the sections */
  disp?: (p: THREE.Vector3, a: number, v: number) => number;
  /** vertex colour for a displaced point */
  color?: (p: THREE.Vector3, a: number, v: number) => THREE.Color;
};

/** A smooth lofted surface through the sections. The ring seam sits at the back (a = -pi/2). */
export function loft(secs: Sec[], o: LoftOpts = {}) {
  const R = o.radial ?? 16;
  const rings = (secs.length - 1) * (o.sub ?? 4) + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const centres: THREE.Vector3[] = [];
  for (let i = 0; i < rings; i++) {
    const v = i / (rings - 1);
    const s = secAt(secs, v * (secs.length - 1));
    centres.push(new THREE.Vector3(s.x, s.y, s.z));
    for (let j = 0; j < R; j++) {
      const a = -Math.PI / 2 + (j / R) * Math.PI * 2;
      secPoint(s, a, p);
      if (o.disp) {
        const dx = p.x - s.x, dz = p.z - s.z;
        const l = Math.hypot(dx, dz) || 1;
        const k = o.disp(p, a, v);
        p.x += (dx / l) * k;
        p.z += (dz / l) * k;
      }
      pos.push(p.x, p.y, p.z);
      uv.push(j / R, v);
      if (o.color) {
        const c = o.color(p, a, v);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < R; j++) {
      const a = i * R + j, b = i * R + ((j + 1) % R), c = a + R, d = b + R;
      // outward when sections run top to bottom (y descending); flipped below otherwise
      idx.push(a, b, c, b, d, c);
    }
  if (o.caps !== false) {
    for (const [ring, centre] of [[0, centres[0]!], [rings - 1, centres[rings - 1]!]] as const) {
      const ci = pos.length / 3;
      pos.push(centre.x, centre.y, centre.z);
      uv.push(0.5, ring ? 1 : 0);
      if (o.color) {
        const c = o.color(centre, 0, ring ? 1 : 0);
        col.push(c.r, c.g, c.b);
      }
      for (let j = 0; j < R; j++) {
        const a = ring * R + j, b = ring * R + ((j + 1) % R);
        if (ring) idx.push(b, ci, a);
        else idx.push(a, ci, b);
      }
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (o.color) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // make sure faces point outward whichever way the sections run
  const ys = secs.map((s) => s.y);
  if (ys[0]! < ys[ys.length - 1]!) {
    const ix = g.index!.array as Uint32Array | Uint16Array;
    for (let k = 0; k < ix.length; k += 3) {
      const t = ix[k + 1]!;
      ix[k + 1] = ix[k + 2]!;
      ix[k + 2] = t;
    }
  }
  if (o.flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** A displaced surface point (same rule as loft), for laying seams and studs exactly on a sculpted part. */
export function loftSurface(secs: Sec[], v: number, a: number, disp?: LoftOpts["disp"]) {
  const s = secAt(secs, v * (secs.length - 1));
  const p = secPoint(s, a);
  if (disp) {
    const dx = p.x - s.x, dz = p.z - s.z;
    const l = Math.hypot(dx, dz) || 1;
    const k = disp(p, a, v);
    p.x += (dx / l) * k;
    p.z += (dz / l) * k;
  }
  return { p, n: new THREE.Vector3(p.x - s.x, 0, p.z - s.z).normalize() };
}

/** v (0..1 along the sections) where the loft reaches height y (sections must be monotonic in y). */
export function vAtY(secs: Sec[], y: number) {
  let lo = 0, hi = 1;
  const dec = secs[0]!.y > secs[secs.length - 1]!.y;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    const sy = secAt(secs, m * (secs.length - 1)).y;
    if (sy > y === dec) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** Pointed spikes (pyramids with `sides` faces) pointing along each normal, merged into one geometry. */
export function spikes(list: { p: THREE.Vector3; n: THREE.Vector3; len: number; r: number }[], sides = 4) {
  const up = new THREE.Vector3(0, 1, 0);
  const gs = list.map(({ p, n, len, r }) => {
    const g = new THREE.ConeGeometry(r, len, sides, 1);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n.clone().normalize()));
    g.translate(p.x, p.y, p.z);
    return g.toNonIndexed();
  });
  const m = mergeGeometries(gs)!;
  m.computeVertexNormals();
  gs.forEach((g) => g.dispose());
  return m;
}

/** A curved tube with rounded ends through points (fingers, thumbs, seams). */
export function tube(pts: THREE.Vector3[], r: number | ((u: number) => number), seg = 12, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const rf = typeof r === "number" ? () => r : r;
  const frames = curve.computeFrenetFrames(seg, false);
  const pos: number[] = [];
  const idx: number[] = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    curve.getPointAt(u, P);
    const N = frames.normals[i]!, B = frames.binormals[i]!;
    const rr = rf(u);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(P.x + rr * (Math.cos(a) * N.x + Math.sin(a) * B.x), P.y + rr * (Math.cos(a) * N.y + Math.sin(a) * B.y), P.z + rr * (Math.cos(a) * N.z + Math.sin(a) * B.z));
    }
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = a + radial, d = b + radial;
      idx.push(a, b, c, b, d, c);
    }
  // domed ends
  for (const end of [0, 1]) {
    const T = curve.getTangentAt(end).multiplyScalar(end ? 1 : -1);
    const c = curve.getPointAt(end).addScaledVector(T, rf(end) * 0.8);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    const ring = end ? seg * radial : 0;
    for (let j = 0; j < radial; j++) {
      const a = ring + j, b = ring + ((j + 1) % radial);
      if (end) idx.push(a, b, ci);
      else idx.push(b, a, ci);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** An open sheet swept over angle a0..a1 and v 0..1 (cloak, mantle, collar). */
export function sheet(cols: number, rows: number, f: (u: number, v: number, c: number, r: number) => [number, number, number] | null, color?: (u: number, v: number, c: number) => THREE.Color) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const ok: boolean[] = [];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const q = f(c / cols, r / rows, c, r);
      ok.push(Boolean(q));
      const [x, y, z] = q ?? [0, 0, 0];
      pos.push(x, y, z);
      if (color) {
        const k = color(c / cols, r / rows, c);
        col.push(k.r, k.g, k.b);
      }
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      if (ok[a] && ok[d] && ok[b]) idx.push(a, d, b);
      if (ok[b] && ok[d] && ok[e]) idx.push(b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (color) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export const gauss2 = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
export const smooth01 = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
