// Look pass 3: painterly trees built from smooth tapered wood tubes and alpha leaf-card clusters.
// Every tree is still ONE vertex-coloured geometry with ONE shared material, so forests stay instanced:
// - wood (trunks, root flares, roots, limbs) samples an opaque strip of the atlas and gets procedural bark in the
//   shader from aBark (x = around, y = along, z = 1 oak / 2 birch / 3 pine);
// - foliage is many small crossed cards cut out of a hand-drawn leaf atlas (broadleaf, needle bough, birch, small),
//   with soft crown normals (one connected mass), a darker interior, sunlit tops and per-card sway.
import * as THREE from "three";
import { seeded } from "./grid";

export type Pal = { top?: THREE.Color; lit: THREE.Color; mid: THREE.Color; dark: THREE.Color; deep?: THREE.Color };
const C = (h: string) => new THREE.Color(h);
export const LEAF: Pal = { top: C("#c8de5a"), lit: C("#8fc23c"), mid: C("#559a2f"), dark: C("#2f662b"), deep: C("#1a452c") };
export const LEAF_WARM: Pal = { top: C("#c9d65a"), lit: C("#97b83c"), mid: C("#5f8f2e"), dark: C("#345f2a"), deep: C("#1d4228") };
// NUM-135 (Kal t1888u: "these kind of trees should be a darker kind of forest green"): the pine needles were a light
// yellow-green; now a darker forest green.
export const PINE: Pal = { top: C("#5c8a3e"), lit: C("#3a6a33"), mid: C("#28552e"), dark: C("#1a4026"), deep: C("#0f2c1e") };
export const BLOSSOM: Pal = { top: C("#ffe0ea"), lit: C("#f8b0cb"), mid: C("#e884ae"), dark: C("#b9588a"), deep: C("#7c3b5e") };
export const BIRCH_LEAF: Pal = { top: C("#dbe170"), lit: C("#afcd4e"), mid: C("#80a93b"), dark: C("#4f7a2c"), deep: C("#345a26") };
export const BARK: Pal = { lit: C("#a07a52"), mid: C("#7a5a3a"), dark: C("#4f3926") };
export const BARK_GREY: Pal = { lit: C("#9c907e"), mid: C("#75695a"), dark: C("#4c433a") };
export const PINE_BARK: Pal = { lit: C("#8e5a3a"), mid: C("#6a3f2a"), dark: C("#40261b") };
export const BIRCH_BARK: Pal = { lit: C("#f2eee4"), mid: C("#dcd6c8"), dark: C("#aaa395") };

const _col = new THREE.Color();
/** Painted light: v in -1..1 picks deep .. dark .. mid .. lit .. top. */
export function shade(v: number, pal: Pal) {
  v = Math.max(-1, Math.min(1, v));
  if (v > 0.5 && pal.top) _col.copy(pal.lit).lerp(pal.top, (v - 0.5) * 2);
  else if (v > 0) _col.copy(pal.mid).lerp(pal.lit, Math.min(1, v * 2));
  else if (v > -0.5 || !pal.deep) _col.copy(pal.mid).lerp(pal.dark, Math.min(1, -v * 2));
  else _col.copy(pal.dark).lerp(pal.deep, (-v - 0.5) * 2);
  return _col;
}

export type Buf = { pos: number[]; col: number[]; sway: number[]; nrm: number[]; uv: number[]; bark: number[] };
export const newBuf = (): Buf => ({ pos: [], col: [], sway: [], nrm: [], uv: [], bark: [] });

export function finish(buf: Buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(buf.col, 3));
  g.setAttribute("aSway", new THREE.Float32BufferAttribute(buf.sway, 1));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(buf.nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(buf.uv, 2));
  g.setAttribute("aBark", new THREE.Float32BufferAttribute(buf.bark, 3));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// ---------------------------------------------------------------- leaf atlas
/** Regions of the 4-square atlas. */
export const REG = { broad: 0, needle: 1, birch: 2, small: 3 } as const;
type Region = (typeof REG)[keyof typeof REG];
const AW = 1024, AH = 256, STRIP = 8;
/** Wood samples the opaque strip along the top edge (texel row 0) at a fixed uv, so it is never cut out. */
const WOOD_UV: [number, number] = [0.5, 1.0];
function leafUV(r: Region, u: number, v: number): [number, number] {
  const inset = 0.01;
  return [(r + inset + u * (1 - 2 * inset)) / 4, (3 + v * (AH - STRIP - 7)) / AH];
}

