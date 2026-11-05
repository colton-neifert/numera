/**
 * Run 177 COMPENDIUM batch 5 models, built scary from the start (Payton): Masked Grubgob (tribal-masked goblin),
 * Stonesentry (living statue), Lanternwisp (hooded lantern ghost), Buzzblade Bee, Gulpblob (toothy gulping maw),
 * Shambler (hunched clay walker; bloodless). Glaring slit eyes, fangs, spikes; merged vertex-colour parts.
 */
import * as THREE from "three";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const fangRow = (n: number, w: number, len: number, y: number, z: number, col: string, seed: number, up = false) =>
  Array.from({ length: n }, (_, i) => T(R(paint(horn(0.03 + len * 0.15, len, 0, 4), col, 0.03, seed + i), up ? 0 : Math.PI, 0, 0), (i / (n - 1) - 0.5) * w, y, z));

export function maskedGob(): ModelDef {
  const skin = "#7a3a5a", belly = "#a85a70", wood = "#8a5a2a", paintR = "#d8302a", bone = "#efe4c8";
  const torso = paint2(lathe([[0, 0], [0.36, 0.02], [0.47, 0.2], [0.5, 0.44], [0.44, 0.64], [0.32, 0.78], [0, 0.82]], 11), belly, skin, 0.1, 0.55, 1);
  const straps = T(R(paint(lathe([[0.5, 0], [0.51, 0.06], [0.5, 0.08]], 11), "#2a1a10", 0.05, 2), 0, 0, 0.6), 0, 0.42, 0);
  const shoulderSpikes = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => T(R(paint(horn(0.05, 0.2, 0.1, 4), bone, 0.04, 3 + i), 0, 0, s * -0.9), s * (0.36 + i * 0.04), 0.72 - i * 0.05, -0.08 + i * 0.1)));
  const loin = paint(lathe([[0.5, -0.3], [0.49, -0.1], [0.47, 0.06]], 9), "#3a2a1a", 0.12, 5);
  const torsoG = merge([torso, straps, ...shoulderSpikes, loin]);
  // head under a big carved mask: flat face plate, angry carved brows, glowing eye holes, painted fangs
  const skull = paint(blob(0.36, 0.32, 0.32, 8, 0.06), skin, 0.08, 8);
  const mask = T(paint2(blob(0.42, 0.46, 0.14, 9, 0.03, 10, 8), "#6a4220", wood, -0.3, 0.3, 9), 0, 0.02, 0.3);
  const browL = [-1, 1].map((s) => T(R(paint(blob(0.16, 0.05, 0.06, 10, 0), "#3a2010", 0.04, 10), 0, 0, s * 0.5), s * 0.15, 0.17, 0.43));
  const eyes = [-1, 1].flatMap((s) => eye(0.08, "#ff5a1e", "#1a0604", 11 + s, s).map((g) => T(g, s * 0.15, 0.06, 0.42)));
  const stripes = [-1, 1].map((s) => T(R(paint(blob(0.03, 0.14, 0.02, 13, 0), paintR, 0.03, 13), 0, 0, s * 0.3), s * 0.26, -0.08, 0.43));
  const teeth = fangRow(5, 0.36, 0.12, -0.18, 0.44, bone, 14);
  const hornsM = [-1, 1].map((s) => T(R(paint(horn(0.07, 0.34, -0.4, 5), bone, 0.04, 20 + s), 0, 0, s * -0.5), s * 0.28, 0.32, 0.25));
  const feathers = [-1, 0, 1].map((i) => T(R(paint(petal(0.06, 0.4, 0.3, 4), i ? paintR : "#2a2a2a", 0.05, 22 + i), -0.3, 0, i * 0.4), i * 0.12, 0.42, 0.1));
  const headG = merge([skull, mask, ...browL, ...eyes, ...stripes, ...teeth, ...hornsM, ...feathers]);
  const arm = () => merge([paint(limb(0.12, 0.1, 0.44, 7), skin, 0.08, 30), T(paint(blob(0.13, 0.12, 0.13, 31, 0.05), "#5a2a40", 0.06, 31), 0, -0.52, 0.02)]);
  const club = merge([
    T(paint(limb(0.05, 0.09, 0.8, 6), "#6a4a2a", 0.1, 32), 0, 0.2, 0),
    ...[0, 1, 2, 3, 4].map((i) => T(R(paint(horn(0.04, 0.16, 0, 4), "#c8ccd8", 0.04, 33 + i), 0, 0, Math.PI / 2 + i * 1.25), Math.cos(i * 1.25) * 0.1, -0.45 - (i % 2) * 0.12, Math.sin(i * 1.25) * 0.1)),
  ]);
  R(club, Math.PI / 2, 0, 0);
  T(club, 0, -0.52, 0.05);
  const leg = merge([paint(limb(0.15, 0.12, 0.3, 7), skin, 0.08, 40), T(paint(blob(0.16, 0.08, 0.23, 41, 0.04), "#2a1a10", 0.05, 41), 0, -0.36, 0.06)]);
  return {
    height: 1.9,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.92, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.48, 0.62, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(), club]), at: [0.48, 0.62, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.21, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.21, 0.02, 0], parent: "body" },
    ],
  };
}

