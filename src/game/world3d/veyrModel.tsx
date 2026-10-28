/**
 * Payton's villain (internal id only; never shown to players). Run 160 rebuild (brief 19): sculpted, not stacked boxes.
 * Built from Payton's poster as a flat front guide, then every part is a lofted, tapered surface (veyrGeo.loft):
 * a V-taper torso in a tight red shirt with sculpted pecs, a six-pack and raised seams down the middle; heavy deltoids,
 * biceps and forearms; big curled red fists in chunky faceted black bracers ringed with silver spikes; tall black boots
 * of overlapping plates with a domed knee guard and silver spike, a square toe and a block heel; a black cloak draped over
 * the shoulders with a crimson lining and a jagged hem; a long, spiky white mane of angular blades.
 * Signature move (pose "cast"): hands together, then parting as a crackling power ball grows between them.
 * Original art, bloodless. mountVeyrSheet() / mountVeyrInWorld() are dev-only helpers for review sheets.
 */
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gauss2, loft, loftSurface, secAt, secPoint, sheet, smooth01, spikes, tube, vAtY, type Sec } from "./veyrGeo";

/** Animation drive for reels/cutscenes; without it the model holds the static `pose`. */
export type VeyrAnim = { cast: number; walk: number; walkAmt: number; ball: number; throwZ: number; wind: number };
/** Dev reels set window.__reelT to step time frame by frame; otherwise the render clock is used. */
const simT = (clock: { elapsedTime: number }) => (globalThis as { __reelT?: number }).__reelT ?? clock.elapsedTime;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const SKIN = "#bd4130";
const SKIN_D = "#8a2a20";
export const SHIRT = "#b02c24"; // Payton's poster: a tight, bright red shirt
const PANTS = "#2b2338";
const LEATHER = "#151317";
const CRIMSON = "#8c1912";
const BLACK = "#141216";
const SILVER = "#d4d7de";
const HAIR = "#efebe6";
const HAIR_ROOT = "#b4aea9";

function noiseCanvas(seed: number, blots: number, base: string, blot: (v: number) => string, streaks = 0) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = base;
  x.fillRect(0, 0, 128, 128);
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < blots; i++) {
    x.fillStyle = blot(r());
    x.beginPath();
    x.arc(r() * 128, r() * 128, 2 + r() * 9, 0, Math.PI * 2);
    x.fill();
  }
  x.strokeStyle = "rgba(110,40,30,0.16)";
  for (let i = 0; i < streaks; i++) {
    x.lineWidth = 0.6 + r();
    x.beginPath();
    let px = r() * 128, py = r() * 128;
    x.moveTo(px, py);
    for (let k = 0; k < 4; k++) x.lineTo((px += (r() - 0.5) * 24), (py += r() * 18));
    x.stroke();
  }
  return c;
}
/** Fine cloth weave: crossing thread lines over a soft mottle (shirt, trousers, cloak). */
function weaveCanvas() {
  const c = noiseCanvas(9, 60, "#ffffff", (v) => `rgba(${225 + v * 30},${225 + v * 30},${225 + v * 30},0.25)`);
  const x = c.getContext("2d")!;
  x.globalAlpha = 0.1;
  x.strokeStyle = "#000";
  for (let i = 0; i < 128; i += 2) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke();
    x.beginPath(); x.moveTo(0, i + 1); x.lineTo(128, i + 1); x.stroke();
  }
  return c;
}
const tex = (c: HTMLCanvasElement, rep = 1) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

type MatKey = "fist" | "sole" | "lining" | "cloakOutPlain" | "cloth" | "skin" | "head" | "shirt" | "seam" | "pants" | "leather" | "leatherFlat" | "metal" | "hair" | "cloakOut" | "cloakIn" | "dark" | "teeth" | "eye" | "eyeGlow";
let MATS: Record<MatKey, THREE.Material> | null = null;
/** One shared material set (iPad: few materials, every mesh reuses them). */
function mats() {
  if (MATS) return MATS;
  const skinMap = tex(noiseCanvas(5, 260, "#ffffff", (v) => `rgba(${200 + v * 55},${188 + v * 55},${184 + v * 55},0.35)`, 18), 2);
  const weave = tex(weaveCanvas(), 6);
  const S = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  MATS = {
    skin: S({ color: SKIN, map: skinMap, roughness: 0.62, metalness: 0 }),
    // fists: same skin, flat shaded so knuckles and finger planes read crisp
    fist: S({ color: SKIN, map: skinMap, roughness: 0.55, flatShading: true }),
    head: S({ color: "#ffffff", map: skinMap, roughness: 0.66, flatShading: true, vertexColors: true }),
    // tight shirt: vertex colours carry the ab creases, the pec shadow and the V-neck; weave texture on top
    shirt: S({ color: "#ffffff", map: shirtTex(), roughness: 0.78 }),
    seam: S({ color: "#5c120e", roughness: 0.9 }),
    pants: S({ color: PANTS, map: weave, roughness: 0.88 }),
    leather: S({ color: LEATHER, roughness: 0.6, metalness: 0 }),
    leatherFlat: S({ color: LEATHER, roughness: 0.5, metalness: 0.06, flatShading: true }),
    // inside of the long cloak: same black-to-crimson fade as the outside, a touch warmer
    lining: S({ color: "#ffb4a8", map: weave, roughness: 0.75, vertexColors: true, side: THREE.BackSide }),
    cloakOutPlain: S({ color: BLACK, map: weave, roughness: 0.82, side: THREE.FrontSide }),
    cloth: S({ color: BLACK, map: weave, roughness: 0.85, side: THREE.DoubleSide }),
    metal: S({ color: SILVER, roughness: 0.24, metalness: 0.62, flatShading: true, emissive: "#25272e" }),
    hair: S({ color: "#ffffff", roughness: 0.5, flatShading: true, vertexColors: true }),
    cloakOut: S({ color: "#ffffff", map: weave, roughness: 0.82, vertexColors: true, side: THREE.FrontSide }),
    cloakIn: S({ color: CRIMSON, map: weave, roughness: 0.7, side: THREE.BackSide }),
    dark: S({ color: "#1a0404", roughness: 1 }),
    sole: S({ color: "#121014", roughness: 0.9, flatShading: true }),
    teeth: S({ color: "#ece4cc", roughness: 0.4 }),
    eye: new THREE.MeshBasicMaterial({ color: "#ffe23a" }),
    eyeGlow: new THREE.MeshBasicMaterial({ color: "#ffd400", transparent: true, opacity: 0.45, depthWrite: false }),
  };
  return MATS;
}

