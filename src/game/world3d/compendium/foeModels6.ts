/**
 * Run 177 COMPENDIUM batch 6 models (scary from the start): Reedscale Archer, Rattlebones Archer,
 * Gloomknight, Cragmaw, Cragpup, Gilded Hangspinner. Merged vertex-colour parts, one shared material.
 */
import * as THREE from "three";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const fangRow = (n: number, w: number, len: number, y: number, z: number, col: string, seed: number, up = false) =>
  Array.from({ length: n }, (_, i) => T(R(paint(horn(0.03 + len * 0.15, len, 0, 4), col, 0.03, seed + i), up ? 0 : Math.PI, 0, 0), (i / Math.max(1, n - 1) - 0.5) * w, y, z));

/** Reedscale Archer: green lizard warrior with a bow (Lizalfos Archer card). */
export function reedarcher(): ModelDef {
  const scale = "#3a8a3a", dark = "#1e4a22", belly = "#a8d060", crest = "#c8e040", bone = "#efe4c8", wood = "#6a4a28", eyeC = "#ff3a1e";
  const torso = paint2(lathe([[0, 0], [0.3, 0.02], [0.4, 0.22], [0.42, 0.48], [0.36, 0.7], [0.26, 0.84], [0, 0.88]], 11), belly, scale, 0.1, 0.6, 1);
  const straps = T(paint(lathe([[0.43, 0], [0.44, 0.08], [0.42, 0.1]], 10), dark, 0.05, 2), 0, 0.4, 0);
  const spikes = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => T(R(paint(horn(0.04, 0.16, 0.1, 4), crest, 0.04, 3 + i), 0, 0, s * -0.7), s * (0.32 + i * 0.03), 0.7 - i * 0.06, -0.1 + i * 0.08)));
  const torsoG = merge([torso, straps, ...spikes]);
  const skull = paint(blob(0.3, 0.28, 0.34, 8, 0.05), scale, 0.07, 8);
  const snout = T(paint(blob(0.14, 0.1, 0.2, 9, 0.03), dark, 0.05, 9), 0, -0.06, 0.3);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#100804", 10 + s, s).map((g) => T(g, s * 0.14, 0.08, 0.28)));
  const brow = [-1, 1].map((s) => T(R(paint(blob(0.1, 0.035, 0.05, 12, 0), dark, 0.03, 12), 0, 0, s * 0.45), s * 0.12, 0.16, 0.3));
  const teeth = fangRow(4, 0.18, 0.08, -0.12, 0.4, bone, 14);
  const crestG = T(R(paint(petal(0.12, 0.4, 0.4, 5), crest, 0.06, 16), -0.5, 0, 0), 0, 0.28, -0.05);
  const headG = merge([skull, snout, ...eyes, ...brow, ...teeth, crestG]);
  const arm = () => merge([paint(limb(0.1, 0.08, 0.42, 7), scale, 0.07, 20), T(paint(blob(0.1, 0.09, 0.1, 21, 0.04), dark, 0.05, 21), 0, -0.48, 0.02)]);
  const bow = merge([
    T(paint(limb(0.025, 0.025, 0.9, 5), wood, 0.08, 22), 0, 0.05, 0),
    T(R(paint(horn(0.04, 0.35, 0.8, 5), wood, 0.05, 23), 0, 0, 0.9), 0, 0.48, 0),
    T(R(paint(horn(0.04, 0.35, -0.8, 5), wood, 0.05, 24), Math.PI, 0, 0.9), 0, -0.38, 0),
    T(paint(limb(0.01, 0.01, 0.7, 4), "#d8d0b8", 0.03, 25), 0.12, 0.05, 0),
  ]);
  R(bow, 0, 0, Math.PI / 2);
  T(bow, 0, -0.3, 0.05);
  const quiver = T(paint(lathe([[0.08, 0], [0.09, 0.35], [0.07, 0.5], [0, 0.52]], 7), dark, 0.06, 26), -0.28, 0.5, -0.2);
  const arrowsQ = [0, 1, 2].map((i) => T(R(paint(horn(0.015, 0.4, 0, 3), bone, 0.02, 27 + i), -0.3, 0, 0), -0.28 + i * 0.03, 0.95, -0.18));
  const torsoExtras = merge([quiver, ...arrowsQ]);
  const leg = merge([paint(limb(0.12, 0.1, 0.32, 7), scale, 0.07, 30), T(paint(blob(0.12, 0.06, 0.2, 31, 0.03), dark, 0.04, 31), 0, -0.38, 0.05)]);
  return {
    height: 1.85,
    parts: [
      { name: "body", geo: merge([torsoG, torsoExtras]), at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.96, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.44, 0.68, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(), bow]), at: [0.44, 0.68, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.18, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.18, 0.02, 0], parent: "body" },
    ],
  };
}

