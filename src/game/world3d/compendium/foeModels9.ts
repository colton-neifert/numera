/**
 * Run 177 COMPENDIUM batch 9 (scary): Blastbloom, Bomblet, Blaze Jelly, Frost Jelly, Tidemage, Stonemage.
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

/** Blastbloom: bomb-fruit plant (Bomb Flower card). Pick / throw — not really a foe. */
export function blastbloom(): ModelDef {
  const leaf = "#2e6a1e", leafDk = "#1a4010", stem = "#3a5a20", bomb = "#1a1a22", fuse = "#d08030", eyeC = "#ff4020";
  const base: G[] = [];
  for (let i = 0; i < 6; i++) {
    const l = paint2(petal(0.28, 0.85, 0.2, 6), leafDk, leaf, 0, 0.7, 1 + i);
    R(l, 1.2, (i / 6) * Math.PI * 2, 0);
    base.push(T(l, 0, 0.04, 0));
  }
  const bulb = T(paint(blob(0.22, 0.14, 0.22, 8, 0.06), leafDk, 0.06, 8), 0, 0.08, 0);
  const baseG = merge([...base, bulb]);
  const stalk = T(paint(limb(0.07, 0.05, 0.7, 7), stem, 0.07, 9), 0, 0.45, 0);
  const fruit = paint2(blob(0.32, 0.32, 0.32, 10, 0.04), "#2a2a30", bomb, -0.2, 0.2, 10);
  const cap = T(paint(blob(0.1, 0.06, 0.1, 11, 0), "#6a5428", 0.04, 11), 0, 0.32, 0);
  const fuseG = T(R(paint(horn(0.02, 0.22, 0.4, 4), fuse, 0.04, 12), -0.9, 0, 0), 0.04, 0.4, 0);
  const spark = T(paint(blob(0.05, 0.05, 0.05, 13, 0), "#ffe040", 0.05, 13), 0.1, 0.55, 0.02);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#100808", 14 + s, s).map((g) => T(g, s * 0.12, 0.05, 0.28)));
  const brow = T(paint(blob(0.22, 0.04, 0.05, 16, 0), "#0a0a0c", 0.03, 16), 0, 0.14, 0.28);
  const teeth = fangRow(4, 0.18, 0.07, -0.12, 0.28, "#f0e8d0", 17);
  const spikes = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return T(R(paint(horn(0.04, 0.12, 0, 4), "#3a3a40", 0.04, 20 + i), 0.6, a, 0), Math.sin(a) * 0.28, 0.05, Math.cos(a) * 0.28);
  });
  const fruitG = merge([fruit, cap, fuseG, spark, ...eyes, brow, ...teeth, ...spikes]);
  return {
    height: 1.4,
    parts: [
      { name: "base", geo: baseG, at: [0, 0, 0] },
      { name: "stem", geo: stalk, at: [0, 0.1, 0], parent: "base" },
      { name: "body", geo: fruitG, at: [0, 0.95, 0], parent: "stem" },
      { name: "jawU", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "jawL", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Bomblet: tiny walking bomb (Mini Bomb card). Kick / cut before the fuse ends. */
export function bomblet(): ModelDef {
  const shell = "#2a2a30", dark = "#121218", fuse = "#d08030", eyeC = "#ff5020", foot = "#4a3020";
  const body = paint2(blob(0.32, 0.3, 0.32, 1, 0.04), "#3a3a44", shell, -0.2, 0.2, 1);
  const cap = T(paint(blob(0.1, 0.05, 0.1, 2, 0), "#6a5428", 0.04, 2), 0, 0.3, 0);
  const fuseG = T(R(paint(horn(0.018, 0.2, 0.5, 4), fuse, 0.04, 3), -1.0, 0, 0), 0.03, 0.38, 0);
  const spark = T(paint(blob(0.045, 0.045, 0.045, 4, 0), "#ffe040", 0.05, 4), 0.1, 0.52, 0.02);
  const eyes = [-1, 1].flatMap((s) => eye(0.065, eyeC, "#100808", 5 + s, s).map((g) => T(g, s * 0.11, 0.06, 0.28)));
  const brow = T(paint(blob(0.2, 0.035, 0.04, 7, 0), dark, 0.03, 7), 0, 0.14, 0.28);
  const teeth = fangRow(3, 0.14, 0.06, -0.1, 0.3, "#f0e8d0", 8);
  const spikes = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    return T(R(paint(horn(0.035, 0.1, 0, 4), dark, 0.04, 12 + i), 0.5, a, 0), Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3);
  });
  const bodyG = merge([body, cap, fuseG, spark, ...eyes, brow, ...teeth, ...spikes]);
  const footG = (s: number) => T(paint(blob(0.08, 0.05, 0.1, 20, 0.02), foot, 0.04, 20), s * 0.12, -0.28, 0.05);
  return {
    height: 0.7,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.35, 0] },
      { name: "legL", geo: footG(-1), at: [0, 0, 0], parent: "body" },
      { name: "legR", geo: footG(1), at: [0, 0, 0], parent: "body" },
      { name: "head", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "armL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "armR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Blaze Jelly: flaming orange blob (Flame Chuchu card). Wait for the flame to go out, then cut. */
export function blazejelly(): ModelDef {
  const jelly = "#e05018", dark = "#8a2008", flame = "#ffe040", eyeC = "#ffe020";
  const body = paint2(blob(0.42, 0.4, 0.42, 1, 0.08), "#ff8030", jelly, -0.3, 0.25, 1);
  const crest = T(paint(blob(0.22, 0.28, 0.22, 2, 0.08), flame, 0.1, 2), 0, 0.48, 0);
  const tongues = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    const g = paint(blob(0.08, 0.22, 0.08, 3 + i, 0.05), i % 2 ? flame : "#ff6020", 0.08, 3 + i);
    return T(g, Math.sin(a) * 0.22, 0.45 + (i % 2) * 0.08, Math.cos(a) * 0.22);
  });
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#200800", 8 + s, s).map((g) => T(g, s * 0.14, 0.1, 0.35)));
  const brow = T(paint(blob(0.24, 0.04, 0.05, 10, 0), dark, 0.03, 10), 0, 0.2, 0.35);
  const teeth = fangRow(4, 0.2, 0.08, -0.12, 0.38, "#f8f0d0", 11);
  const spikes = [-1, 1].map((s) => T(R(paint(horn(0.05, 0.16, 0, 4), dark, 0.04, 15 + s), 0.3, 0, s * -0.4), s * 0.35, 0.15, 0.1));
  const bodyG = merge([body, crest, ...tongues, ...eyes, brow, ...teeth, ...spikes]);
  return {
    height: 0.95,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.4, 0] },
      { name: "leg0", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "leg1", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "leg2", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "leg3", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Frost Jelly: icy blue blob (Ice Chuchu card). Fire, then cut. */
export function frostjelly(): ModelDef {
  const jelly = "#40a0e0", dark = "#184868", ice = "#c8f0ff", eyeC = "#80e8ff";
  const body = paint2(blob(0.42, 0.4, 0.42, 1, 0.08), ice, jelly, -0.3, 0.25, 1);
  const crest = T(paint(blob(0.22, 0.26, 0.2, 2, 0.06), ice, 0.08, 2), 0, 0.46, 0);
  const crystals = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return T(R(paint(horn(0.05, 0.2, -0.2, 5), ice, 0.05, 3 + i), -0.5, a, 0), Math.sin(a) * 0.22, 0.32, Math.cos(a) * 0.22);
  });
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#041018", 9 + s, s).map((g) => T(g, s * 0.14, 0.1, 0.35)));
  const brow = T(paint(blob(0.24, 0.04, 0.05, 11, 0), dark, 0.03, 11), 0, 0.2, 0.35);
  const teeth = fangRow(4, 0.2, 0.08, -0.12, 0.38, "#e8f8ff", 12);
  const spikes = [-1, 1].map((s) => T(R(paint(horn(0.05, 0.14, 0, 4), dark, 0.04, 16 + s), 0.3, 0, s * -0.4), s * 0.35, 0.15, 0.1));
  const bodyG = merge([body, crest, ...crystals, ...eyes, brow, ...teeth, ...spikes]);
  return {
    height: 0.95,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.4, 0] },
      { name: "leg0", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "leg1", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "leg2", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "leg3", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Tidemage: water-robed caster (Water Wizzrobe card). Reflect its water orb. */
export function tidemage(): ModelDef {
  const robe = "#1a5a9a", dark = "#0a2848", trim = "#40c0e0", skin = "#80b0d0", eyeC = "#40e0ff", orb = "#2080e0";
  const body = paint2(lathe([[0.05, -0.7], [0.4, -0.6], [0.48, -0.2], [0.42, 0.2], [0.3, 0.5], [0, 0.55]], 11), dark, robe, -0.7, 0.3, 1);
  const hood = T(paint2(blob(0.32, 0.3, 0.32, 2, 0.05), dark, robe, 0.2, 0.6, 2), 0, 0.7, 0);
  const tip = T(R(paint(horn(0.1, 0.35, -0.5, 5), robe, 0.05, 3), -0.7, 0, 0), 0, 0.95, -0.08);
  const face = T(paint(blob(0.18, 0.16, 0.1, 4, 0.02), skin, 0.04, 4), 0, 0.68, 0.22);
  const eyes = [-1, 1].flatMap((s) => eye(0.055, eyeC, "#041018", 5 + s, s).map((g) => T(g, s * 0.08, 0.72, 0.3)));
  const grin = fangRow(4, 0.14, 0.05, 0.6, 0.3, "#e0f0ff", 7);
  const bodyG = merge([body, hood, tip, face, ...eyes, ...grin]);
  const arm = (side: number) => merge([
    T(R(paint(limb(0.08, 0.1, 0.45, 6), robe, 0.06, 10), 0, 0, side * 0.9), 0, 0, 0),
    T(paint(blob(0.09, 0.08, 0.09, 11, 0.03), skin, 0.04, 11), side * 0.38, -0.2, 0.05),
  ]);
  const staff = merge([
    T(paint(limb(0.03, 0.03, 1.1, 5), "#4a6a80", 0.08, 12), 0, 0.2, 0),
    T(paint(blob(0.14, 0.14, 0.14, 13, 0), orb, 0.05, 13), 0, 0.75, 0),
    T(paint(blob(0.07, 0.07, 0.07, 14, 0), trim, 0.04, 14), 0, 0.75, 0),
  ]);
  R(staff, Math.PI / 2, 0, 0); T(staff, 0.4, -0.15, 0.1);
  return {
    height: 1.7,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.7, 0] },
      { name: "wingL", geo: arm(-1), at: [-0.3, 0.35, 0], parent: "body" },
      { name: "wingR", geo: merge([arm(1), staff]), at: [0.3, 0.35, 0], parent: "body" },
    ],
  };
}

