/**
 * Run 177 COMPENDIUM batch 3 models: Hogbrute (pig-goblin spearman), Rattlebones (cartoon skeleton swordsman,
 * bloodless: it clatters apart into bones), Needlewasp, Ropesnap (darting grass snake), Dashclaw (raptor),
 * Brambleback (spiny roller). Same rules: merged vertex-colour parts, one shared material, chunky rounded shapes.
 */
import * as THREE from "three";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

export function hogbrute(): ModelDef {
  const skin = "#c84830", belly = "#e88058", snoutC = "#9a3224", vest = "#5a4030", strap = "#3a2414", bone = "#f5ecd4", tuskC = "#fff8e8"; // HOG_FID
  const torso = paint2(lathe([[0, 0], [0.42, 0.02], [0.55, 0.24], [0.56, 0.5], [0.48, 0.74], [0.34, 0.88], [0, 0.92]], 12), belly, skin, 0.1, 0.6, 1);
  const vestG = paint(lathe([[0.57, 0.36], [0.58, 0.58], [0.5, 0.8], [0.38, 0.9]], 12), vest, 0.1, 2);
  const belt = T(paint(lathe([[0.57, 0], [0.58, 0.1], [0.56, 0.12]], 12), strap, 0.06, 3), 0, 0.12, 0);
  const buckle = T(paint(blob(0.1, 0.08, 0.04, 4, 0), "#d8a030", 0.04, 4), 0, 0.17, 0.57);
  const loin = paint(lathe([[0.58, -0.28], [0.57, -0.1], [0.55, 0.08]], 10), "#5a3a20", 0.12, 5);
  const torsoG = merge([torso, vestG, belt, buckle, loin]);
  const skull = paint(blob(0.42, 0.38, 0.4, 8, 0.06), skin, 0.08, 8);
  const snout = T(paint(blob(0.22, 0.17, 0.16, 9, 0.03), snoutC, 0.05, 9), 0, -0.06, 0.38);
  const nos = [-1, 1].map((s) => T(paint(blob(0.045, 0.06, 0.03, 10, 0, 5, 4), "#7a3040", 0, 10), s * 0.08, -0.05, 0.53));
  const tusks = [-1, 1].map((s) => T(paint(horn(0.05, 0.2, 0.25, 5), tuskC, 0.03, 11), s * 0.15, -0.2, 0.36));
  const ears = [-1, 1].map((s) => T(R(paint(petal(0.15, 0.32, 0.35, 5), skin, 0.08, 12 + s), 0.5, 0, s * -1.1), s * 0.32, 0.22, 0));
  const eyes = [-1, 1].flatMap((s) => eye(0.075, "#ff4a1e", "#100804", 14 + s, s).map((g) => T(g, s * 0.16, 0.12, 0.33)));
  const brow = T(paint(blob(0.3, 0.05, 0.07, 16, 0), "#4a140c", 0.05, 16), 0, 0.22, 0.34);
  const hornsH = [-1, 1].map((s) => T(R(paint(horn(0.09, 0.42, -0.5, 5), "#efe4c8", 0.04, 17 + s), 0, 0, s * -0.6), s * 0.26, 0.34, 0.05)); // demon horns like the card
  const headG = merge([skull, snout, ...nos, ...tusks, ...ears, ...eyes, brow, ...hornsH]);
  const arm = () => merge([paint(limb(0.14, 0.12, 0.5, 7), skin, 0.08, 20), T(paint(blob(0.15, 0.14, 0.15, 21, 0.05), "#8a2a1a", 0.06, 21), 0, -0.58, 0.02)]);
  const spear = merge([
    T(paint(limb(0.04, 0.04, 1.9, 6), "#8a6a44", 0.1, 22), 0, 0.9, 0),
    T(paint(horn(0.1, 0.36, 0, 5), "#c8ccd8", 0.04, 23), 0, 0.9, 0),
    T(paint(lathe([[0.07, 0], [0.08, 0.08], [0.06, 0.1]], 6), strap, 0.04, 24), 0, 0.86, 0),
  ]);
  R(spear, Math.PI / 2, 0, 0); // shaft along +Z (pointing forward when the arm swings forward)
  T(spear, 0, -0.58, 0.1);
  const armR = merge([arm(), spear]);
  const leg = merge([paint(limb(0.17, 0.15, 0.34, 7), skin, 0.08, 26), T(paint(blob(0.18, 0.09, 0.25, 27, 0.04), "#3a2a1a", 0.05, 27), 0, -0.4, 0.06)]);
  return {
    height: 2.2,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.46, 0] },
      { name: "head", geo: headG, at: [0, 1.06, 0.06], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.58, 0.72, 0.02], parent: "body" },
      { name: "armR", geo: armR, at: [0.58, 0.72, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.24, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.24, 0.02, 0], parent: "body" },
    ],
  };
}