let atlas: THREE.CanvasTexture | null = null;
export function leafAtlas() {
  if (atlas || typeof document === "undefined") return atlas;
  const cv = document.createElement("canvas");
  cv.width = AW;
  cv.height = AH;
  const g = cv.getContext("2d")!;
  g.clearRect(0, 0, AW, AH);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, AW, STRIP);
  const rnd = seeded(90210);
  const tone = (v: number, warm: number) => {
    const r = Math.round(255 * Math.min(1, v * (1 + warm * 0.06)));
    const gg = Math.round(255 * Math.min(1, v));
    const b = Math.round(255 * Math.min(1, v * (0.9 - warm * 0.08)));
    return `rgb(${r},${gg},${b})`;
  };
  const leaf = (x: number, y: number, len: number, wid: number, ang: number, v: number, round = 0) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, -wid * (0.65 + round * 0.2), len * (0.7 + round * 0.1), -wid * (0.55 + round * 0.3), len, 0);
    g.bezierCurveTo(len * (0.7 + round * 0.1), wid * (0.55 + round * 0.3), len * 0.25, wid * (0.65 + round * 0.2), 0, 0);
    g.fillStyle = tone(v, rnd() - 0.5);
    g.fill();
    // lit upper half + a darker midrib
    g.beginPath();
    g.moveTo(len * 0.08, 0);
    g.quadraticCurveTo(len * 0.5, -wid * 0.5, len * 0.95, 0);
    g.closePath();
    g.fillStyle = `rgba(255,255,240,${0.12 + rnd() * 0.12})`;
    g.fill();
    g.strokeStyle = `rgba(40,50,30,${0.25 + rnd() * 0.15})`;
    g.lineWidth = Math.max(0.8, wid * 0.08);
    g.beginPath();
    g.moveTo(len * 0.05, 0);
    g.lineTo(len * 0.88, 0);
    g.stroke();
    g.restore();
  };
  // A leafy cluster: twigs from the bottom centre, a dark back layer, a lighter front layer lit from the upper left.
  const cluster = (ox: number, n: number, L: number, W: number, round: number) => {
    const cx = ox + 128, cy = 136;
    g.strokeStyle = "rgb(90,80,60)";
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
      g.lineWidth = 2.5 - i * 0.3;
      g.beginPath();
      g.moveTo(cx + (rnd() - 0.5) * 10, cy + 100);
      g.quadraticCurveTo(cx + Math.cos(a) * 40, cy + 40 + Math.sin(a) * 40, cx + Math.cos(a) * 85, cy + Math.sin(a) * 85);
      g.stroke();
    }
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const edge = 104 * (0.86 + 0.14 * Math.sin(a * 5 + ox) * Math.cos(a * 3));
        const r = edge * Math.sqrt(rnd()) * (layer ? 0.92 : 1);
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.92;
        const len = L * (0.8 + rnd() * 0.45) * (r / edge > 0.75 ? 0.9 : 1);
        const lit = layer ? 0.88 + 0.12 * Math.max(0, -(Math.cos(a) + Math.sin(a)) * 0.5) * (r / edge) : 0.7;
        const ang = a + (rnd() - 0.5) * 1.1 - Math.PI * 0.08;
        leaf(x - Math.cos(ang) * len * 0.4, y - Math.sin(ang) * len * 0.4, len, W * (0.85 + rnd() * 0.3), ang, Math.min(1, lit + (rnd() - 0.5) * 0.14), round);
      }
    }
  };
  cluster(0, 95, 34, 14, 0);
  cluster(512, 120, 19, 11, 0.6);
  cluster(768, 140, 22, 10, 0.3);
  // Needle bough: a drooping stem left to right with side twigs, needles raked toward the tip.
  {
    const ox = 256;
    const stem = (t: number) => [ox + 10 + t * 236, 128 + Math.sin(t * Math.PI * 0.9) * -10 + t * t * 22] as const;
    const needles = (x0: number, y0: number, dx: number, dy: number, len: number, k: number, v: number) => {
      const steps = Math.max(4, Math.round(len / 2.2));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const px = x0 + dx * len * t, py = y0 + dy * len * t;
        const nl = k * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.9)));
        for (const side of [-1, 1]) {
          const a = Math.atan2(dy, dx) + side * (0.75 + rnd() * 0.25);
          g.strokeStyle = tone(v + (rnd() - 0.5) * 0.2, rnd() - 0.5);
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(a) * nl, py + Math.sin(a) * nl);
          g.stroke();
        }
      }
    };
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 9; i++) {
        const t = 0.08 + i * 0.1;
        const [x, y] = stem(t);
        for (const side of [-1, 1]) {
          const a = side * (0.7 + rnd() * 0.3) + 0.1;
          const len = (1 - t) * 70 + 18;
          needles(x, y, Math.cos(a), Math.sin(a), len, 13, layer ? 0.88 : 0.62);
        }
      }
      const [x0, y0] = stem(0);
      const [x1, y1] = stem(1);
      needles(x0, y0, (x1 - x0) / 236, (y1 - y0) / 236, 236, 15, layer ? 0.95 : 0.7);
    }
    g.strokeStyle = "rgb(110,90,70)";
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const [x, y] = stem(i / 20);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  atlas = t;
  return t;
}

