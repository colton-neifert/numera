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
export function capeGeos() {
  const rows = 18, cols = 30;
  const surf = (t: number, u: number, backOff: number): [number, number, number] => {
    const au = Math.abs(u);
    // top wraps forward over the shoulders; lower part hangs behind and spreads wide
    const half = 0.66 + 0.5 * Math.pow(t, 0.85);
    const x = u * half;
    let y = 0.22 - 2.0 * t + 0.1 * u * u * (1 - t);
    if (t > 0.999) y += ragged(u);
    // cross-section: curved around the back, edges curl forward
    const curve = -0.1 - 0.2 * t - 0.16 * (1 - u * u) * Math.sin(t * Math.PI * 0.5 + 0.2);
    const curl = 0.34 * Math.pow(au, 3) * (0.35 + 0.65 * t);
    const fold = 0.045 * Math.sin(u * Math.PI * 5 + t * 1.5) * t + 0.02 * Math.sin(u * Math.PI * 11) * t * t;
    const z = curve + curl + fold - backOff;
    return [x, y, z];
  };
  const g = gridGeo(rows, cols, (t, u) => surf(t, u, 0));
  const cape = shell(g, 0.035);
  const edgePts = (side: number) => Array.from({ length: rows + 1 }, (_, j) => { const p = gridPt(g, j, side < 0 ? 0 : cols); return p.add(V(side * 0.004, 0, -0.017)); });
  const hem = Array.from({ length: cols + 1 }, (_, i) => gridPt(g, rows, i).add(V(0, 0, -0.017)));
  const trim = merge([
    sweep(edgePts(-1), () => 0.03, { segs: 20, n: 6, capEnd: true, capStart: true }),
    sweep(edgePts(1), () => 0.03, { segs: 20, n: 6, capEnd: true, capStart: true }),
    sweep(hem, () => 0.028, { segs: 40, n: 6, capEnd: true, capStart: true }),
  ]);
  paint(cape, { base: "#3a1a63", light: "#5a2f8e", dark: "#24103f", ao: (x, y, z, nx, ny, nz) => 0.35 * (0.5 + 0.5 * Math.sin(x * 16)) * clamp(-y, 0, 1) * 0.6 });
  return { cape, trim };
}

/** High pointed collar behind the neck, two tall points rising beside the head, gold edge. Torso space. */
export function collarGeo() {
  const rows = 8, cols = 24;
  const g = gridGeo(rows, cols, (t, u) => {
    const a = u * Math.PI * 0.66; // around the back, 0 = centre back
    const point = Math.pow(Math.max(0, 1 - Math.abs(Math.abs(u) - 0.78) / 0.24), 1.3);
    const r = 0.27 + 0.16 * t * t + 0.05 * point * t;
    const x = Math.sin(a) * r * 1.3;
    const z = -Math.cos(a) * r - 0.08;
    const y = 0.6 + t * (0.12 + 0.36 * point + 0.04 * (1 - Math.abs(u)));
    return [x, y, z];
  });
  const collar = shell(g, 0.03, [0, 0, -1]);
  const top = Array.from({ length: cols + 1 }, (_, i) => gridPt(g, rows, i).add(V(0, 0, -0.015)));
  const sides = [0, cols].map((i) => Array.from({ length: rows + 1 }, (_, j) => gridPt(g, j, i).add(V(0, 0, -0.015))));
  const trim = merge([sweep(top, () => 0.026, { segs: 30, n: 6, capEnd: true, capStart: true }), ...sides.map((s) => sweep(s, () => 0.024, { segs: 8, n: 6 }))]);
  return { collar, trim };
}

