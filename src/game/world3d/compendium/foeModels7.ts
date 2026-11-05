/**
 * Run 177 COMPENDIUM batch 7 (scary): Glimmerbub, Hexrobe, Duskmage, Wrapwalker, Tomb Shuffler, Ironhulk.
 */
import * as THREE from "three";
import { surf, blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const fangRow = (n: number, w: number, len: number, y: number, z: number, col: string, seed: number, up = false) =>
  Array.from({ length: n }, (_, i) => T(R(paint(horn(0.03 + len * 0.12, len, 0, 4), col, 0.03, seed + i), up ? 0 : Math.PI, 0, 0), (i / Math.max(1, n - 1) - 0.5) * w, y, z));

/** Glimmerbub: glowing skull-bubble (Bubble card). */
export function glimmerbub(): ModelDef {
  const bone = "#e8e0c8", glow = "#70e0ff", dark = "#1a2030", flame = "#a0f0ff";
  const skull = paint2(blob(0.42, 0.4, 0.4, 1, 0.05), dark, bone, -0.2, 0.3, 1);
  const sockets = [-1, 1].map((s) => T(paint(blob(0.1, 0.1, 0.06, 2, 0), dark, 0.02, 2), s * 0.14, 0.06, 0.32));
  const nose = T(paint(horn(0.04, 0.1, 0, 4), dark, 0.03, 5), 0, -0.04, 0.38);
  const teeth = fangRow(5, 0.28, 0.08, -0.18, 0.34, bone, 6);
  // GLIM_FID: softer cyan bubble aura + glow eye sockets
  const aura = T(surf(paint(blob(0.55, 0.52, 0.52, 8, 0.1), flame, 0.12, 8), "glow"), 0, 0, 0);
  const eyes2 = [-1, 1].map((s) => T(surf(paint(blob(0.08, 0.08, 0.04, 3 + s, 0, 8, 6), glow, 0.03, 3), "glow"), s * 0.14, 0.06, 0.38));
  const bodyG = merge([aura, skull, ...sockets, ...eyes2, nose, ...teeth]);
  const wing = (side: number) => merge([
    T(R(paint(petal(0.18, 0.55, 0.15, 5), glow, 0.06, 10), 0, 0, -side * 1.2), 0, 0, 0),
    T(R(paint(petal(0.12, 0.4, 0.12, 4), flame, 0.05, 11), 0.2, 0, -side * 1.0), side * 0.05, -0.1, -0.1),
  ]);
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: wing(-1), at: [-0.35, 0.05, -0.05], parent: "body" },
      { name: "wingR", geo: wing(1), at: [0.35, 0.05, -0.05], parent: "body" },
    ],
  };
}

/** Hexrobe: teleporting purple wizard (Wizzrobe card).
 * HEX_FID2: humanoid Wizzrobe — tall purple pointed hat with gold band, bushy white beard,
 * pale face, gold monocle, purple robe + gold sash, bright cyan ice staff (not a pink pear ghost). */