// ---------------------------------------------------------------- wood
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

type TubeOpts = {
  sides: number;
  pal: Pal;
  type: 1 | 2 | 3;
  rnd: () => number;
  /** Root flare at the base: strength and number of buttress lobes. */
  flare?: number;
  lobes?: number;
  sway?: number;
  /** Darken toward the ground (trunks). */
  groundAO?: boolean;
  /** Bark pattern scale (1 = normal furrow size; < 1 = broader furrows, for the giant tree). */
  barkScale?: number;
};
/** A smooth tapered tube along a centreline (parallel-transport frames), soft radial normals, bark coords. */
export function tube(buf: Buf, pts: THREE.Vector3[], radii: number[], o: TubeOpts) {
  const n = pts.length;
  const T: THREE.Vector3[] = [], N: THREE.Vector3[] = [], B: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) T.push(pts[Math.min(n - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize());
  let ref = Math.abs(T[0]!.y) < 0.9 ? UP.clone() : V(1, 0, 0);
  N.push(ref.cross(T[0]!).normalize());
  for (let i = 1; i < n; i++) {
    const p = N[i - 1]!.clone().addScaledVector(T[i]!, -N[i - 1]!.dot(T[i]!)).normalize();
    N.push(p);
  }
  for (let i = 0; i < n; i++) B.push(T[i]!.clone().cross(N[i]!).normalize());
  const phase = o.rnd() * 6.28;
  const lobes = o.lobes ?? 5;
  const ringP: THREE.Vector3[][] = [], ringN: THREE.Vector3[][] = [], ringC: number[][] = [], ringB: number[][] = [];
  let along = 0;
  const tone = o.rnd();
  for (let i = 0; i < n; i++) {
    if (i) along += pts[i]!.distanceTo(pts[i - 1]!);
    const u = i / (n - 1);
    const rP: THREE.Vector3[] = [], rN: THREE.Vector3[] = [], rC: number[] = [], rB: number[] = [];
    const circ = Math.PI * 2 * radii[i]!;
    for (let j = 0; j <= o.sides; j++) {
      const th = (j / o.sides) * Math.PI * 2;
      const dir = N[i]!.clone().multiplyScalar(Math.cos(th)).addScaledVector(B[i]!, Math.sin(th));
      let r = radii[i]! * (1 + 0.05 * Math.sin(th * 3 + phase + u * 4) + 0.03 * Math.sin(th * 7 - phase));
      if (o.flare) {
        const k = Math.max(0, 1 - u / 0.22);
        r *= 1 + o.flare * k * k * (0.35 + Math.pow(0.5 + 0.5 * Math.cos(lobes * th + phase), 2.5));
      }
      rP.push(pts[i]!.clone().addScaledVector(dir, r));
      rN.push(dir.clone().addScaledVector(T[i]!, -0.15).normalize());
      // bark colour: streaky by angle, darker low on a trunk, a sun-warm side
      const streak = 0.5 + 0.22 * Math.sin(th * 2 + phase) + 0.12 * Math.sin(th * 5 + u * 9 + phase);
      const c = shade((streak - 0.5) * 1.6 + (tone - 0.5) * 0.4, o.pal);
      const ao = o.groundAO ? 0.6 + 0.4 * Math.min(1, Math.max(0, pts[i]!.y) / 1.4) : 1;
      rC.push(c.r * ao, c.g * ao, c.b * ao);
      const bs = o.barkScale ?? 1;
      rB.push((j / o.sides) * Math.max(0.6, circ / 0.5) * bs, (along / 0.5) * bs);
    }
    ringP.push(rP);
    ringN.push(rN);
    ringC.push(rC);
    ringB.push(rB);
  }
  const sw = o.sway ?? 0;
  const put = (i: number, j: number) => {
    const p = ringP[i]![j]!, q = ringN[i]![j]!;
    buf.pos.push(p.x, p.y, p.z);
    buf.nrm.push(q.x, q.y, q.z);
    buf.col.push(ringC[i]![j * 3]!, ringC[i]![j * 3 + 1]!, ringC[i]![j * 3 + 2]!);
    buf.sway.push(sw * (i / (n - 1)));
    buf.uv.push(WOOD_UV[0], WOOD_UV[1]);
    buf.bark.push(ringB[i]![j * 2]!, ringB[i]![j * 2 + 1]!, o.type);
  };
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < o.sides; j++) {
      put(i, j);
      put(i, j + 1);
      put(i + 1, j + 1);
      put(i, j);
      put(i + 1, j + 1);
      put(i + 1, j);
    }
  }
}

