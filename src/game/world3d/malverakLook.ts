/**
 * NUM-201: King Malverak's new body, matched to Kal's second reference picture (bold cel-shaded purple Hulk king):
 * huge bare purple muscles with clear pecs and abs, thick neck, giant closed fists, big gold-edged purple forearm cuffs
 * with a diamond gem, bald square-jawed head, angry brow, glowing white-violet eyes with no pupils, yelling mouth with
 * teeth, tall spiky gold crown with a purple gem, dark purple cape over both shoulders with a tall collar, gold edging
 * and a round gold clasp with a purple gem, wide gold-and-purple belt with a big diamond gem, purple waist cloth panels
 * edged in gold, purple flames around him. No chest straps, no beard, no armor plates.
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
import { handGeo, noseGeo } from "./people/softBody";
import { sculpt } from "./lush/skull";

export const MALV_LOOK = {
  skin: "#7b45c4",
  skinDeep: "#5b2d9c",
  cuff: "#3d1d6b",
  cape: "#3a1a63",
  capeIn: "#2a1149",
  cloth: "#4a2480",
  trousers: "#2c1548",
  gold: "#e8b93a",
  goldDark: "#b8862a",
  gem: "#8a3ff0",
  eye: "#efe6ff",
  mouth: "#2a0d2e",
  teeth: "#f4efe6",
  brow: "#3a1a5e",
} as const;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const gs = (q: number) => Math.exp(-q);

/* ------------------------------------------------------------ builders (same approach as people/heroProposal) */
function sweep(pts: THREE.Vector3[], r: (t: number, th: number) => number, o: { segs?: number; n?: number; flat?: number; capEnd?: boolean; capStart?: boolean; up?: THREE.Vector3 } = {}) {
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
      const p = c.clone().addScaledVector(N, Math.cos(th) * rr).addScaledVector(B, Math.sin(th) * rr * flat);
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

function lath(prof: [number, number][], segs: number, o: { ripple?: (th: number, y: number) => number; sx?: number; sz?: number; dz?: number } = {}) {
  const g = new THREE.LatheGeometry([...prof].reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const y = p.getY(i);
    const r = Math.hypot(x, z);
    if (o.ripple && r > 0.002) {
      const k = (r + o.ripple(Math.atan2(x, z), y)) / r;
      x *= k;
      z *= k;
    }
    p.setXYZ(i, x * (o.sx ?? 1), y, z * (o.sz ?? 1) + (o.dz ?? 0));
  }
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
function merge(gs_: THREE.BufferGeometry[]) {
  const m = mergeGeometries(gs_.map(plain), false)!;
  // smooth shading: weld identical positions so normals average across faces
  const w = mergeVertices(m, 1e-4);
  w.computeVertexNormals();
  return w;
}
const ball = (x: number, y: number, z: number, r: number, sx = 1, sy = 1, sz = 1, seg = 16) =>
  new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))).scale(sx, sy, sz).translate(x, y, z);

