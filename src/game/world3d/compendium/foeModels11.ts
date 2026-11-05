/**
 * Run 177 COMPENDIUM batch 11 (scary): Rubblehulk, Cairn Titan, Magmahulk.
 */
import * as THREE from "three";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const fangRow = (n: number, w: number, len: number, y: number, z: number, col: string, seed: number) =>
  Array.from({ length: n }, (_, i) => T(R(paint(horn(0.025 + len * 0.12, len, 0, 4), col, 0.03, seed + i), Math.PI, 0, 0), (i / Math.max(1, n - 1) - 0.5) * w, y, z));

/** Rubblehulk: piled grey boulder golem (Rock Golem card). Bombs crack it. */
export function rubblehulk(): ModelDef {
  const stone = "#8a8878", dark = "#3a3830", moss = "#528040", eyeC = "#ff9030"; // RUBBLE_FID
  const rocks = [
    T(paint(blob(0.55, 0.4, 0.5, 1, 0.08), stone, 0.08, 1), 0, 0.35, 0),
    T(paint(blob(0.4, 0.35, 0.38, 2, 0.07), dark, 0.07, 2), -0.25, 0.7, 0.1),
    T(paint(blob(0.38, 0.32, 0.36, 3, 0.07), stone, 0.07, 3), 0.28, 0.65, -0.05),
    T(paint(blob(0.32, 0.28, 0.3, 4, 0.06), moss, 0.07, 4), 0, 1.0, 0.05),
  ];
  const eye1 = eye(0.09, eyeC, "#200800", 5, 1).map((g) => T(g, 0.08, 0.95, 0.35));
  const brow = T(paint(blob(0.18, 0.05, 0.05, 7, 0), dark, 0.03, 7), 0.08, 1.08, 0.35);
  const teeth = fangRow(3, 0.16, 0.08, 0.75, 0.4, "#e8e0c0", 8);
  const spikes = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2;
    return T(R(paint(horn(0.08, 0.28, 0, 4), dark, 0.05, 10 + i), 0.2, a, 0), Math.sin(a) * 0.4, 0.9, Math.cos(a) * 0.35);
  });
  const bodyG = merge([...rocks, ...eye1, brow, ...teeth, ...spikes]);
  const arm = (s: number) => merge([
    T(paint(blob(0.22, 0.2, 0.28, 20, 0.05), stone, 0.06, 20), 0, -0.15, 0),
    T(paint(blob(0.2, 0.18, 0.22, 21, 0.05), dark, 0.06, 21), 0, -0.5, 0.05),
  ]);
  const leg = merge([paint(blob(0.24, 0.2, 0.28, 25, 0.05), stone, 0.07, 25), T(paint(blob(0.26, 0.12, 0.3, 26, 0.04), dark, 0.05, 26), 0, -0.35, 0.08)]);
  return {
    height: 2.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.15, 0] },
      { name: "armL", geo: arm(-1), at: [-0.7, 0.85, 0], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.7, 0.85, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.3, 0.05, 0.1], parent: "body" },
      { name: "legR", geo: leg, at: [0.3, 0.05, 0.1], parent: "body" },
      { name: "head", geo: paint(blob(0.01, 0.01, 0.01, 99, 0), "#000", 0, 99), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Cairn Titan: tall stacked-stone talus with ore weak point (Stone Talus card). */
export function cairntitan(): ModelDef {
  const stone = "#9a9688", dark = "#4a4638", ore = "#50f0ff", eyeC = "#ff6030"; // CAIRN_FID
  const base = paint2(lathe([[0, 0], [0.7, 0.02], [0.75, 0.25], [0.65, 0.55], [0.5, 0.85]], 12), dark, stone, 0, 0.6, 1);
  const mid = T(paint2(blob(0.55, 0.4, 0.5, 2, 0.06), dark, stone, -0.2, 0.2, 2), 0, 1.05, 0);
  const top = T(paint(blob(0.42, 0.35, 0.4, 3, 0.05), stone, 0.07, 3), 0, 1.55, 0);
  const oreG = T(paint(blob(0.16, 0.14, 0.1, 4, 0), ore, 0.05, 4), 0, 1.7, -0.35); // back ore
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#200400", 5 + s, s).map((g) => T(g, s * 0.14, 1.55, 0.35)));
  const brow = T(paint(blob(0.26, 0.05, 0.05, 7, 0), dark, 0.03, 7), 0, 1.7, 0.35);
  const mouth = T(paint(blob(0.16, 0.08, 0.05, 8, 0), "#1a1008", 0.02, 8), 0, 1.4, 0.38);
  const teeth = fangRow(4, 0.18, 0.07, 1.42, 0.4, "#e8e0c0", 9);
  const spikes = [-1, 1].map((s) => T(R(paint(horn(0.1, 0.35, 0, 5), dark, 0.05, 12 + s), 0, 0, s * -0.4), s * 0.3, 1.85, 0));
  const bodyG = merge([base, mid, top, oreG, ...eyes, brow, mouth, ...teeth, ...spikes]);
  const arm = () => merge([paint(limb(0.2, 0.18, 0.7, 7), stone, 0.09, 20), T(paint(blob(0.24, 0.2, 0.24, 21, 0.05), dark, 0.06, 21), 0, -0.8, 0)]);
  return {
    height: 2.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "armL", geo: arm(), at: [-0.75, 1.3, 0], parent: "body" },
      { name: "armR", geo: arm(), at: [0.75, 1.3, 0], parent: "body" },
      { name: "legL", geo: paint(blob(0.01, 0.01, 0.01, 99, 0), "#000", 0, 99), at: [0, 0, 0], parent: "body" },
      { name: "legR", geo: paint(blob(0.01, 0.01, 0.01, 99, 0), "#000", 0, 99), at: [0, 0, 0], parent: "body" },
      { name: "head", geo: paint(blob(0.01, 0.01, 0.01, 99, 0), "#000", 0, 99), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Magmahulk: volcanic rock golem with lava cracks (Volcanic Golem card). Cool then bomb. */
export function magmahulk(): ModelDef {
  const rock = "#2a2420", dark = "#120e0c", lava = "#ff6020", glow = "#ffe040", eyeC = "#ff9020";
  const torso = paint2(lathe([[0, 0], [0.55, 0.02], [0.7, 0.3], [0.72, 0.7], [0.55, 1.05], [0.35, 1.25], [0, 1.3]], 12), dark, rock, 0.1, 0.8, 1);
  const cracks = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return T(paint(blob(0.08, 0.35, 0.06, 2 + i, 0.02), i % 2 ? lava : glow, 0.05, 2 + i), Math.sin(a) * 0.5, 0.4 + (i % 3) * 0.2, Math.cos(a) * 0.45);
  });
  const chest = T(paint(blob(0.35, 0.25, 0.12, 8, 0.04), lava, 0.06, 8), 0, 0.75, 0.55);
  const torsoG = merge([torso, ...cracks, chest]);
  const skull = paint2(blob(0.32, 0.28, 0.32, 10, 0.05), dark, rock, -0.2, 0.2, 10);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#200400", 11 + s, s).map((g) => T(g, s * 0.12, 0.05, 0.28)));
  const brow = T(paint(blob(0.24, 0.05, 0.05, 13, 0), lava, 0.04, 13), 0, 0.16, 0.28);
  const teeth = fangRow(4, 0.18, 0.08, -0.12, 0.3, "#f0e0a0", 14);
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.1, 0.35, -0.3, 5), rock, 0.05, 16 + s), 0, 0, s * -0.5), s * 0.22, 0.28, 0));
  const headG = merge([skull, ...eyes, brow, ...teeth, ...horns]);
  const arm = () => merge([
    paint(limb(0.18, 0.16, 0.55, 7), rock, 0.08, 20),
    T(paint(blob(0.2, 0.16, 0.2, 21, 0.04), lava, 0.06, 21), 0, -0.35, 0),
    T(paint(blob(0.22, 0.18, 0.22, 22, 0.05), dark, 0.05, 22), 0, -0.65, 0),
  ]);
  const leg = merge([paint(limb(0.22, 0.18, 0.38, 7), rock, 0.08, 25), T(paint(blob(0.24, 0.12, 0.28, 26, 0.04), dark, 0.05, 26), 0, -0.44, 0.06)]);
  return {
    height: 2.7,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.55, 0] },
      { name: "head", geo: headG, at: [0, 1.35, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.7, 1.05, 0], parent: "body" },
      { name: "armR", geo: arm(), at: [0.7, 1.05, 0], parent: "body" },
      { name: "legL", geo: leg, at: [-0.28, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.28, 0.02, 0], parent: "body" },
    ],
  };
}
