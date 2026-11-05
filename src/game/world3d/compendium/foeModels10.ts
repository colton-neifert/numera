/**
 * Run 177 COMPENDIUM batch 10 (scary): Whirlgust, Bubble Clutch, Finfolk Raider, Finfolk Spearman, Mossgolem, Thornhulk.
 */
import * as THREE from "three";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const fangRow = (n: number, w: number, len: number, y: number, z: number, col: string, seed: number) =>
  Array.from({ length: n }, (_, i) => T(R(paint(horn(0.025 + len * 0.12, len, 0, 4), col, 0.03, seed + i), Math.PI, 0, 0), (i / Math.max(1, n - 1) - 0.5) * w, y, z));
const stub = () => paint(blob(0.01, 0.01, 0.01, 99, 0), "#000000", 0, 99);

/** Whirlgust: snarling wind funnel (Tornado card). */
export function whirlgust(): ModelDef {
  const wind = "#b0d8f0", dark = "#406080", eyeC = "#ff5030", core = "#fff090"; // WHIRL_FID
  const funnel = paint2(lathe([[0.08, 0], [0.18, 0.2], [0.35, 0.55], [0.55, 0.95], [0.7, 1.35], [0.75, 1.55], [0, 1.6]], 12), dark, wind, 0, 1.2, 1);
  const top = T(paint(blob(0.55, 0.12, 0.55, 2, 0.06), wind, 0.08, 2), 0, 1.55, 0);
  const glow = T(paint(blob(0.18, 0.08, 0.18, 3, 0), core, 0.05, 3), 0, 1.55, 0);
  const streaks = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2;
    return T(R(paint(petal(0.12, 0.55, 0.2, 4), i % 2 ? wind : "#d0e8ff", 0.07, 4 + i), 0.3, a, 0.4), Math.sin(a) * 0.35, 0.7 + (i % 3) * 0.25, Math.cos(a) * 0.35);
  });
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#100808", 12 + s, s).map((g) => T(g, s * 0.18, 1.15, 0.45)));
  const brow = T(paint(blob(0.28, 0.04, 0.05, 14, 0), dark, 0.03, 14), 0, 1.28, 0.45);
  const teeth = fangRow(5, 0.28, 0.09, 0.95, 0.48, "#f0e8d0", 15);
  const bodyG = merge([funnel, top, glow, ...streaks, ...eyes, brow, ...teeth]);
  return {
    height: 2.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Bubble Clutch: mean bubble cluster (Bubbles card). */
export function bubbleclutch(): ModelDef {
  const bub = "#70d8f8", dark = "#186080", eyeC = "#ff6030"; // BUBBLE_FID
  const main = paint2(blob(0.4, 0.38, 0.4, 1, 0.08), "#a0e0ff", bub, -0.2, 0.25, 1);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#041018", 2 + s, s).map((g) => T(g, s * 0.14, 0.08, 0.35)));
  const brow = T(paint(blob(0.22, 0.04, 0.04, 4, 0), dark, 0.03, 4), 0, 0.18, 0.35);
  const teeth = fangRow(4, 0.18, 0.07, -0.1, 0.38, "#f0e8d0", 5);
  const mainG = merge([main, ...eyes, brow, ...teeth]);
  const satellite = (s: number, y: number, z: number, sc: number) => {
    const g = paint(blob(0.16 * sc, 0.15 * sc, 0.16 * sc, 10 + s, 0.05), bub, 0.08, 10 + s);
    const e = eye(0.04 * sc, eyeC, "#041018", 20 + s, s > 0 ? 1 : -1).map((x) => T(x, 0.02, 0.02, 0.12 * sc));
    return T(merge([g, ...e]), s * 0.35, y, z);
  };
  const bodyG = merge([mainG, satellite(-1, -0.05, -0.15, 0.9), satellite(1, 0.15, -0.2, 0.7), satellite(0.3, -0.25, 0.15, 0.55)]);
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.45, 0] },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