/** Villager skull (skull.ts sculpt), rebuilt here so this file stays free of the face components. */
function skullGeo() {
  const W = 40, H = 32;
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

/* ------------------------------------------------------------------ torso */
// bottom-up [radius, y]: narrow waist, wide barrel chest, huge sloping traps into a thick neck.
const BODY: [number, number][] = [
  [0.001, -0.52], [0.22, -0.51], [0.35, -0.46], [0.4, -0.36], [0.39, -0.24], [0.35, -0.12], [0.33, -0.02],
  [0.36, 0.1], [0.42, 0.24], [0.47, 0.38], [0.475, 0.5], [0.43, 0.6], [0.34, 0.68], [0.25, 0.75], [0.2, 0.82], [0.001, 0.84],
];
const BODY_SX = 1.14;
const BODY_SZ = 0.78;

/** Radius of the body profile at height y (before sx/sz). */
function bodyR(y: number) {
  for (let i = 0; i < BODY.length - 1; i++) {
    const [r0, y0] = BODY[i]!, [r1, y1] = BODY[i + 1]!;
    if (y >= y0 && y <= y1) return r0 + (r1 - r0) * ((y - y0) / Math.max(1e-6, y1 - y0));
  }
  return 0.3;
}
/** Front surface z of the torso at (x, y). */
function frontZ(x: number, y: number) {
  const r = bodyR(y) * BODY_SZ;
  const k = Math.max(0, 1 - (x / (bodyR(y) * BODY_SX)) ** 2);
  return r * Math.sqrt(k);
}

function sculptTorso(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (z <= 0.02) continue;
    const front = Math.min(1, z / 0.2);
    let d = 0;
    // pecs: two broad slabs, undercut below by a groove
    for (const s of [-1, 1]) d += 0.085 * gs(((x - s * 0.21) ** 2) / 0.026 + ((y - 0.43) ** 2) / 0.009) * front;
    d -= 0.045 * gs(((y - 0.31) ** 2) / 0.0006) * front * Math.min(1, Math.abs(x) * 6) * (Math.abs(x) < 0.42 ? 1 : 0);
    // six-pack: three rows of two, split by the centre line
    for (const ay of [0.22, 0.1, -0.02]) for (const s of [-1, 1]) d += 0.065 * gs(((x - s * 0.085) ** 2) / 0.0032 + ((y - ay) ** 2) / 0.0018) * front;
    d -= 0.05 * gs((x * x) / 0.0009) * front * (y < 0.3 && y > -0.12 ? 1 : 0);
    // obliques
    for (const s of [-1, 1]) d += 0.02 * gs(((x - s * 0.25) ** 2) / 0.004 + ((y - 0.06) ** 2) / 0.012) * front;
    const l = Math.hypot(x, z) || 1;
    x += (x / l) * d * 0.6;
    z += d;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export function torsoGeos() {
  const body = sculptTorso(lath(BODY, 36, { sx: BODY_SX, sz: BODY_SZ }));
  const neck = lath([[0.001, 0.58], [0.19, 0.6], [0.215, 0.72], [0.2, 0.88], [0.185, 1.0], [0.17, 1.08], [0.001, 1.1]], 22, { sz: 0.95, sx: 1.08 });
  // neck tendons
  const traps = [-1, 1].map((s) => ball(s * 0.2, 0.72, -0.02, 0.16, 1.3, 0.7, 1.0, 14));
  const delts = [-1, 1].map((s) => ball(s * 0.52, 0.56, 0, 0.29, 1.1, 0.95, 0.98, 20));
  return merge([body, neck, ...traps, ...delts]);
}

/* ------------------------------------------------------------ cape, collar, clasp */
/** Cape over both shoulders: a mantle across the upper back and shoulders, falling to torn flowing ends. Cape-group space (top near y 0.1). */
export function capeGeos() {
  const rows = 16, cols = 22;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1;
      // top row wraps over the shoulders toward the front; lower rows spread wide behind
      const half = 0.62 + 0.42 * Math.pow(t, 0.9);
      const x = u * half;
      const y = 0.2 - 1.95 * t + (j === rows ? 0.16 * Math.abs(Math.sin(u * Math.PI * 3.5)) - 0.05 : 0) + 0.12 * u * u * (1 - t);
      const wrap = (1 - t) * 0.12 * Math.pow(Math.abs(u), 2.2);
      const z = -0.06 - 0.22 * t - 0.12 * (1 - u * u) * t + wrap + 0.05 * Math.sin(u * Math.PI * 4 + t * 2) * t;
      pos.push(x, y, z);
    }
  }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const back = g.clone();
  const bp = back.getAttribute("position");
  for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) - 0.03);
  const bi = back.getIndex()!;
  for (let i = 0; i < bi.count; i += 3) { const t = bi.getX(i + 1); bi.setX(i + 1, bi.getX(i + 2)); bi.setX(i + 2, t); }
  const cape = merge([g, back]);
  // gold edging: tubes along both side edges and the torn hem
  const edgePts = (side: number) => Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    const i = side < 0 ? 0 : cols;
    const a = Math.round(t * rows) * W + i;
    return V(pos[a * 3]!, pos[a * 3 + 1]!, pos[a * 3 + 2]! - 0.015);
  });
  const hem = Array.from({ length: cols + 1 }, (_, i) => {
    const a = rows * W + i;
    return V(pos[a * 3]!, pos[a * 3 + 1]!, pos[a * 3 + 2]! - 0.015);
  });
  const trim = merge([
    sweep(edgePts(-1), () => 0.028, { segs: 16, n: 6, capEnd: true, capStart: true }),
    sweep(edgePts(1), () => 0.028, { segs: 16, n: 6, capEnd: true, capStart: true }),
    sweep(hem, () => 0.026, { segs: 30, n: 6, capEnd: true, capStart: true }),
  ]);
  return { cape, trim };
}