export function rattlebones(): ModelDef {
  const bone = "#f5ecd4", shade = "#d4c8a8", dark = "#2a2218", glow = "#ff9a40", steel = "#c4ccd8", wood = "#8a6038"; // RATTLE_FID
  const ribs: G[] = [];
  for (let i = 0; i < 4; i++) ribs.push(T(paint(lathe([[0.3 - i * 0.03, 0], [0.32 - i * 0.03, 0.05], [0.3 - i * 0.03, 0.08]], 10), i % 2 ? shade : bone, 0.04, 1 + i), 0, 0.3 + i * 0.12, 0));
  const spine = paint(limb(0.07, 0.06, 0.6, 6), shade, 0.04, 6);
  T(spine, 0, 0.82, -0.12);
  const pelvis = paint(blob(0.28, 0.12, 0.2, 7, 0.04), bone, 0.05, 7);
  const sternum = T(paint(blob(0.08, 0.22, 0.05, 8, 0), bone, 0.03, 8), 0, 0.5, 0.26);
  const torsoG = merge([...ribs, spine, pelvis, sternum]);
  const skull = paint(blob(0.3, 0.28, 0.3, 10, 0.03), bone, 0.04, 10);
  const jaw = T(paint(blob(0.2, 0.08, 0.17, 11, 0.02), shade, 0.04, 11), 0, -0.22, 0.08);
  const sockets = [-1, 1].map((s) => T(paint(blob(0.085, 0.09, 0.05, 12, 0), dark, 0.02, 12), s * 0.12, 0.02, 0.25));
  const sparks = [-1, 1].map((s) => T(paint(blob(0.04, 0.045, 0.03, 13, 0, 6, 4), glow, 0.03, 13), s * 0.12, 0.02, 0.29));
  const teeth = [-2, -1, 0, 1, 2].map((i) => T(paint(blob(0.025, 0.035, 0.02, 14 + i, 0, 5, 4), "#fffaf0", 0, 14), i * 0.05, -0.14, 0.27));
  const helm = T(paint(lathe([[0.32, 0], [0.33, 0.06], [0.28, 0.18], [0.16, 0.28], [0, 0.31]], 10), "#7a6a58", 0.06, 15), 0, 0.08, -0.02);
  const plume = T(R(paint(petal(0.07, 0.3, 0.5, 5), "#c04030", 0.06, 16), -0.6, 0, 0), 0, 0.36, -0.06);
  const headG = merge([skull, jaw, ...sockets, ...sparks, ...teeth, helm, plume]);
  const armBone = () => merge([paint(limb(0.06, 0.05, 0.5, 6), bone, 0.04, 20), T(paint(blob(0.09, 0.08, 0.09, 21, 0.03), shade, 0.04, 21), 0, -0.55, 0)]);
  const shield = T(paint2(lathe([[0.36, 0], [0.37, 0.04], [0.3, 0.09], [0, 0.11]], 12), wood, "#9a7040", 0, 0.1, 22), 0, 0, 0);
  R(shield, Math.PI / 2, 0, 0);
  const boss = T(paint(blob(0.08, 0.08, 0.05, 23, 0), steel, 0.04, 23), 0, 0, 0.12);
  const shieldG = T(merge([shield, boss]), 0, -0.5, 0.18);
  const sword = merge([
    T(paint(petal(0.09, 0.85, 0.22, 4), steel, 0.04, 24), 0, 0.12, 0),
    T(paint(blob(0.16, 0.035, 0.05, 25, 0), "#7a6a58", 0.04, 25), 0, 0.1, 0),
    T(paint(limb(0.035, 0.035, 0.18, 5), wood, 0.05, 26), 0, 0.08, 0),
  ]);
  R(sword, Math.PI / 2, 0, 0);
  T(sword, 0, -0.56, 0.05);
  const leg = merge([paint(limb(0.07, 0.06, 0.4, 6), bone, 0.04, 27), T(paint(blob(0.11, 0.06, 0.18, 28, 0.03), shade, 0.04, 28), 0, -0.44, 0.05)]);
  return {
    height: 1.9,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.5, 0] },
      { name: "head", geo: headG, at: [0, 1.12, 0.02], parent: "body" },
      { name: "armL", geo: merge([armBone(), shieldG]), at: [-0.38, 0.86, 0.02], parent: "body" },
      { name: "armR", geo: merge([armBone(), sword]), at: [0.38, 0.86, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.16, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.16, 0.02, 0], parent: "body" },
    ],
  };
}