// ---------------------------------------------------------------- torso: V-taper, pecs, six-pack, seams
const TORSO: Sec[] = [
  { y: 2.93, w: 0.16, d: 0.13 },
  { y: 2.86, w: 0.38, d: 0.19, db: 0.21 },
  { y: 2.72, w: 0.58, d: 0.26, db: 0.26 },
  { y: 2.55, w: 0.65, d: 0.33, db: 0.27, n: 2.2 },
  { y: 2.36, w: 0.63, d: 0.36, db: 0.28, n: 2.2 },
  { y: 2.16, w: 0.55, d: 0.33, db: 0.27, n: 2.1 },
  { y: 1.96, w: 0.47, d: 0.3, db: 0.26 },
  { y: 1.76, w: 0.42, d: 0.29, db: 0.25 },
  { y: 1.56, w: 0.42, d: 0.28, db: 0.26 },
  { y: 1.42, w: 0.43, d: 0.28, db: 0.27 },
];
const PEC_Y = 2.37;
const abCells = (x: number, y: number) => {
  const win = (1 - smooth01(0.17, 0.25, Math.abs(x))) * smooth01(1.6, 1.7, y) * (1 - smooth01(2.12, 2.2, y));
  const cell = Math.sqrt(Math.abs(Math.sin((Math.PI * x) / 0.2)) * Math.abs(Math.sin((Math.PI * (y - 1.66)) / 0.16)));
  return { win, cell };
};
function torsoDisp(p: THREE.Vector3, a: number) {
  const f = Math.max(0, Math.sin(a));
  if (f <= 0) {
    // back: shoulder blades and a spine groove
    const b = -Math.sin(a);
    return b * (0.03 * (gauss2(p.x, p.y, 0.26, 2.42, 0.16, 0.2) + gauss2(p.x, p.y, -0.26, 2.42, 0.16, 0.2)) - 0.02 * Math.exp(-((p.x / 0.04) ** 2)));
  }
  let d = 0;
  for (const s of [-1, 1]) d += 0.11 * gauss2(p.x, p.y, s * 0.25, PEC_Y, 0.22, p.y < PEC_Y ? 0.085 : 0.2);
  d -= 0.03 * Math.exp(-((p.x / 0.035) ** 2)) * smooth01(1.62, 1.75, p.y) * (1 - smooth01(2.5, 2.62, p.y)); // sternum / linea alba
  const { win, cell } = abCells(p.x, p.y);
  d += 0.042 * win * cell;
  // obliques: a soft ridge above the belt on each flank
  for (const s of [-1, 1]) d += 0.02 * gauss2(p.x, p.y, s * 0.33, 1.72, 0.07, 0.12);
  return d * f ** 0.6;
}
const C = (h: string) => new THREE.Color(h);
const torsoColor = (() => {
  const shirt = C(SHIRT), deep = C("#5a110d"), hi = C("#d2463a"), skin = C(SKIN), trim = C("#3a0a08"), out = new THREE.Color();
  return (p: THREE.Vector3, a: number) => {
    const f = Math.max(0, Math.sin(a));
    out.copy(shirt);
    if (f <= 0) return out.lerp(deep, 0.15);
    // V-neck: skin inside the notch, a dark hem along its edge
    const vEdge = (p.y - 2.44) * 0.62 + 0.012;
    if (p.y > 2.44 && Math.abs(p.x) < vEdge - 0.012 && f > 0.5) return out.copy(skin).lerp(deep, 0.25 * (1 - smooth01(2.44, 2.7, p.y)));
    if (p.y > 2.42 && Math.abs(Math.abs(p.x) - vEdge) < 0.025 && f > 0.5) return out.copy(trim);
    const { win, cell } = abCells(p.x, p.y);
    out.lerp(deep, Math.min(0.75, win * (1 - cell) ** 1.6 * 0.95 * f));
    for (const s of [-1, 1]) {
      const pec = gauss2(p.x, p.y, s * 0.25, PEC_Y + 0.05, 0.18, 0.1);
      out.lerp(hi, 0.35 * pec * f);
      // the hard shadow line under each pec
      const ly = PEC_Y - 0.13 + 0.12 * Math.abs(p.x - s * 0.06) ** 2;
      out.lerp(deep, 0.75 * Math.exp(-(((p.y - ly) / 0.03) ** 2)) * Math.exp(-(((p.x - s * 0.25) / 0.24) ** 4)) * f);
    }
    out.lerp(deep, 0.5 * Math.exp(-((p.x / 0.03) ** 2)) * smooth01(1.62, 1.75, p.y) * (1 - smooth01(2.48, 2.55, p.y)) * f);
    return out;
  };
})();

function flipIndex(g: THREE.BufferGeometry) {
  const ix = g.index!.array as Uint32Array | Uint16Array;
  for (let k = 0; k < ix.length; k += 3) {
    const t = ix[k + 1]!;
    ix[k + 1] = ix[k + 2]!;
    ix[k + 2] = t;
  }
  return g;
}
/** A point on the sculpted shirt front at height y, xFrac of the half width out from the centre (negative = left). */
function torsoAt(xFrac: number, y: number) {
  const v = vAtY(TORSO, y);
  const s = secAt(TORSO, v * (TORSO.length - 1));
  let lo = 0, hi = Math.PI / 2;
  const target = Math.abs(xFrac) * s.w;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (secPoint(s, m).x > target) lo = m;
    else hi = m;
  }
  const a = (lo + hi) / 2;
  return loftSurface(TORSO, v, xFrac < 0 ? Math.PI - a : a, torsoDisp);
}
/** Paint the shirt in the torso's own UV space: every texel is coloured from its point on the sculpted surface,
 * so the V-neck, ab creases and the pec shadow are crisp (not limited by vertex density). Fine weave on top. */
function shirtTex() {
  const W = 1024, H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const img = x.createImageData(W, H);
  let sd = 3;
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let j = 0; j < H; j++) {
    const v = 1 - (j + 0.5) / H; // canvas rows run top-down; uv v=0 is the bottom (flipY)
    const sec = secAt(TORSO, v * (TORSO.length - 1));
    for (let i = 0; i < W; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / W) * Math.PI * 2;
      const p = secPoint(sec, a);
      const col = torsoColor(p, a);
      const weave = 0.93 + 0.07 * ((i + j) % 2) - rnd() * 0.04;
      const k = (j * W + i) * 4;
      img.data[k] = Math.min(255, col.r ** (1 / 2.2) * 255 * weave);
      img.data[k + 1] = Math.min(255, col.g ** (1 / 2.2) * 255 * weave);
      img.data[k + 2] = Math.min(255, col.b ** (1 / 2.2) * 255 * weave);
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function seamLine(xFrac: number, y0: number, y1: number) {
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 14; k++) {
    const y = lerp(y0, y1, k / 14);
    const v = vAtY(TORSO, y);
    // find the front angle whose x is xFrac of the half width (seams follow the V taper)
    const s = secAt(TORSO, v * (TORSO.length - 1));
    let lo = 0, hi = Math.PI / 2;
    const target = xFrac * s.w;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (secPoint(s, m).x > target) lo = m;
      else hi = m;
    }
    const { p, n } = loftSurface(TORSO, v, (lo + hi) / 2, torsoDisp);
    pts.push(p.addScaledVector(n, 0.006));
  }
  return pts;
}

// ---------------------------------------------------------------- arms
const UPPER: Sec[] = [
  { y: 0.19, w: 0.08, d: 0.08, x: -0.03 },
  { y: 0.12, w: 0.2, d: 0.19, x: -0.01 },
  { y: 0.0, w: 0.26, d: 0.24, x: 0.02 },
  { y: -0.17, w: 0.23, d: 0.22, x: 0.01 },
  { y: -0.36, w: 0.2, d: 0.23, db: 0.2, z: 0.02 },
  { y: -0.54, w: 0.18, d: 0.19 },
  { y: -0.68, w: 0.155, d: 0.155 },
  { y: -0.8, w: 0.14, d: 0.14 },
  { y: -0.84, w: 0.08, d: 0.08 },
];
const upperDisp = (side: number) => (p: THREE.Vector3, a: number) => {
  const ang = (t: number) => Math.exp(-((Math.atan2(Math.sin(a - t), Math.cos(a - t)) / 0.75) ** 2));
  const lat = side > 0 ? 0 : Math.PI;
  return (
    0.05 * ang(Math.PI / 2) * Math.exp(-(((p.y + 0.38) / 0.14) ** 2)) + // biceps
    0.04 * ang(-Math.PI / 2) * Math.exp(-(((p.y + 0.3) / 0.16) ** 2)) - // triceps
    0.025 * ang(lat) * Math.exp(-(((p.y + 0.2) / 0.04) ** 2)) + // deltoid insertion groove
    0.02 * ang(lat) * Math.exp(-(((p.y - 0.02) / 0.1) ** 2)) // deltoid cap
  );
};
const FORE: Sec[] = [
  { y: 0.08, w: 0.13, d: 0.13 },
  { y: 0.0, w: 0.16, d: 0.155 },
  { y: -0.1, w: 0.19, d: 0.17 },
  { y: -0.24, w: 0.17, d: 0.15 },
  { y: -0.4, w: 0.14, d: 0.12 },
  { y: -0.56, w: 0.115, d: 0.1 },
  { y: -0.62, w: 0.1, d: 0.09 },
];
const BRACER: Sec[] = [
  { y: -0.19, w: 0.2, d: 0.185, n: 2.6 },
  { y: -0.215, w: 0.205, d: 0.19, n: 2.6 },
  { y: -0.235, w: 0.188, d: 0.172, n: 2.6 },
  { y: -0.42, w: 0.175, d: 0.158, n: 2.6 },
  { y: -0.57, w: 0.195, d: 0.175, n: 2.6 },
  { y: -0.62, w: 0.2, d: 0.18, n: 2.6 },
  { y: -0.64, w: 0.16, d: 0.14, n: 2.6 },
];
const strap = (y: number, w: number) => [
  { y: y + 0.032, w: w - 0.004, d: (w - 0.004) * 0.9, n: 2.6 },
  { y: y + 0.024, w: w + 0.014, d: (w + 0.014) * 0.9, n: 2.6 },
  { y: y - 0.024, w: w + 0.014, d: (w + 0.014) * 0.9, n: 2.6 },
  { y: y - 0.032, w: w - 0.004, d: (w - 0.004) * 0.9, n: 2.6 },
];