/** Cape coming over the shoulders to the front: broad cloth bands from behind the shoulders, over the traps, down to the clasp. Torso space. */
export function shoulderDrapeGeos() {
  const cloth: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rows = 12, cols = 6;
    const path = [V(s * 0.34, 0.74, -0.34), V(s * 0.5, 0.84, -0.16), V(s * 0.52, 0.84, 0.06), V(s * 0.42, 0.76, 0.26), V(s * 0.26, 0.66, 0.38), V(s * 0.08, 0.6, 0.43)];
    const curve = new THREE.CatmullRomCurve3(path, false, "centripetal");
    const frames: { c: THREE.Vector3; w: THREE.Vector3; n: THREE.Vector3 }[] = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const c = curve.getPoint(t);
      const T = curve.getTangent(t);
      // outward normal: away from the body axis (x=0, z=-0.02)
      const n = V(c.x, (c.y - 0.6) * 0.6, c.z + 0.02).normalize();
      const w = new THREE.Vector3().crossVectors(T, n).normalize();
      frames.push({ c, w, n });
    }
    const P = (j: number, u: number) => {
      const f = frames[j]!;
      const t = j / rows;
      const hw = 0.17 * (1 - 0.3 * t) + 0.02;
      return f.c.clone().addScaledVector(f.w, u * hw).addScaledVector(f.n, 0.03 + 0.012 * (1 - u * u));
    };
    const g = gridGeo(rows, cols, (t, u, j) => { const p = P(j, u); return [p.x, p.y, p.z]; });
    cloth.push(shell(g, 0.025, [0, -0.6, -0.6]));
    for (const e of [-1, 1]) trim.push(sweep(Array.from({ length: rows + 1 }, (_, j) => P(j, e).addScaledVector(frames[j]!.n, 0.012)), () => 0.02, { segs: 14, n: 6, capEnd: true, capStart: true }));
  }
  return { drape: merge(cloth, false), trim: merge(trim) };
}

/** Round gold clasp with a purple gem, at the breastbone where the cape meets. */
export function claspGeos() {
  const z = frontZ(0, 0.55) + 0.07;
  const ring = new THREE.TorusGeometry(0.1, 0.03, 8, 24).translate(0, 0.55, z);
  const disc = lath([[0.001, 0.02], [0.085, 0.018], [0.09, 0], [0.001, -0.005]], 20).rotateX(Math.PI / 2).translate(0, 0.55, z - 0.005);
  return { gold: merge([ring, disc]), z: z + 0.012 };
}

/* ------------------------------------------------------------ belt and waist cloth */
export function beltGeos() {
  const prof: [number, number][] = [];
  for (let y = -0.31; y <= -0.12; y += 0.03) prof.push([1, y]);
  const band = lath(prof, 40);
  const bp = band.getAttribute("position");
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const th = Math.atan2(x, z);
    const w = torsoW(y) + 0.025, d = (z >= 0 ? torsoF(y) : keys(TB, y)) + 0.025;
    bp.setXYZ(i, Math.sin(th) * w, y, Math.cos(th) * d);
  }
  band.computeVertexNormals();
  const rim = (y: number) => {
    const g = new THREE.TorusGeometry(1, 0.016, 6, 40).rotateX(Math.PI / 2);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const th = Math.atan2(x, z);
      const rr = Math.hypot(x, z);
      const k = rr - 1;
      const w = torsoW(y) + 0.03 + k, d = (z >= 0 ? torsoF(y) : keys(TB, y)) + 0.03 + k;
      p.setXYZ(i, Math.sin(th) * w, p.getY(i) + y, Math.cos(th) * d);
    }
    g.computeVertexNormals();
    return g;
  };
  const zf = frontZ(0, -0.215) + 0.04;
  // diamond buckle plate (gold) holding the big purple diamond gem
  const plate = new THREE.OctahedronGeometry(0.19, 0).scale(1.0, 1.2, 0.3).translate(0, -0.215, zf);
  return { band: merge([band]), gold: merge([rim(-0.31), rim(-0.12)]), plate, gemZ: zf + 0.045 };
}

