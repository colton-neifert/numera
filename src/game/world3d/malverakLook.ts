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

export function torsoGeos() {
  const rows = 64, n = 56;
  const y0 = -0.56, y1 = 1.14;
  const pos: number[] = [], idx: number[] = [], aoA: number[] = [], hiA: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const y = lerp(y0, y1, j / rows);
    const w = torsoW(y), f = torsoF(y), b = keys(TB, y);
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      // slightly squared cross-section (heroic, not a tube)
      const e = 2.5;
      const cx = Math.sign(st) * Math.pow(Math.abs(st), 2 / e);
      const cz = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / e);
      const depth = ct >= 0 ? f : b;
      let x = cx * w, z = cz * depth;
      const r = torsoRelief(x, y, th);
      const l = Math.hypot(x / (w * w), z / (depth * depth)) || 1;
      x += (x / (w * w) / l) * r.d;
      z += (z / (depth * depth) / l) * r.d;
      pos.push(x, y, z);
      aoA.push(r.ao); hiA.push(r.hi);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    const a = j * n + i, b2 = j * n + i1, c = (j + 1) * n + i, d = (j + 1) * n + i1;
    idx.push(a, c, b2, b2, c, d);
  }
  // caps
  for (const [j, y, up] of [[0, y0, false], [rows, y1, true]] as const) {
    const k = pos.length / 3;
    pos.push(0, y + (up ? 0.005 : -0.005), 0); aoA.push(0); hiA.push(0);
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      if (up) idx.push(j * n + i, j * n + i1, k); else idx.push(j * n + i1, j * n + i, k);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  // huge round shoulder caps (deltoids) wrapping the shoulder joints, blended into the traps
  const delts = [-1, 1].map((s) => {
    const g = ball(s * 0.6, 0.55, 0.0, 0.27, 1.05, 0.92, 0.98, 26);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // flatten the inner side into the chest, pull the top up toward the trap
      if ((x - s * 0.6) * s < 0) x = s * 0.6 + (x - s * 0.6) * 0.8;
      if (y > 0.55) y = 0.55 + (y - 0.55) * 1.08;
      p.setXYZ(i, x, y, z);
    }
    return g;
  });
  const g = merge([body, ...delts]);
  // painted creases: recompute relief by nearest direction for merged vertices
  paint(g, {
    ...SKIN_PAINT,
    ao: (x, y, z) => {
      const th = Math.atan2(x, z);
      const r = torsoRelief(x, y, th);
      let a = r.ao;
      // deltoid separation: crease where the shoulder cap meets the chest and arm
      for (const s of [-1, 1]) {
        const dx = (x - s * 0.6), dy = y - 0.55;
        const rr = Math.hypot(dx / 1.0, dy / 0.95, z / 0.98);
        if (Math.abs(rr - 0.27) < 0.05 && dx * s < 0.05 && y < 0.62) a += 0.35 * (1 - Math.abs(rr - 0.27) / 0.05);
      }
      // neck base shadow
      a += 0.25 * gs(((y - 0.84) ** 2) / 0.002) * Math.max(0, z);
      return clamp(a, 0, 1);
    },
    hi: (x, y, z) => torsoRelief(x, y, Math.atan2(x, z)).hi,
  });
  return g;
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
  const P = (x: number, y: number, z: number) => V(s * x, y, z);
  const pts = [P(-0.14, 0.2, 0), P(-0.02, 0.06, 0), P(0.1, -0.14, 0.0), P(0.18, -0.34, 0.0), P(0.2, -0.56, 0.0), P(0.21, -0.72, 0.07), P(0.21, -0.88, 0.15), P(0.2, -1.02, 0.21)];
  const R = [0.2, 0.25, 0.25, 0.225, 0.19, 0.225, 0.2, 0.15];
  const g = sweep(pts, (t) => ramp(R, t), { segs: 36, n: 22, capEnd: true, capStart: true, up: V(0, 0, 1) });
  // sculpt muscles into the tube: biceps in front, triceps behind, forearm bulge
  const p = g.getAttribute("position");
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const ao = new Float32Array(p.count), hi = new Float32Array(p.count);
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // nearest t along the centre line (coarse)
    let bt = 0, bd = Infinity;
    for (let k = 0; k <= 40; k++) {
      curve.getPointAt(k / 40, c);
      const d = (c.x - x) ** 2 + (c.y - y) ** 2 + (c.z - z) ** 2;
      if (d < bd) { bd = d; bt = k / 40; }
    }
    curve.getPointAt(bt, c);
    const ox = x - c.x, oy = y - c.y, oz = z - c.z;
    const ol = Math.hypot(ox, oy, oz) || 1;
    const frontness = oz / ol, backness = -oz / ol, outward = (ox * s) / ol;
    let d = 0, a = 0, h = 0;
    // biceps: bulge on the front of the upper arm
    const bi = gs(((bt - 0.4) ** 2) / 0.012) * Math.max(0, frontness);
    d += 0.075 * bi * bi; h += 0.4 * bi;
    // triceps behind
    const tri = gs(((bt - 0.44) ** 2) / 0.016) * Math.max(0, backness);
    d += 0.045 * tri;
    // separation groove between biceps and triceps on the outside
    const sep = gs(((bt - 0.42) ** 2) / 0.03) * Math.max(0, outward) * (1 - Math.abs(frontness));
    a += 0.4 * sep;
    // groove under the biceps where it meets the elbow
    const eg = gs(((bt - 0.56) ** 2) / 0.0012) * Math.max(0, frontness);
    a += 0.45 * eg; d -= 0.012 * eg;
    // forearm: big brachioradialis bulge just below the elbow, tapering to the wrist
    const fb = gs(((bt - 0.66) ** 2) / 0.006) * Math.max(0, frontness * 0.7 + outward * 0.7);
    d += 0.05 * fb; h += 0.3 * fb;
    // forearm muscle lines
    const fl = gs(((bt - 0.78) ** 2) / 0.01) * Math.max(0, frontness);
    a += 0.2 * fl * (0.5 + 0.5 * Math.sin(ox * 60));
    p.setXYZ(i, x + (ox / ol) * d, y + (oy / ol) * d, z + (oz / ol) * d);
    ao[i] = a; hi[i] = h;
  }
  g.computeVertexNormals();
  paint(g, { ...SKIN_PAINT, ao: () => 0, hi: () => 0 });
  // paint from stored values by nearest vertex is messy after normal recompute; recompute colours directly
  const col = g.getAttribute("color");
  const pos = g.getAttribute("position");
  // positions unchanged by paint; map by index
  const base = new THREE.Color(SKIN_PAINT.base), light = new THREE.Color(SKIN_PAINT.light), dark = new THREE.Color(SKIN_PAINT.dark);
  const nor = g.getAttribute("normal");
  for (let i = 0; i < pos.count; i++) {
    const cc = base.clone().lerp(light, clamp(Math.max(0, nor.getY(i)) * 0.5 + hi[i]!, 0, 1)).lerp(dark, clamp(Math.max(0, -nor.getY(i)) * 0.45 + ao[i]!, 0, 1));
    col.setXYZ(i, cc.r, cc.g, cc.b);
  }
  return g;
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
  const g = fistLocal();
  g.scale(1.12, 1.12, 1.12);
  // finger direction: continue the forearm, a bit more curled inward
  const dir = WRIST_AT.clone().sub(ELBOW_AT).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir);
  const m = new THREE.Matrix4().compose(WRIST_AT.clone().addScaledVector(dir, -0.02), q, V(1, 1, 1));
  g.applyMatrix4(FORE_INV.clone().multiply(m));
  if (side < 0) {
    g.scale(-1, 1, 1);
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); }
  }
  paint(g, {
    ...SKIN_PAINT,
    ao: (x, y, z) => 0,
  });
  return g;
}