function buildArm(side: 1 | -1) {
  const m = -side; // medial direction (toward the body)
  const upper = loft(UPPER, { radial: 20, sub: 4, disp: upperDisp(side) });
  const fore = loft(FORE, { radial: 18, sub: 3, disp: (p, a) => 0.025 * Math.exp(-(((p.y + 0.1) / 0.12) ** 2)) * Math.max(0, Math.cos(a - (side > 0 ? 0.6 : Math.PI - 0.6))) });
  const bracer = loft(BRACER, { radial: 10, sub: 2, flat: true });
  const s1 = strap(-0.32, 0.17), s2 = strap(-0.5, 0.178);
  const straps = [loft(s1, { radial: 10, sub: 1, flat: true, caps: false }), loft(s2, { radial: 10, sub: 1, flat: true, caps: false })];
  const sp: { p: THREE.Vector3; n: THREE.Vector3; len: number; r: number }[] = [];
  for (const [secs, off] of [[s1, 0], [s2, Math.PI / 8]] as const)
    for (let i = 0; i < 8; i++) {
      const { p, n } = loftSurface(secs, 0.5, off + (i / 8) * Math.PI * 2);
      sp.push({ p, n, len: 0.15, r: 0.04 });
    }
  // fist: the back of the hand faces out, four curled fingers wrap to the palm, the thumb locks across the front
  const hand = loft(
    [
      { y: -0.57, w: 0.08, d: 0.1, n: 2.6 },
      { y: -0.63, w: 0.1, d: 0.13, n: 3.6 },
      { y: -0.75, w: 0.105, d: 0.145, n: 4 },
      { y: -0.82, w: 0.1, d: 0.142, n: 4 },
      { y: -0.875, w: 0.098, d: 0.138, n: 4, x: m * 0.015 },
      { y: -0.9, w: 0.06, d: 0.1, n: 3, x: m * 0.02 },
    ],
    { radial: 16, sub: 2, flat: true },
  );
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const fingers = [0.1, 0.035, -0.03, -0.092].map((z, i) => {
    const r = i === 3 ? 0.05 : i === 0 ? 0.064 : 0.06;
    const k = i === 3 ? 0.88 : 1;
    // squared (6-sided) finger sections, flat shaded: crisp planes on each curled segment
    return tube([V(side * 0.05, -0.79, z), V(side * 0.04, -0.875 * k - 0.1 * (1 - k), z), V(m * 0.035, -0.905 * k - 0.1 * (1 - k), z), V(m * 0.1, -0.85, z), V(m * 0.105, -0.77, z * 0.95)], (u) => r * (1 - 0.1 * u), 8, 6).toNonIndexed();
  });
  // knuckles: a hard faceted ridge where each finger folds (the front of the punch)
  const knuckles = mergeGeometries(
    [0.1, 0.035, -0.03, -0.092].map((z, i) => {
      const g = new THREE.IcosahedronGeometry(i === 3 ? 0.05 : 0.06, 0).toNonIndexed();
      g.scale(1, 0.85, 0.9);
      g.translate(side * 0.045, -0.875 * (i === 3 ? 0.88 : 1) - (i === 3 ? 0.012 : 0), z);
      return g;
    }),
  )!;
  // thumb: from the base of the palm, wrapped across the front of the curled index and middle fingers
  const thumb = tube([V(m * 0.06, -0.63, 0.08), V(m * 0.12, -0.71, 0.12), V(m * 0.11, -0.8, 0.155), V(m * 0.03, -0.845, 0.165), V(side * 0.035, -0.85, 0.15)], (u) => 0.058 * (1 - 0.2 * u), 10, 6).toNonIndexed();
  for (const g of [...fingers, thumb, knuckles]) g.computeVertexNormals();
  return { upper, fore, bracer, straps, spikes: spikes(sp, 4), hand, fingers, thumb, knuckles };
}

// ---------------------------------------------------------------- legs, boots
const PELVIS: Sec[] = [
  { y: 1.62, w: 0.43, d: 0.29, db: 0.28 },
  { y: 1.45, w: 0.45, d: 0.3, db: 0.32 },
  { y: 1.3, w: 0.42, d: 0.27, db: 0.31 },
  { y: 1.18, w: 0.3, d: 0.2, db: 0.22 },
  { y: 1.1, w: 0.1, d: 0.08 },
];
const THIGH: Sec[] = [
  { y: 0.12, w: 0.19, d: 0.19 },
  { y: 0.0, w: 0.235, d: 0.24, db: 0.24 },
  { y: -0.22, w: 0.225, d: 0.25, db: 0.22, z: 0.01 },
  { y: -0.48, w: 0.185, d: 0.2 },
  { y: -0.7, w: 0.155, d: 0.165 },
  { y: -0.84, w: 0.145, d: 0.15 },
  { y: -0.88, w: 0.08, d: 0.08 },
];
/** Leg lengths (Run 160: longer legs, as in the poster). Hip pivot height = thigh + shin + foot. */
const THIGH_K = 1.32;
const SHIN_K = 1.36;
const KNEE_Y = -0.74 * THIGH_K;
const ANKLE_Y = -0.62 * SHIN_K;
const HIP_Y = -KNEE_Y - ANKLE_Y + 0.215;
/** Everything above the hips rides up with the longer legs (torso, arms, head, cloak, power ball). */
const UP = HIP_Y - 1.55;
/** Boot shaft: overlapping plates, each flaring to a lip at its lower edge (shingled, top to bottom). */
const PLATES: [number, number, number][] = [
  [-0.07, -0.26, 0.215],
  [-0.22, -0.41, 0.2],
  [-0.37, -0.54, 0.19],
  [-0.5, -0.66, 0.198],
];
const plateSecs = (y0: number, y1: number, w: number): Sec[] =>
  [
    [y0, w],
    [y0 - 0.015, w + 0.008],
    [y1 + 0.03, w + 0.02],
    [y1 + 0.006, w + 0.03],
    [y1 - 0.008, w - 0.012],
  ].map(([y, ww]) => ({ y: y!, w: ww!, d: ww! * 0.98, db: ww! * 0.92, z: 0.005, n: 3 }));