export function needlewasp(): ModelDef {
  const yel = "#ffd028", blk = "#2a2018", wingC = "#e0f8ff", eyeC = "#e02828"; // NEEDLE_FID
  const bands: G[] = [];
  for (let i = 0; i < 4; i++) bands.push(T(paint(blob(0.24 - i * 0.035, 0.22 - i * 0.03, 0.12, 1 + i, 0.02), i % 2 ? blk : yel, 0.05, 1 + i), 0, -0.04 - i * 0.05, -0.32 - i * 0.16));
  const sting = T(R(paint(horn(0.05, 0.26, 0, 5), "#f4ecd8", 0.03, 6), -Math.PI / 2 - 0.4, 0, 0), 0, -0.24, -0.84);
  const thorax = paint(blob(0.2, 0.19, 0.2, 7, 0.03), yel, 0.06, 7);
  const head = T(paint(blob(0.19, 0.17, 0.16, 8, 0.03), yel, 0.05, 8), 0, 0.04, 0.27);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#200404", 9 + s, s).map((g) => T(R(g, 0, s * 0.5, 0), s * 0.12, 0.08, 0.36)));
  const antennae = [-1, 1].map((s) => T(R(paint(limb(0.015, 0.02, 0.26, 4), blk, 0.03, 11), -2.4, 0, s * 0.4), s * 0.06, 0.18, 0.34));
  const legs = [-1, 1].flatMap((s) => [0.1, -0.05].map((z, i) => T(R(paint(limb(0.025, 0.02, 0.24, 4), blk, 0.03, 12 + i), 0.4, 0, s * 0.5), s * 0.1, -0.12, z)));
  const bodyG = merge([...bands, sting, thorax, head, ...eyes, ...antennae, ...legs]);
  const wing = (side: number) => merge([0, 1].map((i) => T(R(paint(petal(0.16 - i * 0.04, 0.62 - i * 0.18, 0.12, 6), wingC, 0.04, 20 + i), 0, 0, -side * Math.PI / 2), side * 0.02, 0, -i * 0.16)));
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: wing(-1), at: [-0.12, 0.18, 0.02], parent: "body" },
      { name: "wingR", geo: wing(1), at: [0.12, 0.18, 0.02], parent: "body" },
    ],
  };
}