export function stonesentry(): ModelDef {
  const stone = "#8a8472", dark = "#5a5648", moss = "#5a7a3a", glow = "#ff3a1e";
  // a squat guardian statue on a plinth: rounded slabs, a heavy helm with a glaring eye slot, a stone club
  const plinth = paint2(lathe([[0.62, 0], [0.64, 0.1], [0.56, 0.18], [0.5, 0.22]], 8), dark, stone, 0, 0.2, 1);
  const legsS = [-1, 1].map((s) => T(paint(blob(0.2, 0.3, 0.24, 2 + s, 0.05), stone, 0.08, 2 + s), s * 0.22, 0.42, 0));
  const chest = T(paint2(blob(0.55, 0.5, 0.42, 4, 0.06, 10, 8), dark, stone, -0.4, 0.3, 4), 0, 0.98, 0);
  const belt = T(paint(lathe([[0.5, 0], [0.52, 0.08], [0.5, 0.1]], 10), dark, 0.05, 5), 0, 0.66, 0);
  const gem = T(paint(blob(0.1, 0.12, 0.06, 6, 0), "#40e0ff", 0.04, 6), 0, 1.0, -0.42); // the weak point is on its back
  const mossP = [0, 1, 2].map((i) => T(paint(blob(0.16, 0.05, 0.14, 7 + i, 0.03), moss, 0.08, 7 + i), Math.cos(i * 2.1) * 0.3, 1.38 - i * 0.2, Math.sin(i * 2.1) * 0.25));
  const helm = T(paint2(lathe([[0.36, 0], [0.4, 0.12], [0.38, 0.34], [0.26, 0.5], [0, 0.56]], 10), dark, stone, 0, 0.4, 10), 0, 1.36, 0);
  const visor = T(paint(blob(0.26, 0.05, 0.06, 11, 0), "#1a1610", 0.02, 11), 0, 1.6, 0.34);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, glow, "#2a0400", 12 + s, s).map((g) => T(g, s * 0.12, 1.6, 0.37)));
  const crest = T(R(paint(horn(0.08, 0.36, -0.5, 5), stone, 0.06, 14), -0.4, 0, 0), 0, 1.88, -0.05);
  const pauldrons = [-1, 1].map((s) => T(paint(blob(0.24, 0.18, 0.24, 15 + s, 0.05), dark, 0.06, 15 + s), s * 0.56, 1.26, 0));
  const spikes = [-1, 1].flatMap((s) => [0, 1].map((i) => T(R(paint(horn(0.06, 0.22, 0, 4), "#6a6658", 0.04, 17 + i), 0, 0, s * -1.0), s * (0.7 + i * 0.02), 1.32, -0.08 + i * 0.16)));
  const armL = T(R(paint(limb(0.14, 0.13, 0.6, 7), stone, 0.08, 20), 0, 0, 0.2), -0.6, 1.2, 0.05);
  const clubR = merge([
    T(R(paint(limb(0.14, 0.13, 0.5, 7), stone, 0.08, 21), -0.9, 0, -0.1), 0.6, 1.2, 0.05),
    T(R(paint(lathe([[0.06, 0], [0.18, 0.2], [0.2, 0.6], [0.12, 0.8], [0, 0.82]], 8), dark, 0.08, 22), 1.0, 0, 0), 0.66, 0.9, 0.5),
  ]);
  const bodyG = merge([plinth, ...legsS, chest, belt, gem, ...mossP, helm, visor, ...eyes, crest, ...pauldrons, ...spikes, armL, clubR]);
  return { height: 2.2, parts: [{ name: "body", geo: bodyG, at: [0, 0, 0] }] };
}