export function hexrobe(): ModelDef {
  const robe = "#6a2a9a", robeD = "#3a1458", gold = "#d4a020", goldD = "#a07818";
  const skin = "#e8d0b8", beard = "#f8f4ec", cuff = "#efe4d0", ice = "#48c8ff", iceH = "#e0ffff";
  // tall conical robe
  const body = paint2(lathe([[0.1, -0.9], [0.4, -0.78], [0.44, -0.25], [0.34, 0.2], [0.22, 0.5], [0.16, 0.62]], 12), robeD, robe, -0.9, 0.35, 1);
  // tall pointed hat with wide brim + gold band
  const brim = T(paint(blob(0.46, 0.035, 0.46, 2, 0), robe, 0.04, 2), 0, 0.7, 0);
  const coneH = T(paint2(lathe([[0.015, 0.7], [0.18, 0.45], [0.24, 0.1], [0.2, 0]], 10), robeD, robe, 0, 0.6, 3), 0, 0.72, -0.02);
  const tip = T(R(paint(horn(0.07, 0.32, -0.4, 5), robe, 0.04, 4), -0.55, 0, 0), 0, 1.38, -0.08);
  const band = T(paint(blob(0.22, 0.04, 0.22, 5, 0), gold, 0.03, 5), 0, 0.78, 0);
  // pale face tucked under brim
  const face = T(paint(blob(0.15, 0.13, 0.12, 6, 0.015), skin, 0.04, 6), 0, 0.55, 0.2);
  // bushy white beard — big and in front (card)
  const beardG = merge([
    T(paint(blob(0.18, 0.16, 0.14, 7, 0.04), beard, 0.05, 7), 0, 0.38, 0.24),
    T(paint(blob(0.12, 0.14, 0.1, 8, 0.03), beard, 0.04, 8), 0, 0.28, 0.28),
    T(paint(blob(0.08, 0.1, 0.07, 9, 0.02), beard, 0.03, 9), 0, 0.18, 0.26),
  ]);
  // small gold monocle (right eye) — rim only, not a giant bubble
  const monocleRim = T(paint(blob(0.048, 0.048, 0.012, 10, 0), gold, 0.02, 10), 0.07, 0.58, 0.3);
  const eyes = [
    T(surf(paint(blob(0.032, 0.036, 0.018, 11, 0), "#2a1810", 0.02, 11), "wet"), -0.06, 0.58, 0.3),
    T(surf(paint(blob(0.028, 0.03, 0.012, 12, 0), "#1a1008", 0.015, 12), "wet"), 0.07, 0.58, 0.305),
  ];
  const sash = T(paint(blob(0.38, 0.045, 0.32, 13, 0), goldD, 0.03, 13), 0, -0.05, 0.06);
  const bodyG = merge([body, brim, coneH, tip, band, face, beardG, monocleRim, ...eyes, sash]);
  const arm = (side: number) => merge([
    T(R(paint(limb(0.07, 0.09, 0.4, 6), robe, 0.05, 20), 0, 0, side * 0.9), 0, 0, 0),
    T(paint(blob(0.11, 0.07, 0.11, 21, 0.02), cuff, 0.04, 21), side * 0.32, -0.16, 0.04),
    T(paint(blob(0.065, 0.055, 0.065, 22, 0.02), skin, 0.03, 22), side * 0.34, -0.24, 0.05),
  ]);
  // cyan ice staff: short wood shaft from the cuff, big cyan crystal tip in front of the hand
  const staff = merge([
    T(paint(limb(0.028, 0.028, 0.55, 5), "#5a3a18", 0.05, 30), 0.36, -0.05, 0.12),
    T(surf(paint(blob(0.11, 0.16, 0.11, 31, 0.03), ice, 0.06, 31), "glow"), 0.4, 0.28, 0.18),
    T(surf(paint(blob(0.06, 0.09, 0.06, 32, 0), iceH, 0.04, 32), "glow"), 0.4, 0.42, 0.2),
  ]);
  return {
    height: 1.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.9, 0] },
      { name: "wingL", geo: arm(-1), at: [-0.3, 0.35, 0], parent: "body" },
      { name: "wingR", geo: merge([arm(1), staff]), at: [0.3, 0.35, 0], parent: "body" },
    ],
  };
}

/** Duskmage: dark-robed caster with a wooden staff (Dark Wizard card).
 * DUSK_FID2: humanoid Dark Wizard — tall dark-blue pointed hat with gold band, pale pointed
 * face, dark-blue robe + bright yellow sash, gnarled wooden staff (not a purple pear ghost). */