function finfolkBase(spear: boolean): ModelDef {
  const skin = "#2a8a9a", belly = "#c8e0d0", dark = "#1a4a55", fin = "#e08030", eyeC = "#ffe020", wrap = "#d8c8a0";
  const torso = paint2(lathe([[0, 0], [0.28, 0.02], [0.38, 0.22], [0.4, 0.5], [0.34, 0.72], [0.22, 0.88], [0, 0.92]], 11), belly, skin, 0.1, 0.55, 1);
  const belt = T(paint(lathe([[0.4, 0], [0.42, 0.08], [0.38, 0.1]], 10), wrap, 0.05, 2), 0, 0.18, 0);
  const torsoG = merge([torso, belt]);
  const skull = paint2(blob(0.32, 0.28, 0.34, 3, 0.05), belly, skin, -0.15, 0.2, 3);
  const crest = T(R(paint(petal(0.14, 0.4, 0.25, 5), fin, 0.06, 4), -0.5, 0, 0), 0, 0.25, -0.05);
  const sideFins = [-1, 1].map((s) => T(R(paint(petal(0.1, 0.28, 0.2, 4), fin, 0.05, 5 + s), 0, 0, s * -1.1), s * 0.28, 0.05, -0.05));
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#100808", 8 + s, s).map((g) => T(g, s * 0.12, 0.06, 0.28)));
  const brow = T(paint(blob(0.22, 0.04, 0.05, 10, 0), dark, 0.03, 10), 0, 0.16, 0.28);
  const snout = T(paint(blob(0.14, 0.1, 0.12, 11, 0.03), "#c07040", 0.05, 11), 0, -0.05, 0.32);
  const teeth = fangRow(4, 0.16, 0.06, -0.12, 0.34, "#f0e8d0", 12);
  const headG = merge([skull, crest, ...sideFins, ...eyes, brow, snout, ...teeth]);
  const arm = () => merge([
    paint(limb(0.09, 0.07, 0.45, 6), skin, 0.06, 20),
    T(paint(blob(0.1, 0.08, 0.1, 21, 0.03), belly, 0.04, 21), 0, -0.5, 0),
    ...[-1, 0, 1].map((i) => T(R(paint(horn(0.02, 0.1, 0.2, 4), dark, 0.03, 22 + i), Math.PI, 0, i * 0.3), i * 0.03, -0.58, 0.02)),
  ]);
  let armR = arm();
  if (spear) {
    const sp = merge([
      T(paint(limb(0.025, 0.025, 1.15, 5), "#6a5a40", 0.06, 30), 0, 0.15, 0),
      T(R(paint(petal(0.08, 0.28, 0.15, 4), "#c0c8d0", 0.04, 31), 0, 0, 0), 0, 0.75, 0),
    ]);
    R(sp, Math.PI / 2, 0, 0); T(sp, 0, -0.45, 0.05);
    armR = merge([armR, sp]);
  }
  const leg = merge([paint(limb(0.11, 0.09, 0.32, 6), skin, 0.06, 35), T(paint(blob(0.12, 0.06, 0.18, 36, 0.03), dark, 0.04, 36), 0, -0.38, 0.05)]);
  return {
    height: spear ? 1.95 : 1.8,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.95, 0.04], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.4, 0.7, 0], parent: "body" },
      { name: "armR", geo: armR, at: [0.4, 0.7, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.16, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.16, 0.02, 0], parent: "body" },
    ],
  };
}
export const finfolk = () => finfolkBase(false);
export const finfolkspear = () => finfolkBase(true);