/** Points along a quadratic curve from a to b, bowed by `bow` (world vector) at the middle. */
export function curve(a: THREE.Vector3, b: THREE.Vector3, bow: THREE.Vector3, segs: number) {
  const m = a.clone().add(b).multiplyScalar(0.5).add(bow);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    out.push(
      a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t),
    );
  }
  return out;
}
const taper = (n: number, r0: number, r1: number, pw = 1) => Array.from({ length: n }, (_, i) => r0 + (r1 - r0) * Math.pow(i / (n - 1), pw));

/** Surface roots: a few tapered tubes that leave the trunk base and dive into the ground. */
export function roots(buf: Buf, rnd: () => number, r0: number, n: number, pal: Pal, type: 1 | 2 | 3, sides: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.8;
    const d = V(Math.cos(a), 0, Math.sin(a));
    const len = r0 * (2.6 + rnd() * 1.6);
    const s = d.clone().multiplyScalar(r0 * 0.55).setY(r0 * 0.7);
    const e = d.clone().multiplyScalar(r0 * 0.55 + len).setY(-0.32);
    const pts = curve(s, e, V(0, r0 * 0.25, 0).addScaledVector(d.clone().cross(UP), (rnd() - 0.5) * len * 0.3), 4);
    tube(buf, pts, taper(pts.length, r0 * (0.42 + rnd() * 0.12), r0 * 0.08, 0.8), { sides, pal, type, rnd, groundAO: true });
  }
}

// ---------------------------------------------------------------- foliage
const _u = V(), _w = V(), _p = V(), _nn = V();
type Crown = { c: THREE.Vector3; R: number; H: number };
type Mass = { p: THREE.Vector3; r: number; ry: number };

/** One leaf card (two triangles), corners lit and normalled from the crown so cards shade as one soft mass. */
function card(
  buf: Buf,
  c: THREE.Vector3,
  ax: THREE.Vector3,
  ay: THREE.Vector3,
  w: number,
  h: number,
  reg: Region,
  look: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color,
  nrm: (p: THREE.Vector3) => THREE.Vector3,
  sway: number,
  flip = false,
) {
  const corner = (su: number, sv: number) => {
    _p.copy(c).addScaledVector(ax, (su - 0.5) * w).addScaledVector(ay, (sv - 0.5) * h);
    const n = nrm(_p);
    const col = look(_p, n);
    buf.pos.push(_p.x, _p.y, _p.z);
    buf.nrm.push(n.x, n.y, n.z);
    buf.col.push(col.r, col.g, col.b);
    buf.sway.push(sway + sv * 0.15);
    const [u, v] = leafUV(reg, flip ? 1 - su : su, sv);
    buf.uv.push(u, v);
    buf.bark.push(0, 0, 0);
  };
  corner(0, 0);
  corner(1, 0);
  corner(1, 1);
  corner(0, 0);
  corner(1, 1);
  corner(0, 1);
}

function perp(n: THREE.Vector3, spin: number) {
  const ref = Math.abs(n.y) < 0.85 ? UP : V(1, 0, 0);
  const a = ref.clone().cross(n).normalize();
  const b = n.clone().cross(a).normalize();
  return a.multiplyScalar(Math.cos(spin)).addScaledVector(b, Math.sin(spin));
}

/**
 * A broadleaf canopy: several overlapping sub-masses (billowy silhouette), each covered with leaf clusters. Every
 * cluster is 2-3 crossed cards; one faces out (full leafy face), the others stand edge-on for depth. Colour per
 * corner: sunlit top / sun side, cool deep interior and underside.
 */
