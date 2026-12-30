/**
 * NUM-201: King Malverak's sculpted body, matched to Kal's second reference picture: a heroic V, huge shoulders and
 * traps, thick neck, broad chest narrowing to the waist, clear pecs, six-pack, biceps and forearms with painted cel
 * creases, arms held out from the sides with bent elbows and giant clenched fists, a square-jawed yelling face with a
 * big open mouth, short dark hair, a crown that sits down on the head, a high pointed collar and a draped cape with a
 * torn gold-trimmed hem, belt with a diamond gem, layered waist cloth, gold-edged cuffs, tall boots, purple flames.
 * No weapon.
 *
 * One shared set of geometries for the fight, the vault ambush and the mold cutscene (all draw MalverakBoss).
 * Everything is built in the joint spaces MalverakBoss already animates, so pose, attack, hit and breather code is untouched:
 *   torso space: torso group at y 1.25; shoulders at (+-0.52, 0.55); hips at (+-0.2, -0.32); head pivot at (0, 0.95, 0.02).
 *   arm space: shoulder at origin, elbow at (0, -0.55), forearm bent 0.25 back, wrist at the hand.
 *   leg space: hip at origin, knee at (0, -0.6), ankle at (0, -1.15).
 *   head space: head pivot at origin, face looks +z (the sculpted villager skull looks -z, so it is turned round).
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sculpt } from "./lush/skull";
import { MALVERAK_BAKED, type BakedPart } from "./malverakBaked";

export const MALV_LOOK = {
  skin: "#ffffff",
  skinBase: "#7d45c6",
  skinDeep: "#5b2d9c",
  cuff: "#3a1b66",
  cape: "#3a1a63",
  capeIn: "#2a1149",
  cloth: "#43206f",
  trousers: "#2c1548",
  boot: "#22103a",
  gold: "#e8b93a",
  goldDark: "#b8862a",
  gem: "#8a3ff0",
  eye: "#f3ecff",
  mouth: "#2a0a26",
  teeth: "#f6f1e6",
  brow: "#2c1248",
  hair: "#241333",
} as const;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gs = (q: number) => Math.exp(-q);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------ builders */
type SweepOpts = { segs?: number; n?: number; flat?: number; capEnd?: boolean; capStart?: boolean; up?: THREE.Vector3; shape?: (t: number, th: number) => [number, number] };
/** Tube swept along a curve. Radius r(t, th); optional shape returns extra (side, up) offsets in radii units. */
function sweep(pts: THREE.Vector3[], r: (t: number, th: number) => number, o: SweepOpts = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const segs = o.segs ?? 20;
  const n = o.n ?? 12;
  const flat = o.flat ?? 1;
  const up = o.up ?? V(0, 0, 1);
  const pos: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  for (let j = 0; j <= segs; j++) {
    const t = j / segs;
    const c = curve.getPointAt(t);
    curve.getTangentAt(t, T);
    N.crossVectors(up, T);
    if (N.lengthSq() < 1e-6) N.set(1, 0, 0);
    N.normalize();
    B.crossVectors(T, N).normalize();
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const rr = r(t, th);
      let a = Math.cos(th) * rr, b = Math.sin(th) * rr * flat;
      if (o.shape) { const [da, db] = o.shape(t, th); a += da * rr; b += db * rr; }
      const p = c.clone().addScaledVector(N, a).addScaledVector(B, b);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    const a = j * n + i, b = j * n + i1, c2 = (j + 1) * n + i, d = (j + 1) * n + i1;
    idx.push(a, b, c2, b, d, c2);
  }
  const capAt = (j: number, t: number, outward: boolean) => {
    const c = curve.getPointAt(t);
    curve.getTangentAt(t, T);
    const tip = c.addScaledVector(T, outward ? r(t, 0) * 0.5 : -r(t, 0) * 0.5);
    const k = pos.length / 3;
    pos.push(tip.x, tip.y, tip.z);
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      if (outward) idx.push(j * n + i, j * n + i1, k);
      else idx.push(j * n + i1, j * n + i, k);
    }
  };
  if (o.capEnd) capAt(segs, 1, true);
  if (o.capStart) capAt(0, 0, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}


/** Closed-loop tube around a ring of points (zero loose ends!). */
function sweepClosed(pts: THREE.Vector3[], r: number, n = 6) {
  const segs = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  const up = V(0, 1, 0);
  for (let j = 0; j < segs; j++) {
    const prev = pts[(j - 1 + segs) % segs]!;
    const curr = pts[j]!;
    const next = pts[(j + 1) % segs]!;
    T.subVectors(next, prev).normalize();
    N.crossVectors(up, T);
    if (N.lengthSq() < 1e-5) N.crossVectors(V(0, 0, 1), T);
    N.normalize();
    B.crossVectors(T, N).normalize();
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const p = curr.clone().addScaledVector(N, Math.cos(th) * r).addScaledVector(B, Math.sin(th) * r);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < segs; j++) {
    const j1 = (j + 1) % segs;
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      const a = j * n + i, b = j * n + i1, c = j1 * n + i, d = j1 * n + i1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}


/**
 * Flat wide gold band (an extruded strip) following a line of points, with closed ends.
 * `wide` is the direction the band's width lies along (projected across the line); `proud` lifts it off the cloth.
 */
function goldBand(
  ptsIn: THREE.Vector3[],
  width: number,
  thick: number,
  wide: THREE.Vector3 | ((t: number, p: THREE.Vector3) => THREE.Vector3),
  o: { closed?: boolean; proud?: number; sub?: number } = {},
) {
  const closed = !!o.closed;
  let pts = ptsIn.map((p) => p.clone());
  if (!closed && o.sub && o.sub > 1 && pts.length >= 2) {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const n = (pts.length - 1) * o.sub;
    pts = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n));
  }
  const n = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3(), hint = new THREE.Vector3();
  for (let j = 0; j < n; j++) {
    const prev = pts[closed ? (j - 1 + n) % n : Math.max(0, j - 1)]!;
    const next = pts[closed ? (j + 1) % n : Math.min(n - 1, j + 1)]!;
    T.subVectors(next, prev);
    if (T.lengthSq() < 1e-12) T.set(0, 1, 0);
    T.normalize();
    const t = closed ? j / n : j / Math.max(1, n - 1);
    if (typeof wide === "function") hint.copy(wide(t, pts[j]!));
    else hint.copy(wide);
    W.copy(hint).addScaledVector(T, -hint.dot(T));
    if (W.lengthSq() < 1e-8) {
      W.set(0, 1, 0).addScaledVector(T, -T.y);
      if (W.lengthSq() < 1e-8) W.set(1, 0, 0).addScaledVector(T, -T.x);
    }
    W.normalize();
    N.crossVectors(T, W).normalize();
    const c = pts[j]!.clone().addScaledVector(N, o.proud ?? 0);
    const hw = width / 2, ht = thick / 2;
    for (const [sw, sn] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
      pos.push(c.x + W.x * hw * sw + N.x * ht * sn, c.y + W.y * hw * sw + N.y * ht * sn, c.z + W.z * hw * sw + N.z * ht * sn);
    }
  }
  const segs = closed ? n : n - 1;
  for (let j = 0; j < segs; j++) {
    const j1 = (j + 1) % n;
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      const a = j * 4 + k, b = j * 4 + k1, c = j1 * 4 + k, d = j1 * 4 + k1;
      idx.push(a, c, b, b, c, d);
    }
  }
  if (!closed) {
    idx.push(0, 1, 2, 0, 2, 3);
    const e = (n - 1) * 4;
    idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // orient outward: flip if the strip volume is negative
  let vol = 0;
  const P = (i: number) => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!];
  for (let i = 0; i < idx.length; i += 3) {
    const a = P(idx[i]!), b = P(idx[i + 1]!), c = P(idx[i + 2]!);
    vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]!; idx[i + 1] = idx[i + 2]!; idx[i + 2] = t; }
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Sample a closed ring of points into a denser loop. */
function densifyClosed(pts: THREE.Vector3[], mult: number) {
  const out: THREE.Vector3[] = [];
  const n = pts.length;
  for (let j = 0; j < n; j++) {
    const a = pts[j]!, b = pts[(j + 1) % n]!;
    for (let k = 0; k < mult; k++) out.push(a.clone().lerp(b, k / mult));
  }
  return out;
}

function lath(prof: [number, number][], segs: number, o: { sx?: number; sz?: number; dz?: number } = {}) {
  const g = new THREE.LatheGeometry([...prof].reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (o.sx ?? 1), p.getY(i), p.getZ(i) * (o.sz ?? 1) + (o.dz ?? 0));
  g.computeVertexNormals();
  return g;
}

