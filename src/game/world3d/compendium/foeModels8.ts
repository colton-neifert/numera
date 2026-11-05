/**
 * Run 177 COMPENDIUM batch 8 (scary): Glowgulper, Snapfin, Sentinel Knight, Masked Colossus, Gullbrig, Fuse Mouse.
 */
import * as THREE from "three";
import { surf, blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const fangRow = (n: number, w: number, len: number, y: number, z: number, col: string, seed: number) =>
  Array.from({ length: n }, (_, i) => T(R(paint(horn(0.025 + len * 0.12, len, 0, 4), col, 0.03, seed + i), Math.PI, 0, 0), (i / Math.max(1, n - 1) - 0.5) * w, y, z));
const stub = () => paint(blob(0.01, 0.01, 0.01, 99, 0), "#000000", 0, 99);

export function glowgulper(): ModelDef {
  const bodyC = "#2a4a6a", dark = "#122030", glow = "#ffe040", belly = "#4a7a8a", eyeC = "#ff5020";
  const body = paint2(blob(0.35, 0.28, 0.55, 1, 0.06), belly, bodyC, -0.3, 0.2, 1);
  const finT = T(R(paint(petal(0.2, 0.4, 0.2, 5), dark, 0.06, 2), -0.3, 0, 0), 0, 0.2, -0.1);
  const fins = [-1, 1].map((s) => T(R(paint(petal(0.12, 0.28, 0.15, 4), bodyC, 0.05, 3 + s), 0, 0, s * 1.1), s * 0.3, 0, 0));
  const tail = T(R(paint(petal(0.22, 0.35, 0.15, 5), dark, 0.05, 5), 0, Math.PI, 0), 0, 0, -0.7);
  // GLOW_FID: brighter angler lure + round glow eyes (no angry lids)
  const lure = merge([
    T(paint(limb(0.02, 0.02, 0.5, 4), dark, 0.04, 6), 0, 0.18, 0.38),
    T(surf(paint(blob(0.1, 0.1, 0.1, 7, 0.02), glow, 0.06, 7), "glow"), 0, 0.5, 0.6),
  ]);
  const eyes = [-1, 1].map((s) => T(surf(paint(blob(0.055, 0.05, 0.04, 8 + s, 0, 8, 6), eyeC, 0.03, 8), "glow"), s * 0.15, 0.06, 0.42));
  const teeth = fangRow(4, 0.22, 0.08, -0.1, 0.48, "#f0e8d0", 10);
  const bodyG = merge([body, finT, ...fins, tail, lure, ...eyes, ...teeth]);
  return { height: 0.9, parts: [{ name: "body", geo: bodyG, at: [0, 0, 0] }, { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" }, { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" }] };
}

export function snapfin(): ModelDef {
  // SNAPF_FID2: green/tan land-fish (Payton Fish card) — dorsal+tail fins, yellow eyes, visible teeth
  const bodyC = "#2a7a28", dark = "#1a4a18", belly = "#e0d0a0", eyeC = "#ffe020";
  const body = paint2(blob(0.28, 0.22, 0.45, 1, 0.05), belly, bodyC, -0.25, 0.2, 1);
  const fins = [-1, 1].map((s) => T(R(paint(petal(0.1, 0.22, 0.12, 4), bodyC, 0.05, 2 + s), 0, 0, s * 1.0), s * 0.22, 0, 0.05));
  const dorsal = T(R(paint(petal(0.12, 0.26, 0.1, 4), dark, 0.05, 4), -0.4, 0, 0), 0, 0.22, -0.05);
  const tail = T(R(paint(petal(0.16, 0.28, 0.12, 4), dark, 0.05, 5), 0, Math.PI, 0), 0, 0, -0.55);
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.03, 0.08, -0.15, 4), dark, 0.04, 6 + s), -0.6, 0, s * 0.25), s * 0.1, 0.16, 0.3));
  const eyes = [-1, 1].map((s) => T(surf(paint(blob(0.05, 0.045, 0.035, 5 + s, 0, 8, 6), eyeC, 0.03, 5), "glow"), s * 0.11, 0.05, 0.36));
  const teeth = fangRow(5, 0.2, 0.07, -0.1, 0.38, "#f8f0e0", 7);
  const bodyG = merge([body, ...fins, dorsal, tail, ...horns, ...eyes, ...teeth]);
  return { height: 0.7, parts: [{ name: "body", geo: bodyG, at: [0, 0, 0] }, { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" }, { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" }] };
}