export function leafCrown(
  buf: Buf,
  rnd: () => number,
  crown: Crown,
  masses: Mass[],
  o: { clusters: number; cards: number; size: number; pal: Pal; reg: Region; sway: number; flatBottom?: number },
) {
  const { c, R, H } = crown;
  const nrmAt = (p: THREE.Vector3) =>
    _nn.set((p.x - c.x) / (R * R), (p.y - c.y) / (H * H) + 0.25 / H, (p.z - c.z) / (R * R)).normalize();
  const depthAt = (p: THREE.Vector3) => Math.hypot((p.x - c.x) / R, (p.y - c.y) / H, (p.z - c.z) / R);
  let jit = 0;
  const look = (p: THREE.Vector3, n: THREE.Vector3) => {
    const d = depthAt(p);
    const inner = Math.min(1, Math.max(0, (d - 0.35) / 0.65));
    const v = n.y * 0.62 + (n.x * -0.5 + n.z * 0.55) * 0.28 + (inner - 0.78) * 1.25 + jit;
    return shade(v, o.pal);
  };
  const wsum = masses.reduce((s, m) => s + m.r * m.ry, 0);
  for (let i = 0; i < o.clusters; i++) {
    let pick = rnd() * wsum;
    let m = masses[0]!;
    for (const q of masses) {
      pick -= q.r * q.ry;
      if (pick <= 0) {
        m = q;
        break;
      }
    }
    // a direction on the mass, the underside a little flattened (leaf masses hang)
    const th = rnd() * Math.PI * 2;
    let y = rnd() * 2 - 1;
    if (y < -0.4) y = -0.4 + (y + 0.4) * (o.flatBottom ?? 0.55);
    const s = Math.sqrt(1 - y * y);
    _u.set(Math.cos(th) * s, y, Math.sin(th) * s);
    const shell = 0.62 + 0.38 * Math.sqrt(rnd());
    const p = m.p.clone().add(V(_u.x * m.r * shell, _u.y * m.ry * shell, _u.z * m.r * shell));
    jit = (rnd() - 0.5) * 0.22;
    const n = nrmAt(p).clone().lerp(_u, 0.45).normalize();
    const sz = o.size * (0.8 + rnd() * 0.45) * (shell < 0.75 ? 1.15 : 1);
    const sw = o.sway + depthAt(p) * 0.45;
    const reg = o.reg;
    // card 1 faces out
    const a1 = perp(n, rnd() * 6.28);
    const b1 = n.clone().cross(a1).normalize();
    card(buf, p, a1, b1, sz, sz, reg, look, nrmAt, sw, rnd() < 0.5);
    // card 2 (and 3): stand through the cluster, tilted, so a side view still shows leaves
    for (let k = 1; k < o.cards; k++) {
      const t = perp(n, rnd() * 6.28);
      const up2 = n.clone().multiplyScalar(0.75).addScaledVector(UP, 0.35).normalize();
      const ax = t.clone().addScaledVector(up2, -t.dot(up2)).normalize();
      card(buf, p.clone().addScaledVector(n, -sz * 0.12), ax, up2, sz * 0.95, sz * 0.85, reg, look, nrmAt, sw, rnd() < 0.5);
    }
  }
}

/** Sub-masses of a crown: a core and a ring of offset lumps (+ a top lump), so the outline billows. */
export function crownMasses(rnd: () => number, c: THREE.Vector3, R: number, H: number, n: number, tall = false): Mass[] {
  const out: Mass[] = [{ p: c.clone().setY(c.y - H * 0.05), r: R * 0.62, ry: H * 0.62 }];
  const ring = Math.max(2, n - 1);
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < ring; i++) {
    const a = turn + (i / ring) * Math.PI * 2 + (rnd() - 0.5) * 0.9;
    const d = R * (0.42 + rnd() * 0.16);
    const yy = tall ? H * (-0.45 + (i / ring) * 0.8) : H * (-0.18 + rnd() * 0.36);
    out.push({ p: V(c.x + Math.cos(a) * d, c.y + yy, c.z + Math.sin(a) * d), r: R * (0.42 + rnd() * 0.14), ry: H * (0.42 + rnd() * 0.14) });
  }
  const a = rnd() * Math.PI * 2;
  out.push({ p: V(c.x + Math.cos(a) * R * 0.15, c.y + H * 0.42, c.z + Math.sin(a) * R * 0.15), r: R * 0.45, ry: H * 0.4 });
  return out;
}