function buildLeg() {
  const thigh = loft(THIGH, { radial: 18, sub: 3 });
  thigh.scale(1, THIGH_K, 1);
  const core = loft([{ y: 0.02, w: 0.17, d: 0.17 }, { y: -0.4, w: 0.16, d: 0.16 }, { y: -0.68, w: 0.15, d: 0.15 }], { radial: 12, sub: 2 });
  core.scale(1, SHIN_K, 1);
  const plates = PLATES.map(([a, b, w]) => {
    const g = loft(plateSecs(a, b, w), { radial: 12, sub: 1, flat: true, caps: false });
    g.scale(1, SHIN_K, 1);
    // each plate edge dips toward the front (chevron shingles, as in the poster)
    const q = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - 0.05 * Math.max(-0.5, q.getZ(i) / 0.2));
    g.computeVertexNormals();
    return g;
  });
  // knee guard: a faceted dome with a top wing plate and a pyramid spike
  // a faceted cup over the knee: flattened, wider than tall, open-backed
  const knee = new THREE.IcosahedronGeometry(0.2, 1);
  knee.scale(1.15, 1.05, 0.52);
  const kneeSpike = spikes([{ p: new THREE.Vector3(0, 0.0, 0.14), n: new THREE.Vector3(0, 0.1, 1), len: 0.24, r: 0.1 }], 4);
  // foot, lofted heel to toe (built along y, turned to run along z): high instep down to a chunky square toe box
  const footSecs: Sec[] = [
    [-0.18, 0.12, 0.0, -0.15],
    [-0.13, 0.15, 0.08, -0.15],
    [0.02, 0.155, 0.04, -0.15],
    [0.18, 0.16, -0.03, -0.15],
    [0.32, 0.165, -0.055, -0.15],
    [0.39, 0.15, -0.07, -0.148],
    [0.41, 0.09, -0.095, -0.145],
  ].map(([z, w, top, bot]) => ({ y: z!, w: w!, d: (top! - bot!) / 2, x: 0, z: -(top! + bot!) / 2, n: 5 }));
  const foot = loft(footSecs, { radial: 20, sub: 3 });
  foot.rotateX(Math.PI / 2);
  // a toe cap plate over the box, then the welt sole and a separate square block heel
  const toeCap = loft(
    [
      [0.14, 0.15, -0.025, -0.06],
      [0.18, 0.172, -0.02, -0.08],
      [0.36, 0.177, -0.045, -0.1],
      [0.42, 0.16, -0.065, -0.1],
      [0.43, 0.1, -0.08, -0.1],
    ].map(([z, w, top, bot]) => ({ y: z!, w: w!, d: (top! - bot!) / 2, z: -(top! + bot!) / 2, n: 5 })),
    { radial: 16, sub: 2, flat: true },
  );
  toeCap.rotateX(Math.PI / 2);
  const slab = (w: number, len: number, h: number, r: number) => {
    const s = new THREE.Shape();
    const hw = w / 2, hl = len / 2;
    s.moveTo(-hw + r, -hl);
    s.lineTo(hw - r, -hl);
    s.quadraticCurveTo(hw, -hl, hw, -hl + r);
    s.lineTo(hw, hl - r);
    s.quadraticCurveTo(hw, hl, hw - r, hl);
    s.lineTo(-hw + r, hl);
    s.quadraticCurveTo(-hw, hl, -hw, hl - r);
    s.lineTo(-hw, -hl + r);
    s.quadraticCurveTo(-hw, -hl, -hw + r, -hl);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 3 });
    g.rotateX(Math.PI / 2);
    return g;
  };
  const sole = slab(0.34, 0.6, 0.05, 0.05);
  sole.translate(0, -0.15, 0.115);
  const heel = slab(0.3, 0.2, 0.052, 0.03);
  heel.translate(0, -0.155, -0.1);
  return { thigh, core, plates, knee, kneeSpike, foot, toeCap, sole, heel };
}

// ---------------------------------------------------------------- belt
const BELT: Sec[] = [
  { y: 1.61, w: 0.452, d: 0.3, db: 0.29, n: 2.1 },
  { y: 1.6, w: 0.468, d: 0.315, db: 0.305, n: 2.1 },
  { y: 1.4, w: 0.47, d: 0.318, db: 0.31, n: 2.1 },
  { y: 1.39, w: 0.455, d: 0.302, db: 0.295, n: 2.1 },
];
function buildBelt() {
  const band = loft(BELT, { radial: 32, sub: 1, caps: false });
  const studs: { p: THREE.Vector3; n: THREE.Vector3; len: number; r: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const a = Math.PI / 2 + ((i + 0.5) / 16) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3) continue; // buckle
    const { p, n } = loftSurface(BELT, 0.5, a);
    studs.push({ p, n, len: 0.1, r: 0.075 });
  }
  const buckle = new THREE.ExtrudeGeometry(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.11, -0.09); s.lineTo(0.11, -0.09); s.lineTo(0.13, 0); s.lineTo(0.11, 0.09); s.lineTo(-0.11, 0.09); s.lineTo(-0.13, 0); s.lineTo(-0.11, -0.09);
      const h = new THREE.Path();
      h.moveTo(-0.07, -0.05); h.lineTo(0.07, -0.05); h.lineTo(0.07, 0.05); h.lineTo(-0.07, 0.05); h.lineTo(-0.07, -0.05);
      s.holes.push(h);
      return s;
    })(),
    { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 },
  );
  buckle.translate(0, 1.5, 0.31);
  return { band, studs: spikes(studs, 4), buckle };
}

// ---------------------------------------------------------------- cloak, mantle, collar
const CLOAK_H = 2.5;
function makeCloak(seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cols = 60, rows = 18;
  const L: number[] = [];
  for (let c = 0; c <= cols; c++) L.push(c % 2 === 0 ? 1.15 + rnd() * 0.45 : 0.35 + rnd() * 0.25);
  const a0 = 1.8, a1 = Math.PI * 2 - 1.8;
  const black = C(BLACK), red = C("#a01e16"), out = new THREE.Color();
  const yOf = (v: number, c: number) => (v <= 0.72 ? v : 0.72 + (v - 0.72) * L[c]!) * CLOAK_H;
  return sheet(
    cols,
    rows,
    (u, v, c) => {
      const a = a0 + (a1 - a0) * u;
      const y = yOf(v, c);
      const fold = 1 + 0.08 * Math.sin(a * 9 + 1.3) * smooth01(0.05, 0.6, v);
      const rx = (0.8 + 1.05 * v ** 0.9) * fold;
      const rz = (0.36 + 0.62 * v ** 0.9) * fold;
      if (v > 0.55 && v < 0.7 && (c === 13 || c === 41)) return null; // two slashes
      return [Math.sin(a) * rx, -y, Math.cos(a) * rz - 0.04];
    },
    (u, v, c) => {
      const y = yOf(v, c) / CLOAK_H;
      const edge = Math.min(c, cols - c) <= 1 ? 0.35 : 0;
      return out.copy(black).lerp(red, Math.min(1, smooth01(0.7, 1.1, y) * 0.95 + edge * y));
    },
  );
}
function buildDrape() {
  // shoulder mantle: drapes from the neck over the shoulders, open at the front
  const mant = (o: number) =>
    sheet(30, 8, (u, v) => {
      const a = 0.78 + (Math.PI * 2 - 1.56) * u;
      const rx = 0.36 + 0.66 * Math.sin((v * Math.PI) / 2) + o;
      const rz = 0.27 + 0.3 * Math.sin((v * Math.PI) / 2) + o;
      const y = 2.94 - 0.4 * v ** 1.5 + o;
      return [Math.sin(a) * rx, y, Math.cos(a) * rz - 0.03];
    });
  // tall standing collar behind the neck, flaring out at the top
  const collar = sheet(16, 4, (u, v) => {
    const a = Math.PI * 0.6 + Math.PI * 0.8 * u;
    const r = 0.34 + 0.1 * v * v;
    return [Math.sin(a) * r * 1.15, 2.9 + v * 0.36, Math.cos(a) * r - 0.06];
  });
  // lapels: the cloak's front edges lie flat down the chest, converging toward the belt
  const lapel = sheet(3, 12, (u, v) => {
    const y = lerp(2.74, 1.86, v);
    const xf = lerp(lerp(0.62, 0.94, u), lerp(0.48, 0.66, u), v ** 0.8);
    const { p, n } = torsoAt(xf, y);
    return [p.x + n.x * 0.025, p.y, p.z + n.z * 0.025];
  });
  const lapels = lapel.clone();
  lapels.scale(-1, 1, 1);
  const both = mergeGeometries([lapel, lapels.index ? flipIndex(lapels) : lapels])!;
  both.computeVertexNormals();
  return { mantle: mant(0), collar, lapels: both };
}

// ---------------------------------------------------------------- neck + hair
const NECK = loftLazy(() => loft([{ y: 3.1, w: 0.14, d: 0.14 }, { y: 2.96, w: 0.16, d: 0.155 }, { y: 2.84, w: 0.22, d: 0.17 }, { y: 2.74, w: 0.3, d: 0.2 }], { radial: 16, sub: 3 }));
function loftLazy<T>(f: () => T) {
  let v: T | null = null;
  return () => (v ??= f());
}