export function sentinelnight(): ModelDef {
  // SENT_FID: cooler stone + brighter cyan back-gem
  const stone = "#6e6a62", dark = "#3a3630", glow = "#50f0ff", eyeC = "#ff4a22";
  const body = paint2(lathe([[0.5, 0], [0.55, 0.15], [0.52, 0.7], [0.4, 1.1], [0.28, 1.35], [0, 1.4]], 10), dark, stone, 0, 0.8, 1);
  const gem = T(surf(paint(blob(0.11, 0.13, 0.07, 2, 0.02), glow, 0.05, 2), "glow"), 0, 0.9, -0.5);
  const helm = T(paint(blob(0.32, 0.28, 0.3, 3, 0.04), stone, 0.06, 3), 0, 1.5, 0);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#200400", 4 + s, s).map((g) => T(g, s * 0.12, 1.52, 0.28)));
  const crest = T(R(paint(horn(0.08, 0.4, -0.4, 5), dark, 0.05, 6), -0.4, 0, 0), 0, 1.75, -0.05);
  const bodyG = merge([body, gem, helm, ...eyes, crest]);
  return { height: 2.4, parts: [{ name: "body", geo: bodyG, at: [0, 0, 0] }] };
}

export function maskedcolossus(): ModelDef {
  const skin = "#7a5848", dark = "#3a2a1a", mask = "#d8c498", eyeC = "#ff6030", wood = "#6a4828"; // MASK_FID
  const torso = paint2(lathe([[0, 0], [0.55, 0.02], [0.7, 0.35], [0.72, 0.8], [0.55, 1.15], [0.35, 1.35], [0, 1.4]], 12), dark, skin, 0.1, 0.8, 1);
  const maskG = T(paint2(blob(0.45, 0.5, 0.18, 2, 0.03), "#8a7040", mask, -0.2, 0.3, 2), 0, 1.5, 0.35);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#200400", 3 + s, s).map((g) => T(g, s * 0.16, 1.55, 0.5)));
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.1, 0.45, -0.4, 5), mask, 0.04, 5 + s), 0, 0, s * -0.5), s * 0.35, 1.85, 0.2));
  const club = merge([
    T(paint(limb(0.08, 0.12, 1.2, 6), wood, 0.1, 7), 0, 0.3, 0),
    T(paint(blob(0.28, 0.28, 0.28, 8, 0.05), dark, 0.06, 8), 0, -0.7, 0),
  ]);
  R(club, Math.PI / 2, 0, 0); T(club, 0.7, 0.9, 0.2);
  const armL = T(R(paint(limb(0.16, 0.14, 0.7, 7), skin, 0.08, 9), 0, 0, 0.3), -0.7, 1.1, 0);
  const bodyG = merge([torso, maskG, ...eyes, ...horns, armL, club]);
  return { height: 2.8, parts: [{ name: "body", geo: bodyG, at: [0, 0, 0] }] };
}