// ---------------------------------------------------------------- species
export const BROAD: Record<string, { h: [number, number]; r0: number; R: number; H: number; up: number; n: number; bend: number; limbs: number; side?: number; pal?: Pal; bark?: Pal }> = {
  blossom: { h: [1.9, 0.4], r0: 0.3, R: 2.3, H: 1.75, up: 0.9, n: 5, bend: 0.6, limbs: 3, pal: BLOSSOM, bark: BARK_GREY },
  oak: { h: [2.7, 0.6], r0: 0.4, R: 2.55, H: 1.95, up: 1.1, n: 5, bend: 0.7, limbs: 4 },
  wide: { h: [2.0, 0.3], r0: 0.38, R: 3.1, H: 1.5, up: 0.8, n: 6, bend: 0.5, limbs: 4, pal: LEAF_WARM },
  tall: { h: [3.7, 0.4], r0: 0.44, R: 1.85, H: 2.6, up: 1.5, n: 5, bend: 0.4, limbs: 3, bark: BARK_GREY },
  crooked: { h: [2.5, 0.4], r0: 0.38, R: 2.1, H: 1.6, up: 0.95, n: 4, bend: 1.6, limbs: 3, side: 0.9, pal: LEAF_WARM },
  short: { h: [1.4, 0.2], r0: 0.36, R: 1.85, H: 1.4, up: 0.85, n: 4, bend: 0.5, limbs: 3 },
  young: { h: [1.35, 0.2], r0: 0.22, R: 1.1, H: 1.15, up: 0.7, n: 3, bend: 0.6, limbs: 2, bark: BARK_GREY },
};

export function broadGeo(kind: string, seed: number, lite: boolean) {
  const P = BROAD[kind] ?? BROAD.oak!;
  const rnd = seeded(seed * 7919 + 13);
  const buf = newBuf();
  const bark = P.bark ?? BARK;
  const h = P.h[0] + rnd() * P.h[1];
  const bendA = rnd() * Math.PI * 2;
  const bend = (rnd() - 0.3) * P.bend;
  const bd = V(Math.cos(bendA), 0, Math.sin(bendA));
  const segs = lite ? 5 : 9;
  const trunk = curve(V(0, 0, 0), bd.clone().multiplyScalar(bend).setY(h), bd.clone().multiplyScalar(bend * 0.35), segs);
  tube(buf, trunk, taper(trunk.length, P.r0, P.r0 * 0.55, 0.8), { sides: lite ? 7 : 12, pal: bark, type: 1, rnd, flare: 0.7, lobes: 4 + Math.floor(rnd() * 3), groundAO: true });
  roots(buf, rnd, P.r0, lite ? 3 : 5, bark, 1, lite ? 4 : 6);
  const tip = trunk[trunk.length - 1]!;
  const c = tip.clone();
  c.y += P.up;
  if (P.side) c.addScaledVector(bd, P.side);
  const R = P.R * (0.92 + rnd() * 0.16);
  const H = P.H * (0.9 + rnd() * 0.2);
  const masses = crownMasses(rnd, c, R, H, P.n);
  // the trunk carries on up into the crown (no open cut end showing under an offset canopy)
  const lead = curve(tip, c.clone().setY(c.y + H * 0.1), V(0, P.up * 0.2, 0), lite ? 2 : 4);
  tube(buf, lead, taper(lead.length, P.r0 * 0.56, P.r0 * 0.08), { sides: lite ? 6 : 9, pal: bark, type: 1, rnd, sway: 0.02 });
  // limbs from the fork up into the side masses (they show through the gaps and under the canopy)
  const nl = Math.min(masses.length - 1, lite ? Math.min(3, P.limbs) : P.limbs + 1);
  for (let i = 1; i <= nl; i++) {
    const m = masses[i]!;
    const from = V(tip.x, h * (0.82 + rnd() * 0.12), tip.z);
    const to = m.p.clone().lerp(c, 0.25);
    const pts = curve(from, to, V(0, (to.y - from.y) * 0.3, 0), lite ? 3 : 5);
    tube(buf, pts, taper(pts.length, P.r0 * 0.5, P.r0 * 0.13), { sides: lite ? 5 : 7, pal: bark, type: 1, rnd, sway: 0.03 });
    if (!lite) {
      // a side twig off each limb
      const mid = pts[Math.floor(pts.length / 2)]!;
      const ta = rnd() * Math.PI * 2;
      const tEnd = mid.clone().add(V(Math.cos(ta) * R * 0.4, H * (0.15 + rnd() * 0.25), Math.sin(ta) * R * 0.4));
      const tp = curve(mid, tEnd, V(0, 0.15, 0), 3);
      tube(buf, tp, taper(tp.length, P.r0 * 0.18, P.r0 * 0.05), { sides: 5, pal: bark, type: 1, rnd, sway: 0.04 });
    }
  }
  const area = (R * H) / (2.45 * 1.85);
  leafCrown(buf, rnd, { c, R, H }, masses, {
    clusters: Math.round((lite ? 30 : 84) * Math.max(0.45, Math.min(1.3, area))),
    cards: lite ? 2 : 3,
    size: Math.sqrt(R * H) * (lite ? 0.68 : 0.52),
    pal: P.pal ?? LEAF,
    reg: REG.broad,
    sway: 0.45,
  });
  return finish(buf);
}