/** Rattlebones Archer: skeleton archer with bow (Stalfos Archer card). */
export function bonesarcher(): ModelDef {
  const bone = "#efe6cc", shade = "#c8bc98", dark = "#2a2218", glow = "#ff8a30", wood = "#7a5030";
  const ribs: G[] = [];
  for (let i = 0; i < 4; i++) ribs.push(T(paint(lathe([[0.28 - i * 0.03, 0], [0.3 - i * 0.03, 0.05], [0.28 - i * 0.03, 0.08]], 10), i % 2 ? shade : bone, 0.04, 1 + i), 0, 0.28 + i * 0.11, 0));
  const spine = T(paint(limb(0.06, 0.05, 0.55, 6), shade, 0.04, 6), 0, 0.78, -0.1);
  const pelvis = paint(blob(0.26, 0.1, 0.18, 7, 0.04), bone, 0.05, 7);
  const torsoG = merge([...ribs, spine, pelvis]);
  const skull = paint(blob(0.28, 0.26, 0.28, 10, 0.03), bone, 0.04, 10);
  const jaw = T(paint(blob(0.18, 0.07, 0.16, 11, 0.02), shade, 0.04, 11), 0, -0.2, 0.08);
  const sockets = [-1, 1].map((s) => T(paint(blob(0.08, 0.085, 0.045, 12, 0), dark, 0.02, 12), s * 0.11, 0.02, 0.24));
  const sparks = [-1, 1].map((s) => T(paint(blob(0.035, 0.04, 0.025, 13, 0, 6, 4), glow, 0.03, 13), s * 0.11, 0.02, 0.28));
  const teeth = fangRow(5, 0.16, 0.05, -0.12, 0.26, "#fffaf0", 14);
  const headG = merge([skull, jaw, ...sockets, ...sparks, ...teeth]);
  const armBone = () => merge([paint(limb(0.055, 0.045, 0.48, 6), bone, 0.04, 20), T(paint(blob(0.08, 0.07, 0.08, 21, 0.03), shade, 0.04, 21), 0, -0.52, 0)]);
  const bow = merge([
    T(paint(limb(0.02, 0.02, 0.85, 5), wood, 0.08, 22), 0, 0.05, 0),
    T(R(paint(horn(0.035, 0.32, 0.7, 5), wood, 0.05, 23), 0, 0, 0.85), 0, 0.45, 0),
    T(R(paint(horn(0.035, 0.32, -0.7, 5), wood, 0.05, 24), Math.PI, 0, 0.85), 0, -0.35, 0),
    T(paint(limb(0.008, 0.008, 0.65, 4), "#d0c8a8", 0.03, 25), 0.1, 0.05, 0),
  ]);
  R(bow, 0, 0, Math.PI / 2);
  T(bow, 0, -0.28, 0.04);
  const leg = merge([paint(limb(0.06, 0.05, 0.38, 6), bone, 0.04, 27), T(paint(blob(0.1, 0.05, 0.16, 28, 0.03), shade, 0.04, 28), 0, -0.42, 0.05)]);
  return {
    height: 1.85,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.48, 0] },
      { name: "head", geo: headG, at: [0, 1.08, 0.02], parent: "body" },
      { name: "armL", geo: armBone(), at: [-0.36, 0.82, 0.02], parent: "body" },
      { name: "armR", geo: merge([armBone(), bow]), at: [0.36, 0.82, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.14, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.14, 0.02, 0], parent: "body" },
    ],
  };
}