function plain(g: THREE.BufferGeometry) {
  const out = g.clone();
  for (const k of Object.keys(out.attributes)) if (k !== "position") out.deleteAttribute(k);
  out.morphAttributes = {};
  out.clearGroups();
  if (!out.index) {
    const n = out.getAttribute("position").count;
    out.setIndex(Array.from({ length: n }, (_, i) => i));
  }
  return out;
}
function merge(gs_: THREE.BufferGeometry[], weld = true) {
  const m = mergeGeometries(gs_.map(plain), false)!;
  if (!weld) { m.computeVertexNormals(); return m; }
  const w = mergeVertices(m, 1e-4);
  w.computeVertexNormals();
  return w;
}
const ball = (x: number, y: number, z: number, r: number, sx = 1, sy = 1, sz = 1, seg = 16) =>
  new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))).scale(sx, sy, sz).translate(x, y, z);

/** Piecewise smooth interpolation through [x, value] keys. */
function keys(k: [number, number][], x: number) {
  if (x <= k[0]![0]) return k[0]![1];
  for (let i = 0; i < k.length - 1; i++) {
    const [x0, v0] = k[i]!, [x1, v1] = k[i + 1]!;
    if (x <= x1) { const t = (x - x0) / (x1 - x0); const e = t * t * (3 - 2 * t); return v0 + (v1 - v0) * e; }
  }
  return k[k.length - 1]![1];
}

/* ------------------------------------------------------------ painted cel shading */
type Paint = { base: string; light?: string; dark?: string; ao?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number; hi?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number };
const _c = new THREE.Color(), _l = new THREE.Color(), _d = new THREE.Color();
/** Vertex colours: base skin, lighter tops/fronts, darker undersides and painted creases (ao), like the picture's cel shading. */
function paint(g: THREE.BufferGeometry, p: Paint) {
  g.computeVertexNormals();
  const pos = g.getAttribute("position"), nor = g.getAttribute("normal");
  _c.set(p.base); _l.set(p.light ?? p.base); _d.set(p.dark ?? p.base);
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    const up = clamp(ny, 0, 1), down = clamp(-ny, 0, 1);
    const hi = p.hi ? p.hi(x, y, z, nx, ny, nz) : 0;
    const ao = p.ao ? p.ao(x, y, z, nx, ny, nz) : 0;
    const c = _c.clone().lerp(_l, clamp(up * 0.55 + hi, 0, 1)).lerp(_d, clamp(down * 0.45 + ao, 0, 1));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}
const SKIN_PAINT = { base: "#7a42c2", light: "#a46be6", dark: "#4a2386" };

/* ------------------------------------------------------------------ torso */
// [y, half width, front depth, back depth]: narrow waist, wide barrel chest, huge traps into a thick neck.
const TW: [number, number][] = [[-0.56, 0.2], [-0.5, 0.33], [-0.4, 0.37], [-0.28, 0.365], [-0.14, 0.345], [0.0, 0.365], [0.14, 0.41], [0.28, 0.47], [0.4, 0.52], [0.5, 0.55], [0.58, 0.55], [0.66, 0.47], [0.74, 0.36], [0.82, 0.28], [0.9, 0.245], [1.0, 0.23], [1.08, 0.21], [1.12, 0.12], [1.14, 0.001]];
const TF: [number, number][] = [[-0.56, 0.16], [-0.4, 0.27], [-0.14, 0.26], [0.1, 0.29], [0.3, 0.33], [0.45, 0.35], [0.58, 0.32], [0.7, 0.25], [0.82, 0.21], [1.0, 0.2], [1.12, 0.1]];
const TB: [number, number][] = [[-0.56, 0.16], [-0.4, 0.28], [-0.14, 0.27], [0.1, 0.29], [0.3, 0.32], [0.45, 0.34], [0.58, 0.34], [0.7, 0.3], [0.82, 0.25], [1.0, 0.21], [1.12, 0.1]];
const torsoW = (y: number) => keys(TW, y);
const torsoF = (y: number) => keys(TF, y);

/** Front surface z of the torso at (x, y) (approx, before muscle relief). */
function frontZ(x: number, y: number) {
  const w = torsoW(y), f = torsoF(y);
  const k = Math.max(0, 1 - (x / Math.max(1e-3, w)) ** 2.4);
  return f * Math.pow(k, 1 / 2.4);
}

type Relief = { d: number; ao: number; hi: number };
/** Muscle relief on the torso: pec plates, six-pack, obliques, serratus, traps, lats, shoulder blades. */
function torsoRelief(x: number, y: number, th: number): Relief {
  // th: 0 front (+z), +-PI/2 sides, PI back
  const front = Math.max(0, Math.cos(th));
  const back = Math.max(0, -Math.cos(th));
  const side = Math.abs(Math.sin(th));
  let d = 0, ao = 0, hi = 0;
  const fw = front * front;
  // pecs: broad plates, flat top sloping from the collar, sharp undercut below
  for (const s of [-1, 1]) {
    const px = (x - s * 0.225) / 0.2, py = (y - 0.41) / 0.105;
    const inPec = Math.abs(px) < 1 && Math.abs(py) < 1.25;
    if (inPec) {
      const edge = (1 - px * px) * (1 - Math.pow(Math.abs(py) / 1.25, 3));
      const plate = 0.075 * Math.pow(Math.max(0, edge), 0.45) * (1 - 0.25 * py);
      d += plate * fw;
      hi += 0.35 * Math.max(0, plate / 0.075) * fw * (py > -0.2 ? 1 : 0.3);
    }
    // undercut groove below each pec
    const gy = y - (0.285 + 0.03 * Math.abs(px));
    const gline = gs((gy * gy) / 0.00035) * (Math.abs(x) > 0.035 && Math.abs(x) < 0.44 ? 1 : 0);
    d -= 0.035 * gline * fw;
    ao += 0.75 * gline * fw;
  }
  // sternum groove between pecs
  const st = gs((x * x) / 0.0007) * smooth(0.28, 0.34, y) * (1 - smooth(0.52, 0.6, y));
  d -= 0.03 * st * fw; ao += 0.6 * st * fw;
  // six-pack: three rows of two blocks
  const absBand = smooth(-0.2, -0.12, y) * (1 - smooth(0.25, 0.3, y));
  for (const ay of [0.2, 0.075, -0.05]) for (const s of [-1, 1]) {
    const ax = (x - s * 0.088) / 0.072, by = (y - ay) / 0.052;
    if (Math.abs(ax) < 1 && Math.abs(by) < 1) {
      const e = (1 - Math.pow(Math.abs(ax), 3)) * (1 - Math.pow(Math.abs(by), 3));
      const blk = 0.05 * Math.pow(Math.max(0, e), 0.4);
      d += blk * fw;
      hi += 0.3 * (blk / 0.05) * fw;
    }
  }
  // grooves: centre line and the lines between rows
  const mid = gs((x * x) / 0.00045) * absBand;
  d -= 0.03 * mid * fw; ao += 0.7 * mid * fw;
  for (const gy of [0.138, 0.012, -0.112]) {
    const gl = gs(((y - gy) ** 2) / 0.00022) * smooth(0.0, 0.03, Math.abs(x)) * (1 - smooth(0.15, 0.19, Math.abs(x)));
    d -= 0.022 * gl * fw; ao += 0.6 * gl * fw;
  }
  // outer edges of the abs column
  for (const s of [-1, 1]) {
    const ol = gs(((x - s * 0.17) ** 2) / 0.0004) * absBand;
    ao += 0.45 * ol * fw;
    // obliques
    d += 0.02 * gs(((x - s * 0.25) ** 2) / 0.004 + ((y + 0.02) ** 2) / 0.02) * fw;
  }
  // serratus fingers on the ribs, sides of the chest
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) {
    const sy = 0.3 - k * 0.07 - (Math.abs(x) - 0.36) * 0.4;
    d += 0.012 * gs(((y - sy) ** 2) / 0.0004) * smooth(0.33, 0.38, Math.abs(x)) * (front * 0.6 + side * 0.4) * (x * s > 0 ? 1 : 0);
  }
  // lats: the sides flare out under the arms
  d += 0.035 * gs(((y - 0.2) ** 2) / 0.03) * side;
  // traps: ridges from the neck down to the shoulders
  for (const s of [-1, 1]) {
    const tx = s * (0.2 + (0.66 - y) * 0.9);
    const tr = gs(((x - tx) ** 2) / 0.012) * smooth(0.56, 0.66, y) * (1 - smooth(0.86, 0.95, y));
    d += 0.03 * tr * (back * 0.6 + 0.4);
    hi += 0.25 * tr;
  }
  // shoulder blades and spine groove on the back
  const spine = gs((x * x) / 0.0008) * smooth(-0.1, 0.05, y) * (1 - smooth(0.5, 0.62, y));
  d -= 0.025 * spine * back * back; ao += 0.5 * spine * back * back;
  for (const s of [-1, 1]) d += 0.025 * gs(((x - s * 0.2) ** 2) / 0.012 + ((y - 0.38) ** 2) / 0.02) * back * back;
  // lower back dimples
  return { d, ao: clamp(ao, 0, 1), hi: clamp(hi, 0, 1) };
}