export function birchGeo(seed: number, lite: boolean) {
  const rnd = seeded(seed * 7919 + 13);
  const buf = newBuf();
  const h = 4.0 + rnd() * 0.6;
  const bendA = rnd() * Math.PI * 2;
  const bd = V(Math.cos(bendA), 0, Math.sin(bendA));
  const trunk = curve(V(0, 0, 0), bd.clone().multiplyScalar(0.3).setY(h * 1.05), bd.clone().multiplyScalar(0.12), lite ? 5 : 9);
  tube(buf, trunk, taper(trunk.length, 0.24, 0.06, 0.9), { sides: lite ? 6 : 10, pal: BIRCH_BARK, type: 2, rnd, flare: 0.45, lobes: 3 });
  roots(buf, rnd, 0.22, lite ? 2 : 3, BIRCH_BARK, 2, 4);
  const tip = trunk[trunk.length - 1]!;
  const c = V(tip.x, h * 0.92, tip.z);
  const R = 1.25 * (0.92 + rnd() * 0.16);
  const H = 2.25 * (0.92 + rnd() * 0.16);
  const masses = crownMasses(rnd, c, R, H, lite ? 4 : 6, true);
  for (let i = 1; i < masses.length - 1 && i <= (lite ? 3 : 6); i++) {
    const m = masses[i]!;
    const from = trunk[Math.min(trunk.length - 2, Math.floor(trunk.length * (0.55 + (i / masses.length) * 0.35)))]!.clone();
    const pts = curve(from, m.p, V(0, 0.25, 0), 3);
    tube(buf, pts, taper(pts.length, 0.07, 0.025), { sides: 5, pal: BIRCH_BARK, type: 2, rnd, sway: 0.04 });
  }
  leafCrown(buf, rnd, { c, R, H }, masses, { clusters: lite ? 26 : 70, cards: lite ? 2 : 3, size: lite ? 1.0 : 0.78, pal: BIRCH_LEAF, reg: REG.birch, sway: 0.6 });
  return finish(buf);
}

/** Conifer: a tapering plated trunk carrying tiers of drooping needle boughs, longer at the bottom, a spire on top. */
export function pineGeo(seed: number, lite: boolean) {
  const rnd = seeded(seed * 4157 + 5);
  const buf = newBuf();
  const h = (lite ? 6.6 : 7) + rnd() * 1.4;
  const trunk = curve(V(0, 0, 0), V((rnd() - 0.5) * 0.2, h, (rnd() - 0.5) * 0.2), V(0, 0, 0), lite ? 5 : 8);
  tube(buf, trunk, taper(trunk.length, 0.27, 0.04, 0.85), { sides: lite ? 6 : 9, pal: PINE_BARK, type: 3, rnd, flare: 0.6, lobes: 5, groundAO: true });
  roots(buf, rnd, 0.26, lite ? 3 : 4, PINE_BARK, 3, 4);
  const tiers = lite ? 7 : 12;
  const Rb = 2.0 * (0.9 + rnd() * 0.2);
  const turn = rnd() * 6.28;
  const look = (t: number, s: number) => (p: THREE.Vector3, n: THREE.Vector3) => shade(-0.2 + t * 0.7 + s * 0.35 + n.y * 0.3 + (rnd() - 0.5) * 0.1, PINE).multiplyScalar(1.0); // NUM-135: was 1.3 (brightened the needles)
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = h * (0.2 + 0.72 * t);
    const L = Rb * Math.pow(1 - t, 0.9) * (0.85 + rnd() * 0.3) + 0.35;
    const k = Math.max(4, Math.round((lite ? 6 : 8) - t * 3));
    const droop = 0.35 + (1 - t) * 0.3;
    for (let j = 0; j < k; j++) {
      const a = turn + i * 0.9 + (j / k) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
      const out = V(Math.cos(a), 0, Math.sin(a));
      const side = V(-Math.sin(a), 0, Math.cos(a));
      const base = V(trunk[0]!.x * 0, y + (rnd() - 0.5) * 0.25, 0).addScaledVector(out, 0.1);
      const tipP = base.clone().addScaledVector(out, L).add(V(0, -Math.sin(droop) * L, 0));
      const mid = base.clone().addScaledVector(out, L * 0.5).add(V(0, L * 0.06 - Math.sin(droop) * L * 0.2, 0));
      const nrm = (p: THREE.Vector3) => _w.set(p.x * 0.6, 0.9 + (p.y - y) * 0.2, p.z * 0.6).normalize();
      const rolls = lite ? [0] : [0, 0.9 * (rnd() < 0.5 ? 1 : -1)];
      for (const roll of rolls) {
        const ax = side.clone().multiplyScalar(Math.cos(roll)).addScaledVector(UP, Math.sin(roll));
        // a bent strip: two cards, base->mid and mid->tip, sharing the mid edge
        const w = L * (0.75 + rnd() * 0.15);
        strip(buf, [base, mid, tipP], ax, w, REG.needle, look(t, 0), nrm, 0.25 + t * 0.4);
      }
    }
  }
  // spire
  const top = V(0, h * 0.93, 0);
  for (let k = 0; k < 2; k++) {
    const ax = V(Math.cos(k * 1.6 + turn), 0, Math.sin(k * 1.6 + turn));
    strip(buf, [top.clone().setY(h * 0.86), top.clone().setY(h * 0.97), top.clone().setY(h * 1.08)], ax, 0.7, REG.needle, look(1, 0.5), (p) => _w.set(p.x, 1, p.z).normalize(), 0.6);
  }
  return finish(buf);
}