/** Purple waist cloth panels edged in gold: layered front, back and side panels hanging from the belt. Torso space. */
export function waistPanelGeos() {
  const cloth: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const panel = (cx: number, cz: number, yaw: number, w: number, h: number, point: boolean, layer: number) => {
    const rows = 6, cols = 6;
    const g = gridGeo(rows, cols, (t, u) => {
      const ww = w * (1 - 0.1 * t);
      let y = -0.27 - h * t;
      if (point && t > 0.999) y -= 0.13 * (1 - Math.abs(u));
      const x = u * ww;
      const z = 0.025 * (1 - u * u) + 0.02 * Math.sin(u * Math.PI * 2) * t + 0.05 * t * t + layer;
      return [x, y, z];
    });
    const geo = shell(g, 0.02, [0, 0, -1]);
    const edge = (f: (k: number) => number) => Array.from({ length: rows + 1 }, (_, j) => gridPt(g, j, f(j)).add(V(0, 0, 0.012)));
    const left = edge(() => 0), right = edge(() => cols);
    const hem = Array.from({ length: cols + 1 }, (_, i) => gridPt(g, rows, i).add(V(0, 0, 0.012)));
    const tr = merge([sweep(left, () => 0.017, { segs: 8, n: 5 }), sweep(right, () => 0.017, { segs: 8, n: 5 }), sweep(hem, () => 0.017, { segs: 8, n: 5 })]);
    for (const gg of [geo, tr]) { gg.rotateY(yaw); gg.translate(cx, 0, cz); }
    cloth.push(geo);
    trim.push(tr);
  };
  const zf = frontZ(0, -0.42) + 0.02;
  panel(0, zf + 0.035, 0, 0.19, 0.6, true, 0);
  panel(0, -zf - 0.03, Math.PI, 0.22, 0.62, true, 0);
  for (const s of [-1, 1]) {
    panel(s * (torsoW(-0.4) + 0.03), 0.02, (s * Math.PI) / 2, 0.2, 0.52, false, 0);
    // under layer: wider skirt panels between front and sides
    const a = s * 0.75;
    const rr = torsoW(-0.4) + 0.01;
    panel(Math.sin(a) * rr, Math.cos(a) * (torsoF(-0.4) + 0.0), a, 0.17, 0.56, true, -0.01);
  }
  return { cloth: merge(cloth, false), trim: merge(trim) };
}

/* ------------------------------------------------------------------ arms */
const ELBOW_BEND = 0.25;
/** Forearm-group transform: elbow at (0,-0.55), turned 0.25 back. */
const FORE_M = new THREE.Matrix4().makeTranslation(0, -0.55, 0).multiply(new THREE.Matrix4().makeRotationX(ELBOW_BEND));
const FORE_INV = FORE_M.clone().invert();
/** Where the elbow and wrist of the sculpted arm are, in arm space (right arm, s = +1; mirrored for the left). */
const ELBOW_AT = V(0.2, -0.56, 0.0);
const WRIST_AT = V(0.2, -1.0, 0.2);
/** Maps forearm-group space onto the sculpted forearm (right arm). */
function foreFit(s: number) {
  const e = ELBOW_AT.clone(), w = WRIST_AT.clone();
  const dir = w.clone().sub(e).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir);
  const m = new THREE.Matrix4().compose(e, q, V(1, 1, 1));
  const fit = FORE_INV.clone(); // cuff is already built in arm space
  if (s < 0) {
    const mirror = new THREE.Matrix4().makeScale(-1, 1, 1);
    // mirror in arm space: FORE_M commutes with the x mirror
    return mirror.clone().multiply(fit).multiply(mirror);
  }
  return fit;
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
export function cuffGeos(s: number) {
  const e = ELBOW_AT, w = WRIST_AT;
  const at = (t: number) => e.clone().lerp(w, t);
  const dir = w.clone().sub(e).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  const place = (g: THREE.BufferGeometry, t: number) => { g.applyQuaternion(q); const c = at(t); g.translate(c.x, c.y, c.z); return g; };
  const band = place(lath([[0.2, -0.13], [0.232, -0.11], [0.238, 0.0], [0.232, 0.11], [0.2, 0.13]], 24), 0.5);
  const edges = [-0.125, 0.125].map((y) => place(new THREE.TorusGeometry(0.232, 0.024, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0), 0.5));
  // diamond setting on the outside
  const out = V(1, 0, 0).applyQuaternion(q);
  const mid = at(0.5);
  const setting = new THREE.OctahedronGeometry(0.09, 0).scale(0.32, 1.25, 0.95).applyQuaternion(q).translate(mid.x + out.x * 0.24, mid.y + out.y * 0.24, mid.z + out.z * 0.24);
  const gold = merge([...edges, setting]);
  const gemAt = mid.clone().addScaledVector(out, 0.265);
  const fit = foreFit(s);
  const mir = (g: THREE.BufferGeometry) => { if (s < 0) { g.scale(-1, 1, 1); const ix = g.getIndex()!; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); } g.computeVertexNormals(); } return g; };
  mir(band).applyMatrix4(fit);
  mir(gold).applyMatrix4(fit);
  if (s < 0) gemAt.x *= -1;
  gemAt.applyMatrix4(fit);
  return { band, gold, gemAt: gemAt.toArray() as [number, number, number] };
}