/** Tall standing collar behind the neck, flaring out at the top. Torso space. */
export function collarGeo() {
  const rows = 6, cols = 18;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= cols; i++) {
      const a = -Math.PI * 0.62 + (i / cols) * Math.PI * 1.24; // around the back, -z centre
      const r = 0.25 + 0.1 * t * t;
      const x = Math.sin(a) * r * 1.25;
      const z = -Math.cos(a) * r - 0.1;
      const peak = 0;
      const y = 0.62 + t * (0.2 + 0.16 * peak);
      pos.push(x, y, z);
    }
  }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, b, c, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const top = Array.from({ length: cols + 1 }, (_, i) => V(pos[(rows * W + i) * 3]!, pos[(rows * W + i) * 3 + 1]!, pos[(rows * W + i) * 3 + 2]!));
  const sides = [0, cols].map((i) => Array.from({ length: rows + 1 }, (_, j) => V(pos[(j * W + i) * 3]!, pos[(j * W + i) * 3 + 1]!, pos[(j * W + i) * 3 + 2]!)));
  const trim = merge([sweep(top, () => 0.026, { segs: 24, n: 6 }), ...sides.map((s) => sweep(s, () => 0.024, { segs: 6, n: 6 }))]);
  return { collar: g, trim };
}

/** Cape coming over the shoulders to the front: two gold-edged bands from the collar down to the clasp. Torso space. */
export function shoulderDrapeGeos() {
  const out: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const path = [V(s * 0.3, 0.74, -0.2), V(s * 0.5, 0.78, 0.02), V(s * 0.46, 0.68, 0.26), V(s * 0.26, 0.58, 0.38), V(s * 0.08, 0.55, 0.41)];
    out.push(sweep(path, (t) => 0.11 * (1 - 0.25 * t) + 0.01, { segs: 16, n: 10, flat: 0.32, capEnd: true, capStart: true, up: V(0, 1, 0) }));
    for (const e of [-1, 1]) {
      trim.push(sweep(path.map((p) => p.clone().add(V(0, 0, 0).add(V(e * 0.0, e * 0.0, 0)))), () => 0.02, { segs: 16, n: 6 }));
    }
  }
  return { drape: merge(out), trim: merge(trim) };
}

/** Round gold clasp with a purple gem, at the breastbone where the cape meets. */
export function claspGeos() {
  const z = frontZ(0, 0.55) + 0.05;
  const ring = new THREE.TorusGeometry(0.085, 0.028, 8, 22).translate(0, 0.55, z);
  const disc = lath([[0.001, 0.02], [0.07, 0.018], [0.075, 0], [0.001, -0.005]], 20).rotateX(Math.PI / 2).translate(0, 0.55, z - 0.005);
  return { gold: merge([ring, disc]), z };
}

/* ------------------------------------------------------------ belt and waist cloth */
export function beltGeos() {
  const prof: [number, number][] = [];
  for (let y = -0.3; y <= -0.1; y += 0.04) prof.push([bodyR(y) + 0.03, y]);
  const band = lath(prof, 32, { sx: BODY_SX, sz: BODY_SZ });
  const rims = [-0.3, -0.1].map((y) => new THREE.TorusGeometry(bodyR(y) + 0.035, 0.018, 6, 32).rotateX(Math.PI / 2).scale(BODY_SX, 1, BODY_SZ).translate(0, y, 0));
  const zf = frontZ(0, -0.2) + 0.05;
  // diamond buckle plate (gold) holding the big purple diamond gem
  const plate = new THREE.OctahedronGeometry(0.17, 0).scale(1.0, 1.15, 0.35).translate(0, -0.2, zf);
  return { band: merge([band, ...rims]), plate, gemZ: zf + 0.05 };
}