/** Mane: angular blades rooted on the scalp. a = angle around the head (0 = face), out = flare away from the head. */
type Clump = { a: number; r: number; y: number; len: number; w: number; out: number; curl: number; twist: number; ra?: number };
const HAIR_CLUMPS: Clump[] = (() => {
  const out: Clump[] = [];
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // long back + side layer: broad blades that hang past the shoulders and flick outward at the tips
  for (let i = 0; i < 15; i++) {
    const a = 1.2 + (i / 14) * (Math.PI * 2 - 2.4);
    const side = Math.abs(Math.sin(a));
    out.push({ a, r: 0.2, y: 0.12, len: 1.05 + rnd() * 0.35 + side * 0.2, w: 0.19 + rnd() * 0.07, out: 0.12 + side * 0.22 + rnd() * 0.08, curl: 0.2 + rnd() * 0.25, twist: (rnd() - 0.5) * 0.5 });
  }
  // upper layer: shorter, spikier, flared further out (the jagged outline)
  for (let i = 0; i < 12; i++) {
    const a = 1.3 + (i / 11) * (Math.PI * 2 - 2.6);
    const side = Math.abs(Math.sin(a));
    out.push({ a, r: 0.18, y: 0.22, len: 0.7 + rnd() * 0.4, w: 0.17 + rnd() * 0.05, out: 0.16 + side * 0.22 + rnd() * 0.1, curl: 0.4, twist: (rnd() - 0.5) * 0.5 });
  }
  // close curtain over the ears and nape, so the mane reads as one mass from the front
  for (let i = 0; i < 10; i++) {
    const a = 1.25 + (i / 9) * (Math.PI * 2 - 2.5);
    out.push({ a, r: 0.21, y: 0.06, len: 0.9 + rnd() * 0.3, w: 0.2 + rnd() * 0.05, out: 0.06 + rnd() * 0.06, curl: 0.3, twist: (rnd() - 0.5) * 0.3 });
  }
  // crown spikes sweeping back off the top (rooted near the parting, pointing backward)
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i / 5 - 0.5) * 1.1;
    out.push({ a, ra: (i / 5 - 0.5) * 0.9, r: 0.12, y: 0.3, len: 0.55 + rnd() * 0.25, w: 0.17, out: 0.85 + rnd() * 0.15, curl: 0.3, twist: 0 });
  }
  // locks framing the face: they leave the temples, then fall in front of the shoulders onto the chest
  for (const a of [1.25, -1.25, 1.45, -1.45]) out.push({ a, r: 0.22, y: 0.2, len: Math.abs(a) < 1.25 ? 1.1 : 0.95, w: 0.13, out: 0.3, curl: 0.1, twist: 0 });
  return out;
})();
/** One lock = a bundle of three ridged strands (a fat centre spike and two thinner, shorter ones set behind it),
 * so it has real thickness and layering instead of reading as one flat slab. The back faces and roots are shaded
 * darker (cheap occlusion) so the strands separate. */
function hairBlade(c: Clump) {
  const root = C(HAIR_ROOT), tip = C(HAIR), shade = C("#8f8a88"), o = new THREE.Color();
  const strand = (w: number, len: number, dx: number, dz: number, bend: number) => {
    const secs: Sec[] = [];
    for (let k = 0; k <= 6; k++) {
      const v = k / 6;
      secs.push({ y: -len * v, w: Math.max(0.003, w * (1 - v) ** 0.85 * (1 + 0.3 * Math.sin(v * Math.PI)) * (0.55 + 0.45 * smooth01(0, 0.15, v))), d: Math.max(0.003, w * 0.7 * (1 - v) ** 0.8), x: dx * (1 + v * 0.8), z: dz + c.curl * len * v * v + bend * v, n: 1.25 });
    }
    return loft(secs, {
      radial: 6,
      sub: 2,
      flat: true,
      color: (p, a, v) => o.copy(root).lerp(tip, smooth01(0, 0.45, v)).lerp(shade, 0.45 * Math.max(0, -Math.sin(a)) + 0.25 * (1 - smooth01(0, 0.2, v))),
    });
  };
  const w = c.w;
  return mergeGeometries([strand(w * 0.62, c.len, 0, 0.012, 0), strand(w * 0.42, c.len * 0.82, -w * 0.5, -w * 0.25, -0.02), strand(w * 0.4, c.len * 0.9, w * 0.48, -w * 0.3, 0.02)])!;
}

// ---------------------------------------------------------------- shared geometry cache
type Parts = ReturnType<typeof buildParts>;
let PARTS: Parts | null = null;
function buildParts() {
  const torso = loft(TORSO, { radial: 44, sub: 6, disp: torsoDisp });
  const seams = mergeTubes([seamLine(0, 2.5, 1.62), seamLine(0.6, 2.18, 1.62), seamLine(-0.6, 2.18, 1.62)]);
  const pelvis = loft(PELVIS, { radial: 28, sub: 3 });
  const crown = new THREE.SphereGeometry(0.255, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6);
  crown.rotateX(-0.42); // front edge up at the hairline, back dropping over the nape
  const hc = C(HAIR), hcol: number[] = [];
  for (let i = 0; i < crown.attributes.position!.count; i++) hcol.push(hc.r, hc.g, hc.b);
  crown.setAttribute("color", new THREE.Float32BufferAttribute(hcol, 3));
  return {
    torso,
    seams,
    pelvis,
    arms: { 1: buildArm(1), [-1]: buildArm(-1) } as Record<number, ReturnType<typeof buildArm>>,
    leg: buildLeg(),
    belt: buildBelt(),
    drape: buildDrape(),
    blades: HAIR_CLUMPS.map(hairBlade),
    crown,
  };
}
function mergeTubes(lines: THREE.Vector3[][]) {
  const gs = lines.map((l) => tube(l, 0.011, 30, 5).toNonIndexed());
  const pos: number[] = [];
  for (const g of gs) pos.push(...(g.attributes.position!.array as Float32Array));
  const m = new THREE.BufferGeometry();
  m.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  m.computeVertexNormals();
  return m;
}
const parts = () => (PARTS ??= buildParts());

/** The mouth line: a hard scowl (left corner pulled down) that lifts into a sneer on the right. */
const mouthY = (x: number) => -0.5 - 1.3 * x * x + (x > 0 ? 2.3 * x * x : 0);
/** The snarl: a band along the mouth line, wide and open at the bared teeth. */
function mouthBand(x: number, y: number) {
  return Math.exp(-(((y - mouthY(x)) / 0.05) ** 2)) * Math.exp(-((x / 0.34) ** 4));
}
const g3 = (x: number, y: number, z: number, cx: number, cy: number, cz: number, sx: number, sy = sx, sz = sx) =>
  Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2 + ((z - cz) / sz) ** 2));

/** Head shape as a radius multiplier for a unit direction (x right, y up, z forward). One sculpted surface. */
function headR(x: number, y: number, z: number) {
  let r = 1;
  const front = Math.max(0, z);
  for (const s of [-1, 1]) {
    r += 0.13 * g3(x, y, z, s * 0.62, -0.02, 0.68, 0.22); // sharp cheekbones
    r -= 0.16 * g3(x, y, z, s * 0.34, 0.14, 0.9, 0.14, 0.11, 0.2); // deep eye sockets
    r -= 0.11 * g3(x, y, z, s * 0.5, -0.42, 0.66, 0.2, 0.18, 0.25); // gaunt hollow cheeks
    r -= 0.05 * g3(x, y, z, s * 0.9, 0.35, 0.1, 0.25); // sunken temples
  }
  // heavy brow ridge angled hard down into a V over the nose (angry), overhanging the sockets
  const by = 0.2 + 0.42 * Math.min(0.6, Math.abs(x));
  r += 0.22 * Math.exp(-(((y - by) / 0.075) ** 2)) * Math.exp(-((x / 0.58) ** 4)) * front * front;
  // snarl: an open mouth slot whose corners turn down
  r -= 0.07 * mouthBand(x, y) * front;
  // long hooked nose: a ridge from the brow down, the tip hanging forward and down
  r += 0.22 * g3(x, y, z, 0, 0.06, 1, 0.07, 0.2, 0.3) + 0.3 * g3(x, y, z, 0, -0.2, 1, 0.075, 0.07, 0.3); // sharp hooked nose
  r += 0.07 * g3(x, y, z, 0, -0.95, 0.35, 0.22); // pointed chin
  return r;
}