/** Ropesnap: a short, quick grass snake (orange-red with a cream belly), same segment rig as Hisslet. */
export function ropesnap(): ModelDef {
  const red = "#8a5a2e", dark = "#4a2e14", belly = "#e8cc90", eyeC = "#ff3a1e"; // sheet: brown rope snake
  const skull = paint2(blob(0.22, 0.15, 0.3, 1, 0.04), belly, red, -0.07, 0.05, 1);
  const eyes = [-1, 1].flatMap((s) => eye(0.075, eyeC, "#0c0a04", 2 + s, s).map((g) => T(R(g, 0, s * 0.6, 0), s * 0.13, 0.1, 0.1)));
  const tongue = T(R(paint(petal(0.035, 0.18, 0.3, 4), "#ffd0e0", 0.04, 4), Math.PI / 2, 0, 0), 0, -0.03, 0.42);
  const fangsR = [-1, 1].map((s) => T(R(paint(horn(0.03, 0.14, -0.2, 4), "#fffaf0", 0.02, 5), Math.PI, 0, 0), s * 0.07, -0.06, 0.27));
  const headG = merge([skull, ...eyes, tongue, ...fangsR]);
  const seg = (r: number, seed: number) => {
    const b = paint2(blob(r, r * 0.8, 0.32, seed, 0.03), belly, red, -r * 0.4, 0, seed);
    const spot = T(paint(blob(r * 0.5, r * 0.3, 0.12, seed + 1, 0), dark, 0.05, seed + 1), 0, r * 0.62, 0);
    return T(merge([b, spot]), 0, 0, -0.26);
  };
  const tip = T(R(paint(horn(0.07, 0.36, 0, 5), red, 0.06, 20), -Math.PI / 2, 0, 0), 0, 0, -0.1);
  return {
    height: 0.5,
    parts: [
      { name: "seg0", geo: seg(0.17, 10), at: [0, 0.17, 0] },
      { name: "head", geo: headG, at: [0, 0.05, 0.08], parent: "seg0" },
      { name: "seg1", geo: seg(0.16, 12), at: [0, 0, -0.52], parent: "seg0" },
      { name: "seg2", geo: seg(0.13, 14), at: [0, 0, -0.5], parent: "seg1" },
      { name: "seg3", geo: merge([seg(0.1, 16), T(tip, 0, 0, -0.42)]), at: [0, 0, -0.46], parent: "seg2" },
    ],
  };
}