export function duskmage(): ModelDef {
  const robe = "#1a2048", robeD = "#0c1028", gold = "#d4a020", yellow = "#e8c028";
  const skin = "#e0d0b8", wood = "#6a4420", woodD = "#3a2410";
  const body = paint2(lathe([[0.1, -0.9], [0.4, -0.78], [0.44, -0.25], [0.34, 0.2], [0.22, 0.5], [0.16, 0.62]], 12), robeD, robe, -0.9, 0.35, 1);
  const brim = T(paint(blob(0.46, 0.035, 0.46, 2, 0), robe, 0.04, 2), 0, 0.6, 0);
  const coneH = T(paint2(lathe([[0.015, 0.7], [0.18, 0.45], [0.24, 0.1], [0.2, 0]], 10), robeD, robe, 0, 0.6, 3), 0, 0.62, -0.02);
  const tip = T(R(paint(horn(0.07, 0.32, -0.4, 5), robe, 0.04, 4), -0.55, 0, 0), 0, 1.28, -0.08);
  const band = T(paint(blob(0.22, 0.04, 0.22, 5, 0), gold, 0.03, 5), 0, 0.68, 0);
  const face = T(paint(blob(0.14, 0.16, 0.12, 6, 0.015), skin, 0.04, 6), 0, 0.46, 0.2);
  // pointed chin / slight smirk
  const chin = T(paint(blob(0.06, 0.08, 0.05, 7, 0.01), skin, 0.03, 7), 0, 0.34, 0.24);
  const eyes = [-1, 1].map((s) => T(surf(paint(blob(0.03, 0.034, 0.016, 10 + s, 0), "#1a1008", 0.015, 10), "wet"), s * 0.06, 0.5, 0.3));
  const mouth = T(paint(blob(0.05, 0.012, 0.02, 12, 0), "#3a2018", 0.02, 12), 0, 0.4, 0.3);
  // bright yellow sash (card)
  const sash = T(paint(blob(0.4, 0.06, 0.34, 13, 0), yellow, 0.03, 13), 0, -0.02, 0.06);
  const bodyG = merge([body, brim, coneH, tip, band, face, chin, ...eyes, mouth, sash]);
  const arm = (side: number) => merge([
    T(R(paint(limb(0.07, 0.09, 0.4, 6), robe, 0.05, 20), 0, 0, side * 0.9), 0, 0, 0),
    T(paint(blob(0.07, 0.06, 0.07, 22, 0.02), skin, 0.03, 22), side * 0.34, -0.24, 0.05),
  ]);
  // gnarled wooden staff — forked tip stays on the shaft (card)
  const staff = merge([
    T(paint(limb(0.03, 0.03, 0.95, 5), wood, 0.06, 30), 0.36, -0.1, 0.12),
    T(paint(blob(0.045, 0.045, 0.045, 31, 0.02), woodD, 0.04, 31), 0.36, 0.4, 0.12),
    T(R(paint(horn(0.03, 0.14, 0.35, 5), woodD, 0.04, 32), 0.3, 0, 0.6), 0.36, 0.48, 0.14),
    T(R(paint(horn(0.028, 0.12, -0.25, 5), wood, 0.04, 33), 0.2, 0, -0.6), 0.36, 0.46, 0.1),
  ]);
  return {
    height: 1.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.9, 0] },
      { name: "wingL", geo: arm(-1), at: [-0.3, 0.35, 0], parent: "body" },
      { name: "wingR", geo: merge([arm(1), staff]), at: [0.3, 0.35, 0], parent: "body" },
    ],
  };
}