/** Mossgolem: mossy plant golem with glowing core (Plant Golem moss card). */
export function mossgolem(): ModelDef {
  const moss = "#3a7a2a", dark = "#1a4010", core = "#ff6020", eyeC = "#ff3020", bark = "#5a4a28";
  const torso = paint2(lathe([[0, 0], [0.45, 0.02], [0.58, 0.3], [0.6, 0.65], [0.48, 0.95], [0.3, 1.12], [0, 1.16]], 12), dark, moss, 0.1, 0.7, 1);
  const plates = [0, 1, 2].map((i) => T(paint(blob(0.35 - i * 0.04, 0.12, 0.15, 2 + i, 0.04), bark, 0.06, 2 + i), 0, 0.35 + i * 0.25, 0.45));
  const gem = T(paint(blob(0.12, 0.12, 0.08, 6, 0), core, 0.05, 6), 0, 0.7, 0.55);
  const torsoG = merge([torso, ...plates, gem]);
  const head = paint2(blob(0.28, 0.24, 0.28, 8, 0.05), dark, moss, -0.2, 0.2, 8);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#200400", 9 + s, s).map((g) => T(g, s * 0.1, 0.04, 0.24)));
  const brow = T(paint(blob(0.2, 0.04, 0.05, 11, 0), dark, 0.03, 11), 0, 0.14, 0.24);
  const teeth = fangRow(3, 0.14, 0.06, -0.1, 0.26, "#e8e0c0", 12);
  const mossHair = [0, 1, 2].map((i) => T(R(paint(petal(0.1, 0.25, 0.3, 4), moss, 0.06, 14 + i), -0.6, 0, (i - 1) * 0.5), (i - 1) * 0.1, 0.2, -0.05));
  const headG = merge([head, ...eyes, brow, ...teeth, ...mossHair]);
  const arm = () => merge([paint(limb(0.16, 0.14, 0.55, 7), moss, 0.08, 20), T(paint(blob(0.18, 0.14, 0.18, 21, 0.04), dark, 0.05, 21), 0, -0.62, 0)]);
  const leg = merge([paint(limb(0.18, 0.15, 0.35, 7), moss, 0.08, 25), T(paint(blob(0.18, 0.1, 0.24, 26, 0.03), dark, 0.05, 26), 0, -0.42, 0.05)]);
  return {
    height: 2.4,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.5, 0] },
      { name: "head", geo: headG, at: [0, 1.2, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.58, 0.95, 0], parent: "body" },
      { name: "armR", geo: arm(), at: [0.58, 0.95, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.22, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.22, 0.02, 0], parent: "body" },
    ],
  };
}

/** Thornhulk: stone-leaf plant golem (Plant Golem stone-leaf card). */
export function thornhulk(): ModelDef {
  const stone = "#6a6858", dark = "#3a3828", leaf = "#4a6a30", glow = "#ffe040", eyeC = "#ff5020";
  const torso = paint2(lathe([[0, 0], [0.48, 0.02], [0.62, 0.32], [0.64, 0.7], [0.5, 1.0], [0.32, 1.18], [0, 1.22]], 12), dark, stone, 0.1, 0.75, 1);
  const pauldron = (s: number) => T(paint(blob(0.28, 0.2, 0.32, 2, 0.05), stone, 0.06, 2), s * 0.55, 1.0, 0);
  const leaves = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2;
    return T(R(paint(petal(0.12, 0.35, 0.2, 4), leaf, 0.06, 4 + i), -0.4, a, 0), Math.sin(a) * 0.4, 0.6 + (i % 2) * 0.2, Math.cos(a) * 0.4);
  });
  const gem = T(paint(blob(0.1, 0.1, 0.06, 9, 0), glow, 0.04, 9), 0, 0.55, 0.58);
  const torsoG = merge([torso, pauldron(-1), pauldron(1), ...leaves, gem]);
  const head = paint2(blob(0.26, 0.22, 0.28, 10, 0.04), dark, stone, -0.2, 0.2, 10);
  const eyes = [-1, 1].flatMap((s) => eye(0.065, eyeC, "#200400", 11 + s, s).map((g) => T(g, s * 0.1, 0.04, 0.24)));
  const brow = T(paint(blob(0.2, 0.04, 0.05, 13, 0), dark, 0.03, 13), 0, 0.14, 0.24);
  const teeth = fangRow(3, 0.12, 0.05, -0.1, 0.26, "#e8e0c0", 14);
  const headG = merge([head, ...eyes, brow, ...teeth]);
  const arm = () => merge([paint(limb(0.17, 0.14, 0.55, 7), stone, 0.08, 20), T(paint(blob(0.2, 0.14, 0.2, 21, 0.04), dark, 0.05, 21), 0, -0.62, 0)]);
  const leg = merge([paint(limb(0.2, 0.16, 0.36, 7), stone, 0.08, 25), T(paint(blob(0.2, 0.1, 0.26, 26, 0.03), dark, 0.05, 26), 0, -0.42, 0.05)]);
  return {
    height: 2.55,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.52, 0] },
      { name: "head", geo: headG, at: [0, 1.28, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.62, 1.0, 0], parent: "body" },
      { name: "armR", geo: arm(), at: [0.62, 1.0, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.24, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.24, 0.02, 0], parent: "body" },
    ],
  };
}