/** Giant closed fist with separate curled fingers, knuckles and thumb. Built with fingers down (-y), back of hand +z. */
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
      [V(s * 0.012, 0.148, 0.172), V(s * 0.064, 0.172, 0.164), V(s * 0.118, 0.190, 0.128)],
      (t) => lerp(0.015, 0.009, Math.abs(t - 0.35) * 1.3),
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

  const spikes: [number, number, number, number, number, number][] = [
    [0.00, 0.345, 0.03, 0.034, 0.095, 0.0],
    [-0.052, 0.335, 0.02, 0.030, 0.085, 0.16],
    [0.052, 0.335, 0.02, 0.030, 0.085, -0.16],
    [-0.090, 0.305, -0.01, 0.028, 0.075, 0.30],
    [0.090, 0.305, -0.01, 0.028, 0.075, -0.30],
    [-0.032, 0.335, -0.04, 0.032, 0.085, 0.08],
    [0.032, 0.335, -0.04, 0.032, 0.085, -0.08],
    [0.00, 0.315, -0.075, 0.032, 0.075, 0.0],
  ];
  for (const [x, y, z, r, h, rz] of spikes) {
    const c = new THREE.ConeGeometry(r, h, 5);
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
    gridGeo(8, 14, (t, u) => {
      const a = (u - 0.5) * 1.24;
      const w = 0.078;
      const x = Math.sin(a) * w;
      const z = 0.124 + Math.cos(a) * 0.048;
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

export function crownGeo() {
  const band = lath([[0.25, 0.0], [0.29, 0.015], [0.295, 0.1], [0.28, 0.13], [0.25, 0.13], [0.235, 0.015]], 28);
  const pts: THREE.BufferGeometry[] = [band, new THREE.TorusGeometry(0.292, 0.016, 6, 28).rotateX(Math.PI / 2).translate(0, 0.025, 0)];
  // short, wide points
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const front = Math.cos(a) > 0.9;
    const tall = front ? 0.2 : i % 2 === 0 ? 0.19 : 0.15;
    const spike = new THREE.ConeGeometry(0.075, tall, 4).rotateY(Math.PI / 4).translate(0, tall / 2, 0);
    spike.scale(1.15, 1, 0.55);
    spike.rotateY(a);
    pts.push(spike.translate(Math.sin(a) * 0.265, 0.11, Math.cos(a) * 0.265));
  }
  return merge(pts, false);
}

/* ------------------------------------------------------------------ flames */
/** Stylized purple flame tongues rising behind and around him: one merged mesh, vertex coloured, gently swayed in the shader-free way by... (static shape). */
export function flameGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const spots: [number, number, number, number, number][] = [
    // x, z, base y, height, width
    [-1.15, -0.55, 0.0, 2.6, 0.34], [-0.75, -0.95, 0.0, 3.1, 0.38], [-0.25, -1.1, 0.0, 3.4, 0.42], [0.3, -1.05, 0.0, 3.0, 0.38],
    [0.85, -0.9, 0.0, 3.2, 0.36], [1.2, -0.45, 0.0, 2.5, 0.32], [-1.35, 0.05, 0.0, 2.0, 0.28], [1.4, 0.1, 0.0, 2.1, 0.28],
    [-0.95, -0.3, 0.6, 1.6, 0.22], [0.95, -0.35, 0.5, 1.7, 0.22], [-0.5, -0.8, 1.6, 1.5, 0.22], [0.55, -0.85, 1.5, 1.6, 0.22],
    [-1.2, -0.8, 1.2, 1.4, 0.2], [1.25, -0.75, 1.1, 1.5, 0.2], [0.0, -1.2, 2.2, 1.3, 0.24],
  ];
  spots.forEach(([x, z, y0, h, w], k) => {
    const lean = ((k * 37) % 10) / 10 - 0.5;
    const rows = 9, cols = 6;
    const g = gridGeo(rows, cols, (t, u) => {
      const width = w * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)) * (1 - t) ** 0.6 * 1.6 + 0.01;
      const sway = lean * 0.5 * t * t + 0.18 * Math.sin(t * 5 + k) * t;
      const curl = 0.12 * Math.sin(t * 4 + k * 1.3) * t;
      // tongue tip leans sideways
      const px = x + sway + u * width;
      const py = y0 + h * t;
      const pz = z + curl + 0.05 * (1 - u * u) * Math.sin(t * Math.PI);
      return [px, py, pz];
    });
    const geo = gridToGeo(g);
    // colour: deep purple at the base, bright violet/pink toward the tip, lighter core
    const pos = geo.getAttribute("position");
    const col = new Float32Array(pos.count * 3);
    const c0 = new THREE.Color("#5a1fb0"), c1 = new THREE.Color("#b44dff"), c2 = new THREE.Color("#f0a0ff");
    for (let i = 0; i < pos.count; i++) {
      const t = clamp((pos.getY(i) - y0) / h, 0, 1);
      const c = c0.clone().lerp(c1, smooth(0, 0.6, t)).lerp(c2, smooth(0.6, 1, t));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    parts.push(geo);
  });
  const m = mergeGeometries(parts, false)!;
  return m;
}
let CACHE: ReturnType<typeof buildAll> | null = null;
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
    torsoSkin: torsoGeos(),
    cape: cape.cape,
    capeTrim: cape.trim,
    collar: collar.collar,
    collarTrim: collar.trim,
    drape: drape.drape,
    drapeTrim: drape.trim,
    claspGold: clasp.gold,
    claspZ: clasp.z,
    beltBand: belt.band,
    beltGold: belt.gold,
    beltPlate: belt.plate,
    beltGemZ: belt.gemZ,
    waistCloth: waist.cloth,
    waistTrim: waist.trim,
    arm: [armGeo(-1), armGeo(1)] as const,
    cuff: [cuffL.band, cuffR.band] as const,
    cuffGold: [cuffL.gold, cuffR.gold] as const,
    cuffGemAt: [cuffL.gemAt, cuffR.gemAt] as const,
    fist: [fistGeo(-1), fistGeo(1)] as const,
    leg: legGeo(),
    boot: bootGeo(),
    head: malvHeadGeo(),
    nose: malvNoseGeo(),
    brows: browGeos(),
    ears: earGeos(),
    hair: hairGeo(),
    mouth: mouth.mouth,
    teeth: mouth.teeth,
    lips: mouth.lips,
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
