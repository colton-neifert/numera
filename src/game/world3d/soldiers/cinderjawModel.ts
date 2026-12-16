/**
 * Run 473 CINDERJAWS (polished in Run 474): an original red lizard warrior of the Ember Mountains (style reference:
 * Payton's enemy concept sheet; geometry is our own). A slim upright banded-scale body, a clear long snout with an open
 * lower jaw and teeth, swept-back horns and a head crest, glowing slit eyes, an iron chest plate with a glowing core and
 * seams, small spiked pauldrons, banded arms and legs with clawed feet, and a spined tail. Same six-part rig as the
 * Rustback (Soldiers.tsx poses any SoldierRig). Faces +Z, feet at y = 0, about 1.75 m tall. One geometry set per tier.
 * tier colours: armor = scales, trim = iron plates, cloth = the glow (seams, eyes, loincloth).
 */
import * as THREE from "three";
import { blob, horn, lathe, limb, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import { bandPaint, darker, lighter } from "./soldierPaint";
import type { SoldierRig } from "./rustbackModel";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const BONE = "#efe4c8", DARK = "#140e10";
const GLOW: readonly [number, number, number] = [1, 0, 2.4];

function build(tier: number): SoldierRig {
  const t = kindOf("cinderjaw").tiers[tier] ?? kindOf("cinderjaw").tiers[0]!;
  const { armor: scale, trim, cloth: glow } = t;
  const band = tier === 2 ? lighter(scale, 0.1, 0.1) : darker(scale, 0.26, 0.12);
  const belly = lighter(scale, 0.3, -0.1);
  const plateC = "#7a7880";

  // ---- body (pivot at the hips): slim, upright, a little V-shaped, dark bands across the scales ----
  const torso = surf(bandPaint(lathe([[0.0, -0.08], [0.2, -0.06], [0.24, 0.1], [0.27, 0.32], [0.31, 0.52], [0.28, 0.7], [0.12, 0.8], [0.0, 0.81]], 12), scale, band, 1, 0.09, 0.5, 2), "leather");
  torso.scale(1, 1, 0.74);
  const scutes: G[] = [0.06, 0.16, 0.26, 0.36].map((y, k) => surf(paint(T(blob(0.12 - k * 0.006, 0.045, 0.05, 3 + k, 0.04, 8, 5), 0, y, 0.2), belly, 0.06, 3 + k), "leather"));
  // iron chest plate: a flared breastplate with a glowing core and seams
  const plate = surf(paint(T(blob(0.25, 0.19, 0.07, 9, 0.04), 0, 0.58, 0.2), plateC, 0.08, 9), "metal");
  const rim = surf(paint(T(new THREE.TorusGeometry(0.2, 0.018, 4, 14).scale(1.12, 0.9, 0.5), 0, 0.58, 0.245), darker(plateC, 0.1), 0.05, 10), "metal");
  const core = surf(paint(T(blob(0.062, 0.062, 0.04, 11, 0, 8, 6), 0, 0.58, 0.265), glow, 0.02, 11), GLOW);
  const seams: G[] = [-1, 1].flatMap((s, k) => [
    surf(paint(T(R(new THREE.BoxGeometry(0.026, 0.17, 0.02), 0, 0, s * 0.85), s * 0.1, 0.62, 0.265), glow, 0.02, 12 + k), GLOW),
    surf(paint(T(R(new THREE.BoxGeometry(0.026, 0.13, 0.02), 0, 0, s * -0.7), s * 0.1, 0.5, 0.262), glow, 0.02, 14 + k), GLOW),
  ]);
  // a dark leather bandolier slanting across the chest with glowing studs, and iron ring straps round the ribs
  const strap = surf(paint(T(R(new THREE.BoxGeometry(0.1, 0.62, 0.05), 0, 0, 0.62), 0.0, 0.5, 0.19), "#2a1c18", 0.08, 17), "leather");
  const strapStuds: G[] = [0.3, 0.45, 0.6, 0.75].map((y, k) => surf(paint(T(blob(0.02, 0.02, 0.015, 17 + k, 0, 5, 4), (0.5 - y) * 0.71, y, 0.225), glow, 0.03, 17 + k), GLOW));
  const rings: G[] = [0.2, 0.34].map((y, k) => {
    const g = surf(paint(lathe([[0.265 + k * 0.012, 0], [0.275 + k * 0.012, 0.035], [0.26 + k * 0.012, 0.045]], 12), plateC, 0.06, 16 + k), "metal");
    g.scale(1, 1, 0.76);
    return T(g, 0, y, 0);
  });
  const belt = surf(paint(lathe([[0.25, 0], [0.26, 0.08], [0.24, 0.09]], 12), trim, 0.06, 18), "metal");
  belt.scale(1, 1, 0.76);
  const buckle = surf(paint(T(new THREE.BoxGeometry(0.09, 0.08, 0.03), 0, 0.04, 0.2), glow, 0.03, 19), GLOW);
  const loin = surf(paint(T(R(petal(0.1, 0.3, 0.16, 5), Math.PI, 0, 0), 0, 0.0, 0.2), glow, 0.1, 20), "cloth");
  const loinB = surf(paint(T(R(petal(0.12, 0.28, 0.16, 5), Math.PI, 0, 0), 0, 0.0, -0.18), darker(trim, 0.02), 0.1, 21), "cloth");
  const pads: G[] = [-1, 1].flatMap((s) => {
    const pad = surf(paint(T(R(blob(0.13, 0.075, 0.13, 22 + s, 0.05), 0, 0, s * -0.4), s * 0.33, 0.7, 0), plateC, 0.1, 22), "metal");
    const sp = surf(paint(T(R(new THREE.ConeGeometry(0.04, 0.18, 5), 0, 0, s * -0.7), s * 0.4, 0.8, 0), BONE, 0.05, 23), "bone");
    return [pad, sp];
  });
  // back spines and a long banded, spined tail
  const spines: G[] = [];
  for (let i = 0; i < 7; i++) spines.push(surf(paint(T(R(new THREE.ConeGeometry(0.03 - i * 0.002, 0.13 - i * 0.008, 4), -0.55, 0, 0), 0, 0.76 - i * 0.12, -0.22), band, 0.06, 24 + i), "bone"));
  const tailSeg: G[] = [];
  for (let i = 0; i < 6; i++) {
    const sg = surf(paint(blob(0.13 - i * 0.017, 0.11 - i * 0.015, 0.18, 30 + i, 0.05), i % 2 ? scale : band, 0.08, 30 + i), "leather");
    T(R(sg, 0.06 * i, 0, 0), 0, -0.02 + i * 0.022, -0.3 - i * 0.26);
    tailSeg.push(sg);
    if (i < 5) tailSeg.push(surf(paint(T(R(new THREE.ConeGeometry(0.025, 0.08, 4), -Math.PI / 2 - 0.2, 0, 0), 0, 0.1 + i * 0.022 - i * 0.012, -0.3 - i * 0.26), BONE, 0.05, 36 + i), "bone"));
  }
  const tailTip = surf(paint(T(R(new THREE.ConeGeometry(0.06, 0.28, 5), -Math.PI / 2 - 0.15, 0, 0), 0, 0.12, -1.95), glow, 0.04, 41), GLOW);
  const body = merge([torso, ...scutes, plate, rim, core, ...seams, strap, ...strapStuds, ...rings, belt, buckle, loin, loinB, ...pads, ...spines, ...tailSeg, tailTip]);

  // ---- head (pivot at the neck): a clear long snout, open jaw with teeth, swept horns, crest, glowing slit eyes ----
  const skull = surf(paint2(blob(0.17, 0.16, 0.2, 50, 0.04), band, scale, -0.1, 0.12, 50), "leather");
  T(skull, 0, 0.12, -0.02);
  const snout = surf(paint2(T(R(lathe([[0.115, 0], [0.105, 0.15], [0.085, 0.32], [0.065, 0.46], [0.0, 0.5]], 10), Math.PI / 2, 0, 0), 0, 0.1, 0.1), scale, band, 0.1, 0.62, 51, 2), "leather");
  snout.scale(1, 0.68, 1);
  snout.translate(0, 0.03, 0);
  const ridge = surf(paint(T(blob(0.035, 0.02, 0.2, 52, 0.04, 6, 4), 0, 0.17, 0.3), band, 0.05, 52), "leather");
  const jaw = surf(paint(T(R(blob(0.075, 0.032, 0.24, 53, 0.02, 8, 5), 0.16, 0, 0), 0, -0.02, 0.31), belly, 0.05, 53), "leather");
  const nostrils: G[] = [-1, 1].map((s) => surf(paint(T(blob(0.016, 0.016, 0.016, 54, 0, 4, 3), s * 0.03, 0.11, 0.58), DARK, 0, 54), "wet"));
  const teeth: G[] = [];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const z = 0.2 + i * 0.07, w = 0.085 - i * 0.009;
    teeth.push(surf(paint(T(R(new THREE.ConeGeometry(0.014, 0.06, 4), Math.PI, 0, 0), s * w, 0.03, z), BONE, 0, 55), "tooth"));
    if (i % 2 === 0) teeth.push(surf(paint(T(new THREE.ConeGeometry(0.012, 0.045, 4), s * (w - 0.015), -0.04 + i * 0.002, z + 0.04), BONE, 0, 56), "tooth"));
  }
  const eyes: G[] = [-1, 1].flatMap((s) => {
    const ball = surf(paint(T(blob(0.05, 0.045, 0.035, 60, 0, 6, 5), s * 0.12, 0.2, 0.12), glow, 0, 60), GLOW);
    const slit = surf(paint(T(new THREE.BoxGeometry(0.012, 0.06, 0.01), s * 0.12, 0.2, 0.152), DARK, 0, 61), "wet");
    const brow = surf(paint(T(R(blob(0.075, 0.022, 0.05, 62, 0, 6, 4), 0, 0, s * -0.4), s * 0.12, 0.255, 0.11), darker(scale, 0.2), 0.06, 62), "leather");
    return [ball, slit, brow];
  });
  const horns: G[] = [-1, 1].map((s) => {
    const h = surf(paint(R(horn(0.05, 0.42, 0.6, 6), -0.95, 0, s * 0.4), BONE, 0.06, 63), "bone");
    return T(h, s * 0.1, 0.2, -0.08);
  });
  const crest = [0, 1, 2, 3].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.03 - k * 0.003, 0.14, 4), -0.6 - k * 0.1, 0, 0), 0, 0.26 - k * 0.07, -0.14 - k * 0.07), glow, 0.05, 64 + k), GLOW));
  const cheeks: G[] = [-1, 1].map((s) => surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.12, 4), 0, 0, s * 1.3), s * 0.17, 0.08, 0.0), BONE, 0.05, 68), "bone"));
  const head = merge([skull, snout, ridge, jaw, ...nostrils, ...teeth, ...eyes, ...horns, ...crest, ...cheeks]);

  // ---- arms (pivot at the shoulder, hanging down -Y): banded, with bracers and long claws ----
  const arm = (s: number) => {
    const upper = surf(bandPaint(limb(0.085, 0.07, 0.56, 7), scale, band, 1, 0.11, 0.4, 70 + s), "leather");
    const bracer = surf(paint(T(new THREE.CylinderGeometry(0.1, 0.095, 0.2, 8, 1), 0, -0.4, 0), plateC, 0.08, 71), "metal");
    const brim = surf(paint(T(new THREE.CylinderGeometry(0.105, 0.105, 0.022, 8, 1), 0, -0.3, 0), glow, 0.03, 72), GLOW);
    const paw = surf(paint(T(blob(0.085, 0.075, 0.095, 73 + s, 0.04), 0, -0.62, 0.02), band, 0.06, 73), "leather");
    const claws: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.015, 0.1, 4), 0.6, 0, 0), k * 0.04, -0.7, 0.09), BONE, 0, 74), "tooth"));
    return merge([upper, bracer, brim, paw, ...claws]);
  };
  // ---- legs (pivot at the hip): banded thighs, iron greaves, knee spikes, big clawed feet ----
  const leg = (s: number) => {
    const thigh = surf(bandPaint(limb(0.125, 0.09, 0.52, 7), scale, band, 1, 0.1, 0.4, 80 + s), "leather");
    const greave = surf(paint(T(new THREE.CylinderGeometry(0.1, 0.095, 0.2, 8, 1), 0, -0.4, 0), plateC, 0.08, 81), "metal");
    const grim = surf(paint(T(new THREE.CylinderGeometry(0.106, 0.106, 0.022, 8, 1), 0, -0.3, 0), glow, 0.03, 82), GLOW);
    const knee = surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.1, 4), Math.PI / 2, 0, 0), 0, -0.26, 0.1), BONE, 0.05, 83), "bone");
    const foot = surf(paint(T(blob(0.1, 0.06, 0.18, 84 + s, 0.04), 0, -0.57, 0.07), band, 0.06, 84), "leather");
    const toes: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.02, 0.1, 4), Math.PI / 2, 0, 0), k * 0.055, -0.58, 0.27), BONE, 0, 85), "tooth"));
    return merge([thigh, greave, grim, knee, foot, ...toes]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    at: { body: [0, 0.62, 0], head: [0, 0.86, 0.06], armL: [0.4, 0.62, 0], armR: [-0.4, 0.62, 0], legL: [0.17, 0.62, 0], legR: [-0.17, 0.62, 0] },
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