/** Wrapwalker: bandaged tomb walker (Gibdo card). */
export function wrapwalker(): ModelDef {
  // WRAP_FID: brighter cream mummy wraps vs Redead/Gibdo card
  const wrap = "#e8dcc0", dark = "#6a5a40", stain = "#a89060", eyeC = "#ff6a28";
  const torso = paint2(lathe([[0, 0], [0.32, 0.02], [0.4, 0.25], [0.42, 0.55], [0.36, 0.78], [0.24, 0.92], [0, 0.96]], 10), dark, wrap, 0.1, 0.7, 1);
  const bands = [0, 1, 2, 3, 4].map((i) => T(R(paint(lathe([[0.42 - i * 0.01, 0], [0.43, 0.06], [0.42, 0.08]], 10), i % 2 ? stain : wrap, 0.07, 2 + i), (i % 2) * 0.3 - 0.15, 0, 0), 0, 0.12 + i * 0.16, 0));
  const torsoG = merge([torso, ...bands]);
  const skull = paint2(blob(0.28, 0.3, 0.28, 10, 0.05), dark, wrap, -0.2, 0.2, 10);
  const wrapsH = [0, 1].map((i) => T(R(paint(petal(0.08, 0.35, 0.4, 4), wrap, 0.06, 11 + i), -0.4 + i * 0.2, 0, i * 0.5), (i - 0.5) * 0.15, 0.2, -0.1));
  const eyes = [-1, 1].flatMap((s) => eye(0.06, eyeC, "#200400", 13 + s, s).map((g) => T(g, s * 0.1, 0.04, 0.24)));
  const mouth = T(paint(blob(0.1, 0.05, 0.04, 15, 0), "#1a1008", 0.02, 15), 0, -0.12, 0.24);
  const teeth = fangRow(4, 0.14, 0.05, -0.1, 0.26, "#e8e0c8", 16);
  const headG = merge([skull, ...wrapsH, ...eyes, mouth, ...teeth]);
  const arm = () => merge([
    paint(limb(0.09, 0.07, 0.55, 6), wrap, 0.07, 20),
    T(paint(lathe([[0.1, 0], [0.11, 0.2], [0.1, 0.22]], 7), stain, 0.05, 21), 0, -0.3, 0),
    ...[-1, 0, 1].map((i) => T(R(paint(horn(0.02, 0.12, 0.3, 4), dark, 0.03, 22 + i), Math.PI, 0, i * 0.25), i * 0.035, -0.6, 0.02)),
  ]);
  const leg = merge([paint(limb(0.11, 0.09, 0.38, 6), wrap, 0.07, 30), T(paint(blob(0.12, 0.06, 0.18, 31, 0.03), dark, 0.04, 31), 0, -0.42, 0.05)]);
  return {
    height: 1.9,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.48, 0] },
      { name: "head", geo: headG, at: [0, 1.05, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.42, 0.78, 0.02], parent: "body" },
      { name: "armR", geo: arm(), at: [0.42, 0.78, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.16, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.16, 0.02, 0], parent: "body" },
    ],
  };
}

/** Tomb Shuffler: slow clay mummy (Mummy card). */
export function tombshuffler(): ModelDef {
  // TOMB_FID: pale clay mummy + brighter wraps
  const clay = "#b8a070", dark = "#5a4a30", wrap = "#ebe4c8", eyeC = "#ff8028";
  const torso = paint2(lathe([[0, 0], [0.34, 0.02], [0.44, 0.28], [0.46, 0.58], [0.38, 0.82], [0.26, 0.96], [0, 1.0]], 10), dark, clay, 0.1, 0.7, 1);
  const wraps = [0, 1, 2].map((i) => T(paint(lathe([[0.46, 0], [0.47, 0.07], [0.46, 0.09]], 10), wrap, 0.06, 2 + i), 0, 0.2 + i * 0.22, 0));
  const torsoG = merge([torso, ...wraps]);
  const skull = paint(blob(0.3, 0.28, 0.3, 8, 0.05), clay, 0.06, 8);
  const eyes = [-1, 1].flatMap((s) => eye(0.065, eyeC, "#200800", 9 + s, s).map((g) => T(g, s * 0.11, 0.05, 0.26)));
  const brow = T(paint(blob(0.22, 0.04, 0.06, 11, 0), dark, 0.03, 11), 0, 0.16, 0.26);
  const mouth = T(paint(blob(0.12, 0.06, 0.04, 12, 0), "#1a1008", 0.02, 12), 0, -0.12, 0.26);
  const teeth = fangRow(3, 0.12, 0.05, -0.1, 0.28, "#e8e0c0", 13);
  const headG = merge([skull, ...eyes, brow, mouth, ...teeth]);
  const arm = () => merge([paint(limb(0.1, 0.08, 0.5, 6), clay, 0.07, 20), T(paint(blob(0.1, 0.09, 0.1, 21, 0.03), dark, 0.04, 21), 0, -0.55, 0)]);
  const leg = merge([paint(limb(0.13, 0.11, 0.36, 6), clay, 0.07, 30), T(paint(blob(0.14, 0.07, 0.2, 31, 0.03), dark, 0.04, 31), 0, -0.4, 0.05)]);
  return {
    height: 1.95,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.46, 0] },
      { name: "head", geo: headG, at: [0, 1.08, 0.04], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.46, 0.8, 0], parent: "body" },
      { name: "armR", geo: arm(), at: [0.46, 0.8, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.18, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.18, 0.02, 0], parent: "body" },
    ],
  };
}