export function gullbrig(): ModelDef {
  // GULL_FID: warmer skin, deeper navy coat
  const skin = "#e0b898", coat = "#243650", dark = "#141820", eyeC = "#ff4a22", wood = "#6a4a28";
  const torso = paint2(lathe([[0, 0], [0.32, 0.02], [0.42, 0.25], [0.44, 0.55], [0.36, 0.78], [0.24, 0.92], [0, 0.96]], 11), "#a08060", coat, 0.1, 0.6, 1);
  const skull = paint(blob(0.28, 0.26, 0.28, 2, 0.04), skin, 0.06, 2);
  const eyes = [-1, 1].flatMap((s) => eye(0.06, eyeC, "#100808", 3 + s, s).map((g) => T(g, s * 0.1, 0.05, 0.24)));
  const brow = T(paint(blob(0.2, 0.04, 0.05, 5, 0), dark, 0.03, 5), 0, 0.14, 0.24);
  const hat = T(paint(lathe([[0.35, 0], [0.38, 0.05], [0.22, 0.2], [0.1, 0.35], [0, 0.38]], 10), dark, 0.06, 6), 0, 0.15, -0.02);
  const teeth = fangRow(3, 0.12, 0.05, -0.1, 0.26, "#f0e8d0", 7);
  const headG = merge([skull, ...eyes, brow, hat, ...teeth]);
  const arm = () => merge([paint(limb(0.1, 0.08, 0.45, 6), skin, 0.07, 10), T(paint(blob(0.1, 0.09, 0.1, 11, 0.03), "#8a6040", 0.04, 11), 0, -0.5, 0)]);
  const cutlass = merge([
    T(paint(petal(0.08, 0.7, 0.15, 4), "#c0c8d0", 0.04, 12), 0, 0.1, 0),
    T(paint(blob(0.12, 0.03, 0.05, 13, 0), wood, 0.04, 13), 0, 0.08, 0),
    T(paint(limb(0.03, 0.03, 0.15, 4), wood, 0.04, 14), 0, 0.05, 0),
  ]);
  R(cutlass, Math.PI / 2, 0, 0); T(cutlass, 0, -0.52, 0.05);
  const leg = merge([paint(limb(0.12, 0.1, 0.32, 6), "#3a2a40", 0.07, 15), T(paint(blob(0.12, 0.06, 0.2, 16, 0.03), dark, 0.04, 16), 0, -0.38, 0.05)]);
  return {
    height: 1.85,
    parts: [
      { name: "body", geo: torso, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.98, 0.04], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.44, 0.7, 0], parent: "body" },
      { name: "armR", geo: merge([arm(), cutlass]), at: [0.44, 0.7, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.18, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.18, 0.02, 0], parent: "body" },
    ],
  };
}

export function fusemouse(): ModelDef {
  const fur = "#7a6048", dark = "#3a2a20", fuse = "#e89838", eyeC = "#ff5030"; // FUSE_FID
  const body = paint2(blob(0.35, 0.25, 0.45, 1, 0.06), "#9a7a58", fur, -0.3, 0.2, 1);
  const head = T(paint(blob(0.22, 0.18, 0.22, 2, 0.04), fur, 0.06, 2), 0, 0.05, 0.4);
  const eyes = [-1, 1].flatMap((s) => eye(0.05, eyeC, "#100808", 3 + s, s).map((g) => T(g, s * 0.1, 0.08, 0.55)));
  const ears = [-1, 1].map((s) => T(R(paint(petal(0.08, 0.14, 0.3, 4), fur, 0.05, 5 + s), -0.5, 0, s * -0.8), s * 0.14, 0.18, 0.35));
  const teeth = fangRow(2, 0.08, 0.06, -0.05, 0.58, "#f0e8d0", 7);
  const bomb = T(paint(blob(0.14, 0.14, 0.14, 9, 0), "#2a2a2a", 0.05, 9), 0, 0.22, -0.15);
  const fuseG = T(R(paint(horn(0.02, 0.2, 0.5, 4), fuse, 0.04, 10), -0.8, 0, 0), 0, 0.35, -0.15);
  const legs = [-1, 1].flatMap((s) => [
    T(paint(limb(0.05, 0.04, 0.18, 4), dark, 0.04, 11 + s), s * 0.18, -0.2, 0.2),
    T(paint(limb(0.05, 0.04, 0.16, 4), dark, 0.04, 13 + s), s * 0.18, -0.18, -0.2),
  ]);
  const bodyG = merge([body, head, ...eyes, ...ears, ...teeth, bomb, fuseG, ...legs]);
  return {
    height: 0.7,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.35, 0] },
      { name: "legFL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legFR", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legBL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legBR", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "head", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}