/** Wrinkles, sockets and the mouth are shading on the same surface (vertex colours), not separate bars. */
function headShade(x: number, y: number, z: number) {
  let d = 0;
  for (const s of [-1, 1]) {
    d += 0.55 * g3(x, y, z, s * 0.34, 0.12, 0.9, 0.13, 0.1, 0.2);
    d += 0.3 * g3(x, y, z, s * 0.5, -0.42, 0.66, 0.18);
    d += 0.35 * g3(x, y, z, s * 0.62, 0.1, 0.62, 0.12) * (0.5 + 0.5 * Math.sin(y * 70)); // crow's feet
    d += 0.3 * g3(x, y, z, s * 0.26, -0.38, 0.86, 0.06, 0.25, 0.2); // nose-to-mouth folds
  }
  if (z > 0.3 && y > 0.4 && y < 0.78) d += 0.32 * Math.max(0, Math.sin(y * 48)) * Math.max(0, 1 - Math.abs(x) * 1.6); // forehead lines
  d += 0.95 * mouthBand(x, y) * Math.max(0, z); // mouth
  const by = 0.2 + 0.42 * Math.min(0.6, Math.abs(x));
  if (z > 0.4) d += 0.5 * Math.exp(-(((y - by + 0.09) / 0.04) ** 2)) * Math.exp(-((x / 0.55) ** 4)); // shadow under the brow
  if (z > 0.6) for (const s of [-1, 1]) d += 0.5 * g3(x, y, z, s * 0.05, 0.3, 0.98, 0.02, 0.09, 0.3); // scowl creases
  return Math.min(0.85, d);
}

function makeHead() {
  const g = new THREE.IcosahedronGeometry(1, 5);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col: number[] = [];
  const skin = new THREE.Color(SKIN);
  const dark = new THREE.Color("#3a0c08");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    let { x, y, z } = v;
    const r = headR(x, y, z);
    // long narrow skull, jaw tapering to the chin
    let sx = 0.74 * r, sz = 0.88 * r;
    const sy = 1.22 * r;
    if (y < 0) { sx *= 1 - 0.38 * -y; sz *= 1 - 0.12 * -y; }
    p.setXYZ(i, x * sx, y * sy, z * sz);
    c.copy(skin).lerp(dark, headShade(x, y, z));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** Where a point on the face sits, in head units (for eyes and ears). */
function facePoint(x: number, y: number, z: number, inset = 0) {
  const v = new THREE.Vector3(x, y, z).normalize();
  const r = headR(v.x, v.y, v.z) - inset;
  let sx = 0.74 * r, sz = 0.88 * r;
  if (v.y < 0) { sx *= 1 - 0.38 * -v.y; sz *= 1 - 0.12 * -v.y; }
  return [v.x * sx, v.y * 1.22 * r, v.z * sz] as [number, number, number];
}


const BROW_TILT = 0.4;
const EYE_TILT = 0.38;
function Head() {
  const geo = useMemo(() => makeHead(), []);
  const M = mats();
  const extra = useMemo(() => {
    // the snarl: a dark mouth slot along the downturned curve, with gritted fangs top and bottom
    const mouthPts = [-0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33].map((x) => new THREE.Vector3(...facePoint(x, mouthY(x), 0.9, -0.02)));
    const mouth = tube(mouthPts, (u) => 0.07 * (0.45 + 0.55 * Math.sin(u * Math.PI)), 24, 8);
    const fangs: { p: THREE.Vector3; n: THREE.Vector3; len: number; r: number }[] = [];
    // gritted teeth bared across the whole snarl, with long canines
    for (const tx of [-0.24, -0.17, -0.1, -0.035, 0.035, 0.1, 0.17, 0.24]) {
      const my = mouthY(tx);
      const canine = Math.abs(Math.abs(tx) - 0.17) < 0.01;
      for (const up of [1, -1]) {
        const [x, y, z] = facePoint(tx, my + up * 0.055, 0.9, -0.01);
        fangs.push({ p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(0, -up, 0.2), len: canine ? 0.13 : 0.075, r: canine ? 0.036 : 0.03 });
      }
    }
    // angry brows: a tapered wedge slammed down toward the nose
    const bs = new THREE.Shape();
    // inner end (x<0) thick and blunt over the nose, tapering to a sharp outer tip that sweeps up
    bs.moveTo(-0.2, 0.06); bs.quadraticCurveTo(0.02, 0.07, 0.26, 0.05); bs.lineTo(0.2, 0.0); bs.quadraticCurveTo(0, -0.04, -0.2, -0.06); bs.lineTo(-0.2, 0.06);
    const brow = new THREE.ExtrudeGeometry(bs, { depth: 0.12, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 2 });
    brow.translate(0, 0, -0.05);
    return { mouth, fangs: spikes(fangs, 5), brow };
  }, []);
  return (
    <group scale={0.25}>
      <mesh geometry={geo} material={M.head} />
      <mesh geometry={extra.mouth} material={M.dark} />
      <mesh geometry={extra.fangs} material={M.teeth} />
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* angry brows: a V slammed down toward the nose, outer tips swept up */}
          <mesh geometry={extra.brow} material={M.dark} position={facePoint(s * 0.24, 0.2, 0.95, -0.03)} rotation={[0.3, s * 0.35, s * BROW_TILT]} scale={[s, 1, 1]} />
          {/* glowing yellow eyes: narrow slits slanting down to the nose, the brow pressing on the lid (a glare) */}
          <mesh material={M.eye} position={facePoint(s * 0.33, 0.11, 0.92, -0.05)} rotation={[0, 0, s * EYE_TILT]} scale={[2.1, 0.36, 0.7]}>
            <sphereGeometry args={[0.075, 10, 8]} />
          </mesh>
          <mesh material={M.eyeGlow} position={facePoint(s * 0.33, 0.11, 0.92, -0.08)} rotation={[0, 0, s * EYE_TILT]} scale={[3.2, 1.0, 0.5]}>
            <sphereGeometry args={[0.075, 10, 8]} />
          </mesh>
          {/* pointed ears, flush on the side of the head */}
          <mesh material={M.skin} position={facePoint(s * 1, 0.05, -0.05, 0.08)} rotation={[0.25, 0, s * -1.25]} scale={[0.55, 1, 0.28]}>
            <coneGeometry args={[0.2, 0.62, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Arm({ side, pose, anim }: { side: 1 | -1; pose: "idle" | "cast"; anim?: { current: VeyrAnim } }) {
  const up = useRef<THREE.Group>(null);
  const fore = useRef<THREE.Group>(null);
  useFrame(() => {
    const A = anim?.current;
    const c = A ? A.cast : pose === "cast" ? 1 : 0;
    const swing = A ? Math.sin(A.walk + (side > 0 ? Math.PI : 0)) * A.walkAmt * 0.45 : 0;
    const th = A ? Math.min(1, A.throwZ / 2) : 0; // throw: both arms thrust straight out
    if (up.current) up.current.rotation.set(lerp(lerp(0.05 + swing, -1.25, c), -1.5, th), 0, lerp(lerp(side * 0.16, side * 0.05, c), side * 0.02, th));
    if (fore.current) fore.current.rotation.set(lerp(lerp(-0.3 - Math.max(0, -swing) * 0.7, -0.2, c), 0, th), 0, lerp(lerp(side * -0.06, side * -1.05, c), side * -0.2, th));
  });
  const P = parts().arms[side]!;
  const M = mats();
  return (
    <group ref={up} position={[side * 0.74, 2.6, 0]}>
      <mesh geometry={P.upper} material={M.skin} />
      <group ref={fore} position={[0, -0.74, 0]}>
        <mesh geometry={P.fore} material={M.skin} />
        <mesh geometry={P.bracer} material={M.leatherFlat} />
        {P.straps.map((g, i) => (
          <mesh key={i} geometry={g} material={M.leatherFlat} />
        ))}
        <mesh geometry={P.spikes} material={M.metal} />
        <group scale={1.12} position={[0, 0.07, 0]}>
          <mesh geometry={P.hand} material={M.fist} />
          {P.fingers.map((g, i) => (
            <mesh key={i} geometry={g} material={M.fist} />
          ))}
          <mesh geometry={P.knuckles} material={M.fist} />
          <mesh geometry={P.thumb} material={M.fist} />
        </group>
      </group>
    </group>
  );
}

function Lightning({ r }: { r: number }) {
  const ref = useRef<THREE.LineSegments>(null);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  useFrame(() => {
    const pts: number[] = [];
    for (let k = 0; k < 14; k++) {
      let x = 0, y = 0, z = 0;
      const dx = Math.random() - 0.5, dy = Math.random() - 0.5, dz = Math.random() - 0.5;
      const n = Math.hypot(dx, dy, dz) || 1;
      for (let s = 1; s <= 6; s++) {
        const t = (s / 6) * r * 2.6;
        const nx = (dx / n) * t + (Math.random() - 0.5) * 0.16;
        const ny = (dy / n) * t + (Math.random() - 0.5) * 0.12;
        const nz = (dz / n) * t + (Math.random() - 0.5) * 0.12;
        pts.push(x, y, z, nx, ny, nz);
        x = nx; y = ny; z = nz;
      }
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  });
  return (
    <lineSegments ref={ref} geometry={geo}>
      <lineBasicMaterial color="#cfe6ff" />
    </lineSegments>
  );
}

/** The power ball. grow 0..1 sets its size; it crackles and pulses. */
export function PowerBall({ grow = 1, anim }: { grow?: number; anim?: { current: VeyrAnim } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.scale.setScalar(Math.max(0.01, anim ? anim.current.ball : grow) * (1 + Math.sin(simT(clock) * 22) * 0.06));
  });
  return (
    <group ref={g}>
      <mesh>
        <icosahedronGeometry args={[0.26, 2]} />
        <meshBasicMaterial color="#f4f8ff" />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.38, 2]} />
        <meshBasicMaterial color="#7ab8ff" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.55, 1]} />
        <meshBasicMaterial color="#3a62ff" transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <Lightning r={0.36} />
      <pointLight color="#9ac8ff" intensity={7} distance={6} decay={2} />
    </group>
  );
}