/** Ironhulk: huge axe knight with falling armour (Iron Knuckle card). */
export function ironhulk(): ModelDef {
  const plate = "#5a5850", dark = "#2a2824", rust = "#8a5a30", glow = "#ff5020", trim = "#c0a040";
  const torso = paint2(lathe([[0, 0], [0.48, 0.02], [0.62, 0.3], [0.64, 0.65], [0.52, 0.95], [0.34, 1.12], [0, 1.16]], 12), dark, plate, 0.1, 0.75, 1);
  const belt = T(paint(lathe([[0.64, 0], [0.66, 0.1], [0.62, 0.12]], 11), rust, 0.05, 2), 0, 0.25, 0);
  const skirt = paint(lathe([[0.62, -0.4], [0.64, -0.1], [0.62, 0.1]], 10), dark, 0.1, 3);
  const torsoG = merge([torso, belt, skirt]);
  const pauldronL = paint(blob(0.34, 0.26, 0.34, 4, 0.05), plate, 0.06, 4);
  const pauldronR = paint(blob(0.34, 0.26, 0.34, 5, 0.05), plate, 0.06, 5);
  const spikes = (side: number) => [0, 1, 2].map((i) => T(R(paint(horn(0.07, 0.28, 0, 4), rust, 0.04, 6 + i), 0, 0, -side), side * (0.1 + i * 0.04), 0.1, -0.05 + i * 0.1));
  const chest = paint2(blob(0.5, 0.42, 0.2, 10, 0.04), dark, plate, -0.3, 0.3, 10);
  const helm = paint2(lathe([[0.36, 0], [0.4, 0.12], [0.38, 0.38], [0.24, 0.55], [0, 0.6]], 11), dark, plate, 0, 0.4, 12);
  const visor = T(paint(blob(0.28, 0.05, 0.07, 13, 0), "#0a0808", 0.02, 13), 0, 0.25, 0.34);
  // IRONH_FID: hot glow visor slits
  const eyes = [-1, 1].map((s) => T(surf(paint(blob(0.055, 0.03, 0.035, 14 + s, 0, 8, 6), glow, 0.03, 14), "glow"), s * 0.11, 0.25, 0.37));
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.09, 0.42, -0.4, 5), plate, 0.04, 16 + s), 0, 0, s * -0.5), s * 0.26, 0.48, 0.05));
  const headG = merge([helm, visor, ...eyes, ...horns]);
  const arm = () => merge([paint(limb(0.18, 0.15, 0.55, 7), plate, 0.07, 20), T(paint(blob(0.18, 0.15, 0.18, 21, 0.04), dark, 0.05, 21), 0, -0.62, 0.02)]);
  const axe = merge([
    T(paint(limb(0.05, 0.05, 1.3, 5), "#4a3a28", 0.08, 22), 0, 0.3, 0),
    T(R(paint(petal(0.35, 0.55, 0.25, 5), plate, 0.05, 23), 0, 0, Math.PI / 2), 0.15, 0.85, 0),
    T(paint(blob(0.1, 0.08, 0.1, 24, 0), trim, 0.04, 24), 0, 0.85, 0),
  ]);
  R(axe, Math.PI / 2, 0, 0); T(axe, 0, -0.6, 0.1);
  const leg = merge([paint(limb(0.2, 0.17, 0.4, 7), plate, 0.07, 26), T(paint(blob(0.2, 0.1, 0.28, 27, 0.03), dark, 0.04, 27), 0, -0.46, 0.06)]);
  return {
    height: 2.6,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.55, 0] },
      { name: "chest", geo: chest, at: [0, 0.65, 0.4], parent: "body" },
      { name: "pauldronL", geo: merge([pauldronL, ...spikes(-1)]), at: [-0.62, 1.0, 0], parent: "body" },
      { name: "pauldronR", geo: merge([pauldronR, ...spikes(1)]), at: [0.62, 1.0, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, 1.28, 0.04], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.65, 0.95, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(), axe]), at: [0.65, 0.95, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.26, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.26, 0.02, 0], parent: "body" },
    ],
  };
}