/* ------------------------------------------------------------------ legs */
export function legGeo() {
  const pts = [V(0, 0.24, 0), V(0, 0.02, 0), V(0, -0.28, 0.01), V(0, -0.6, 0.0), V(0, -0.8, -0.02), V(0, -1.0, -0.01), V(0, -1.16, 0)];
  const R = [0.23, 0.245, 0.225, 0.18, 0.185, 0.15, 0.12];
  const g = sweep(pts, (t, th) => ramp(R, t) * (1 + 0.06 * Math.max(0, Math.cos(th)) * gs(((t - 0.25) ** 2) / 0.02)), { segs: 26, n: 18, capEnd: true, capStart: true, up: V(0, 0, 1) });
  paint(g, { base: "#2c1548", light: "#43246a", dark: "#1c0c30" });
  return g;
}

/** Tall boot in shin-group space (knee at origin, ankle at -0.55), rounded toe toward +z. */
export function bootGeo() {
  const shaft = lath([[0.1, -0.64], [0.16, -0.62], [0.175, -0.5], [0.18, -0.3], [0.19, -0.1], [0.2, 0.0], [0.185, 0.03]], 20);
  const foot = sweep([V(0, -0.53, -0.12), V(0, -0.58, 0.02), V(0, -0.595, 0.18), V(0, -0.585, 0.32)], (t) => 0.15 * (1 - 0.35 * t * t) + 0.005, { segs: 12, n: 14, flat: 0.72, capEnd: true, capStart: true, up: V(0, 1, 0) });
  const g = merge([shaft, foot]);
  paint(g, { base: "#22103a", light: "#3a2058", dark: "#140824" });
  return g;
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
  const g = skullGeo();
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dx = x, dy = y - 0.8, dz = z - 0.02;
    const front = Math.max(0, -dz / 0.25);
    // brow ridge: heavy shelf
    const brow = gs(((dy - 0.085) ** 2) / 0.0016) * front * (1 - smooth(0.2, 0.27, Math.abs(dx)));
    z -= 0.05 * brow;
    for (const s of [-1, 1]) {
      const sock = gs(((dx - s * 0.105) ** 2) / 0.004 + ((dy - 0.02) ** 2) / 0.002) * front;
      z += 0.03 * sock;
      // cheekbones
      const cheek = gs(((dx - s * 0.2) ** 2) / 0.005 + ((dy + 0.045) ** 2) / 0.003) * (front * 0.6 + 0.4 * Math.max(0, Math.abs(dx) / 0.29));
      x += s * 0.025 * cheek;
      z -= 0.02 * cheek * front;
      // hollow under the cheekbone
      const hollow = gs(((dx - s * 0.17) ** 2) / 0.004 + ((dy + 0.13) ** 2) / 0.002) * front;
      z += 0.012 * hollow;
    }
    // square jaw: keep the lower face wide, square the jaw corners, flatten the chin
    const jaw = Math.max(0, Math.min(1, (-dy - 0.06) / 0.16));
    x *= 1 + 0.34 * jaw;
    const corner = gs(((Math.abs(dx) - 0.25) ** 2) / 0.004) * gs(((dy + 0.24) ** 2) / 0.004);
    x += Math.sign(dx) * 0.012 * corner;
    if (dy < -0.25) y = -0.25 + 0.8 + (dy + 0.25) * 0.72;
    // flatten the face a little so it is not a ball: push the sides in slightly at the temples
    const temple = gs(((dy - 0.2) ** 2) / 0.01) * (1 - front);
    x *= 1 - 0.04 * temple;
    // mouth cavity: sink the face where the mouth opens
    const mx = dx / MOUTH_HW, my = (y - MOUTH_Y) / MOUTH_HH;
    const inMouth = mx * mx + my * my;
    if (front > 0.3 && inMouth < 1.6) {
      const k = 1 - smooth(1.0, 1.6, inMouth);
      z += 0.075 * k * front;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const h = toHead(g);
  paint(h, {
    ...SKIN_PAINT,
    ao: (x, y, z, nx, ny, nz) => {
      let a = 0;
      // sockets and under the brow
      for (const s of [-1, 1]) a += 0.45 * gs(((x - s * 0.09) ** 2) / 0.003 + ((y - 0.03) ** 2) / 0.0015) * Math.max(0, nz);
      a += 0.3 * gs(((y + 0.2) ** 2) / 0.002) * Math.max(0, nz); // under the lower lip / chin crease
      return clamp(a, 0, 1);
    },
  });
  return h;
}

/** Strong nose: bridge, tip and nostrils, part of the face. */
export function malvNoseGeo() {
  const pts = [V(0, 0.86, -0.2), V(0, 0.8, -0.27), V(0, 0.735, -0.315), V(0, 0.705, -0.3)];
  const g = sweep(pts, (t) => 0.028 + 0.04 * t * t, { segs: 10, n: 12, flat: 0.9, capEnd: true, capStart: true, up: V(1, 0, 0) });
  const wings = [-1, 1].map((s) => ball(s * 0.05, 0.715, -0.285, 0.034, 1.0, 0.75, 0.9, 12));
  return toHead(merge([g, ...wings]));
}

/** Angry brows: inner ends pushed down hard, thick. */
export function browGeos() {
  return [-1, 1].map((s) => {
    const pts = [V(s * 0.025, 0.835, -0.275), V(s * 0.09, 0.885, -0.27), V(s * 0.16, 0.905, -0.235), V(s * 0.225, 0.885, -0.18)];
    return toHead(sweep(pts, (t) => 0.036 * (1 - 0.45 * t) + 0.004, { segs: 10, n: 8, flat: 0.55, capEnd: true, capStart: true, up: V(0, 0, 1) }));
  });
}

export const EYE_AT: [number, number, number][] = [-1, 1].map((s) => {
  const v = V(s * 0.105, 0.818, -0.215).applyMatrix4(SKULL_FIX).multiply(V(HEAD_SCALE, HEAD_SCALE * 1.04, HEAD_SCALE));
  return [v.x, v.y, v.z];
});

export function earGeos() {
  return [-1, 1].map((s) => toHead(ball(s * 0.3, 0.79, 0.03, 0.06, 0.45, 1.0, 0.7, 12)));
}

/** Short dark hair: a cap over the top, back and sides of the head, with a slight widow's peak. */
export function hairGeo() {
  const g = skullGeo();
  const p = g.getAttribute("position");
  const keep: boolean[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dy = y - 0.8, dz = z - 0.02;
    const front = -dz;
    // hairline: high at the sides, lower peak in the middle front; down to the nape at the back
    const line = front > 0 ? 0.17 - 0.05 * gs((x * x) / 0.004) + 0.06 * smooth(0.12, 0.26, Math.abs(x)) : -0.02 + 0.1 * smooth(0.0, 0.2, -front) * 0 - 0.12 * smooth(0, 0.25, -front);
    keep.push(dy > line);
    const l = Math.hypot(x, dy, dz) || 1;
    p.setXYZ(i, x + (x / l) * 0.018, y + (dy / l) * 0.018, z + (dz / l) * 0.018);
  }
  // drop triangles that are not fully in the hair
  const idx = g.getIndex()!;
  const out: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (keep[a] && keep[b] && keep[c]) out.push(a, b, c);
  }
  g.setIndex(out);
  g.computeVertexNormals();
  return toHead(g);
}