/** Gloomknight: heavy dark armour; plates fall away as it is hit (Darknut card). */
export function gloomknight(): ModelDef {
  const plate = "#3a3e4a", dark = "#1a1c24", trim = "#8a6a30", glow = "#ff4020", cloth = "#2a1a28";
  const torso = paint2(lathe([[0, 0], [0.38, 0.02], [0.5, 0.25], [0.52, 0.55], [0.44, 0.78], [0.3, 0.92], [0, 0.96]], 12), dark, plate, 0.1, 0.7, 1);
  const belt = T(paint(lathe([[0.52, 0], [0.54, 0.08], [0.5, 0.1]], 11), trim, 0.05, 2), 0, 0.2, 0);
  const skirt = paint(lathe([[0.5, -0.35], [0.52, -0.1], [0.5, 0.08]], 10), cloth, 0.1, 3);
  const torsoG = merge([torso, belt, skirt]);
  // detachable armour plates (scaled down in pose as hp drops)
  const pauldronL = paint(blob(0.28, 0.2, 0.28, 4, 0.05), plate, 0.06, 4);
  const pauldronR = paint(blob(0.28, 0.2, 0.28, 5, 0.05), plate, 0.06, 5);
  const spikesL = [0, 1].map((i) => T(R(paint(horn(0.06, 0.22, 0, 4), trim, 0.04, 6 + i), 0, 0, -1.0), 0.1 + i * 0.05, 0.08, -0.05 + i * 0.12));
  const spikesR = [0, 1].map((i) => T(R(paint(horn(0.06, 0.22, 0, 4), trim, 0.04, 8 + i), 0, 0, 1.0), -0.1 - i * 0.05, 0.08, -0.05 + i * 0.12));
  const chestPlate = paint2(blob(0.42, 0.35, 0.18, 10, 0.04), dark, plate, -0.3, 0.3, 10);
  const helm = paint2(lathe([[0.32, 0], [0.36, 0.1], [0.34, 0.32], [0.22, 0.48], [0, 0.54]], 11), dark, plate, 0, 0.4, 12);
  const visor = T(paint(blob(0.24, 0.04, 0.06, 13, 0), "#0a080c", 0.02, 13), 0, 0.22, 0.3);
  const eyes = [-1, 1].flatMap((s) => eye(0.055, glow, "#200400", 14 + s, s).map((g) => T(g, s * 0.1, 0.22, 0.33)));
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.07, 0.36, -0.45, 5), plate, 0.04, 16 + s), 0, 0, s * -0.55), s * 0.22, 0.42, 0.05));
  const crest = T(R(paint(petal(0.08, 0.4, 0.4, 5), "#6a2030", 0.06, 18), -0.5, 0, 0), 0, 0.5, -0.05);
  const headG = merge([helm, visor, ...eyes, ...horns, crest]);
  const arm = () => merge([paint(limb(0.14, 0.12, 0.5, 7), plate, 0.07, 20), T(paint(blob(0.14, 0.12, 0.14, 21, 0.04), dark, 0.05, 21), 0, -0.56, 0.02)]);
  const sword = merge([
    T(paint(petal(0.1, 1.0, 0.18, 5), "#b8c0d0", 0.04, 22), 0, 0.15, 0),
    T(paint(blob(0.18, 0.04, 0.06, 23, 0), trim, 0.04, 23), 0, 0.12, 0),
    T(paint(limb(0.04, 0.04, 0.22, 5), dark, 0.05, 24), 0, 0.1, 0),
  ]);
  R(sword, Math.PI / 2, 0, 0);
  T(sword, 0, -0.58, 0.08);
  const leg = merge([paint(limb(0.16, 0.14, 0.36, 7), plate, 0.07, 26), T(paint(blob(0.16, 0.08, 0.24, 27, 0.03), dark, 0.04, 27), 0, -0.42, 0.06)]);
  return {
    height: 2.3,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.5, 0] },
      { name: "chest", geo: chestPlate, at: [0, 0.55, 0.35], parent: "body" },
      { name: "pauldronL", geo: merge([pauldronL, ...spikesL]), at: [-0.52, 0.85, 0], parent: "body" },
      { name: "pauldronR", geo: merge([pauldronR, ...spikesR]), at: [0.52, 0.85, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, 1.1, 0.04], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.55, 0.78, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(), sword]), at: [0.55, 0.78, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.22, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.22, 0.02, 0], parent: "body" },
    ],
  };
}