/* ===================== Baked SDF Mesh Decoder ===================== */
function decodeB64(b64: string): Uint8Array {
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

function decodeBaked(part: BakedPart, mirrorX = false): THREE.BufferGeometry {
  const bytes = decodeB64(part.b64);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nV = part.v;
  const nI = part.t * 3;
  const [minX, minY, minZ] = part.min;
  const sx = (part.max[0] - minX) / 65535;
  const sy = (part.max[1] - minY) / 65535;
  const sz = (part.max[2] - minZ) / 65535;

  const pos = new Float32Array(nV * 3);
  const norm = new Float32Array(nV * 3);
  const col = new Float32Array(nV * 3);
  const idx = new Uint16Array(nI);

  let off = 0;
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const x = minX + dv.getUint16(off, true) * sx; off += 2;
    const y = minY + dv.getUint16(off, true) * sy; off += 2;
    const z = minZ + dv.getUint16(off, true) * sz; off += 2;
    pos[i3] = mirrorX ? -x : x;
    pos[i3 + 1] = y;
    pos[i3 + 2] = z;
  }
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const nx = dv.getInt8(off++) / 127;
    const ny = dv.getInt8(off++) / 127;
    const nz = dv.getInt8(off++) / 127;
    norm[i3] = mirrorX ? -nx : nx;
    norm[i3 + 1] = ny;
    norm[i3 + 2] = nz;
  }
  for (let i = 0; i < nV * 3; i++) {
    const s = bytes[off++] / 255;
    col[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.2);
  }
  for (let i = 0; i < nI; i += 3) {
    const a = dv.getUint16(off, true); off += 2;
    const b = dv.getUint16(off, true); off += 2;
    const c = dv.getUint16(off, true); off += 2;
    if (mirrorX) { idx[i] = a; idx[i + 1] = c; idx[i + 2] = b; }
    else { idx[i] = a; idx[i + 1] = b; idx[i + 2] = c; }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export function torsoGeos() {
  return decodeBaked(MALVERAK_BAKED.torso, false);
}

/* ------------------------------------------------------------ cape, collar, clasp */
type Grid = { pos: number[]; idx: number[]; rows: number; cols: number };
function gridGeo(rows: number, cols: number, f: (t: number, u: number, j: number, i: number) => [number, number, number], flip = false): Grid {
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pos.push(...f(j / rows, (i / cols) * 2 - 1, j, i));
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  return { pos, idx, rows, cols };
}
function uvGrid(rows: number, cols: number, f: (t: number, u: number, j: number, i: number) => [number, number, number], flip = false): Grid {
  return gridGeo(rows, cols, (t, _u, j, i) => f(t, i / cols, j, i), flip);
}
function gridToGeo(g: Grid) {
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
  o.setIndex(g.idx);
  o.computeVertexNormals();
  return o;
}
/** A shell: the grid plus a copy pushed back by thickness, so cloth has real thickness from the side. */
function shell(g: Grid, thick: number, dir: [number, number, number] = [0, 0, -1]) {
  const a = gridToGeo(g);
  const back = gridToGeo({ ...g, idx: [...g.idx] });
  const bp = back.getAttribute("position");
  for (let i = 0; i < bp.count; i++) bp.setXYZ(i, bp.getX(i) + dir[0] * thick, bp.getY(i) + dir[1] * thick, bp.getZ(i) + dir[2] * thick);
  const bi = back.getIndex()!;
  for (let i = 0; i < bi.count; i += 3) { const t = bi.getX(i + 1); bi.setX(i + 1, bi.getX(i + 2)); bi.setX(i + 2, t); }
  back.computeVertexNormals();
  return merge([a, back], false);
}
const gridPt = (g: Grid, j: number, i: number) => { const a = j * (g.cols + 1) + i; return V(g.pos[a * 3]!, g.pos[a * 3 + 1]!, g.pos[a * 3 + 2]!); };

/** Torn hem offset: ragged points and notches. */
const ragged = (u: number) => 0.13 * Math.abs(Math.sin(u * Math.PI * 3.3 + 0.4)) + 0.05 * Math.sin(u * Math.PI * 9.0) - 0.04;

/** Cape over both shoulders falling to a wide torn hem. Cape-group space (group at torso (0, 0.6, -0.28)). */
/** Dramatic torn dark-purple cape with real 3D folds, curved shoulder-blended top (no flat line!), gap-free hem. */
export function capeGeos() {
  const rows = 30, cols = 72;
  // Long torn points along the hem: sharp teeth of different lengths, with deep notches between them.
  const teeth = [0.55, 0.95, 0.4, 0.8, 1.0, 0.5, 0.9, 0.65, 1.0, 0.45, 0.85];
  const tear = (u: number) => {
    const f = u * (teeth.length - 1);
    const k = Math.min(teeth.length - 2, Math.floor(f));
    const q = f - k;
    // triangle wave between tooth tips: 1 at a tip, 0 at a notch
    const tri = Math.abs(q * 2 - 1);
    const len = lerp(teeth[k]!, teeth[k + 1]!, q);
    return tri * (0.10 + 0.30 * len);
  };
  const pt = (t: number, u: number): [number, number, number] => {
    const s = 1 - 2 * u; // +1 on right (+X), -1 on left (-X)
    // rows bunch toward the hem so the torn points are sharp
    const tt = Math.pow(t, 0.8);
    const topX = s * 0.58;
    // flows out to one side (+X) as it falls
    const sweepX = tt * tt * 0.95 * (0.35 + 0.65 * (1 - u));
    const flareX = s * (0.58 + tt * 0.42);
    const x = lerp(topX, flareX, Math.pow(tt, 0.85)) + sweepX;

    // Deep folds running down the cape, stronger toward the hem and leaning with the sideways flow
    const ph = u * Math.PI * 6.0 + tt * 1.6;
    const foldAmp = 0.02 + tt * 0.13;
    const fold = Math.sin(ph) * foldAmp + Math.sin(ph * 2.0 + 0.7) * foldAmp * 0.25;

    const topY = 0.22 - Math.abs(s) * 0.07;
    const lift = Math.pow(1 - u, 1.8) * tt * 0.50;
    // hem: long points hang lower, notches cut up; the flowing side lifts a little
    const hemDrop = 1.70 - tear(u) * 1.0 + (1 - u) * 0.05;
    const y = topY - tt * hemDrop + lift;
    const z = -0.04 - Math.abs(s) * 0.04 - tt * 0.62 + fold - tt * tt * 0.22 * (1 - u);
    return [x, y, z];
  };

  const g = uvGrid(rows, cols, (t, u) => pt(t, u), false);
  const cape = gridToGeo(g);
  const pos = cape.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  const cDeep = new THREE.Color("#160630");
  const cMid = new THREE.Color("#3a1769");
  const cHi = new THREE.Color("#5e2c9e");
  const tmp = new THREE.Color();
  for (let j = 0; j <= rows; j++) {
    const t = Math.pow(j / rows, 0.8);
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const idx = j * (cols + 1) + i;
      const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 6.0 + t * 1.6);
      if (wave < 0.5) tmp.copy(cDeep).lerp(cMid, wave * 2);
      else tmp.copy(cMid).lerp(cHi, (wave - 0.5) * 2);
      col[idx * 3] = tmp.r; col[idx * 3 + 1] = tmp.g; col[idx * 3 + 2] = tmp.b;
    }
  }
  cape.setAttribute("color", new THREE.BufferAttribute(col, 3));

  const trimParts: THREE.BufferGeometry[] = [];
  const edgePts = (fn: (k: number) => [number, number, number], n: number) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= n; k++) { const p = fn(k / n); pts.push(V(p[0], p[1], p[2])); }
    return goldBand(pts, 0.046, 0.014, V(0, 0, 1), { proud: 0.004 });
  };
  trimParts.push(edgePts((k) => pt(k, 0), 24));
  trimParts.push(edgePts((k) => pt(k, 1), 24));
  // gold trim follows every tear of the hem
  trimParts.push(edgePts((k) => pt(1, k), 220));
  const trim = merge(trimParts, false);
  return { cape, trim };
}