/** Purple waist cloth panels edged in gold: front, back and sides, hanging from the belt. Torso space. */
export function waistPanelGeos() {
  const cloth: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const panel = (cx: number, cz: number, yaw: number, w: number, h: number, point: boolean) => {
    const rows = 6, cols = 6;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1;
        const ww = w * (1 - 0.12 * t);
        let y = -0.26 - h * t;
        if (point && j === rows) y -= 0.12 * (1 - Math.abs(u));
        const x = u * ww;
        const z = 0.02 * (1 - u * u) + 0.03 * Math.sin(u * Math.PI * 2) * t;
        pos.push(x, y, z);
      }
    }
    const W = cols + 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, b, c, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const edge = (f: (k: number) => number) => Array.from({ length: rows + 1 }, (_, j) => { const a = j * W + f(j); return V(pos[a * 3]!, pos[a * 3 + 1]!, pos[a * 3 + 2]! + 0.012); });
    const left = edge(() => 0), right = edge(() => cols);
    const hem = Array.from({ length: cols + 1 }, (_, i) => { const a = rows * W + i; return V(pos[a * 3]!, pos[a * 3 + 1]!, pos[a * 3 + 2]! + 0.012); });
    const tr = merge([sweep(left, () => 0.018, { segs: 8, n: 5 }), sweep(right, () => 0.018, { segs: 8, n: 5 }), sweep(hem, () => 0.018, { segs: 8, n: 5 })]);
    for (const gg of [g, tr]) {
      gg.rotateY(yaw);
      gg.translate(cx, 0, cz);
    }
    cloth.push(g);
    trim.push(tr);
  };
  const zf = frontZ(0, -0.4) + 0.02;
  panel(0, zf, 0, 0.2, 0.62, true);
  panel(0, -zf, Math.PI, 0.22, 0.66, true);
  for (const s of [-1, 1]) panel(s * (bodyR(-0.4) * BODY_SX + 0.02), 0.02, (s * Math.PI) / 2, 0.17, 0.5, false);
  return { cloth: merge(cloth), trim: merge(trim) };
}

/* ------------------------------------------------------------------ arms */
const ELBOW_BEND = 0.25;
const fore = (y: number, z = 0) => V(0, -0.55 + y * Math.cos(ELBOW_BEND) - z * Math.sin(ELBOW_BEND), y * Math.sin(ELBOW_BEND) + z * Math.cos(ELBOW_BEND));

function ramp(R: number[], t: number) {
  const f = t * (R.length - 1);
  const k = Math.min(R.length - 2, Math.floor(f));
  const u = f - k;
  const e = u * u * (3 - 2 * u);
  return R[k]! * (1 - e) + R[k + 1]! * e;
}

/** Whole arm in arm space (s = +1 right, -1 left): buried root, huge biceps, elbow, thick forearm, wrist. */
export function armGeo(s: number) {
  const wr = fore(-0.53);
  const pts = [V(s * -0.12, 0.22, 0), V(s * -0.04, 0.08, 0), V(0, -0.12, 0.005), V(0, -0.32, 0.0), V(0, -0.55, -0.005), fore(-0.76), fore(-0.96), wr.clone().add(V(0, -0.04, 0))];
  const R = [0.19, 0.26, 0.28, 0.25, 0.2, 0.22, 0.19, 0.15];
  const g = sweep(pts, (t) => ramp(R, t), { segs: 30, n: 18, capEnd: true, capStart: true, up: V(0, 0, 1) });
  // biceps and triceps bulges
  const bi = ball(s * 0.02, -0.26, 0.12, 0.18, 1.0, 1.35, 0.9, 16);
  const tri = ball(s * 0.0, -0.3, -0.11, 0.13, 1.0, 1.4, 0.8, 14);
  return merge([g, bi, tri]);
}