export function lanternwisp(): ModelDef {
  const cloak = "#3a2e5a", hem = "#241c3a", glow = "#ffd040", face = "#120c1c", flame = "#ff9a30";
  // hooded ghost: a tapering ragged cloak (no legs), a dark hood with two burning eyes and a jagged grin
  const robe = paint2(lathe([[0.06, -0.9], [0.32, -0.8], [0.44, -0.5], [0.4, -0.1], [0.34, 0.2], [0.0, 0.3]], 10), hem, cloak, -0.8, 0.1, 1);
  const tatters = [0, 1, 2, 3, 4, 5].map((i) => T(R(paint(petal(0.1, 0.36, 0.3, 4), hem, 0.06, 2 + i), Math.PI, i * 1.05, 0), Math.cos(i * 1.05) * 0.3, -0.78, Math.sin(i * 1.05) * 0.3));
  const hood = T(paint2(blob(0.3, 0.32, 0.3, 8, 0.05), hem, cloak, 0.2, 0.6, 8), 0, 0.42, 0);
  const hoodTip = T(R(paint(horn(0.12, 0.32, -0.6, 5), cloak, 0.05, 9), -0.6, 0, 0), 0, 0.66, -0.08);
  const hollow = T(paint(blob(0.22, 0.22, 0.1, 10, 0.02), face, 0.02, 10), 0, 0.4, 0.22);
  const eyes = [-1, 1].flatMap((s) => eye(0.06, glow, "#3a1004", 11 + s, s).map((g) => T(g, s * 0.09, 0.45, 0.3)));
  const grin = fangRow(5, 0.18, 0.06, 0.32, 0.3, "#e8e0f0", 13, true);
  const bodyG = merge([robe, ...tatters, hood, hoodTip, hollow, ...eyes, ...grin]);
  const sleeve = (side: number) => merge([
    T(R(paint(limb(0.09, 0.12, 0.5, 6), cloak, 0.06, 20), 0, 0, side * 1.1), 0, 0, 0),
    T(R(paint(horn(0.04, 0.16, 0.4, 4), "#d8d0e8", 0.03, 21), Math.PI, 0, side * 1.1), side * 0.46, -0.2, 0.04),
  ]);
  // the lantern hangs from the right claw: a cage with a hot core
  const lantern = merge([
    T(paint(limb(0.015, 0.015, 0.25, 4), "#2a2420", 0.02, 22), 0, 0, 0),
    T(paint(lathe([[0.1, 0], [0.13, 0.08], [0.13, 0.24], [0.08, 0.3], [0, 0.32]], 6), "#5a4a30", 0.05, 23), 0, -0.6, 0),
    T(paint(blob(0.09, 0.11, 0.09, 24, 0), flame, 0.05, 24), 0, -0.45, 0),
  ]);
  T(lantern, 0.5, -0.2, 0.06);
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: sleeve(-1), at: [-0.28, 0.12, 0.02], parent: "body" },
      { name: "wingR", geo: merge([sleeve(1), lantern]), at: [0.28, 0.12, 0.02], parent: "body" },
    ],
  };
}