/** Tall pointed collar wings OPEN AT THE FRONT so Malverak's thick neck and slab pecs show completely! */
export function collarGeo() {
  const rows = 8, cols = 20;
  const pt = (t: number, u: number): [number, number, number] => {
    const a = (u - 0.5) * Math.PI * 1.12;
    const wing = Math.pow(Math.abs(Math.sin(a)), 1.3);
    const rBase = 0.24 + wing * 0.14;
    const rTop = 0.30 + wing * 0.26;
    const r = lerp(rBase, rTop, t);
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * (r * 0.75) - 0.08 - (1 - t) * 0.04;
    const yBase = 0.56 + (1 - wing) * 0.02;
    const yTop = 0.87 + wing * 0.16;
    let y = lerp(yBase, yTop, t);
    // outer wing roots sweep down and forward onto the shoulder cape (no floating collar tips)
    const side = Math.pow(Math.min(1, Math.abs(u - 0.5) * 2), 1.6);
    const drop = side * Math.pow(1 - t, 1.3);
    y = lerp(y, 0.72, drop * 0.85);
    const zz = lerp(z, -0.16, drop * 0.8);
    return [x, y, zz];
  };
  const g = uvGrid(rows, cols, (t, u) => pt(t, u), false);
  const collar = shell(g, 0.022, [0, 0, -1]);

  const trimParts: THREE.BufferGeometry[] = [];
  const topPts: THREE.Vector3[] = [];
  for (let i = 0; i <= cols; i++) { const p = pt(1, i / cols); topPts.push(V(p[0], p[1], p[2])); }
  trimParts.push(goldBand(topPts, 0.042, 0.014, V(0, 1, 0), { proud: 0.004 }));
  for (const sideU of [0, 1]) {
    const ePts: THREE.Vector3[] = [];
    for (let j = 0; j <= rows; j++) { const p = pt(j / rows, sideU); ePts.push(V(p[0], p[1], p[2])); }
    trimParts.push(goldBand(ePts, 0.040, 0.014, (t, p) => V(p.x, 0, p.z + 0.06), { proud: 0.004 }));
  }
  const trim = merge(trimParts, false);
  return { collar, trim };
}

/** Cape cloth draping over both shoulders from the back cape and collar, meeting at the round gem clasp on the chest. */
export function shoulderDrapeGeos() {
  const drapeParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const clasp = V(-0.22, 0.62, 0.32);
  const sm = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

  for (const s of [-1, 1]) {
    const rows = 12, cols = 14;
    // t: 0 = back edge tucked into the cape and collar behind the shoulder, 1 = front gold edge on the chest
    // u: 0 = inner edge beside the neck, 1 = outer edge over the deltoid
    const back = (u: number): [number, number, number] => {
      const x = s * lerp(0.13, 0.64, u);
      // inner back rises up behind the neck into the collar so the cape joins the collar
      const y = lerp(0.93, 0.74, Math.pow(u, 0.8)) + Math.sin(u * Math.PI) * 0.02;
      const z = -0.31 - (1 - u) * 0.02;
      return [x, y, z];
    };
    const front = (u: number): [number, number, number] => {
      // inner end meets the clasp; the edge climbs outward and up onto the front of the shoulder
      const k = Math.pow(u, 0.85);
      const x = lerp(clasp.x + s * 0.03, s * 0.72, k) ;
      const xx = s < 0 ? lerp(clasp.x - 0.03, -0.72, k) : lerp(clasp.x + 0.03, 0.72, k);
      const y = lerp(clasp.y - 0.01, 0.72, sm(u * 1.05));
      const z = lerp(clasp.z, 0.17, k) + Math.sin(u * Math.PI) * 0.05;
      return [xx, y, z];
    };
    const pt = (t: number, u: number): [number, number, number] => {
      const b = back(u), f = front(u);
      const x = lerp(b[0], f[0], t);
      const z = lerp(b[2], f[2], t);
      let y = lerp(b[1], f[1], t);
      // lift over the shoulder dome in the middle of the drape
      y += Math.sin(t * Math.PI) * (0.06 + 0.05 * Math.sin(u * Math.PI));
      // outer edge rolls down over the side of the deltoid
      if (u > 0.8) y -= (u - 0.8) * 0.25 * Math.sin(t * Math.PI);
      return [x, y, z];
    };
    const g = uvGrid(rows, cols, (t, u) => pt(t, u), s < 0);
    drapeParts.push(shell(g, 0.024, [0, -1, 0]));

    // Gold band on the front edge (runs from the clasp out over the shoulder) and the outer edge.
    const fr: THREE.Vector3[] = [];
    for (let i = 0; i <= cols; i++) { const p = front(i / cols); fr.push(V(p[0], p[1] + 0.004, p[2] + 0.008)); }
    trimParts.push(goldBand(fr, 0.040, 0.014, V(0, 1, 0), { proud: 0.004 }));
    const out: THREE.Vector3[] = [];
    for (let j = 0; j <= rows; j++) { const p = pt(j / rows, 1); out.push(V(p[0], p[1], p[2])); }
    trimParts.push(goldBand(out, 0.040, 0.014, (t, p) => V(p.x, 0, p.z), { proud: 0.004 }));
  }

  return { drape: merge(drapeParts, false), trim: merge(trimParts, false) };
}

/** Round gold-rimmed purple gem clasp set OFF-CENTRE on viewer's left (-X), proudly seated over the chest strap. */
export function claspGeos() {
  const cx = -0.22, cy = 0.64, cz = 0.294;
  const ring = new THREE.TorusGeometry(0.068, 0.020, 8, 18);
  ring.rotateY(-0.22);
  ring.translate(cx, cy, cz);
  const back = new THREE.CylinderGeometry(0.064, 0.068, 0.022, 16);
  back.rotateX(Math.PI / 2);
  back.rotateY(-0.22);
  back.translate(cx, cy, cz - 0.010);
  return {
    gold: merge([plain(ring), plain(back)], false),
    z: cz + 0.016,
    at: [cx, cy, cz + 0.016] as [number, number, number],
  };
}

/** Snug closed-loop royal gold belt (ZERO loose ends!) with HUGE central diamond gem buckle. */
export function beltGeos() {
  const segs = 28;
  const rx = 0.385, rz = 0.300, yMid = -0.055;
  const ringPts = (dy: number, dr: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const frontPeak = Math.pow(Math.max(0, Math.cos(a)), 4) * 0.030;
      pts.push(V(Math.sin(a) * (rx + dr), yMid + dy + (dy > 0 ? frontPeak : -frontPeak * 0.5), Math.cos(a) * (rz + dr)));
    }
    return pts;
  };
  const bandGrid = uvGrid(4, segs, (t, u) => {
    const a = u * Math.PI * 2;
    const peak = Math.pow(Math.max(0, Math.cos(a)), 4) * 0.026;
    const y = lerp(yMid - 0.068 - peak * 0.4, yMid + 0.068 + peak, t);
    return [Math.sin(a) * rx, y, Math.cos(a) * rz];
  });
  const band = shell(bandGrid, 0.018, [0, 0, -1]);

  // Wide flat gold belt band wrapped right round the waist, plus gold side clasps at the hips.
  const beltLoop: THREE.Vector3[] = [];
  for (let i = 0; i < segs * 2; i++) {
    const a = (i / (segs * 2)) * Math.PI * 2;
    beltLoop.push(V(Math.sin(a) * (rx + 0.012), yMid, Math.cos(a) * (rz + 0.012)));
  }
  const goldParts: THREE.BufferGeometry[] = [goldBand(beltLoop, 0.15, 0.022, V(0, 1, 0), { closed: true })];
  for (const sd of [-1, 1]) {
    const clasp = new THREE.OctahedronGeometry(0.052, 0);
    clasp.scale(0.55, 1.25, 1.0);
    clasp.translate(sd * (rx + 0.03), yMid, 0.0);
    goldParts.push(plain(clasp));
  }
  // Angular gold plates either side of the big diamond, like Kal's picture.
  for (const sd of [-1, 1]) {
    const plate2 = new THREE.OctahedronGeometry(0.085, 0);
    plate2.scale(0.75, 1.15, 0.35);
    plate2.rotateZ(sd * 0.35);
    plate2.translate(sd * 0.27, yMid, rz + 0.012);
    goldParts.push(plain(plate2));
  }
  const gold = merge(goldParts, false);

  const bz = rz + 0.034;
  const plateShape = new THREE.OctahedronGeometry(0.165, 0);
  plateShape.scale(1.02, 1.22, 0.26);
  plateShape.translate(0, yMid, bz);
  const plate = plain(plateShape);

  return { band, gold, plate, gemZ: bz + 0.034, gemY: yMid };
}

/** Dark-purple waist cloth with gold edges: a narrow front panel hanging straight from the belt to just below
 *  the knee, and on each hip a separate cloth wrapped closely round its own thigh, open at the front so the
 *  thigh shows between. The front panel is in torso space; each side cloth is in its own leg's space. */
