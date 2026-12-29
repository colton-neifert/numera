/**
 * Run 475 FROSTMAWS (polished in 475b after review: the first pass read as a round teddy bear made of blobs).
 * An original big, tough walrus-man warrior of the snowy north: broad shoulders and a thick neck, a heavy hide vest
 * with a fur cape over the back, wrinkly grey-brown walrus hide with crease lines, a broad whiskered muzzle,
 * small eyes under heavy brows, and two long ivory tusks hanging straight down from the mouth, clearly visible from
 * the front. Arms and legs are limbs (upper arm / forearm / hand with fingers; thigh / shin / flat flipper foot), not
 * stacked balls. Ice crystals only on the shoulders and the weapon. Same six-part rig as the other soldiers.
 * Faces +Z, feet at y = 0, about 1.95 m tall. One geometry set per tier.
 * tier colours: armor = hide, trim = leather vest / straps, cloth = ice glow (shoulder crystals).
 */
import * as THREE from "three";
import { blob, lathe, limb, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import { bandPaint, darker, lighter } from "./soldierPaint";
import type { SoldierRig } from "./rustbackModel";
import { furTufts } from "./furTufts557";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const TUSK = "#f2ead0", DARK = "#14100e", CLAW = "#2a2220";
const HIDE: readonly [number, number, number] = [0.72, 0, 0];
const GLOW: readonly [number, number, number] = [1, 0, 2.2];

/** NUM-96: slight horizontal slimming of the Frostmaw torso/belly so it never clips through the arms. */
export const SLIM_X = 0.86;

function build(tier: number): SoldierRig {
  const t = kindOf("frostmaw").tiers[tier] ?? kindOf("frostmaw").tiers[0]!;
  const { armor: hide, trim, cloth: ice } = t;
  const hideD = darker(hide, 0.12);
  const hideL = lighter(hide, 0.1, -0.04);
  const crease = darker(hide, 0.2);
  const vest = trim;
  const vestD = darker(trim, 0.1);
  const furCape = darker(trim, 0.02);
  const furCapeL = lighter(trim, 0.12);

  // ---- body (pivot at the hips): broad chest tapering to the waist, crease bands, hide vest, fur cape, thick neck ----
  const torso = surf(bandPaint(lathe([[0.0, -0.14], [0.32, -0.12], [0.37, 0.02], [0.4, 0.2], [0.52, 0.46], [0.62, 0.64], [0.54, 0.78], [0.32, 0.86], [0.0, 0.88]], 14), hide, crease, 1, 0.13, 0.16, 2), HIDE);
  torso.scale(SLIM_X, 1, 0.78);
  const neck = surf(bandPaint(lathe([[0.0, 0], [0.27, 0], [0.26, 0.16], [0.24, 0.28]], 12), hide, crease, 1, 0.08, 0.2, 3), HIDE);
  neck.scale(1, 1, 0.9);
  neck.translate(0, 0.78, 0.02);
  const folds: G[] = [0.08, 0.3, 0.5].map((y, k) => {
    const f = surf(paint(T(R(new THREE.TorusGeometry(0.4 + k * 0.04, 0.018, 4, 16), Math.PI / 2, 0, 0), 0, y, 0), crease, 0.04, 5 + k), HIDE);
    f.scale(SLIM_X, 1, 0.8);
    return f;
  });
  // hide vest: open at the front in a V, over the belly
  const vestG = surf(paint2(lathe([[0.4, 0.0], [0.47, 0.12], [0.55, 0.44], [0.58, 0.6], [0.5, 0.72]], 14), vestD, vest, 0.0, 0.7, 8), "leather");
  vestG.scale(1.03 * SLIM_X, 1, 0.82);
  const vestEdge = surf(paint(T(new THREE.BoxGeometry(0.05, 0.56, 0.03), 0, 0.36, 0.41), darker(vest, 0.16), 0.04, 9), "leather");
  const vestL = surf(paint(T(R(new THREE.BoxGeometry(0.05, 0.36, 0.03), 0, 0, 0.55), -0.14, 0.5, 0.4), darker(vest, 0.16), 0.04, 10), "leather");
  const vestR = surf(paint(T(R(new THREE.BoxGeometry(0.05, 0.36, 0.03), 0, 0, -0.55), 0.14, 0.5, 0.4), darker(vest, 0.16), 0.04, 10), "leather");
  const beltB = surf(paint(lathe([[0.44, -0.02], [0.47, 0.06], [0.44, 0.09]], 14), darker(vest, 0.18), 0.05, 11), "leather");
  beltB.scale(SLIM_X, 1, 0.82);
  const buckle = surf(paint(T(new THREE.BoxGeometry(0.12, 0.1, 0.04), 0, 0.03, 0.39), "#c8b070", 0.04, 12), "metal");
  // fur cape over the back and shoulders
  const cape = surf(bandPaint(new THREE.CylinderGeometry(0.56, 0.62, 0.86, 12, 3, true, Math.PI * 0.55, Math.PI * 0.9), furCape, furCapeL, 0, 0.5, 0.5, 13), "fur");
  cape.scale(SLIM_X, 1, 1);
  cape.translate(0, 0.36, 0);
  const capeTop = surf(bandPaint(lathe([[0.3, 0.86], [0.5, 0.84], [0.62, 0.76], [0.6, 0.68], [0.44, 0.72]], 14), furCape, furCapeL, 1, 0.1, 0.3, 14), "fur");
  capeTop.scale(SLIM_X, 1, 0.86);
  const capeFringe: G[] = [];
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i - 3) * 0.36;
    const g = surf(paint(petal(0.07, 0.22, 0.4, 4), i % 2 ? furCape : furCapeL, 0.1, 15 + i), "fur");
    R(g, Math.PI, 0, 0);
    g.rotateY(a);
    capeFringe.push(T(g, Math.sin(a) * 0.6, -0.06, Math.cos(a) * 0.5));
  }
  // shoulder crystals: a few ice shards on each shoulder only
  const crystals: G[] = [-1, 1].flatMap((s) => [0, 1, 2].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.045 - k * 0.008, 0.26 - k * 0.06, 5), -0.2, 0, s * (0.5 + k * 0.25)), s * (0.46 + k * 0.06), 0.84, -0.06 + k * 0.08), ice, 0.04, 24 + k), GLOW)));
  const body = merge([torso, neck, ...folds, vestG, vestEdge, vestL, vestR, beltB, buckle, cape, capeTop, ...capeFringe, ...crystals]);

  // ---- head (pivot at the neck): wide flat skull, broad whiskered muzzle, small eyes, long tusks hanging down ----
  const skull = surf(paint2(blob(0.26, 0.27, 0.26, 50, 0.03), hide, hideL, 0.02, 0.3, 50), HIDE);
  T(skull, 0, 0.19, -0.03);
  // Run 476: no separate brow piece; the old dark brow read as a helmet brim / visor band across the eyes.
  const muzzle: G[] = [-1, 1].map((s) => surf(paint(T(blob(0.16, 0.13, 0.13, 51, 0.03), s * 0.1, 0.1, 0.24), hideL, 0.05, 51), HIDE));
  const chin = surf(paint(T(blob(0.2, 0.08, 0.1, 53, 0.03), 0, -0.02, 0.22), hideL, 0.05, 53), HIDE);
  const nose = surf(paint(T(blob(0.075, 0.045, 0.04, 52, 0.02), 0, 0.2, 0.35), DARK, 0.03, 52), "wet");
  const mouth = surf(paint(T(new THREE.BoxGeometry(0.2, 0.016, 0.02), 0, 0.0, 0.35), darker(hide, 0.3), 0, 54), "wet");
  const dots: G[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) dots.push(surf(paint(T(blob(0.013, 0.013, 0.01, 55 + k, 0, 4, 3), s * (0.045 + (k % 3) * 0.05), 0.04 + Math.floor(k / 3) * 0.05, 0.355), "#6a5e50", 0, 55), "wet"));
  const whiskers: G[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) whiskers.push(surf(paint(T(R(new THREE.ConeGeometry(0.007, 0.26 - k * 0.02, 3), 0, 0, s * (1.5 - k * 0.12)), s * 0.24, 0.1 - k * 0.03, 0.3), "#e8e0c8", 0, 66 + k), "tooth"));
  // tusks: long, slightly curved, hanging down from the muzzle, tips below the chest
  const tusks: G[] = [-1, 1].map((s) => {
    const g = new THREE.ConeGeometry(0.075, 0.74, 8, 6);
    g.translate(0, -0.37, 0);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setZ(i, p.getZ(i) + 0.12 * (y / -0.74) ** 2);
      p.setX(i, p.getX(i) + s * 0.05 * (y / -0.74) ** 2);
    }
    g.computeVertexNormals();
    return surf(paint(T(g, s * 0.105, 0.02, 0.385), TUSK, 0.04, 72), "bone");
  });
  const eyes: G[] = [-1, 1].flatMap((s) => {
    const socket = surf(paint(T(blob(0.04, 0.034, 0.014, 73, 0, 6, 4), s * 0.14, 0.255, 0.222), crease, 0, 73), HIDE);
    const e = surf(paint(T(blob(0.022, 0.024, 0.018, 74, 0, 5, 4), s * 0.14, 0.255, 0.232), DARK, 0, 74), "wet");
    const shine = surf(paint(T(blob(0.006, 0.006, 0.004, 75, 0, 4, 3), s * 0.14 + 0.007, 0.263, 0.247), "#ffffff", 0, 75), "glow");
    const b = socket;
    return [e, shine, b];
  });
  const ears: G[] = [-1, 1].map((s) => surf(paint(T(blob(0.04, 0.04, 0.03, 78, 0.1), s * 0.26, 0.19, -0.04), hideD, 0.05, 78), HIDE));
  const headFolds: G[] = [0.12, 0.2].map((y, k) => surf(paint(T(R(new THREE.TorusGeometry(0.24, 0.012, 4, 14, Math.PI * 0.9), Math.PI / 2, 0, Math.PI * 0.05), 0, y, -0.04), crease, 0.04, 79 + k), HIDE));
  const crown: G[] = tier === 2 ? [0, 1, 2, 3, 4].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.2 - Math.abs(k - 2) * 0.04, 5), 0, 0, (k - 2) * 0.22), (k - 2) * 0.09, 0.44, 0.0), ice, 0.04, 80 + k), GLOW)) : [];
  const head = merge([skull, ...muzzle, chin, nose, mouth, ...dots, ...whiskers, ...tusks, ...eyes, ...ears, ...headFolds, ...crown]);

  // ---- arms (pivot at the shoulder): upper arm, forearm with leather bracer, a hand with fingers ----
  const arm = (s: number) => {
    const upper = surf(bandPaint(limb(0.16, 0.13, 0.36, 8), hide, crease, 1, 0.11, 0.2, 84 + s), HIDE);
    upper.translate(0, -0.04, 0);
    const elbow = surf(paint(T(blob(0.125, 0.1, 0.125, 85, 0.03), 0, -0.36, 0), hideD, 0.05, 85), HIDE);
    const fore = surf(bandPaint(limb(0.125, 0.11, 0.26, 8), hide, crease, 1, 0.09, 0.2, 86 + s), HIDE);
    fore.translate(0, -0.4, 0);
    const bracer = surf(paint(T(new THREE.CylinderGeometry(0.135, 0.125, 0.16, 9, 1), 0, -0.52, 0), vest, 0.05, 87), "leather");
    const strap = surf(paint(T(new THREE.TorusGeometry(0.137, 0.014, 4, 10).rotateX(Math.PI / 2), 0, -0.52, 0), darker(vest, 0.2), 0.04, 88), "leather");
    const palm = surf(paint(T(blob(0.12, 0.12, 0.09, 89 + s, 0.03), 0, -0.7, 0.02), hideD, 0.05, 89), HIDE);
    const fingers: G[] = [-1.5, -0.5, 0.5, 1.5].map((k) => surf(paint(T(limb(0.03, 0.026, 0.11, 5), k * 0.055, -0.8, 0.04), hideD, 0.04, 90), HIDE));
    const thumb = surf(paint(T(R(limb(0.034, 0.028, 0.1, 5), 0, 0, -s * 0.9), s * 0.12, -0.72, 0.05), hideD, 0.04, 91), HIDE);
    const claws: G[] = [-1.5, -0.5, 0.5, 1.5].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.014, 0.06, 4), Math.PI, 0, 0), k * 0.055, -0.9, 0.05), CLAW, 0, 92), "tooth"));
    return merge([upper, elbow, fore, bracer, strap, palm, ...fingers, thumb, ...claws]);
  };
  // ---- legs (pivot at the hip): thigh, shin, flat flipper foot with toes ----
  const leg = (s: number) => {
    const thigh = surf(bandPaint(limb(0.2, 0.16, 0.32, 8), hide, crease, 1, 0.12, 0.2, 94 + s), HIDE);
    thigh.translate(0, -0.02, 0);
    const knee = surf(paint(T(blob(0.15, 0.09, 0.15, 95, 0.03), 0, -0.32, 0.01), hideD, 0.05, 95), HIDE);
    const shin = surf(bandPaint(limb(0.15, 0.13, 0.24, 8), hide, crease, 1, 0.09, 0.2, 96 + s), HIDE);
    shin.translate(0, -0.34, 0);
    const wrap = surf(paint(T(new THREE.CylinderGeometry(0.15, 0.145, 0.14, 9, 1), 0, -0.47, 0), vest, 0.05, 97), "leather");
    const foot = surf(paint(T(blob(0.17, 0.06, 0.28, 98 + s, 0.03), 0, -0.58, 0.1), hideD, 0.05, 98), HIDE);
    const toes: G[] = [-1.5, -0.5, 0.5, 1.5].map((k) => surf(paint(T(R(limb(0.04, 0.03, 0.1, 5), Math.PI / 2, 0, 0), k * 0.075, -0.58, 0.36), hideD, 0.04, 99), HIDE));
    const claws: G[] = [-1.5, -0.5, 0.5, 1.5].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.018, 0.07, 4), Math.PI / 2, 0, 0), k * 0.075, -0.59, 0.45), CLAW, 0, 100), "tooth"));
    return merge([thigh, knee, shin, wrap, foot, ...toes, ...claws]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    fur: furTufts("frostmaw", kindOf("frostmaw").tiers[tier]?.armor ?? "#6e6258", body)[0], // Run 557
    at: { body: [0, 0.66, 0], head: [0, 0.98, 0.04], armL: [0.6, 0.7, 0], armR: [-0.6, 0.7, 0], legL: [0.24, 0.64, 0], legR: [-0.24, 0.64, 0] },
    handR: [0, -0.74, 0.05],
    handL: [0.1, -0.5, 0.08],
    height: 1.95,
  };
}

const cache = new Map<number, SoldierRig>();
export function frostmawRig(tier: number): SoldierRig {
  let r = cache.get(tier);
  if (!r) {
    r = build(tier);
    cache.set(tier, r);
  }
  return r;
}