export function buzzbee(): ModelDef {
  const yel = "#f0b020", blk = "#201810", wingC = "#e0f0ff", eyeC = "#ff2a18";
  const abd = T(paint2(blob(0.42, 0.38, 0.5, 1, 0.04), blk, yel, -0.3, 0.3, 1), 0, -0.06, -0.48);
  const bands = [0, 1].map((i) => T(paint(blob(0.43, 0.39 - i * 0.04, 0.08, 2 + i, 0.01), blk, 0.04, 2 + i), 0, -0.06, -0.36 - i * 0.26));
  const sting = T(R(paint(horn(0.08, 0.36, 0, 5), "#f4ecd8", 0.03, 4), -Math.PI / 2 - 0.3, 0, 0), 0, -0.16, -0.95);
  const thorax = paint(blob(0.3, 0.28, 0.28, 5, 0.05), "#3a2a14", 0.08, 5);
  const fuzz = [0, 1, 2, 3, 4, 5].map((i) => T(R(paint(horn(0.03, 0.1, 0, 3), yel, 0.05, 6 + i), (i % 2) * 0.6 - 0.3, 0, (i - 2.5) * 0.4), Math.sin((i - 2.5) * 0.4) * 0.26, 0.24, 0));
  const head = T(paint(blob(0.24, 0.22, 0.2, 12, 0.03), blk, 0.05, 12), 0, 0.02, 0.32);
  const eyes = [-1, 1].flatMap((s) => eye(0.1, eyeC, "#200404", 13 + s, s).map((g) => T(R(g, 0, s * 0.5, 0), s * 0.13, 0.06, 0.44)));
  const mand = [-1, 1].map((s) => T(R(paint(horn(0.04, 0.16, 0.5, 4), "#c8a030", 0.03, 15), Math.PI, 0, s * 0.4), s * 0.07, -0.12, 0.46));
  const legs = [-1, 1].flatMap((s) => [0.1, -0.06, -0.2].map((z, i) => T(R(paint(limb(0.03, 0.02, 0.32, 4), blk, 0.03, 16 + i), 0.5, 0, s * 0.5), s * 0.14, -0.18, z)));
  const bodyG = merge([abd, ...bands, sting, thorax, ...fuzz, head, ...eyes, ...mand, ...legs]);
  const wing = (side: number) => merge([0, 1].map((i) => T(R(paint(petal(0.2 - i * 0.05, 0.72 - i * 0.2, 0.1, 6), wingC, 0.04, 20 + i), 0, 0, -side * Math.PI / 2), side * 0.02, 0, -i * 0.2)));
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: wing(-1), at: [-0.16, 0.26, 0.02], parent: "body" },
      { name: "wingR", geo: wing(1), at: [0.16, 0.26, 0.02], parent: "body" },
    ],
  };
}

export function gulpblob(): ModelDef {
  const flesh = "#6a8a3a", ring = "#4a6a2a", lip = "#a8b050", maw = "#2a0a10", tooth = "#f4ecd0";
  // a squat ringed tube (a giant toothy worm-plant) on a slimy foot; the top is a wide maw ringed with teeth
  const base = paint2(lathe([[0.7, 0], [0.74, 0.1], [0.62, 0.3], [0.5, 0.7], [0.46, 1.0]], 12), ring, flesh, 0, 1, 1);
  const rings = [0, 1, 2].map((i) => T(paint(lathe([[0.62 - i * 0.05, 0], [0.64 - i * 0.05, 0.05], [0.62 - i * 0.05, 0.08]], 12), ring, 0.05, 2 + i), 0, 0.28 + i * 0.25, 0));
  const warts = [0, 1, 2, 3, 4, 5, 6].map((i) => T(paint(blob(0.07, 0.07, 0.05, 6 + i, 0.02), lip, 0.06, 6 + i), Math.cos(i * 0.9) * 0.56, 0.2 + (i % 3) * 0.22, Math.sin(i * 0.9) * 0.56));
  const eyes = [-1, 1].flatMap((s) => eye(0.08, "#ff3a1e", "#200404", 40 + s, s).map((g) => T(g, s * 0.2, 0.86, 0.47)));
  const bodyG = merge([base, ...rings, ...warts, ...eyes]);
  // jaw: the lip ring + dark gullet + inward teeth; it opens (scales) and lunges to gulp
  const lipG = paint(lathe([[0.3, -0.05], [0.56, 0], [0.6, 0.12], [0.5, 0.2], [0.34, 0.16]], 12), lip, 0.06, 20);
  const gullet = T(paint(blob(0.34, 0.12, 0.34, 21, 0), maw, 0.03, 21), 0, 0.06, 0);
  const teethG: G[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const t = paint(horn(0.05, 0.22, 0, 4), tooth, 0.03, 22 + i);
    t.rotateX(-0.9);
    t.rotateY(a + Math.PI);
    teethG.push(T(t, Math.sin(a) * 0.48, 0.16, Math.cos(a) * 0.48));
  }
  const jawG = merge([lipG, gullet, ...teethG]);
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "jaw", geo: jawG, at: [0, 1.0, 0], parent: "body" },
    ],
  };
}