/** A card strip along a polyline (u along it, v across), for boughs. */
function strip(
  buf: Buf,
  pts: THREE.Vector3[],
  ax: THREE.Vector3,
  w: number,
  reg: Region,
  look: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color,
  nrm: (p: THREE.Vector3) => THREE.Vector3,
  sway: number,
) {
  const n = pts.length - 1;
  const vert = (i: number, sv: number) => {
    const s = i / n;
    const ww = w * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, 0.25 + s * 0.85)));
    _p.copy(pts[i]!).addScaledVector(ax, (sv - 0.5) * ww);
    const nn = nrm(_p);
    const col = look(_p, nn).clone();
    col.multiplyScalar(0.75 + 0.35 * s);
    buf.pos.push(_p.x, _p.y, _p.z);
    buf.nrm.push(nn.x, nn.y, nn.z);
    buf.col.push(col.r, col.g, col.b);
    buf.sway.push(sway * (0.3 + s));
    const [u, v] = leafUV(reg, s, sv);
    buf.uv.push(u, v);
    buf.bark.push(0, 0, 0);
  };
  for (let i = 0; i < n; i++) {
    vert(i, 0);
    vert(i + 1, 0);
    vert(i + 1, 1);
    vert(i, 0);
    vert(i + 1, 1);
    vert(i, 1);
  }
}

/** Shrub: a low leafy mound of small-leaf clusters with a few twigs at the base. */
export function shrubGeo(seed: number, lite: boolean) {
  const rnd = seeded(seed * 3301 + 29);
  const buf = newBuf();
  const c = V(0, 0.5, 0);
  const R = 1.0, H = 0.62;
  const masses: Mass[] = [{ p: V(0, 0.42, 0), r: 0.7, ry: 0.42 }];
  const n = lite ? 4 : 6;
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.7;
    const d = 0.45 + rnd() * 0.25;
    const r = 0.32 + rnd() * 0.16;
    masses.push({ p: V(Math.cos(a) * d, 0.32 + rnd() * 0.3, Math.sin(a) * d * 0.85), r, ry: r * 0.75 });
  }
  for (let i = 0; i < (lite ? 2 : 4); i++) {
    const a = rnd() * Math.PI * 2;
    const pts = curve(V(Math.cos(a) * 0.08, -0.05, Math.sin(a) * 0.08), V(Math.cos(a) * 0.5, 0.42, Math.sin(a) * 0.5), V(0, 0.1, 0), 3);
    tube(buf, pts, taper(pts.length, 0.045, 0.015), { sides: 4, pal: BARK, type: 1, rnd });
  }
  leafCrown(buf, rnd, { c, R, H }, masses, { clusters: lite ? 16 : 40, cards: 2, size: lite ? 0.75 : 0.58, pal: LEAF, reg: REG.small, sway: 0.2, flatBottom: 0.3 });
  const g = finish(buf);
  g.scale(BUSH_SCALE, BUSH_SCALE * 0.92, BUSH_SCALE);
  return g;
}
/** Run 158 b32: shrubs stand ~1.45x bigger everywhere. */
const BUSH_SCALE = 1.45;