/** Yelling mouth: dark opening set into the face, with an upper and a lower row of teeth and lips. Head space. */
export function mouthGeos() {
  const cy = MOUTH_Y, cz = -0.2;
  const open = ball(0, cy, cz + 0.0, 1, MOUTH_HW * 0.98, MOUTH_HH * 0.98, 0.05, 22);
  // teeth: rows of small blocks following the mouth curve
  const teeth: THREE.BufferGeometry[] = [];
  const N = 7;
  for (let k = 0; k < N; k++) {
    const u = (k / (N - 1)) * 2 - 1;
    const x = u * MOUTH_HW * 0.84;
    const arc = Math.sqrt(Math.max(0, 1 - u * u * 0.8));
    const top = cy + MOUTH_HH * 0.92 * arc;
    const bot = cy - MOUTH_HH * 0.92 * arc;
    teeth.push(new THREE.BoxGeometry(0.029, 0.04 * arc + 0.006, 0.025).translate(x, top - 0.02 * arc - 0.004, cz - 0.035));
    teeth.push(new THREE.BoxGeometry(0.027, 0.032 * arc + 0.005, 0.025).translate(x, bot + 0.016 * arc + 0.004, cz - 0.035));
  }
  // lips: a rim around the opening, following the face
  const rimPts: THREE.Vector3[] = [];
  for (let k = 0; k <= 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    rimPts.push(V(Math.cos(a) * MOUTH_HW * 1.12, cy + Math.sin(a) * MOUTH_HH * 1.2, cz - 0.045 + 0.02 * Math.cos(a) ** 2));
  }
  const rim = sweep(rimPts, () => 0.016, { segs: 40, n: 6 });
  return { mouth: toHead(merge([open])), teeth: toHead(merge(teeth, false)), lips: toHead(rim) };
}

/* ------------------------------------------------------------------ crown */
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