/** Forearm cuff in forearm-group space (elbow at origin, wrist at y -0.55): wide purple band with gold edges and a gold-set diamond gem on the outside. */
export function cuffGeos(s: number) {
  const band = lath([[0.19, -0.2], [0.215, -0.22], [0.222, -0.32], [0.215, -0.43], [0.19, -0.46]], 22, { sz: 0.96 });
  const edges = [-0.21, -0.45].map((y, k) => new THREE.TorusGeometry(k ? 0.2 : 0.212, 0.024, 6, 22).rotateX(Math.PI / 2).scale(1, 1, 0.96).translate(0, y, 0));
  const xo = s * 0.215;
  const setting = new THREE.OctahedronGeometry(0.085, 0).scale(0.35, 1.25, 0.9).translate(xo + s * 0.005, -0.33, 0.0);
  return { band, gold: merge([...edges, setting]), gemAt: [xo + s * 0.03, -0.33, 0] as [number, number, number] };
}

/** Giant closed fist. Hand space: wrist origin, fingers -y. */
export function fistGeo(side: 1 | -1) {
  const g = handGeo(side, true, true, true).clone();
  g.scale(5.0, 5.0, 5.0);
  return g;
}

/* ------------------------------------------------------------------ legs */
export function legGeo() {
  const pts = [V(0, 0.22, 0), V(0, 0.02, 0), V(0, -0.28, 0.01), V(0, -0.6, 0.0), V(0, -0.8, -0.02), V(0, -1.0, -0.01), V(0, -1.16, 0)];
  const R = [0.21, 0.225, 0.2, 0.165, 0.175, 0.14, 0.11];
  return sweep(pts, (t) => ramp(R, t), { segs: 24, n: 16, capEnd: true, capStart: true, up: V(0, 0, 1) });
}

/** Boot in shin-group space (knee at origin, ankle at -0.55), rounded toe toward +z. */
export function bootGeo() {
  const shaft = lath([[0.1, -0.62], [0.15, -0.6], [0.165, -0.5], [0.175, -0.36], [0.18, -0.22], [0.17, -0.14]], 18);
  const foot = sweep([V(0, -0.52, -0.1), V(0, -0.57, 0.02), V(0, -0.585, 0.16), V(0, -0.58, 0.28)], (t) => 0.135 * (1 - 0.35 * t * t) + 0.005, { segs: 12, n: 14, flat: 0.72, capEnd: true, capStart: true, up: V(0, 1, 0) });
  return merge([shaft, foot]);
}

/* ------------------------------------------------------------------ head */
const SKULL_FIX = new THREE.Matrix4().makeTranslation(0, -0.8, 0.02).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
export const HEAD_SCALE = 1.02;
function toHead(g: THREE.BufferGeometry) {
  g.applyMatrix4(SKULL_FIX);
  g.scale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE);
  return g;
}

/** Heavy, square-jawed, angry face: brow ridge, sunken sockets, cheekbones, broad square jaw and chin. */
export function malvHeadGeo() {
  const g = skullGeo();
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dx = x, dy = y - 0.8, dz = z - 0.02;
    const front = Math.max(0, -dz / 0.25);
    const brow = gs(((dy - 0.08) ** 2) / 0.0018) * front;
    z -= 0.04 * brow;
    for (const s of [-1, 1]) {
      const sock = gs(((dx - s * 0.105) ** 2) / 0.0045 + ((dy - 0.02) ** 2) / 0.0022) * front;
      z += 0.028 * sock;
    }
    const cheek = gs(((Math.abs(dx) - 0.2) ** 2) / 0.006 + ((dy + 0.06) ** 2) / 0.004) * (front * 0.7 + 0.3);
    x += Math.sign(dx) * 0.02 * cheek;
    z -= 0.012 * cheek * front;
    // square jaw: widen the lower face and flatten the chin bottom
    const jaw = Math.max(0, Math.min(1, (-dy - 0.1) / 0.14));
    x *= 1 + 0.3 * jaw;
    if (dy < -0.27 && front > 0.2) z -= 0.01;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return toHead(g);
}