/** Cragmaw: bulky fire-mountain lizard that swallows bombs (Dodongo card). */
export function cragmaw(): ModelDef {
  const hide = "#6a5a3a", dark = "#3a2e1a", belly = "#c8a860", eyeC = "#ff4a1e", hornC = "#d8c8a0";
  const body = paint2(blob(0.85, 0.55, 1.15, 1, 0.08, 12, 9), belly, hide, -0.4, 0.2, 1);
  T(body, 0, 0, -0.1);
  const ridge = [0, 1, 2, 3, 4, 5].map((i) => T(R(paint(horn(0.1, 0.28 - Math.abs(i - 2) * 0.03, -0.2, 5), dark, 0.08, 2 + i), -0.4, 0, 0), 0, 0.4, 0.6 - i * 0.28));
  const legsF = [-1, 1].map((s) => T(paint(limb(0.18, 0.14, 0.35, 6), hide, 0.08, 10 + s), s * 0.5, -0.35, 0.55));
  const legsB = [-1, 1].map((s) => T(paint(limb(0.2, 0.16, 0.32, 6), hide, 0.08, 12 + s), s * 0.55, -0.32, -0.7));
  const bodyG = merge([body, ...ridge, ...legsF, ...legsB]);
  const skull = paint2(blob(0.42, 0.36, 0.5, 20, 0.06), dark, hide, -0.2, 0.2, 20);
  const jaw = paint2(blob(0.38, 0.18, 0.42, 21, 0.05), "#2a1008", belly, -0.1, 0.3, 21);
  const eyes = [-1, 1].flatMap((s) => eye(0.09, eyeC, "#200804", 22 + s, s).map((g) => T(g, s * 0.22, 0.12, 0.4)));
  const brow = [-1, 1].map((s) => T(R(paint(blob(0.14, 0.05, 0.08, 24, 0), dark, 0.04, 24), 0, 0, s * 0.4), s * 0.2, 0.22, 0.42));
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.08, 0.4, -0.35, 5), hornC, 0.04, 26 + s), 0, 0, s * -0.5), s * 0.28, 0.28, 0.1));
  const teethU = fangRow(5, 0.4, 0.12, -0.1, 0.48, "#f0e8d0", 28);
  const teethL = fangRow(4, 0.32, 0.1, 0.08, 0.4, "#f0e8d0", 34, true);
  const headG = merge([skull, ...eyes, ...brow, ...horns, ...teethU]);
  const jawG = merge([jaw, ...teethL]);
  return {
    height: 1.5,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.7, 0] },
      { name: "head", geo: headG, at: [0, 0.25, 1.0], parent: "body" },
      { name: "jaw", geo: jawG, at: [0, -0.15, 0.15], parent: "head" },
    ],
  };
}