export function waistPanelGeos() {
  const leg = muscleLegs(stretchShin(legGeo(), 0), 0, false);
  const lp = leg.getAttribute("position");
  const NB = 48;
  // radius of the thigh skin around the leg axis, per height and angle (leg space)
  const legR = (y: number, a: number) => {
    let best = 0;
    for (let i = 0; i < lp.count; i++) {
      if (Math.abs(lp.getY(i) - y) > 0.05) continue;
      const x = lp.getX(i), z = lp.getZ(i);
      let d = Math.abs(Math.atan2(x, z) - a);
      d = Math.min(d, Math.PI * 2 - d);
      if (d < (Math.PI * 2) / NB * 1.1) best = Math.max(best, Math.hypot(x, z));
    }
    return best;
  };
  const GAP = 0.04; // cloth lies about 3 cm off the leg

  // Front panel (torso space): about a third of the hip width, straight down, just in front of the thighs.
  const frontCloth: THREE.BufferGeometry[] = [];
  const frontTrim: THREE.BufferGeometry[] = [];
  {
    const rows = 12, cols = 12;
    const TOP = -0.125, BOT = -0.86;
    const halfW = 0.225;
    const pt = (t: number, u: number): [number, number, number] => {
      const s = u * 2 - 1;
      const x = s * halfW;
      const fold = Math.cos(s * Math.PI * 2) * 0.008;
      const y = lerp(TOP, BOT + 0.015 * s * s, t);
      return [x, y, 0.405 + fold];
    };
    const g = uvGrid(rows, cols, (t, u) => pt(t, u), true);
    frontCloth.push(shell(g, 0.016, [0, 0, -1]));
    for (const u of [0, 1]) {
      const side: THREE.Vector3[] = [];
      for (let j = 0; j <= rows; j++) { const p = pt(j / rows, u); side.push(V(p[0], p[1], p[2] + 0.004)); }
      frontTrim.push(goldBand(side, 0.030, 0.012, V(0, 0, 1), { proud: 0.006 }));
    }
    const bot: THREE.Vector3[] = [];
    for (let i = 0; i <= cols; i++) { const p = pt(1, i / cols); bot.push(V(p[0], p[1] + 0.012, p[2] + 0.004)); }
    frontTrim.push(goldBand(bot, 0.034, 0.014, V(0, 1, 0), { proud: 0.006 }));
  }

  // Side cloth for one leg (leg space). s = +1 right leg, -1 left leg (mirrored).
  const sideFor = (s: number) => {
    const rows = 12, cols = 36;
    const TOP = 0.20;
    const A0 = 0.30, A1 = Math.PI + 0.95; // from the front panel edge, round the outside, to the inner back
    const hemAt = (a: number) => {
      // diagonal: high at the front edge, dropping to the outside, staying low round the back
      const k = clamp((a - A0) / (Math.PI / 2 - A0), 0, 1);
      const e = k * k * (3 - 2 * k);
      return lerp(-0.02, -0.44, e);
    };
    const pt = (t: number, u: number): [number, number, number] => {
      const a = lerp(A0, A1, u);
      const y = lerp(TOP, hemAt(a), t);
      let r = legR(y, a);
      if (r <= 0) r = 0.3;
      // also clear the neighbouring samples so the cloth never sinks into a bulge
      for (const da of [-0.25, 0.25]) r = Math.max(r, legR(y, a + da) * 0.98);
      r += GAP + 0.02 * Math.max(0, Math.cos(a));
      const fold = Math.sin(u * Math.PI * 6) * 0.006 * t;
      const zz = Math.cos(a) * (r + fold) + 0.06 * Math.max(0, Math.cos(a));
      return [s * Math.sin(a) * (r + fold), y, zz];
    };
    const g = uvGrid(rows, cols, (t, u) => pt(t, u), s < 0);
    const cloth = shell(g, 0.014, [0, 0, 0]);
    // push shell thickness inward: shell offsets by dir; use radial by moving back copy toward axis
    const trimParts: THREE.BufferGeometry[] = [];
    const bot: THREE.Vector3[] = [];
    for (let i = 0; i <= cols; i++) { const p = pt(1, i / cols); bot.push(V(p[0], p[1] + 0.012, p[2])); }
    trimParts.push(goldBand(bot, 0.032, 0.012, V(0, 1, 0), { proud: 0.005 }));
    for (const u of [0, 1]) {
      const side: THREE.Vector3[] = [];
      for (let j = 0; j <= rows; j++) { const p = pt(j / rows, u); side.push(V(p[0], p[1], p[2])); }
      trimParts.push(goldBand(side, 0.026, 0.012, (t, p) => V(p.x, 0, p.z), { proud: 0.005 }));
    }
    const trim = merge(trimParts, false);
    shadeSideCloth(cloth);
    return { cloth, trim };
  };

  const cloth = merge(frontCloth, false);
  shadeWaistFolds(cloth);
  const trim = merge(frontTrim, false);
  const R = sideFor(1), Lf = sideFor(-1);
  return { cloth, trim, sideR: R.cloth, sideRTrim: R.trim, sideL: Lf.cloth, sideLTrim: Lf.trim };
}

