/**
 * Run 470 RUSTBACKS: an original stocky badger brute in patched leather armour (style reference: Payton's concept and
 * turnaround sheets; geometry is our own). Stylized like the hero: chunky shapes, simple dark bead eyes, a striped
 * badger face, a hood, a red loin cloth. Six animated parts, each ONE merged vertex-coloured mesh:
 *   body (hips pivot) > head ; body > armL, armR ; legL, legR (hip pivots).
 * Faces +Z, feet at y = 0, about 1.75 m tall. One geometry set per armour tier, shared by every copy.
 */
import * as THREE from "three";
import { blob, lathe, limb, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import { furTufts } from "./furTufts557";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

export type SoldierRig = {
  body: G; head: G; armL: G; armR: G; legL: G; legR: G;
  /** pivots, relative to their parents (legs + body to the root, head + arms to the body) */
  at: { body: [number, number, number]; head: [number, number, number]; armL: [number, number, number]; armR: [number, number, number]; legL: [number, number, number]; legR: [number, number, number] };
  /** Run 557: swaying fur tufts (big furry beasts only), drawn on the body pivot. */
  fur?: G;
  /** hand positions in arm space (weapon grip, shield strap) */
  handR: [number, number, number];
  handL: [number, number, number];
  height: number;
};

/** Run 557: horizontal slimming of the badger torso. */
export const SLIM_X = 0.72;
const FUR = "#2c2622", FUR_L = "#4a403a", WHITE = "#ece4d6", NOSE = "#141012", CLAW = "#d8ccb0";

/** Badger face paint: white blaze down the middle, black bands over the eyes, pale cheeks. */
function badgerPaint(g: G) {
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const w = new THREE.Color(WHITE), b = new THREE.Color("#1c1816"), cheek = new THREE.Color("#d8d0c4");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(p.getX(i));
    const y = p.getY(i), z = p.getZ(i);
    if (z < -0.12 && y < 0.0) c.copy(b);
    else if (ax < 0.055) c.copy(w);
    else if (ax < 0.15 && y > -0.1) c.copy(b);
    else c.copy(cheek);
    const k = 0.95 + ((i * 7919) % 100) / 1000;
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function patch(w: number, h: number, col: string, seed: number): G {
  const g = surf(paint(new THREE.BoxGeometry(w, h, 0.03), col, 0.12, seed), "leather");
  return g;
}

function build(tier: number): SoldierRig {
  const t = kindOf("rustback").tiers[tier] ?? kindOf("rustback").tiers[0]!;
  const { armor, trim, cloth } = t;
  const patchCol = new THREE.Color(armor).offsetHSL(0.01, -0.05, 0.08).getStyle();

  // ---- body (pivot at the hips) ----
  const torso = surf(paint2(lathe([[0.0, -0.08], [0.34, -0.06], [0.42, 0.12], [0.47, 0.36], [0.45, 0.56], [0.36, 0.72], [0.16, 0.8], [0.0, 0.81]], 12), trim, armor, 0.0, 0.3, 2), "leather");
  torso.scale(1, 1, 0.82);
  // Run 557 (Kal ~t1627): slimmer badgers, so the belly and sides never clip through the arms (torso half-width 0.47 -> 0.37).
  torso.scale(SLIM_X, 1, 1);
  const belly = surf(paint(blob(0.3, 0.26, 0.14, 3, 0.03), patchCol, 0.08, 3), "leather");
  belly.scale(SLIM_X, 1, 1);
  T(belly, 0, 0.32, 0.3);
  const stitches: G[] = [];
  for (let i = 0; i < 5; i++) stitches.push(T(paint(new THREE.BoxGeometry(0.05, 0.012, 0.02), "#d8c8a0", 0, 4), 0, 0.2 + i * 0.06, 0.44));
  const p1 = T(R(patch(0.16, 0.13, patchCol, 5), 0.1, 0.5, 0), 0.24 * SLIM_X, 0.5, 0.29);
  const p2 = T(R(patch(0.13, 0.11, "#8a6a44", 6), -0.1, -0.6, 0.2), -0.25 * SLIM_X, 0.22, 0.28);
  const belt = surf(paint(lathe([[0.45, 0], [0.46, 0.09], [0.44, 0.1]], 12), "#2a1a10", 0.06, 7), "leather");
  belt.scale(SLIM_X, 1, 0.84);
  const buckle = surf(paint(T(new THREE.BoxGeometry(0.12, 0.09, 0.03), 0, 0.05, 0.39), "#b08a3a", 0.05, 8), "metal");
  const loin = surf(paint(T(R(petal(0.2, 0.42, 0.18, 5), Math.PI, 0, 0), 0, 0.02, 0.36), cloth, 0.1, 9), "cloth");
  const loinB = surf(paint(T(R(petal(0.22, 0.38, 0.18, 5), Math.PI, 0, 0), 0, 0.02, -0.33), cloth, 0.1, 10), "cloth");
  const skirt = surf(paint(lathe([[0.5, -0.24], [0.48, -0.08], [0.45, 0.04]], 12), trim, 0.12, 11), "leather");
  skirt.scale(SLIM_X, 1, 0.84);
  const pads: G[] = [-1, 1].map((s) => surf(paint(T(R(blob(0.2, 0.12, 0.2, 12 + s, 0.05), 0, 0, s * -0.45), s * 0.36, 0.68, 0), armor, 0.1, 12), "leather"));
  const padRim: G[] = [-1, 1].map((s) => surf(paint(T(R(new THREE.TorusGeometry(0.17, 0.025, 4, 10), Math.PI / 2, 0, s * -0.45), s * 0.37, 0.63, 0), trim, 0.06, 14), "leather"));
  // hood: a thick cowl round the back of the neck and over the shoulders
  const hood = surf(paint(blob(0.36, 0.2, 0.3, 15, 0.08), "#5a3e26", 0.12, 15), "cloth");
  T(hood, 0, 0.8, -0.1);
  const hoodBack = surf(paint(blob(0.22, 0.26, 0.14, 16, 0.08), "#5a3e26", 0.12, 16), "cloth");
  T(hoodBack, 0, 0.98, -0.24);
  const tail = surf(paint(T(R(blob(0.08, 0.16, 0.08, 17, 0.1), -0.9, 0, 0), 0, -0.04, -0.4), FUR_L, 0.12, 17), "fur");
  const body = merge([torso, belly, ...stitches, p1, p2, belt, buckle, loin, loinB, skirt, ...pads, ...padRim, hood, hoodBack, tail]);

  // ---- head (pivot at the neck) ----
  const skull = badgerPaint(blob(0.25, 0.22, 0.27, 18, 0.03));
  surf(skull, "fur");
  const snout = surf(badgerPaint(T(R(lathe([[0.15, 0], [0.13, 0.12], [0.09, 0.26], [0.04, 0.32], [0.0, 0.33]], 10), Math.PI / 2, 0, 0), 0, -0.05, 0.12)), "fur");
  const nose = surf(paint(T(blob(0.055, 0.045, 0.045, 19, 0), 0, -0.04, 0.45), NOSE, 0.02, 19), "wet");
  const jaw = surf(paint(T(blob(0.16, 0.07, 0.17, 20, 0.02), 0, -0.15, 0.17), "#d0c8bc", 0.05, 20), "fur");
  const teeth: G[] = [-1, 1].map((s) => surf(paint(T(new THREE.ConeGeometry(0.018, 0.06, 4), s * 0.06, -0.11, 0.3), CLAW, 0, 21), "tooth"));
  const eyes: G[] = [-1, 1].flatMap((s) => {
    const e = surf(paint(T(blob(0.034, 0.04, 0.026, 22, 0, 6, 5), s * 0.1, 0.03, 0.24), "#0e0a08", 0, 22), "wet");
    const shine = surf(paint(T(blob(0.009, 0.009, 0.006, 23, 0, 4, 3), s * 0.1 + 0.01, 0.045, 0.262), "#ffffff", 0, 23), "glow");
    const brow = surf(paint(T(R(blob(0.06, 0.018, 0.03, 24, 0, 6, 4), 0, 0, s * 0.35), s * 0.1, 0.08, 0.235), "#0c0a08", 0, 24), "fur");
    return [e, shine, brow];
  });
  const ears: G[] = [-1, 1].flatMap((s) => [
    surf(paint(T(R(blob(0.07, 0.065, 0.03, 25, 0), 0, s * 0.5, 0), s * 0.2, 0.15, -0.06), "#1a1614", 0.04, 25), "fur"),
    surf(paint(T(R(new THREE.TorusGeometry(0.06, 0.015, 4, 10), 0, s * 0.5, 0), s * 0.205, 0.15, -0.055), WHITE, 0.04, 26), "fur"),
  ]);
  const head = merge([skull, snout, nose, jaw, ...teeth, ...eyes, ...ears]);

  // ---- arms (pivot at the shoulder, hanging down -Y) ----
  const arm = (s: number) => {
    const upper = surf(paint2(limb(0.13, 0.115, 0.56, 7), FUR, FUR_L, -0.56, 0, 27 + s), "fur");
    const bracer = surf(paint(T(new THREE.CylinderGeometry(0.13, 0.125, 0.2, 9, 1), 0, -0.42, 0), trim, 0.1, 28), "leather");
    const strap = surf(paint(T(new THREE.CylinderGeometry(0.135, 0.135, 0.035, 9, 1), 0, -0.36, 0), armor, 0.08, 29), "leather");
    const paw = surf(paint(T(blob(0.12, 0.1, 0.13, 30 + s, 0.04), 0, -0.64, 0.02), "#221c18", 0.06, 30), "fur");
    const claws: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.018, 0.08, 4), 0.6, 0, 0), k * 0.05, -0.72, 0.1), CLAW, 0, 31), "tooth"));
    return merge([upper, bracer, strap, paw, ...claws]);
  };
  // ---- legs (pivot at the hip) ----
  const leg = (s: number) => {
    const thigh = surf(paint2(limb(0.17, 0.14, 0.52, 7), FUR, trim, -0.52, -0.1, 32 + s), "fur");
    const wrap = surf(paint(T(new THREE.CylinderGeometry(0.15, 0.145, 0.16, 9, 1), 0, -0.36, 0), "#5a4430", 0.12, 33), "leather");
    const foot = surf(paint(T(blob(0.14, 0.08, 0.2, 34 + s, 0.04), 0, -0.56, 0.06), "#1e1814", 0.05, 34), "fur");
    const toes: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.02, 0.07, 4), Math.PI / 2, 0, 0), k * 0.055, -0.58, 0.27), CLAW, 0, 35), "tooth"));
    return merge([thigh, wrap, foot, ...toes]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    fur: furTufts("rustback", armor, body)[0],
    at: { body: [0, 0.62, 0], head: [0, 0.86, 0.06], armL: [0.55, 0.62, 0], armR: [-0.55, 0.62, 0], legL: [0.21, 0.62, 0], legR: [-0.21, 0.62, 0] },
    handR: [0, -0.66, 0.05],
    handL: [0.1, -0.44, 0.06],
    height: 1.75,
  };
}

const cache = new Map<number, SoldierRig>();
export function rustbackRig(tier: number): SoldierRig {
  let r = cache.get(tier);
  if (!r) {
    r = build(tier);
    cache.set(tier, r);
  }
  return r;
}
