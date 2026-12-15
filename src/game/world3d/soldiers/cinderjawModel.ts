/**
 * Run 473 CINDERJAWS: an original red lizard warrior of the Ember Mountains (style reference: Payton's enemy concept
 * sheet; geometry is our own). Scaly body with a pale belly, dark iron chest plate with glowing ember seams, spiked
 * pauldrons, a long snout with teeth, swept-back horns, glowing slit eyes, a spined tail. Same six-part rig as the
 * Rustback (Soldiers.tsx poses any SoldierRig). Faces +Z, feet at y = 0, about 1.75 m tall. One geometry set per tier.
 * tier colours: armor = scales, trim = iron plates, cloth = the glow (seams, eyes, loincloth).
 */
import * as THREE from "three";
import { blob, horn, lathe, limb, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import type { SoldierRig } from "./rustbackModel";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const BONE = "#e8dcc0", DARK = "#1a1214";

function build(tier: number): SoldierRig {
  const t = kindOf("cinderjaw").tiers[tier] ?? kindOf("cinderjaw").tiers[0]!;
  const { armor: scale, trim, cloth: glow } = t;
  const belly = new THREE.Color(scale).offsetHSL(0.03, -0.1, 0.28).getStyle();
  const scaleD = new THREE.Color(scale).offsetHSL(0, 0, -0.14).getStyle();

  // ---- body (pivot at the hips) ----
  const torso = surf(paint2(lathe([[0.0, -0.08], [0.3, -0.06], [0.38, 0.12], [0.42, 0.36], [0.4, 0.56], [0.32, 0.72], [0.14, 0.8], [0.0, 0.81]], 12), scaleD, scale, 0.0, 0.5, 2), "leather");
  torso.scale(1, 1, 0.8);
  const tummy = surf(paint(blob(0.22, 0.3, 0.12, 3, 0.04), belly, 0.08, 3), "leather");
  T(tummy, 0, 0.3, 0.28);
  const bands: G[] = [0.12, 0.24, 0.36, 0.48].map((y, k) => surf(paint(T(new THREE.BoxGeometry(0.3, 0.018, 0.03), 0, y, 0.37), scaleD, 0.06, 4 + k), "leather"));
  // iron chest plate with glowing seams
  const plate = surf(paint(T(blob(0.3, 0.2, 0.1, 9, 0.05), 0, 0.58, 0.28), trim, 0.1, 9), "metal");
  const seams: G[] = [-0.1, 0, 0.1].map((x, k) => surf(paint(T(new THREE.BoxGeometry(0.018, 0.2, 0.02), x, 0.58, 0.375), glow, 0.03, 10 + k), "ember"));
  const belt = surf(paint(lathe([[0.4, 0], [0.41, 0.09], [0.39, 0.1]], 12), trim, 0.06, 14), "metal");
  belt.scale(1, 1, 0.82);
  const buckle = surf(paint(T(new THREE.BoxGeometry(0.1, 0.09, 0.03), 0, 0.05, 0.34), glow, 0.03, 15), "ember");
  const loin = surf(paint(T(R(petal(0.18, 0.4, 0.16, 5), Math.PI, 0, 0), 0, 0.02, 0.31), glow, 0.1, 16), "cloth");
  const loinB = surf(paint(T(R(petal(0.2, 0.36, 0.16, 5), Math.PI, 0, 0), 0, 0.02, -0.28), trim, 0.1, 17), "cloth");
  const pads: G[] = [-1, 1].flatMap((s) => {
    const pad = surf(paint(T(R(blob(0.19, 0.1, 0.19, 12 + s, 0.05), 0, 0, s * -0.4), s * 0.4, 0.7, 0), trim, 0.1, 12), "metal");
    const sp = surf(paint(T(R(new THREE.ConeGeometry(0.05, 0.2, 5), 0, 0, s * -0.6), s * 0.5, 0.82, 0), BONE, 0.05, 13), "bone");
    return [pad, sp];
  });
  // back spines and a thick spined tail
  const spines: G[] = [];
  for (let i = 0; i < 6; i++) spines.push(surf(paint(T(R(new THREE.ConeGeometry(0.035 - i * 0.002, 0.14 - i * 0.008, 4), -0.5, 0, 0), 0, 0.72 - i * 0.12, -0.3 - (i < 3 ? 0 : 0.03)), scaleD, 0.06, 20 + i), "bone"));
  const tailSeg: G[] = [];
  for (let i = 0; i < 5; i++) {
    const sg = surf(paint(blob(0.15 - i * 0.022, 0.13 - i * 0.02, 0.2, 30 + i, 0.05), i % 2 ? scale : scaleD, 0.08, 30 + i), "leather");
    T(R(sg, 0.0 + i * 0.05, 0, 0), 0, -0.02 + i * 0.015, -0.4 - i * 0.26);
    tailSeg.push(sg);
  }
  const tailTip = surf(paint(T(R(new THREE.ConeGeometry(0.07, 0.3, 5), -Math.PI / 2 - 0.1, 0, 0), 0, 0.03, -1.7), glow, 0.04, 40), "ember");
  const body = merge([torso, tummy, ...bands, plate, ...seams, belt, buckle, loin, loinB, ...pads, ...spines, ...tailSeg, tailTip]);

  // ---- head (pivot at the neck): long snout, jaw, teeth, horns, glowing slit eyes ----
  const skull = surf(paint2(blob(0.2, 0.18, 0.24, 50, 0.04), scaleD, scale, -0.15, 0.15, 50), "leather");
  const snout = surf(paint2(T(R(lathe([[0.13, 0], [0.12, 0.12], [0.09, 0.26], [0.05, 0.34], [0.0, 0.36]], 10), Math.PI / 2, 0, 0), 0, -0.04, 0.1), scale, scaleD, -0.1, 0.1, 51), "leather");
  const jaw = surf(paint(T(blob(0.11, 0.045, 0.2, 52, 0.02), 0, -0.12, 0.2), belly, 0.05, 52), "leather");
  const nostrils: G[] = [-1, 1].map((s) => surf(paint(T(blob(0.014, 0.014, 0.014, 53, 0, 4, 3), s * 0.04, 0.0, 0.46), DARK, 0, 53), "wet"));
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) teeth.push(surf(paint(T(R(new THREE.ConeGeometry(0.012, 0.045, 4), Math.PI, 0, 0), s * 0.07, -0.085, 0.14 + i * 0.065), BONE, 0, 54), "tooth"));
  const eyes: G[] = [-1, 1].flatMap((s) => {
    const ball = surf(paint(T(blob(0.045, 0.04, 0.03, 60, 0, 6, 5), s * 0.13, 0.07, 0.15), glow, 0, 60), "ember");
    const slit = surf(paint(T(new THREE.BoxGeometry(0.01, 0.055, 0.01), s * 0.13, 0.07, 0.178), DARK, 0, 61), "wet");
    const brow = surf(paint(T(R(blob(0.06, 0.02, 0.04, 62, 0, 6, 4), 0, 0, s * -0.3), s * 0.13, 0.12, 0.14), scaleD, 0.06, 62), "leather");
    return [ball, slit, brow];
  });
  const horns: G[] = [-1, 1].map((s) => {
    const h = surf(paint(R(horn(0.045, 0.34, 0.55, 6), -1.0, 0, s * 0.35), BONE, 0.06, 63), "bone");
    return T(h, s * 0.1, 0.12, -0.08);
  });
  const frill = [-0.12, -0.06, 0, 0.06, 0.12].map((x, k) => surf(paint(T(R(new THREE.ConeGeometry(0.025, 0.12 - Math.abs(x) * 0.4, 4), -0.9, 0, x * 2), x, 0.2, -0.15), glow, 0.06, 64 + k), "ember"));
  const head = merge([skull, snout, jaw, ...nostrils, ...teeth, ...eyes, ...horns, ...frill]);

  // ---- arms (pivot at the shoulder, hanging down -Y) ----
  const arm = (s: number) => {
    const upper = surf(paint2(limb(0.115, 0.1, 0.56, 7), scale, scaleD, -0.56, 0, 70 + s), "leather");
    const bracer = surf(paint(T(new THREE.CylinderGeometry(0.125, 0.12, 0.2, 8, 1), 0, -0.42, 0), trim, 0.08, 71), "metal");
    const rim = surf(paint(T(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 8, 1), 0, -0.33, 0), glow, 0.03, 72), "ember");
    const paw = surf(paint(T(blob(0.1, 0.09, 0.11, 73 + s, 0.04), 0, -0.64, 0.02), scaleD, 0.06, 73), "leather");
    const claws: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.016, 0.09, 4), 0.6, 0, 0), k * 0.045, -0.72, 0.09), BONE, 0, 74), "tooth"));
    return merge([upper, bracer, rim, paw, ...claws]);
  };
  // ---- legs (pivot at the hip) ----
  const leg = (s: number) => {
    const thigh = surf(paint2(limb(0.15, 0.115, 0.52, 7), scale, scaleD, -0.52, -0.1, 80 + s), "leather");
    const greave = surf(paint(T(new THREE.CylinderGeometry(0.13, 0.125, 0.18, 8, 1), 0, -0.38, 0), trim, 0.08, 81), "metal");
    const foot = surf(paint(T(blob(0.12, 0.07, 0.19, 82 + s, 0.04), 0, -0.56, 0.06), scaleD, 0.06, 82), "leather");
    const toes: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.018, 0.09, 4), Math.PI / 2, 0, 0), k * 0.05, -0.58, 0.26), BONE, 0, 83), "tooth"));
    return merge([thigh, greave, foot, ...toes]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    at: { body: [0, 0.62, 0], head: [0, 0.86, 0.06], armL: [0.46, 0.62, 0], armR: [-0.46, 0.62, 0], legL: [0.19, 0.62, 0], legR: [-0.19, 0.62, 0] },
    handR: [0, -0.66, 0.05],
    handL: [0.1, -0.44, 0.06],
    height: 1.75,
  };
}

const cache = new Map<number, SoldierRig>();
export function cinderjawRig(tier: number): SoldierRig {
  let r = cache.get(tier);
  if (!r) {
    r = build(tier);
    cache.set(tier, r);
  }
  return r;
}