export function shambler(): ModelDef {
  const clay = "#8a8070", dark = "#4a4438", wrap = "#b8aa90", glow = "#ff6a28"; // SHAM_FID
  const torso = paint2(lathe([[0, 0], [0.3, 0.02], [0.38, 0.24], [0.4, 0.5], [0.36, 0.7], [0.26, 0.84], [0, 0.88]], 10), dark, clay, 0.1, 0.7, 1);
  const wraps = [0, 1, 2, 3].map((i) => T(R(paint(lathe([[0.4 - i * 0.01, 0], [0.41, 0.06], [0.4, 0.08]], 10), wrap, 0.08, 2 + i), i % 2 ? 0.2 : -0.2, 0, 0), 0, 0.15 + i * 0.18, 0));
  const ribsC = [0, 1, 2].map((i) => T(paint(blob(0.22 - i * 0.03, 0.025, 0.05, 6 + i, 0), dark, 0.04, 6 + i), 0, 0.5 + i * 0.09, 0.34));
  const torsoG = merge([torso, ...wraps, ...ribsC]);
  const skull = paint2(blob(0.27, 0.3, 0.27, 10, 0.06), dark, clay, -0.2, 0.2, 10);
  const sockets = [-1, 1].map((s) => T(paint(blob(0.08, 0.07, 0.05, 11, 0), "#120e08", 0.02, 11), s * 0.1, 0.04, 0.22));
  const eyes = [-1, 1].flatMap((s) => eye(0.055, glow, "#200400", 12 + s, s).map((g) => T(g, s * 0.1, 0.04, 0.25)));
  const mouth = T(paint(blob(0.12, 0.06, 0.04, 14, 0), "#120e08", 0.02, 14), 0, -0.14, 0.23);
  const teeth = fangRow(4, 0.16, 0.06, -0.11, 0.25, "#d8d0b8", 15);
  const headG = merge([skull, ...sockets, ...eyes, mouth, ...teeth]);
  const arm = () => merge([
    paint(limb(0.09, 0.07, 0.6, 6), clay, 0.08, 20),
    T(paint(lathe([[0.1, 0], [0.11, 0.2], [0.1, 0.22]], 7), wrap, 0.06, 21), 0, -0.34, 0),
    ...[-1, 0, 1].map((i) => T(R(paint(horn(0.025, 0.14, 0.4, 4), "#3a3428", 0.03, 22 + i), Math.PI, 0, i * 0.3), i * 0.04, -0.66, 0.03)),
  ]);
  const leg = merge([paint(limb(0.11, 0.09, 0.4, 6), clay, 0.08, 30), T(paint(blob(0.12, 0.06, 0.18, 31, 0.03), dark, 0.05, 31), 0, -0.44, 0.05)]);
  return {
    height: 1.8,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.5, 0] },
      { name: "head", geo: headG, at: [0, 1.0, 0.1], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.4, 0.76, 0.04], parent: "body" },
      { name: "armR", geo: arm(), at: [0.4, 0.76, 0.04], parent: "body" },
      { name: "legL", geo: leg, at: [-0.15, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.15, 0.02, 0], parent: "body" },
    ],
  };
}