/** Stonemage: earth-robed caster (Earth Wizzrobe card). Hit it while it raises rocks. */
export function stonemage(): ModelDef {
  const robe = "#6a4a28", dark = "#3a2814", trim = "#c0a060", skin = "#c8a880", eyeC = "#ff8020", rock = "#7a7468";
  const body = paint2(lathe([[0.05, -0.7], [0.42, -0.6], [0.5, -0.2], [0.44, 0.2], [0.3, 0.5], [0, 0.55]], 11), dark, robe, -0.7, 0.3, 1);
  const hood = T(paint2(blob(0.34, 0.3, 0.34, 2, 0.05), dark, robe, 0.2, 0.6, 2), 0, 0.7, 0);
  const tip = T(R(paint(horn(0.12, 0.38, -0.5, 5), robe, 0.05, 3), -0.7, 0, 0), 0, 0.98, -0.08);
  const face = T(paint(blob(0.18, 0.16, 0.1, 4, 0.02), skin, 0.04, 4), 0, 0.68, 0.22);
  const eyes = [-1, 1].flatMap((s) => eye(0.055, eyeC, "#200800", 5 + s, s).map((g) => T(g, s * 0.08, 0.72, 0.3)));
  const grin = fangRow(4, 0.14, 0.05, 0.6, 0.3, "#f0e8d0", 7);
  const bodyG = merge([body, hood, tip, face, ...eyes, ...grin]);
  const arm = (side: number) => merge([
    T(R(paint(limb(0.09, 0.11, 0.45, 6), robe, 0.06, 10), 0, 0, side * 0.9), 0, 0, 0),
    T(paint(blob(0.09, 0.08, 0.09, 11, 0.03), skin, 0.04, 11), side * 0.38, -0.2, 0.05),
  ]);
  const rocks = merge([
    T(paint(blob(0.14, 0.12, 0.14, 12, 0.04), rock, 0.06, 12), 0.35, -0.15, 0.1),
    T(paint(blob(0.1, 0.09, 0.1, 13, 0.03), dark, 0.05, 13), 0.48, -0.05, 0.05),
    T(paint(blob(0.08, 0.07, 0.08, 14, 0.03), trim, 0.04, 14), 0.28, 0.05, 0.15),
  ]);
  return {
    height: 1.75,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.7, 0] },
      { name: "wingL", geo: arm(-1), at: [-0.3, 0.35, 0], parent: "body" },
      { name: "wingR", geo: merge([arm(1), rocks]), at: [0.3, 0.35, 0], parent: "body" },
    ],
  };
}