export function VeyrModel({ pose = "idle", ball = 1, anim }: { pose?: "idle" | "cast"; ball?: number; anim?: { current: VeyrAnim } }) {
  const root = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const knees = useRef<(THREE.Group | null)[]>([]);
  const hair = useRef<(THREE.Group | null)[]>([]);
  const ballG = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = simT(clock);
    const A = anim?.current;
    if (root.current) root.current.position.y = -(A?.cast ?? 0) * 0.22;
    // breathing: a slow chest rise
    if (root.current) root.current.scale.set(1.3 * (1 + Math.sin(t * 1.4) * 0.008), 1.3 * (1 + Math.sin(t * 1.4) * 0.012), 1.3);
    legs.current.forEach((g, i) => {
      const ph = A ? A.walk + (i ? Math.PI : 0) : 0;
      if (g) g.rotation.x = A ? Math.sin(ph) * A.walkAmt * 0.42 : 0;
      if (g) g.rotation.z = (i ? 1 : -1) * 0.085 * (1 - (A?.walkAmt ?? 0)); // planted, slightly wide stance
      // knee: a soft bend at rest, a deep bend while the leg swings forward (foot lifts clear), straight when planted
      const k = knees.current[i];
      if (k) k.rotation.x = 0.06 + (A ? Math.max(0, Math.cos(ph)) * A.walkAmt * 0.75 : 0) + (A ? A.cast * 0.5 : 0);
      if (g && A) g.rotation.x += -A.cast * 0.28; // power crouch: hips back, knees forward
    });
    // hair in the wind: each blade pivots at its root on the scalp, phase-offset
    const wind = (A?.wind ?? 0.6) + (A ? A.walkAmt * 0.6 : 0);
    hair.current.forEach((g, i) => {
      if (!g) return;
      const c = HAIR_CLUMPS[i]!;
      const w = wind * (0.04 + c.len * 0.05);
      g.rotation.x = -Math.cos(c.a) * c.out + Math.sin(t * 1.9 + i * 0.7) * w - wind * 0.05 * Math.max(0, -Math.cos(c.a));
      g.rotation.z = Math.sin(c.a) * c.out + Math.sin(t * 1.3 + i * 1.3) * w * 0.7;
    });
    if (ballG.current && A) {
      ballG.current.visible = A.ball > 0.01;
      ballG.current.position.set(0, 2.62 + A.throwZ * 0.02, 1.12 + A.throwZ);
    }
  });
  const cloakGeo = useMemo(() => makeCloak(), []);
  const cloak = useRef<THREE.Mesh>(null);
  const base = useMemo(() => Float32Array.from(cloakGeo.attributes.position!.array as Float32Array), [cloakGeo]);
  useFrame(({ clock }) => {
    const m = cloak.current;
    if (!m) return;
    const t = simT(clock);
    const p = m.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3]!, y = base[i * 3 + 1]!, z = base[i * 3 + 2]!;
      const w = -y / CLOAK_H; // 0 at the shoulders, 1 at the hem
      p.setXYZ(i, x + Math.sin(t * 1.6 + y * 2 + x * 3) * 0.05 * w, y, z - Math.abs(Math.sin(t * 1.1 + x * 2.2)) * 0.12 * w * w);
    }
    p.needsUpdate = true;
    m.geometry.computeVertexNormals();
  });
  const P = parts();
  const M = mats();
  const L = P.leg;
  // ~5 m tall: he towers over the hero.
  return (
    <group ref={root} scale={1.3}>
      {/* legs: hip pivot > thigh > knee pivot > plated boot > ankle > foot (rig unchanged) */}
      {[-1, 1].map((s, li) => (
        <group key={s} position={[s * 0.27, HIP_Y, 0]} ref={(el) => { legs.current[li] = el; }}>
          <mesh geometry={L.thigh} material={M.pants} />
          <group position={[0, KNEE_Y, 0]} ref={(el) => { knees.current[li] = el; }}>
            <mesh geometry={L.core} material={M.leather} />
            {L.plates.map((g, i) => (
              <mesh key={i} geometry={g} material={M.leatherFlat} />
            ))}
            <mesh geometry={L.knee} material={M.leatherFlat} position={[0, 0.0, 0.12]} />
            <mesh geometry={L.kneeSpike} material={M.metal} position={[0, 0, 0.08]} />
            <group position={[0, ANKLE_Y, 0]}>
              <mesh geometry={L.foot} material={M.leather} />
              <mesh geometry={L.toeCap} material={M.leather} />
              <mesh geometry={L.sole} material={M.sole} />
              <mesh geometry={L.heel} material={M.leatherFlat} />
            </group>
          </group>
        </group>
      ))}
      <group position={[0, UP, 0]}>
      <mesh geometry={P.pelvis} material={M.pants} />
      <mesh geometry={P.torso} material={M.shirt} />
      <mesh geometry={P.seams} material={M.seam} />
      <mesh geometry={P.belt.band} material={M.leather} />
      <mesh geometry={P.belt.studs} material={M.metal} />
      <mesh geometry={P.belt.buckle} material={M.metal} />
      <mesh geometry={NECK()} material={M.skin} />
      <group position={[0, 3.26, 0.04]} scale={1.35}>
        <Head />
        {/* long, spiky white mane: a faceted crown and angular blades rooted on the scalp */}
        <mesh geometry={P.crown} material={M.hair} position={[0, 0.16, -0.035]} scale={[0.86, 0.84, 1.0]} />
        {HAIR_CLUMPS.map((c, i) => (
          <group key={i} ref={(el) => { hair.current[i] = el; }} position={[Math.sin(c.ra ?? c.a) * c.r, c.y, Math.cos(c.ra ?? c.a) * c.r - 0.03]} rotation={[-Math.cos(c.a) * c.out, 0, Math.sin(c.a) * c.out]}>
            <mesh geometry={P.blades[i]} material={M.hair} rotation={[0, c.a + c.twist, 0]} />
          </group>
        ))}
      </group>
      <Arm side={1} pose={pose} anim={anim} />
      <Arm side={-1} pose={pose} anim={anim} />
      {/* cloak: shoulder mantle, high collar and the long body, black outside with a crimson lining */}
      <mesh geometry={P.drape.mantle} material={M.cloakIn} />
      <mesh geometry={P.drape.mantle} material={M.cloakOutPlain} />
      <mesh geometry={P.drape.lapels} material={M.cloth} />
      <mesh geometry={P.drape.collar} material={M.cloakOutPlain} />
      <mesh geometry={P.drape.collar} material={M.cloakIn} />
      <mesh ref={cloak} geometry={cloakGeo} material={M.cloakOut} position={[0, 2.82, 0]} />
      <mesh geometry={cloakGeo} material={M.lining} position={[0, 2.82, 0]} />
      {anim ? (
        <group ref={ballG} visible={false}>
          <PowerBall grow={ball} anim={anim} />
        </group>
      ) : pose === "cast" ? (
        <group position={[0, 2.62, 1.12]}>
          <PowerBall grow={ball} />
        </group>
      ) : null}
      </group>
    </group>
  );
}