export function malvNoseGeo() {
  const g = noseGeo("wide", true).clone();
  g.scale(1.6, 1.35, 1.4);
  g.translate(0, 0.8, -0.225);
  return toHead(g);
}

/** Angry brows: inner ends pushed down hard, thick. */
export function browGeos() {
  return [-1, 1].map((s) => {
    const pts = [V(s * 0.03, 0.835, -0.255), V(s * 0.09, 0.875, -0.25), V(s * 0.16, 0.895, -0.22), V(s * 0.215, 0.875, -0.17)];
    return toHead(sweep(pts, (t) => 0.034 * (1 - 0.4 * t) + 0.004, { segs: 10, n: 8, flat: 0.55, capEnd: true, capStart: true, up: V(0, 0, 1) }));
  });
}

export const EYE_AT: [number, number, number][] = [-1, 1].map((s) => {
  const v = V(s * 0.105, 0.818, -0.205).applyMatrix4(SKULL_FIX).multiplyScalar(HEAD_SCALE);
  return [v.x, v.y, v.z];
});

export function earGeos() {
  return [-1, 1].map((s) => toHead(ball(s * 0.29, 0.79, 0.03, 0.06, 0.45, 1.0, 0.7, 12)));
}

/** Yelling mouth: open dark mouth with an upper and a lower row of teeth. Head space. */
export function mouthGeos() {
  const cy = 0.64, cz = -0.262;
  const open = ball(0, cy, cz + 0.012, 0.085, 1.15, 0.72, 0.35, 16);
  const teeth: THREE.BufferGeometry[] = [];
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.024;
    const dip = Math.abs(k) * 0.004;
    teeth.push(new THREE.BoxGeometry(0.021, 0.026, 0.02).translate(x, cy + 0.036 - dip, cz - 0.012));
    teeth.push(new THREE.BoxGeometry(0.021, 0.022, 0.02).translate(x, cy - 0.036 + dip, cz - 0.012));
  }
  // lips / snarl rim
  const rim = sweep([V(-0.1, cy - 0.01, cz - 0.005), V(-0.07, cy + 0.05, cz - 0.012), V(0, cy + 0.06, cz - 0.016), V(0.07, cy + 0.05, cz - 0.012), V(0.1, cy - 0.01, cz - 0.005), V(0.06, cy - 0.06, cz - 0.01), V(0, cy - 0.07, cz - 0.012), V(-0.06, cy - 0.06, cz - 0.01), V(-0.1, cy - 0.01, cz - 0.005)], () => 0.012, { segs: 24, n: 6 });
  return { mouth: toHead(merge([open])), teeth: toHead(merge(teeth)), lips: toHead(rim) };
}

/* ------------------------------------------------------------------ crown */
export function crownGeo() {
  const band = lath([[0.25, 0.0], [0.285, 0.02], [0.285, 0.12], [0.27, 0.15], [0.25, 0.15], [0.235, 0.02]], 24);
  const pts: THREE.BufferGeometry[] = [band, new THREE.TorusGeometry(0.285, 0.018, 6, 24).rotateX(Math.PI / 2).translate(0, 0.03, 0)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const front = Math.cos(a) > 0.9;
    const tall = front ? 0.5 : i % 2 === 0 ? 0.42 : 0.3;
    const spike = new THREE.ConeGeometry(0.055, tall, 6).translate(0, tall / 2, 0);
    if (front) spike.scale(1.3, 1, 0.7);
    pts.push(spike.translate(Math.sin(a) * 0.26, 0.12, Math.cos(a) * 0.26));
  }
  // little gold points between the spikes on the band top
  return merge(pts);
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
    claspGold: clasp.gold,
    claspZ: clasp.z,
    beltBand: belt.band,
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
    mouth: mouth.mouth,
    teeth: mouth.teeth,
    lips: mouth.lips,
    crown: crownGeo(),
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