function shadeSideCloth(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { col[i * 3] = 1; col[i * 3 + 1] = 1; col[i * 3 + 2] = 1; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/** Push waist-cloth vertices radially out past the torso and the thighs (current big legs, wide stance) in idle and walk. */
function pushOutsidePosedLegs(g: THREE.BufferGeometry, margin: number) {
  const skin: THREE.BufferGeometry[] = [widenHips(widenShoulders(torsoGeos()))];
  const poses: [number, number][] = [[0, 0], [0.45, -0.45], [-0.45, 0.45]];
  for (const [rR, rL] of poses) {
    for (const [sd, rx] of [[1, rR], [-1, rL]] as const) {
      const m = new THREE.Matrix4().makeTranslation(sd * LEG_STANCE_X, -0.32, 0)
        .multiply(new THREE.Matrix4().makeRotationX(rx))
        .multiply(new THREE.Matrix4().makeRotationY(sd * LEG_TOE_OUT));
      const leg = muscleLegs(stretchShin(legGeo(), 0), 0, false);
      leg.applyMatrix4(m);
      skin.push(leg);
      const boot = muscleLegs(stretchShin(bootGeo(), -0.6), -0.6, true);
      boot.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.6, 0)));
      skin.push(boot);
    }
  }
  const tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
  for (const sg of skin) {
    const p = sg.getAttribute("position");
    const idx = sg.getIndex();
    const n = idx ? idx.count : p.count;
    for (let i = 0; i < n; i += 3) {
      tris.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
    }
  }
  const pos = g.getAttribute("position");
  const org = new THREE.Vector3(), dir = new THREE.Vector3(), hit = new THREE.Vector3();
  const ray = new THREE.Ray();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr < 1e-4) continue;
    dir.set(x / rr, 0, z / rr);
    let skinR = 0;
    // check a small vertical band so legs that swing past this height still count
    for (const dy of [-0.03, 0, 0.03]) {
      org.set(0, y + dy, 0);
      ray.set(org, dir);
      for (const tr of tris) if (ray.intersectTriangle(tr[0], tr[1], tr[2], false, hit)) skinR = Math.max(skinR, Math.hypot(hit.x, hit.z));
    }
    if (skinR + margin > rr) {
      const k = (skinR + margin) / rr;
      pos.setXYZ(i, x * k, y, z * k);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/** Darken the valleys and lighten the ridges of the waist-cloth folds so the folds read in flat toon light. */
function shadeWaistFolds(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const col = new Float32Array(p.count * 3);
  const deep = new THREE.Color("#2c1250"), mid = new THREE.Color("#43206f"), hi = new THREE.Color("#5a2f92");
  const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = Math.atan2(x, z);
    const front = Math.abs(a) < 0.64;
    const wave = front ? Math.cos((a / 0.62) * Math.PI * 3) : Math.cos(a * 5 + 0.3);
    const depth = smooth(-0.07, -0.75, p.getY(i));
    const w = wave * (0.35 + 0.65 * depth);
    if (w < 0) tmp.copy(mid).lerp(deep, -w);
    else tmp.copy(mid).lerp(hi, w * 0.8);
    // the cloth colour is multiplied by the material colour, so store it relative to the base cloth colour
    col[i * 3] = tmp.r / mid.r; col[i * 3 + 1] = tmp.g / mid.g; col[i * 3 + 2] = tmp.b / mid.b;
    void n;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/** Radial push of waist-cloth vertices that sit inside the torso or thigh skin (torso space). */
function pushOutsideSkin(g: THREE.BufferGeometry, margin: number) {
  const skin: THREE.BufferGeometry[] = [];
  const torso = torsoGeos();
  skin.push(torso);
  for (const s of [1, -1]) {
    const leg = legGeo();
    leg.translate(s * 0.2, -0.32, 0);
    skin.push(leg);
  }
  const tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
  for (const sg of skin) {
    const p = sg.getAttribute("position");
    const idx = sg.getIndex();
    const n = idx ? idx.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const tri = [0, 1, 2].map((k) => {
        const vi = idx ? idx.getX(i + k) : i + k;
        return new THREE.Vector3().fromBufferAttribute(p, vi);
      }) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      tris.push(tri);
    }
  }
  const pos = g.getAttribute("position");
  const org = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const ray = new THREE.Ray();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr < 1e-4) continue;
    org.set(0, y, 0);
    dir.set(x / rr, 0, z / rr);
    ray.set(org, dir);
    let skinR = 0;
    for (const tr of tris) {
      if (ray.intersectTriangle(tr[0], tr[1], tr[2], false, hit)) skinR = Math.max(skinR, Math.hypot(hit.x, hit.z));
    }
    if (skinR + margin > rr) {
      const k = (skinR + margin) / rr;
      pos.setXYZ(i, x * k, y, z * k);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

function ramp(R: number[], t: number) {
  const f = t * (R.length - 1);
  const k = Math.min(R.length - 2, Math.floor(f));
  const u = f - k;
  const e = u * u * (3 - 2 * u);
  return R[k]! * (1 - e) + R[k + 1]! * e;
}

/** Whole arm in arm space (s = +1 right, -1 left): buried root, out from the side, huge biceps, elbow out, forearm bent forward, wrist. */
export function armGeo(s: number) {
  return decodeBaked(MALVERAK_BAKED.arm, s < 0);
}

/** Forearm cuff: wide dark purple band with gold edges and a gold-set diamond gem on the outside. Built in arm space on the sculpted forearm, then moved into forearm-group space. */
/** Royal dark-purple bracers with snug closed-loop gold rims, tall pointed top crest, and outer diamond gem. */
export function cuffGeos(s: number) {
  const pTop = V(s * 0.322, -0.075, 0.035);
  const pBot = V(s * 0.330, -0.335, 0.185);
  const axis = pBot.clone().sub(pTop);
  const dir = axis.clone().normalize();
  const outX = V(s, 0, 0.25).normalize();
  const sideZ = new THREE.Vector3().crossVectors(dir, outX).normalize();
  const radX = new THREE.Vector3().crossVectors(sideZ, dir).normalize();

  const segs = 20, rows = 6;
  const pt = (t: number, u: number, dr = 0): [number, number, number] => {
    const a = u * Math.PI * 2;
    // Low flare at the top outer edge instead of a tall spike.
    const crest = Math.pow(Math.max(0, Math.cos(a - 0.55)), 1.4) * 0.045 * (1 - t);
    const baseR = lerp(0.222, 0.2, t) + dr;
    const c = pTop.clone().lerp(pBot, t).addScaledVector(dir, -(1 - t) * crest);
    const p = c.addScaledVector(radX, Math.cos(a) * baseR).addScaledVector(sideZ, Math.sin(a) * baseR);
    return [p.x, p.y, p.z];
  };

  const bandGrid = uvGrid(rows, segs, (t, u) => pt(t, u, 0), s < 0);
  const band = shell(bandGrid, 0.014, [0, 0, -1]);

  // Snug closed-loop gold rings (i = 0..segs-1 wrapped seamlessly!)
  const topRim: THREE.Vector3[] = [];
  const botRim: THREE.Vector3[] = [];
  for (let i = 0; i < segs; i++) {
    const p1 = pt(0, i / segs, 0.004); topRim.push(V(p1[0], p1[1], p1[2]));
    const p2 = pt(1, i / segs, 0.004); botRim.push(V(p2[0], p2[1], p2[2]));
  }
  // Same spot on both cuffs: outer front, so the gem stays seated on the cuff in the roar.
  // (sideZ points forward on the right cuff and backward on the left, so mirror the angle.)
  const gemA = s * 0.8;
  const gemPos = pt(0.5, ((gemA + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2), 0.012);
  const bezel = new THREE.OctahedronGeometry(0.11, 0);
  bezel.scale(0.35, 1.15, 0.85);
  bezel.translate(gemPos[0], gemPos[1], gemPos[2]);

  // Thick flat gold bands round the top and bottom of the cuff, and a pointed gold crest framing the diamond gem.
  const crestFrame = new THREE.OctahedronGeometry(0.16, 0);
  crestFrame.scale(0.34, 0.62, 0.95); // low gold flare framing the gem, not a spike
  crestFrame.translate(gemPos[0] - s * 0.004, gemPos[1] + 0.012, gemPos[2]);
  const gold = merge([
    goldBand(densifyClosed(topRim, 2), 0.062, 0.026, dir, { closed: true, proud: 0.004 }),
    goldBand(densifyClosed(botRim, 2), 0.062, 0.026, dir, { closed: true, proud: 0.004 }),
    plain(crestFrame),
    plain(bezel),
  ], false);

  const gemAt: [number, number, number] = [gemPos[0] + s * 0.014, gemPos[1], gemPos[2] + 0.004];
  return { band, gold, gemAt };
}

function fistLocal() {
  const parts: THREE.BufferGeometry[] = [];
  // palm / back of hand: broad block from wrist to knuckles
  const palm = sweep([V(0, 0.12, 0), V(0, 0.02, 0.0), V(0, -0.1, 0.0), V(0, -0.2, -0.01)], (t) => 0.2 + 0.03 * Math.sin(t * Math.PI), { segs: 10, n: 20, flat: 0.72, capEnd: true, capStart: true, up: V(0, 0, 1) });
  const pp = palm.getAttribute("position");
  for (let i = 0; i < pp.count; i++) {
    // square it off a little
    const x = pp.getX(i);
    pp.setX(i, Math.sign(x) * Math.pow(Math.abs(x) / 0.23, 0.85) * 0.23);
  }
  parts.push(palm);
  // four fingers curled: from knuckles at the bottom front, curling down and back into the palm
  for (let k = 0; k < 4; k++) {
    const x = -0.15 + k * 0.1;
    const len = k === 0 || k === 3 ? 0.92 : 1.0;
    const pts = [V(x, -0.17, 0.1), V(x, -0.27 * len, 0.13), V(x, -0.36 * len, 0.07), V(x, -0.37 * len, -0.03), V(x, -0.31 * len, -0.1)];
    parts.push(sweep(pts, (t) => 0.052 * (1 - 0.2 * t) + 0.004, { segs: 12, n: 10, capEnd: true, capStart: true, up: V(1, 0, 0) }));
    // knuckle bump
    parts.push(ball(x, -0.2, 0.13, 0.058, 1, 0.9, 0.9, 12));
  }
  // thumb wrapped across the front of the fingers
  parts.push(sweep([V(0.2, -0.02, 0.02), V(0.2, -0.14, 0.12), V(0.1, -0.24, 0.19), V(-0.02, -0.27, 0.19)], (t) => 0.062 * (1 - 0.25 * t) + 0.004, { segs: 12, n: 10, capEnd: true, capStart: true, up: V(0, 1, 0) }));
  const g = merge(parts);
  return g;
}

/** Giant closed fist. Hand space: wrist origin, fingers -y. Placed on the sculpted wrist and turned to follow the forearm. */
export function fistGeo(side: 1 | -1) {
  return decodeBaked(MALVERAK_BAKED.fist, side < 0);
}

/* ------------------------------------------------------------------ legs */
export function legGeo() {
  return decodeBaked(MALVERAK_BAKED.leg, false);
}

/** Tall boot in shin-group space (knee at origin, ankle at -0.55), rounded toe toward +z. */
export function bootGeo() {
  return decodeBaked(MALVERAK_BAKED.boot, false);
}

/* ------------------------------------------------------------------ head */
function skullGeo() {
  const W = 48, H = 36;
  const g = new THREE.SphereGeometry(1, W, H);
  const p = g.getAttribute("position");
  const v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    sculpt(v, o);
    p.setXYZ(i, o.x, o.y, o.z);
  }
  g.computeVertexNormals();
  return g;
}
const SKULL_FIX = new THREE.Matrix4().makeTranslation(0, -0.8, 0.02).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
export const HEAD_SCALE = 0.86;
function toHead(g: THREE.BufferGeometry) {
  g.applyMatrix4(SKULL_FIX);
  g.scale(HEAD_SCALE, HEAD_SCALE * 1.04, HEAD_SCALE);
  return g;
}

// mouth opening in skull space (skull looks -z): centre
const MOUTH_Y = 0.63, MOUTH_HW = 0.13, MOUTH_HH = 0.062;

/** Heavy, square-jawed, angry face: brow ridge, sunken sockets, cheekbones, broad square jaw and chin, open yelling mouth. */
export function malvHeadGeo() {
  return decodeBaked(MALVERAK_BAKED.head, false);
}

/** Strong nose: bridge, tip and nostrils, part of the face. */
function tinyHiddenGeo() {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.1, 0, 0.001, 0.1, 0, 0, 0.101, 0], 3));
  g.computeVertexNormals();
  return g;
}

/** Nose and ears are sculpted directly into the SDF head mesh; keep tiny internal stubs for API compatibility. */
export function malvNoseGeo() {
  return tinyHiddenGeo();
}

/** Fierce angled dark-purple eyebrow ridges seated directly on the SDF brow. */
export function browGeos(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  return [-1, 1].map((s) =>
    sweep(
      [V(s * 0.010, 0.140, 0.176), V(s * 0.064, 0.176, 0.166), V(s * 0.122, 0.200, 0.128)],
      (t) => lerp(0.021, 0.010, Math.abs(t - 0.3) * 1.2),
      { segs: 8, n: 8, flat: 0.65 }
    )
  ) as [THREE.BufferGeometry, THREE.BufferGeometry];
}

/** Glowing white-violet eyes seated inside the carved SDF eye sockets. */
export const EYE_AT: [number, number, number][] = [
  [-0.060, 0.136, 0.146],
  [0.060, 0.136, 0.146],
];

export function earGeos(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  return [tinyHiddenGeo(), tinyHiddenGeo()];
}