/** Cragpup: smaller fire-lizard pup (Dodongo Jr. card). */
export function cragpup(): ModelDef {
  const hide = "#8a6a3a", dark = "#4a3418", belly = "#e0c070", eyeC = "#ff5020";
  const body = paint2(blob(0.42, 0.32, 0.55, 1, 0.07, 10, 8), belly, hide, -0.35, 0.2, 1);
  const ridge = [0, 1, 2].map((i) => T(R(paint(horn(0.05, 0.16, -0.15, 4), dark, 0.06, 2 + i), -0.5, 0, 0), 0, 0.28, 0.25 - i * 0.22));
  const legs = [-1, 1].flatMap((s) => [
    T(paint(limb(0.09, 0.07, 0.22, 5), hide, 0.06, 5 + s), s * 0.28, -0.22, 0.28),
    T(paint(limb(0.1, 0.08, 0.2, 5), hide, 0.06, 7 + s), s * 0.3, -0.2, -0.32),
  ]);
  const bodyG = merge([body, ...ridge, ...legs]);
  const skull = paint(blob(0.26, 0.22, 0.28, 10, 0.05), hide, 0.06, 10);
  const snout = T(paint(blob(0.14, 0.1, 0.16, 11, 0.03), dark, 0.05, 11), 0, -0.04, 0.24);
  const eyes = [-1, 1].flatMap((s) => eye(0.065, eyeC, "#200804", 12 + s, s).map((g) => T(g, s * 0.12, 0.08, 0.26)));
  const teeth = fangRow(3, 0.16, 0.08, -0.1, 0.34, "#f0e8d0", 14);
  const horns = [-1, 1].map((s) => T(R(paint(horn(0.045, 0.2, -0.3, 4), "#d8c8a0", 0.04, 16 + s), 0, 0, s * -0.45), s * 0.16, 0.18, 0.05));
  const headG = merge([skull, snout, ...eyes, ...teeth, ...horns]);
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.12, 0.48], parent: "body" },
    ],
  };
}

/** Gilded Hangspinner: gold hanging spider with a token on its back (Gold Skulltula card). */
export function gildedhang(): ModelDef {
  const gold = "#d4a820", dark = "#6a4a10", shine = "#ffe060", bone = "#f0e8c8", eyeC = "#ff3020";
  const abd = T(paint2(blob(0.48, 0.4, 0.52, 1, 0.06), dark, gold, -0.3, 0.1, 1), 0, 0.1, -0.46);
  const skullOval = T(paint(blob(0.2, 0.05, 0.16, 2, 0), shine, 0.04, 2), 0, 0.46, -0.38);
  const sockets = [-1, 1].map((s) => T(paint(blob(0.045, 0.02, 0.045, 3, 0), dark, 0.02, 3), s * 0.065, 0.5, -0.34));
  const token = T(paint(lathe([[0.0, 0], [0.1, 0.02], [0.12, 0.06], [0.1, 0.1], [0, 0.12]], 8), shine, 0.04, 4), 0, 0.52, -0.2);
  const ceph = paint(blob(0.3, 0.24, 0.3, 5, 0.05), gold, 0.07, 5);
  const eyes = [-1, 1].flatMap((s) => eye(0.075, eyeC, "#100604", 6 + s, s).map((g) => T(g, s * 0.11, 0.1, 0.26)));
  const eyes2 = [-1, 1].flatMap((s) => eye(0.04, eyeC, "#100604", 8 + s, s).map((g) => T(g, s * 0.2, 0.15, 0.18)));
  const fangs = [-1, 1].map((s) => T(R(paint(horn(0.04, 0.15, 0.2, 4), bone, 0.03, 10), Math.PI, 0, 0), s * 0.07, -0.08, 0.28));
  const bodyG = merge([abd, skullOval, ...sockets, token, ceph, ...eyes, ...eyes2, ...fangs]);
  const leg = (side: number) => {
    const parts: G[] = [];
    for (let i = 0; i < 4; i++) {
      const z = 0.14 - i * 0.1;
      const L = paint(limb(0.035, 0.025, 0.95, 5), gold, 0.05, 20 + i);
      R(L, 0.15, 0, side * (0.9 + i * 0.08));
      T(L, side * 0.12, -0.05, z);
      parts.push(L);
      parts.push(T(paint(blob(0.04, 0.04, 0.04, 24 + i, 0), dark, 0.03, 24 + i), side * 0.55, -0.35, z + side * 0.05));
    }
    return merge(parts);
  };
  return {
    height: 1.15,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.65, 0] },
      { name: "legsL", geo: leg(-1), at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: leg(1), at: [0, 0, 0], parent: "body" },
    ],
  };
}