/** Dev only: mount a single portrait view into el (for screenshot sheets). */
export async function mountVeyrSheet(el: HTMLElement, view: "front" | "threeq" | "cast" | "face" | "side" | "back" | "hero" | "poster" | "boot" | "fist" | "chest", bg?: string) {
  const { createRoot } = await import("react-dom/client");
  const { Canvas } = await import("@react-three/fiber");
  const cams: Record<string, [number, number, number, number, number, number, number]> = {
    front: [0, 2.9, 9.6, 0, 2.65, 0, 40],
    threeq: [5.8, 3.4, 6.9, 0, 2.65, 0, 40],
    cast: [3.4, 3.8, 6.0, 0, 3.2, 0.6, 42],
    face: [0.6, 4.75, 2.6, 0, 4.7, 0, 34],
    side: [9.6, 2.9, 0.2, 0, 2.65, 0, 40],
    back: [0, 3.1, -9.6, 0, 2.65, 0, 40],
    hero: [2.8, 1.4, 7.2, 0, 2.6, 0, 40],
    // matches the poster's low, slightly-left camera (for the overlay check)
    poster: [-2.3, 0.55, 7.4, 0, 2.68, 0, 43],
    boot: [1.6, 1.1, 3.2, 0, 0.85, 0, 34],
    fist: [2.2, 2.0, 2.6, 1.0, 1.85, 0.2, 30],
    chest: [0.4, 3.1, 3.2, 0, 3.05, 0, 34],
  };
  const c = cams[view]!;
  const root = createRoot(el);
  root.render(
    <Canvas gl={{ preserveDrawingBuffer: true }} camera={{ position: [c[0], c[1], c[2]], fov: c[6] }} onCreated={({ camera }) => camera.lookAt(c[3], c[4], c[5])}>
      <color attach="background" args={[bg ?? (view === "cast" ? "#2a2232" : "#5a5262")]} />
      <hemisphereLight args={["#d8d0e8", "#302830", 1.1]} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <directionalLight position={[0, 3, 6]} intensity={0.9} />
      <directionalLight position={[-4, 3, -2]} intensity={0.5} color="#a0b0ff" />
      <directionalLight position={[0, 4, -6]} intensity={1.2} color="#ffd0c0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3, 24]} />
        <meshLambertMaterial color="#4a4448" />
      </mesh>
      <VeyrModel pose={view === "cast" ? "cast" : "idle"} />
    </Canvas>,
  );
}

/** Dev only: put the villain into a live scene (e.g. the running overworld) at a spot, for in-world review shots. */
export async function mountVeyrInWorld(target: THREE.Object3D, at: [number, number, number], yaw = 0) {
  const { createRoot } = await import("react-dom/client");
  const { Canvas, createPortal } = await import("@react-three/fiber");
  const el = document.createElement("div");
  el.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
  document.body.appendChild(el);
  createRoot(el).render(
    <Canvas frameloop="always">
      {createPortal(
        <group position={at} rotation={[0, yaw, 0]}>
          <VeyrModel />
        </group>,
        target,
      )}
    </Canvas>,
  );
}

/** Dev only: a timed reel for a moves video (idle, walk, angry stare, power ball). Time comes from window.__reelT. */
export const REEL_LEN = 22;
function Reel() {
  const anim = useRef<VeyrAnim>({ cast: 0, walk: 0, walkAmt: 0, ball: 0, throwZ: 0, wind: 0.6 });
  const body = useRef<THREE.Group>(null);
  const cam = useThree((st) => st.camera);
  const sm = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  useFrame(({ clock }) => {
    const t = simT(clock);
    const A = anim.current;
    // walk 5-11 s: feet planted, body speed = leg length x swing x cadence (no sliding)
    const cad = 5.2; // rad/s
    const amt = sm(5, 5.6, t) * (1 - sm(10.4, 11, t));
    A.walkAmt = amt;
    A.walk = Math.max(0, t - 5) * cad;
    const legL = HIP_Y * 1.3;
    const v = legL * 0.42 * cad * (2 / Math.PI) * 0.55;
    let z = 0;
    for (let k = 5; k < Math.min(t, 11); k += 1 / 60) z += v * (sm(5, 5.6, k) * (1 - sm(10.4, 11, k))) / 60;
    if (body.current) body.current.position.z = z - (t > 11 ? z : 0);
    A.cast = sm(14.5, 16, t);
    A.ball = sm(16, 19, t);
    A.throwZ = t > 19 ? (t - 19) * 14 : 0;
    if (t > 19.9) A.ball = Math.max(0, 1 - (t - 19.9) * 3);
    A.wind = 0.6 + 0.3 * Math.sin(t * 0.7);
    // camera
    if (t < 5) {
      const a = 0.4 + t * 0.35;
      cam.position.set(Math.sin(a) * 10, 3.5, Math.cos(a) * 10);
      cam.lookAt(0, 2.65, 0);
    } else if (t < 11) {
      cam.position.set(9.6, 2.9, z + 1.5);
      cam.lookAt(0, 2.35, z);
    } else if (t < 14.5) {
      const u = sm(11, 14.5, t);
      cam.position.set(0.5 - u * 0.3, 4.8, 3.2 - u * 1.0);
      cam.lookAt(0, 4.7, 0);
    } else {
      cam.position.set(4.0, 3.8, 6.8);
      cam.lookAt(0, 3.1, 1.5 + (t > 19 ? Math.min(6, A.throwZ * 0.4) : 0));
    }
  });
  return (
    <group ref={body}>
      <VeyrModel anim={anim} />
    </group>
  );
}

export async function mountVeyrReel(el: HTMLElement) {
  const { createRoot } = await import("react-dom/client");
  const { Canvas } = await import("@react-three/fiber");
  createRoot(el).render(
    <Canvas gl={{ preserveDrawingBuffer: true }} camera={{ position: [0, 3, 9], fov: 40 }}>
      <color attach="background" args={["#4a4252"]} />
      <fog attach="fog" args={["#4a4252", 18, 40]} />
      <hemisphereLight args={["#d8d0e8", "#302830", 1.1]} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <directionalLight position={[0, 3, 6]} intensity={0.9} />
      <directionalLight position={[0, 4, -6]} intensity={1.2} color="#ffd0c0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 10]}>
        <planeGeometry args={[30, 60]} />
        <meshLambertMaterial color="#5a5258" />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-1.2, 0.01, i * 2]}>
          <planeGeometry args={[0.2, 0.2]} />
          <meshBasicMaterial color="#3a343a" />
        </mesh>
      ))}
      <Reel />
    </Canvas>,
  );
}