/** Short spiky dark hair peeking out just under and inside the gold crown. */
export function hairGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const cap = new THREE.SphereGeometry(0.153, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48);
  cap.scale(1.0, 1.04, 1.03);
  cap.translate(0, 0.180, -0.012);
  parts.push(plain(cap));

  // Spiky dark hair: tall tufts that rise behind the crown and poke out between its spikes.
  const spikes: [number, number, number, number, number, number, number][] = [
    // x, base y, z, radius, height, tilt z, tilt x
    [0.00, 0.30, -0.13, 0.040, 0.20, 0.0, -0.35],
    [-0.07, 0.29, -0.12, 0.036, 0.19, 0.25, -0.3],
    [0.07, 0.29, -0.12, 0.036, 0.19, -0.25, -0.3],
    [-0.125, 0.27, -0.07, 0.032, 0.17, 0.45, -0.15],
    [0.125, 0.27, -0.07, 0.032, 0.17, -0.45, -0.15],
    [-0.04, 0.31, 0.06, 0.030, 0.17, 0.1, 0.05],
    [0.04, 0.31, 0.06, 0.030, 0.17, -0.1, 0.05],
    [-0.105, 0.29, 0.05, 0.028, 0.16, 0.3, 0.0],
    [0.105, 0.29, 0.05, 0.028, 0.16, -0.3, 0.0],
    [-0.15, 0.25, 0.0, 0.028, 0.14, 0.6, 0.0],
    [0.15, 0.25, 0.0, 0.028, 0.14, -0.6, 0.0],
    [0.0, 0.32, -0.03, 0.034, 0.18, 0.0, -0.1],
  ];
  for (const [x, y, z, r, h, rz, rx] of spikes) {
    const c = new THREE.ConeGeometry(r, h, 5);
    c.translate(0, h * 0.5, 0);
    c.rotateX(rx);
    c.rotateZ(rz);
    c.translate(x, y, z);
    parts.push(plain(c));
  }
  return merge(parts, false);
}

/** Wide roaring yelling mouth: dark cavity facing +Z, two clear wide rows of white teeth, sculpted lip rim. */
export function mouthGeos() {
  // Curved dark inner mouth backing facing +Z (flip=true so FrontSide faces the viewer!)
  const mouth = gridToGeo(
    uvGrid(8, 14, (t, u) => {
      const a = (u - 0.5) * 1.24;
      const w = 0.076;
      const x = Math.sin(a) * w;
      const z = 0.130 + Math.cos(a) * 0.044;
      const arch = Math.cos(a * 1.2) * 0.010;
      const y = lerp(-0.006, 0.048 + arch, t);
      return [x, y, z];
    }, true)
  );

  // Two clear wide curved rows of white teeth with a crisp dark roaring gap between them
  const toothParts: THREE.BufferGeometry[] = [];
  const nTeeth = 8;
  for (const row of [1, -1]) {
    const yBase = row > 0 ? 0.044 : 0.002;
    for (let i = 0; i < nTeeth; i++) {
      const u = (i + 0.5) / nTeeth - 0.5;
      const a = u * 1.14;
      const x = Math.sin(a) * 0.084;
      const z = 0.122 + Math.cos(a) * 0.056;
      const arch = row > 0 ? Math.cos(a * 1.2) * 0.007 : 0;
      const isFang = i === 1 || i === nTeeth - 2;
      const h = isFang ? 0.018 : 0.014;
      const tg = new THREE.CapsuleGeometry(0.0078, h * 0.42, 3, 6);
      tg.scale(1.08, 1.0, 0.72);
      tg.rotateY(a * 0.7);
      tg.translate(x, yBase + arch - row * (isFang ? 0.002 : 0), z);
      toothParts.push(plain(tg));
    }
  }
  const teeth = merge(toothParts, false);

  // Sculpted upper & lower lip rim framing the wide yelling mouth
  const lipParts: THREE.BufferGeometry[] = [];
  const uPts: THREE.Vector3[] = [];
  const lPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12 - 0.5;
    const a = u * 1.26;
    const x = Math.sin(a) * 0.090;
    const z = 0.124 + Math.cos(a) * 0.058;
    const arch = Math.cos(a * 1.2) * 0.010;
    uPts.push(V(x, 0.054 + arch, z));
    lPts.push(V(x, -0.008 - arch * 0.25, z));
  }
  lipParts.push(sweep(uPts, (t) => 0.007 + Math.sin(t * Math.PI) * 0.005, { segs: 12, n: 6 }));
  lipParts.push(sweep(lPts, (t) => 0.007 + Math.sin(t * Math.PI) * 0.006, { segs: 12, n: 6 }));
  const lips = merge(lipParts, false);

  return { mouth, teeth, lips };
}

/** Royal gold crown seated snugly ON Malverak's head (no floating!), tall sharp spikes, front diamond gem bezel. */
export function crownGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const segs = 28;
  // Snug gold circlet band matching skull radius ~0.158 at bottom, flaring gently to 0.188 at top
  const bandGrid = uvGrid(4, segs, (t, u) => {
    const a = u * Math.PI * 2;
    const r = lerp(0.156, 0.184, t);
    const y = lerp(-0.018, 0.062, t);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  });
  parts.push(shell(bandGrid, 0.018, [0, 0, -1]));

  // Lower & upper sculpted gold rim moldings
  for (const [ry, rr] of [[-0.014, 0.162], [0.058, 0.188]] as const) {
    const ring = new THREE.TorusGeometry(rr, 0.011, 6, segs);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, ry, 0);
    parts.push(plain(ring));
  }

  // Tall sharp regal spikes around the crown (front center spike tallest, matching Kal's reference!)
  const spikeDefs: [number, number, number][] = [
    [0, 0.25, 0.052],          // tall front center spike!
    [0.68, 0.19, 0.040],       // front-right spike
    [-0.68, 0.19, 0.040],      // front-left spike
    [1.42, 0.175, 0.038],       // right side spike
    [-1.42, 0.175, 0.038],      // left side spike
    [2.25, 0.15, 0.036],       // back-right spike
    [-2.25, 0.15, 0.036],      // back-left spike
    [Math.PI, 0.16, 0.038],    // back center spike
  ];
  for (const [ang, h, w] of spikeDefs) {
    const cone = new THREE.ConeGeometry(w, h, 4);
    cone.scale(1.0, 1.0, 0.42);
    cone.rotateY(ang);
    // Tilt spikes slightly outward like a fierce royal crown
    const r = 0.180;
    const tx = Math.sin(ang) * (r + h * 0.08);
    const tz = Math.cos(ang) * (r + h * 0.08);
    cone.translate(tx, 0.050 + h * 0.48, tz);
    parts.push(plain(cone));
  }

  // Front central gold diamond bezel holding the purple crown gem
  const bezel = new THREE.OctahedronGeometry(0.056, 0);
  bezel.scale(0.95, 1.32, 0.35);
  bezel.translate(0, 0.072, 0.186);
  parts.push(plain(bezel));

  const crown = merge(parts, false);
  // About 20% bigger than before, still seated down on the head.
  crown.scale(1.2, 1.2, 1.2);
  crown.translate(0, -0.012, 0);
  return crown;
}

export function flameGeo() {
  return tinyHiddenGeo();
}
let CACHE: ReturnType<typeof buildAll> | null = null;
/** Shins about 12% longer: the lower leg stretches up from the sole (soles stay on the ground) and
 *  everything from the knee up, boot cuff included, rises by the added length. Thighs keep their length. */