export function dashclaw(): ModelDef {
  const green = "#b0482a", back = "#6a2a18", belly = "#e8d0a0", stripe = "#3a1a10", claw = "#f0e8d0", eyeC = "#ffb81e";
  const torso = paint2(blob(0.34, 0.36, 0.55, 1, 0.05), belly, green, -0.15, 0.2, 1);
  const stripes = [0, 1, 2].map((i) => T(R(paint(blob(0.3, 0.05, 0.07, 2 + i, 0), stripe, 0.04, 2 + i), 0, 0, 0), 0, 0.3, 0.2 - i * 0.22));
  const neck = T(R(paint(limb(0.17, 0.15, 0.4, 7), green, 0.06, 5), -0.6, 0, 0), 0, 0.1, 0.4);
  const arms = [-1, 1].map((s) => T(R(merge([paint(limb(0.05, 0.04, 0.26, 5), green, 0.05, 6), T(paint(horn(0.03, 0.1, 0.3, 4), claw, 0.03, 7), 0, -0.3, 0)]), 0.8, 0, s * 0.2), s * 0.24, -0.08, 0.42));
  const bodyG = merge([torso, ...stripes, neck, ...arms]);
  const skull = paint2(blob(0.22, 0.2, 0.34, 10, 0.04), belly, green, -0.06, 0.05, 10);
  const crest = [0, 1, 2].map((i) => T(R(paint(petal(0.06, 0.2 - i * 0.04, 0.5, 4), "#e05a30", 0.05, 11 + i), -0.5, 0, 0), 0, 0.17, -0.02 - i * 0.12));
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#100804", 14 + s, s).map((g) => T(R(g, 0, s * 0.6, 0), s * 0.14, 0.08, 0.14)));
  const teeth = [-1, 1].map((s) => T(R(paint(horn(0.025, 0.08, 0, 4), claw, 0.02, 16), Math.PI, 0, 0), s * 0.1, -0.07, 0.28));
  const headG = merge([skull, ...crest, ...eyes, ...teeth]);
  const tailG = merge([0, 1, 2, 3].map((i) => T(paint(blob(0.22 - i * 0.045, 0.2 - i * 0.04, 0.26, 20 + i, 0.03), i % 2 ? back : green, 0.06, 20 + i), 0, i * 0.04, -i * 0.34)));
  const leg = merge([
    T(R(paint(blob(0.16, 0.24, 0.2, 30, 0.04), green, 0.06, 30), 0.3, 0, 0), 0, -0.1, 0),
    T(R(paint(limb(0.07, 0.05, 0.38, 6), back, 0.05, 31), -0.35, 0, 0), 0, -0.28, 0.06),
    T(paint(blob(0.11, 0.05, 0.2, 32, 0.02), back, 0.05, 32), 0, -0.64, 0.12),
    T(R(paint(horn(0.04, 0.14, 0.5, 4), claw, 0.03, 33), 0.4, 0, 0), 0, -0.62, 0.26),
  ]);
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.86, 0] },
      { name: "head", geo: headG, at: [0, 0.42, 0.62], parent: "body" },
      { name: "tail", geo: tailG, at: [0, 0.05, -0.5], parent: "body" },
      { name: "legL", geo: leg, at: [-0.22, -0.12, -0.05], parent: "body" },
      { name: "legR", geo: leg, at: [0.22, -0.12, -0.05], parent: "body" },
    ],
  };
}

export function brambleback(): ModelDef {
  const fur = "#448028", face = "#2a3a14", spineC = "#6a4820", tip = "#d84830", eyeC = "#ff4a28"; // BRAM_FID
  const body = paint2(blob(0.55, 0.42, 0.6, 1, 0.06), "#5a4028", fur, -0.3, 0.2, 1);
  const muzzle = T(paint(blob(0.24, 0.2, 0.2, 2, 0.03), face, 0.05, 2), 0, -0.05, 0.5);
  const nose = T(paint(blob(0.07, 0.06, 0.05, 3, 0), "#2a1a12", 0.02, 3), 0, 0, 0.7);
  const eyes = [-1, 1].flatMap((s) => eye(0.075, eyeC, "#1a0a04", 4 + s, s).map((g) => T(g, s * 0.16, 0.12, 0.52)));
  const feet = [-1, 1].flatMap((s) => [0.3, -0.3].map((z, i) => T(paint(blob(0.12, 0.08, 0.15, 6 + i, 0.02), "#4a3020", 0.04, 6 + i), s * 0.3, -0.38, z)));
  const teethB = [-2, -1, 0, 1, 2].map((i) => T(R(paint(horn(0.03, 0.1, 0, 4), "#fff4dc", 0.02, 9 + i), Math.PI, 0, 0), i * 0.06, -0.16, 0.66));
  const bodyG = merge([body, muzzle, nose, ...eyes, ...feet, ...teethB]);
  // spines: a fan of leafy thorns over the back (scaled flat when it tucks them in)
  const sp: G[] = [];
  let k = 0;
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.42;
      const g = paint2(horn(0.09, 0.46, -0.15, 5), spineC, tip, 0.1, 0.4, 40 + k++);
      R(g, -0.5 - row * 0.32, 0, a);
      T(g, Math.sin(a) * 0.36, 0.2 + Math.cos(a) * 0.2 - row * 0.03, 0.2 - row * 0.24);
      sp.push(g);
    }
  return {
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.48, 0] },
      { name: "spines", geo: merge(sp), at: [0, 0.05, 0], parent: "body" },
    ],
  };
}