export const SHIN_LONGER = 0.12;
const KNEE_Y = -0.42; // leg space
const SOLE_Y = -0.93; // leg space (boot sole)
function stretchShin(g: THREE.BufferGeometry, dy: number) {
  const extra = (KNEE_Y - SOLE_Y) * SHIN_LONGER;
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + dy; // leg space
    let ny: number;
    if (y >= KNEE_Y) ny = y + extra;
    else if (y >= SOLE_Y) ny = SOLE_Y + (y - SOLE_Y) * (1 + SHIN_LONGER);
    else ny = y;
    p.setY(i, ny - dy);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Huge muscular legs (Kal's picture): thighs about 1.7x as wide, bulging calves, heavy feet. Soles keep their height. */
const SLIM_THIGH = 0.47;
export const LEG_STANCE_X = 0.25; // leg groups sit farther apart for a wide planted stance (was 0.2)
export const LEG_TOE_OUT = 0.2; // feet turned slightly out (radians)
/** The baked boots are nearly black, so the shin, ankle and foot read as one dark lump. Lift them to a dark royal purple. */
function lightenBoot(g: THREE.BufferGeometry) {
  const c = g.getAttribute("color");
  if (c) {
    for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 2.5, c.getY(i) * 2.3, c.getZ(i) * 2.6);
    c.needsUpdate = true;
  }
  return g;
}

function muscleLegs(g: THREE.BufferGeometry, dy: number, boot: boolean) {
  const p = g.getAttribute("position");
  // [leg-space y, width scale, depth scale]
  const KW: [number, number][] = boot
    ? [[-0.95, 1.7], [-0.86, 1.75], [-0.78, 1.7], [-0.72, 1.5], [-0.62, 1.75], [-0.52, 1.9], [-0.4, 1.75], [-0.28, 1.6]]
    : [[-0.62, 1.55], [-0.42, 1.5], [-0.28, 1.62], [-0.12, 1.72], [0.05, 1.72], [0.2, 1.62], [0.36, 1.35]];
  const KD: [number, number][] = boot
    ? [[-0.95, 1.35], [-0.8, 1.38], [-0.72, 1.4], [-0.6, 1.6], [-0.45, 1.65], [-0.28, 1.5]]
    : [[-0.62, 1.45], [-0.42, 1.4], [-0.15, 1.55], [0.1, 1.6], [0.36, 1.3]];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + dy;
    const x = p.getX(i), z = p.getZ(i);
    let nz = z * keys(KD, y);
    if (boot && y < -0.74 && z > 0) nz = z * keys(KD, y) * 1.08; // longer, heavier toe
    // calf bulge at the back of the lower leg
    if (boot && z < 0) nz += z * 0.25 * gs(((y + 0.52) / 0.11) ** 2);
    let nx = x * keys(KW, y);
    if (!boot) {
      // Blend the upper thigh into the hip: the top of the thigh rises into the pelvis and stays full,
      // so the thigh reads as a leg coming out of the hip instead of a round ball hung below it.
      const top = smooth(0.02, 0.36, y);
      nx *= 1 + 0.06 * top;
      nz *= 1 - 0.04 * top;
      const ny = p.getY(i) + 0.10 * smooth(0.05, 0.34, y);
      // Carry the thigh's fullness down toward the knee so it tapers like a leg, not a ball.
      const low = smooth(-0.12, -0.34, y) * (1 - smooth(-0.40, -0.50, y));
      nx *= 1 + 0.22 * low;
      nz *= 1 + 0.14 * low;
      // Hips and upper thighs no wider than the waist: slim the thigh, tapering to the knee.
      const slim = SLIM_THIGH + (1 - SLIM_THIGH) * smooth(-0.30, -0.50, y);
      nx *= slim;
      nz *= slim;
      // Shape a knee: kneecap on the front, slight pinch just above it.
      const knee = gs(((y + 0.41) / 0.065) ** 2);
      if (z > 0) nz += 0.07 * knee * Math.min(1, z / 0.14);
      nx *= 1 + 0.06 * knee;
      p.setXYZ(i, nx, ny, nz);
      continue;
    }
    // Boot (shin-group space, knee near y 0.25, ankle near -0.10, sole near -0.35):
    // shaped calf at the back, a narrower ankle, and a longer flatter boot with a clear toe in front.
    const calf = gs(((y - 0.06) / 0.13) ** 2);
    if (z < 0) nz -= 0.055 * calf * Math.min(1, -z / 0.16);
    nx *= 1 + 0.10 * calf;
    const ankle = gs(((y + 0.11) / 0.055) ** 2);
    nx *= 1 - 0.30 * ankle;
    nz *= 1 - 0.26 * ankle;
    const foot = smooth(-0.12, -0.22, y);
    if (z > 0) nz = nz * (1 + 0.42 * foot) + 0.03 * foot;
    if (z < 0) nz *= 1 + 0.10 * foot; // heel stays behind the ankle
    nx *= 1 + 0.10 * foot;
    p.setXYZ(i, nx, p.getY(i), nz);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Broader V: shoulders and upper arms about 20% bigger, forearms thicker. Scales across the limb around each slice centre. */
function widenArm(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const K: [number, number][] = [[-1.0, 1.18], [-0.8, 1.22], [-0.6, 1.22], [-0.42, 1.18], [-0.3, 1.2], [-0.1, 1.2], [0.08, 1.2], [0.2, 1.12], [0.3, 1.0]];
  // slice centres along y
  const cx = (y: number) => { let sx = 0, sz = 0, n = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.04) { sx += p.getX(i); sz += p.getZ(i); n++; } return n ? [sx / n, sz / n] : [0, 0]; };
  const cs: [number, number][] = [];
  for (let i = 0; i < p.count; i++) cs.push(cx(p.getY(i)) as [number, number]);
  for (let i = 0; i < p.count; i++) {
    const k = keys(K, p.getY(i));
    const [mx, mz] = cs[i]!;
    p.setXYZ(i, mx + (p.getX(i) - mx) * k, p.getY(i), mz + (p.getZ(i) - mz) * k);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
function widenShoulders(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ax = Math.abs(x);
    if (ax < 0.36) continue;
    const side = smooth(0.36, 0.62, ax);
    const band = smooth(0.18, 0.36, y) * (1 - smooth(0.74, 0.92, y));
    const k = 1 + 0.2 * side * band;
    p.setX(i, x * k);
    p.setZ(i, z * (1 + 0.14 * side * band));
    if (y > 0.45) p.setY(i, y + 0.035 * side * band);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
function widenMouth(g: THREE.BufferGeometry, kind: "mouth" | "teeth" | "lips" = "mouth") {
  // Open the mouth DOWNWARD: the upper lip and upper teeth stay just under the nose,
  // the jaw (lower lip, lower teeth, bottom of the cavity) drops. Corners pull down into a snarl.
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 1.25;
    let y = p.getY(i);
    const z = p.getZ(i) + 0.012;
    const corner = Math.min(1, Math.abs(x) / 0.1);
    if (y < 0.022) {
      y -= 0.046 + 0.010 * corner * corner;
    } else {
      y -= 0.004 + 0.008 * corner * corner;
    }
    if (kind === "teeth") {
      // smaller, tidier teeth: shrink each tooth toward its row
      const row = p.getY(i) < 0.022 ? -0.044 : 0.044;
      y = row + (y - row) * 0.72;
      x = x; 
    }
    p.setXYZ(i, x, y, z);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingBox();
  return g;
}

/** Wider hips and seat so the big thighs blend into the body instead of hanging as separate balls. */
function widenHips(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const band = smooth(0.02, -0.16, y) * (1 - smooth(-0.40, -0.50, y));
    if (band <= 0) continue;
    p.setX(i, x * (1 - 0.08 * band));
    p.setZ(i, z * (1 + (z < 0 ? 0.06 : 0.0) * band));
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function buildAll() {
  const cape = capeGeos();
  const collar = collarGeo();
  const drape = shoulderDrapeGeos();
  const belt = beltGeos();
  const waist = waistPanelGeos();
  const clasp = claspGeos();
  const mouth = mouthGeos();
  const cuffR = cuffGeos(1), cuffL = cuffGeos(-1);
  return {
    torsoSkin: widenHips(widenShoulders(torsoGeos())),
    cape: cape.cape,
    capeTrim: cape.trim,
    collar: collar.collar,
    collarTrim: collar.trim,
    drape: drape.drape,
    drapeTrim: drape.trim,
    claspGold: clasp.gold,
    claspZ: clasp.z,
    claspAt: clasp.at,
    beltBand: belt.band,
    beltGold: belt.gold,
    beltPlate: belt.plate,
    beltGemZ: belt.gemZ,
    beltGemY: belt.gemY,
    waistCloth: waist.cloth,
    waistTrim: waist.trim,
    waistSideR: waist.sideR,
    waistSideRTrim: waist.sideRTrim,
    waistSideL: waist.sideL,
    waistSideLTrim: waist.sideLTrim,
    arm: [widenArm(armGeo(-1)), widenArm(armGeo(1))] as const,
    cuff: [cuffL.band, cuffR.band] as const,
    cuffGold: [cuffL.gold, cuffR.gold] as const,
    cuffGemAt: [cuffL.gemAt, cuffR.gemAt] as const,
    fist: [fistGeo(-1), fistGeo(1)] as const,
    leg: muscleLegs(stretchShin(legGeo(), 0), 0, false),
    boot: lightenBoot(muscleLegs(stretchShin(bootGeo(), -0.6), -0.6, true)),
    head: malvHeadGeo(),
    nose: malvNoseGeo(),
    brows: browGeos(),
    ears: earGeos(),
    hair: hairGeo(),
    mouth: widenMouth(mouth.mouth, "mouth"),
    teeth: widenMouth(mouth.teeth, "teeth"),
    lips: widenMouth(mouth.lips, "lips"),
    crown: crownGeo(),
    flames: flameGeo(),
  };
}
/** Shared, cached geometries: every Malverak in the game draws these same buffers. */
export function malverakGeos() {
  if (!CACHE) CACHE = buildAll();
  return CACHE;
}

export function triangleCount() {
  const G = malverakGeos();
  let n = 0;
  const seen = new Set<THREE.BufferGeometry>();
  const add = (g: THREE.BufferGeometry) => { if (seen.has(g)) return; seen.add(g); n += (g.index ? g.index.count : g.getAttribute("position").count) / 3; };
  for (const v of Object.values(G)) {
    if (typeof v === "number") continue;
    if (Array.isArray(v)) v.forEach((g) => { if (g instanceof THREE.BufferGeometry) add(g); });
    else add(v as THREE.BufferGeometry);
  }
  return n;
}
