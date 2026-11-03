/**
 * Run 177 FIDELITY pass (Payton: "still don't look as good as the pictures"): compendium foes rebuilt from their
 * sheet cards with sculpted SDF parts (foeSculpt.ts), per-vertex PBR (shell gloss, leather, metal, glowing eyes)
 * and the shared rim-lit foe material. Same part names / pivots as the batch models, so poses and brains are unchanged.
 * Forward is +Z, up is +Y, feet at y = 0.
 */
import * as THREE from "three";
import { eye, horn, merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box, type Prim } from "./foeSculpt";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

/** Mirror a list of prims across X (for left/right pairs). */
export function mirrorX(ps: Prim[]): Prim[] {
  const m = (v?: V3): V3 | undefined => (v ? [-v[0], v[1], v[2]] : v);
  const r = (v?: V3): V3 | undefined => (v ? [v[0], -v[1], -v[2]] : v);
  return ps.map((p) => ({ ...p, c: m(p.c), a: m(p.a), b: m(p.b), rot: r(p.rot) }));
}
export const both = (ps: Prim[]) => [...ps, ...mirrorX(ps)];

/** Flat pointed leaf / ear / fin, extruded with a bevel: length along +X, width along Y, thin in Z. */
export function leaf(len: number, wid: number, thick: number, col: string, tip = 0.0, inner?: string): G {
  const s = new THREE.Shape();
  s.moveTo(0, -wid * 0.5);
  s.quadraticCurveTo(len * 0.45, -wid * 0.7, len, tip);
  s.quadraticCurveTo(len * 0.5, wid * 0.75, 0, wid * 0.5);
  s.quadraticCurveTo(-wid * 0.2, 0, 0, -wid * 0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.6, bevelSize: Math.min(wid * 0.12, thick), bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -thick / 2);
  g.deleteAttribute("uv");
  if (inner) {
    // paint the front face a lighter inner colour (inside of an ear)
    const p = g.getAttribute("position");
    const a = new Float32Array(p.count * 3);
    const c0 = new THREE.Color(col), c1 = new THREE.Color(inner), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const u = Math.min(1, Math.max(0, (p.getZ(i) / thick) + 0.5));
      const along = p.getX(i) / len;
      const ry = Math.abs(p.getY(i)) / (wid * 0.5 * (1 - along * 0.8) + 1e-3);
      const k = u > 0.6 && ry < 0.7 ? 1 - ry : 0;
      c.copy(c0).lerp(c1, k * 0.85);
      a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  } else paint(g, col, 0.05, 3);
  return g;
}

/** A row of jagged teeth along X centred at (0,0,0), pointing down (-Y) (or up with dir=1). */
export function teethRow(n: number, span: number, len: number, r: number, col = "#f4ecd2", dir = -1, seed = 1): G[] {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const l = len * (0.7 + 0.3 * Math.abs(Math.sin(i * 2.7 + seed)) + (i === 0 || i === n - 1 ? 0.35 : 0));
    const t = surf(paint(horn(r, l, 0, 5), col, 0.06, seed + i), "tooth");
    if (dir < 0) R(t, Math.PI, 0, 0);
    T(t, (u - 0.5) * span, 0, Math.sin(u * Math.PI) * span * 0.18);
    out.push(t);
  }
  return out;
}

/** Curved claws: a fan of n hooked cones from the origin, heading +Z then hooking down. */
export function claws(n: number, spread: number, len: number, r: number, col = "#2a2018", seed = 1): G[] {
  return Array.from({ length: n }, (_, i) => {
    const u = n === 1 ? 0 : i / (n - 1) - 0.5;
    const c = surf(paint(horn(r, len, -0.7, 5), col, 0.05, seed + i), "tooth");
    R(c, Math.PI / 2, u * spread, 0);
    return c;
  });
}

// ---------------------------------------------------------------- Grubgob (sheet: Bokoblin)
export function grubgobFid(): ModelDef {
  const skin = "#d0602e", skinD = "#a8401e", sleeve = "#7a2418", cap = "#6a4424", glove = "#3a3038", wrap = "#e4d4b0", boot = "#5a3a20";
  // head (pivot at the neck): wide skull, heavy brow, cheek-bones, a broad grinning jaw, red nose, leather cap
  const head = sculpt([
    ell([0, 0.13, -0.02], [0.3, 0.27, 0.29], skin, { lump: 0.006 }),
    ell([0, -0.04, 0.12], [0.31, 0.17, 0.25], skin, { k: 0.12 }),
    ...both([ell([0.17, 0.02, 0.22], [0.1, 0.08, 0.08], skin, { k: 0.06 })]),
    ell([0, 0.17, 0.22], [0.26, 0.065, 0.09], skinD, { k: 0.06, rot: [-0.2, 0, 0] }),
    cone([0, 0.1, 0.26], [0, 0.0, 0.38], 0.05, 0.06, "#d8402a", { k: 0.05 }),
    ell([0, 0.26, -0.04], [0.33, 0.17, 0.33], cap, { k: 0.03, pbr: "leather", lump: 0.008, freq: 14 }),
    box([0, 0.2, 0.02], [0.33, 0.03, 0.31], "#4a2e18", { rad: 0.03, k: 0.02, pbr: "leather" }),
    ell([0, -0.1, 0.33], [0.2, 0.075, 0.15], "#300808", { sub: true, k: 0.03, pbr: "wet", rot: [0.15, 0, 0] }),
    ...both([ell([0.17, -0.06, 0.3], [0.06, 0.05, 0.1], "#300808", { sub: true, k: 0.03, pbr: "wet" })]),
    ell([0, -0.2, 0.26], [0.17, 0.05, 0.08], skinD, { k: 0.05 }),
    ...both([ell([0.13, 0.08, 0.3], [0.09, 0.075, 0.05], "#e8401a", { paint: true, k: 0.03 })]),
    ell([0, -0.2, 0.16], [0.25, 0.09, 0.18], skinD, { paint: true, k: 0.06 }),
  ], 0.018);
  const ears = [-1, 1].map((s) => {
    const e = leaf(0.62, 0.22, 0.03, skinD, 0.07, "#f08a5a");
    if (s < 0) R(e, 0, Math.PI, 0);
    R(e, 0, s * 0.35, s * 0.22);
    return T(e, s * 0.25, 0.1, -0.02);
  });
  const eyes = [-1, 1].flatMap((s) => eye(0.065, "#ffd030", "#200804", 15 + s, s).map((g) => T(R(g, 0, s * 0.3, 0), s * 0.13, 0.08, 0.3)));
  const upper = teethRow(6, 0.3, 0.06, 0.022, "#e6d6a8", -1, 3).map((g) => T(g, 0, -0.05, 0.36));
  const lower = teethRow(5, 0.26, 0.05, 0.022, "#dccb98", 1, 9).map((g) => T(g, 0, -0.16, 0.34));
  const tusks = [-1, 1].map((s) => T(R(surf(paint(horn(0.03, 0.12, 0.15, 6), "#f4ecd0", 0.04, 30), "tooth"), -0.2, 0, s * 0.2), s * 0.16, -0.16, 0.34));
  const headG = merge([head, ...ears, ...eyes, ...upper, ...lower, ...tusks]);
  headG.scale(1.18, 1.18, 1.18);
  // torso (pivot at the hips): hunched little chest, pot belly, dark-red shoulders, belt with a gold buckle, loincloth
  const torso = sculpt([
    ell([0, 0.52, -0.02], [0.27, 0.22, 0.2], skin, { lump: 0.005 }),
    ell([0, 0.3, 0.05], [0.25, 0.22, 0.21], "#e07a48", { k: 0.12 }),
    ...both([ell([0.27, 0.6, -0.02], [0.14, 0.12, 0.13], sleeve, { k: 0.08, pbr: "leather" })]),
    cone([0, 0.62, -0.04], [0, 0.86, 0.04], 0.11, 0.1, skin, { k: 0.08 }),
    ell([0, 0.08, 0], [0.24, 0.13, 0.19], "#5a3a20", { k: 0.06, pbr: "cloth" }),
    box([0, 0.12, 0], [0.27, 0.045, 0.21], "#4a2c16", { rad: 0.04, k: 0.02, pbr: "leather" }),
    ell([0, 0.12, 0.22], [0.06, 0.05, 0.025], "#d8a030", { k: 0.01, pbr: "metal" }),
    ell([0, -0.06, 0.15], [0.15, 0.15, 0.035], "#6a4a28", { k: 0.04, pbr: "cloth", rot: [-0.15, 0, 0], lump: 0.006, freq: 25, groove: 0.4 }),
    ell([0, -0.05, -0.15], [0.17, 0.14, 0.035], "#5a3c20", { k: 0.04, pbr: "cloth", rot: [0.18, 0, 0], lump: 0.006, freq: 25, groove: 0.4 }),
  ], 0.022);
  const torsoG = merge([torso]);
  // arms (pivot at the shoulder, hanging -Y): dark-red sleeve, long orange forearm, big dark clawed glove
  const armPrims: Prim[] = [
    cone([0, 0, 0], [0.02, -0.28, 0.02], 0.1, 0.075, sleeve, { pbr: "leather" }),
    cone([0.02, -0.28, 0.02], [0.03, -0.52, 0.1], 0.07, 0.06, skin, { k: 0.04 }),
    ell([0.03, -0.5, 0.09], [0.08, 0.06, 0.08], glove, { k: 0.03, pbr: "leather" }),
    ell([0.03, -0.62, 0.13], [0.1, 0.09, 0.08], glove, { k: 0.05, pbr: "leather" }),
    ...[-1, 0, 1].map((i) => cone([0.03 + i * 0.05, -0.65, 0.17], [0.03 + i * 0.07, -0.76, 0.22], 0.03, 0.022, glove, { k: 0.02, pbr: "leather" })),
    cone([-0.05, -0.6, 0.14], [-0.1, -0.68, 0.2], 0.03, 0.022, glove, { k: 0.02, pbr: "leather" }),
  ];
  const arm = sculpt(armPrims, 0.016);
  const clawTips = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.018, 0.07, -0.5, 5), "#1a1410", 0.05, 40 + i), "tooth"), Math.PI * 0.75, 0, 0), 0.03 + i * 0.07, -0.77, 0.22));
  const armL = merge([arm.clone(), ...clawTips.map((g) => g.clone())]);
  armL.rotateZ(-0.32);
  // the right hand holds a knotted bone-tipped club, pointing forward like before (the swing pose expects it)
  const club = sculpt([
    cone([0, 0.12, 0], [0, -0.55, 0], 0.04, 0.075, "#7a5432", { pbr: "wood", lump: 0.006, freq: 20, groove: 0.4 }),
    ell([0, -0.62, 0], [0.12, 0.17, 0.12], "#8a6440", { k: 0.06, pbr: "wood", lump: 0.015, freq: 12, groove: 0.5 }),
  ], 0.018);
  const spikes = [0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.26;
    const sp = surf(paint(horn(0.03, 0.12, 0, 5), "#e8dcc0", 0.05, 50 + i), "bone");
    R(sp, 0, 0, Math.PI / 2);
    R(sp, 0, a, 0);
    return T(sp, Math.cos(a) * 0.1, -0.62 - (i % 2) * 0.08, -Math.sin(a) * 0.1);
  });
  const clubG = merge([club, ...spikes]);
  R(clubG, Math.PI / 2, 0, 0);
  T(clubG, 0.03, -0.64, 0.18);
  const armR = merge([arm.clone(), ...clawTips.map((g) => g.clone()), clubG]);
  armR.rotateZ(0.22);
  // legs (pivot at the hip): bony bowed legs in pale wraps, knee wraps, brown boots with turned-up toes
  const leg = sculpt([
    cone([0, 0, 0], [0.02, -0.2, 0.02], 0.095, 0.07, wrap, { pbr: "cloth", lump: 0.006, freq: 30, groove: 0.35 }),
    ell([0.02, -0.21, 0.03], [0.08, 0.06, 0.08], "#c8b48c", { k: 0.03, pbr: "cloth" }),
    cone([0.02, -0.22, 0.02], [0, -0.34, 0], 0.065, 0.06, wrap, { k: 0.03, pbr: "cloth", lump: 0.005, freq: 30, groove: 0.35 }),
    ell([0, -0.37, 0.05], [0.095, 0.06, 0.15], boot, { k: 0.04, pbr: "leather" }),
    cone([0, -0.37, 0.12], [0, -0.33, 0.22], 0.05, 0.02, boot, { k: 0.04, pbr: "leather" }),
  ], 0.016);
  return {
    height: 1.7,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.9, 0.06], parent: "body" },
      { name: "armL", geo: armL, at: [-0.38, 0.6, 0.0], parent: "body" },
      { name: "armR", geo: armR, at: [0.38, 0.6, 0.0], parent: "body" },
      { name: "legL", geo: merge([leg.clone()]).rotateZ(-0.16), at: [-0.15, 0.04, 0], parent: "body" },
      { name: "legR", geo: merge([leg.clone()]).rotateZ(0.16), at: [0.15, 0.04, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Hogbrute (sheet: Moblin)
export function hogbruteFid(): ModelDef {
  const red = "#c03a22", redD = "#8a2416", armor = "#4a3a46", armorD = "#2e242c", leather = "#7a2a1a", beard = "#d8b070", tan = "#c8a878", cloth = "#4a3440";
  // torso (pivot at the hips): a hunched, top-heavy brute — leather breastplate, dark plate pauldrons, back hump
  const torso = sculpt([
    ell([0, 0.62, 0.06], [0.46, 0.34, 0.36], leather, { pbr: "leather", rot: [0.25, 0, 0], lump: 0.008, freq: 12 }),
    ell([0, 0.3, 0.1], [0.38, 0.27, 0.32], red, { k: 0.14 }),
    ell([0, 0.8, -0.18], [0.42, 0.3, 0.3], armorD, { k: 0.16, pbr: "leather" }),
    ...both([
      ell([0.52, 0.88, -0.02], [0.34, 0.2, 0.36], armor, { k: 0.06, pbr: "rust", rot: [0, 0, -0.35] }),
      ell([0.64, 0.8, 0.0], [0.26, 0.14, 0.3], armorD, { k: 0.04, pbr: "rust", rot: [0, 0, -0.6] }),
      cone([0.2, 0.62, 0.38], [0.16, 0.3, 0.36], 0.025, 0.02, "#3a1a10", { k: 0.02, pbr: "leather" }),
    ]),
    ell([0, 0.1, 0.02], [0.4, 0.12, 0.32], "#3a2414", { k: 0.06, pbr: "leather" }),
    ell([0, 0.12, 0.33], [0.08, 0.07, 0.03], "#d8a030", { k: 0.01, pbr: "metal" }),
    ell([0, -0.08, 0.22], [0.24, 0.2, 0.05], "#8a6a40", { k: 0.05, pbr: "cloth", rot: [-0.15, 0, 0], lump: 0.008, freq: 22, groove: 0.4 }),
    ell([0, -0.06, -0.22], [0.28, 0.18, 0.05], "#7a5a34", { k: 0.05, pbr: "cloth", rot: [0.18, 0, 0], lump: 0.008, freq: 22, groove: 0.4 }),
  ], 0.026);
  const studs = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => T(surf(paint(horn(0.035, 0.09, 0, 6), "#b8b0a0", 0.04, 60 + i), "metal"), s * (0.42 + i * 0.1), 1.0 - i * 0.04, -0.05 + i * 0.06)));
  const torsoG = merge([torso, ...studs]).scale(1.12, 1, 1);
  // head (pivot at the neck, sunk between the pauldrons): red demon face, tan beard-jaw, glaring eyes, horns, bat ears
  const head = sculpt([
    ell([0, 0.1, 0], [0.27, 0.25, 0.26], red, { lump: 0.006 }),
    ell([0, -0.04, 0.16], [0.23, 0.15, 0.18], red, { k: 0.1 }),
    ell([0, 0.15, 0.2], [0.24, 0.06, 0.09], redD, { k: 0.06, rot: [-0.25, 0, 0] }),
    cone([0, 0.08, 0.27], [0, -0.0, 0.36], 0.05, 0.065, redD, { k: 0.05 }),
    ell([0, -0.17, 0.12], [0.25, 0.13, 0.19], beard, { k: 0.07, pbr: "fur", lump: 0.012, freq: 26, groove: 0.5 }),
    ell([0, -0.08, 0.3], [0.17, 0.06, 0.12], "#300808", { sub: true, k: 0.03, pbr: "wet" }),
    ...both([ell([0.12, 0.08, 0.27], [0.06, 0.05, 0.04], "#ffb070", { paint: true, k: 0.02 })]),
    ell([0, 0.05, -0.12], [0.24, 0.2, 0.18], armorD, { k: 0.05, pbr: "leather" }),
  ], 0.018);
  const eyes = [-1, 1].flatMap((s) => eye(0.068, "#ffcc30", "#200804", 15 + s, s).map((g) => T(R(g, 0, s * 0.3, 0), s * 0.12, 0.08, 0.29)));
  const upper = teethRow(6, 0.26, 0.05, 0.02, "#ece0c0", -1, 5).map((g) => T(g, 0, -0.03, 0.36));
  const fangs = [-1, 1].map((s) => T(surf(paint(horn(0.03, 0.12, 0.1, 6), "#f4ecd0", 0.04, 33), "tooth"), s * 0.13, -0.16, 0.33));
  const horns = [-1, 1].map((s) => T(R(surf(paint(horn(0.055, 0.3, -0.45, 8), "#e8dcc0", 0.05, 35 + s), "bone"), -0.1, 0, s * -0.35), s * 0.15, 0.28, 0.02));
  const ears = [-1, 1].map((s) => {
    const e = leaf(0.34, 0.22, 0.03, armor, 0.1, "#6a3a3a");
    if (s < 0) R(e, 0, Math.PI, 0);
    R(e, 0, s * 0.4, s * 0.55);
    return T(e, s * 0.24, 0.12, -0.06);
  });
  const headG = merge([head, ...eyes, ...upper, ...fangs, ...horns, ...ears]);
  // arms (shoulder pivot): dark plate bracer, red forearm, huge dark fist
  const arm = sculpt([
    cone([0, 0, 0], [0.03, -0.32, 0.02], 0.15, 0.12, armor, { pbr: "rust" }),
    cone([0.03, -0.32, 0.02], [0.05, -0.58, 0.1], 0.12, 0.1, red, { k: 0.06 }),
    ell([0.05, -0.46, 0.07], [0.13, 0.08, 0.13], armorD, { k: 0.03, pbr: "rust" }),
    ell([0.05, -0.68, 0.12], [0.15, 0.13, 0.14], "#3a2a2c", { k: 0.06, pbr: "leather" }),
    ...[-1, 0, 1].map((i) => ell([0.05 + i * 0.07, -0.72, 0.24], [0.045, 0.05, 0.05], "#3a2a2c", { k: 0.03, pbr: "leather" })),
  ], 0.022);
  const spear = sculpt([
    cone([0, 1.0, 0], [0, -0.95, 0], 0.035, 0.04, "#7a5432", { pbr: "wood", lump: 0.004, freq: 30, groove: 0.4 }),
    cone([0, 0.82, 0], [0, 0.94, 0], 0.05, 0.05, "#3a2414", { k: 0.01, pbr: "leather" }),
  ], 0.016);
  const tipS = new THREE.Shape();
  tipS.moveTo(0, 0);
  tipS.quadraticCurveTo(0.11, 0.12, 0, 0.42);
  tipS.quadraticCurveTo(-0.11, 0.12, 0, 0);
  const tip = new THREE.ExtrudeGeometry(tipS, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 });
  tip.deleteAttribute("uv");
  T(tip, 0, 0.98, -0.01);
  const spearG = merge([spear, surf(paint(tip, "#b8bcc8", 0.04, 9), "metal")]);
  R(spearG, Math.PI / 2, 0, 0);
  T(spearG, 0.05, -0.7, 0.12);
  // legs (hip pivot): dark cloth thighs, tan wrapped shins, big dark feet with toe claws
  const leg = sculpt([
    cone([0, 0, 0], [0.03, -0.22, 0.04], 0.17, 0.13, cloth, { pbr: "cloth", lump: 0.006, freq: 20, groove: 0.3 }),
    cone([0.03, -0.22, 0.04], [0, -0.38, 0], 0.12, 0.1, tan, { k: 0.05, pbr: "cloth", lump: 0.006, freq: 30, groove: 0.4 }),
    ell([0, -0.41, 0.08], [0.15, 0.07, 0.21], "#2e2228", { k: 0.05, pbr: "leather" }),
  ], 0.02);
  const toes = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.025, 0.08, 0, 5), "#1a1410", 0.05, 70 + i), "tooth"), Math.PI / 2, i * 0.3, 0), i * 0.07, -0.43, 0.27));
  const legG = merge([leg, ...toes]);
  return {
    height: 2.2,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.46, 0] },
      { name: "head", geo: headG.scale(1.05, 1.05, 1.05), at: [0, 0.86, 0.34], parent: "body" },
      { name: "armL", geo: merge([arm.clone()]).rotateZ(-0.25), at: [-0.72, 0.76, 0.04], parent: "body" },
      { name: "armR", geo: merge([arm.clone(), spearG]).rotateZ(0.2), at: [0.72, 0.76, 0.04], parent: "body" },
      { name: "legL", geo: legG.clone().rotateZ(-0.12), at: [-0.24, 0.04, 0], parent: "body" },
      { name: "legR", geo: legG.clone().rotateZ(0.12), at: [0.24, 0.04, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Tuskrump (sheet: Wild Boar)
export function tuskrumpFid(): ModelDef {
  const fur = "#93592c", furD = "#5e3416", furL = "#d2a46a", mane = "#4a2810", hoof = "#2a1c14", snout = "#a86a4c", tusk = "#efe2c4";
  const shag = { pbr: "fur" as const, lump: 0.014, freq: 17, groove: 0.3 };
  // body (pivot at its centre): huge shoulder hump sloping down to small haunches, shaggy coat, cream chest ruff
  const tufts: Prim[] = [];
  for (let i = 0; i < 22; i++) {
    const u = i / 21;
    const z = 0.95 - u * 1.55;
    const y = 0.5 + Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.55) * 0.22 - u * 0.3;
    const side = (i % 3) - 1;
    tufts.push(cone([side * 0.12, y - 0.14, z], [side * 0.22, y + 0.3 - u * 0.12, z - 0.34], 0.15 - u * 0.05, 0.02, i % 2 ? mane : furD, { k: 0.09, pbr: "fur", lump: 0.01, freq: 30, groove: 0.4 }));
  }
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    tufts.push(cone([s * 0.4, 0.25 - i * 0.03, 0.65 - i * 0.12], [s * 0.6, 0.38 - i * 0.04, 0.45 - i * 0.12], 0.08, 0.01, furD, { k: 0.06, pbr: "fur" }));
  }
  const body = sculpt([
    ell([0, -0.02, -0.15], [0.56, 0.52, 0.78], fur, shag),
    ell([0, 0.2, 0.42], [0.6, 0.62, 0.55], fur, { ...shag, k: 0.25 }),
    ell([0, -0.02, -0.68], [0.46, 0.46, 0.38], fur, { ...shag, k: 0.2 }),
    ell([0, -0.08, 0.78], [0.44, 0.48, 0.32], furL, { ...shag, k: 0.2, lump: 0.035 }),
    ...tufts,
    cone([0, 0.1, -1.0], [0, -0.25, -1.18], 0.05, 0.03, furD, { k: 0.05, pbr: "fur" }),
    ell([0, -0.3, -1.22], [0.07, 0.12, 0.06], mane, { k: 0.04, pbr: "fur", lump: 0.02, freq: 30 }),
    ell([0, -0.5, 0], [0.45, 0.2, 0.7], "#b88a58", { paint: true, k: 0.12 }),
  ], 0.035);
  // head (pivot at the neck): heavy skull, long wedge snout to a wet disc, brow ridge, cheek ruffs, pricked ears
  const head = sculpt([
    ell([0, 0.06, 0.15], [0.36, 0.38, 0.38], fur, shag),
    cone([0, 0.02, 0.32], [0, -0.12, 0.86], 0.27, 0.16, fur, { k: 0.12, pbr: "fur", lump: 0.012, freq: 14, groove: 0.4 }),
    ell([0, -0.13, 0.92], [0.19, 0.16, 0.08], snout, { k: 0.05, pbr: "wet" }),
    ...both([ell([0.07, -0.12, 1.0], [0.04, 0.05, 0.05], "#1a0c08", { sub: true, k: 0.02, pbr: "wet" })]),
    ell([0, 0.22, 0.42], [0.3, 0.08, 0.14], furD, { k: 0.08, pbr: "fur", rot: [-0.3, 0, 0] }),
    ...both([ell([0.3, -0.12, 0.2], [0.16, 0.24, 0.22], furL, { ...shag, k: 0.1, lump: 0.03 })]),
    ell([0, -0.3, 0.45], [0.2, 0.1, 0.3], furD, { k: 0.08, pbr: "fur" }),
    ell([0, -0.22, 0.7], [0.14, 0.03, 0.16], "#2a0c08", { sub: true, k: 0.02, pbr: "wet" }),
  ], 0.022);
  const ears = [-1, 1].map((s) => {
    const e = leaf(0.36, 0.2, 0.035, furD, 0.0, "#c08a64");
    R(e, 0, 0, Math.PI / 2 - s * 0.35);
    R(e, -0.35, 0, 0);
    return T(e, s * 0.24, 0.34, 0.02);
  });
  const eyes = [-1, 1].flatMap((s) => eye(0.088, "#ffc820", "#140804", 15 + s, s).map((g) => T(R(g, 0, s * 0.55, 0), s * 0.25, 0.14, 0.48)));
  const tusks = [-1, 1].map((s) => {
    const t = surf(paint(horn(0.08, 0.55, 0.45, 8), tusk, 0.05, 10 + s), "tooth");
    R(t, -0.35, 0, s * -0.6);
    return T(t, s * 0.19, -0.2, 0.72);
  });
  const fangs = [-1, 1].map((s) => T(surf(paint(horn(0.025, 0.08, 0, 5), tusk, 0.04, 20), "tooth"), s * 0.1, -0.24, 0.84));
  const headG = merge([head, ...ears, ...eyes, ...tusks, ...fangs]);
  // legs (pivot at the shoulder/hip): thick furred upper leg, short shin, glossy split hoof
  const leg = sculpt([
    cone([0, 0.05, 0], [0, -0.22, 0.02], 0.2, 0.13, fur, { pbr: "fur", lump: 0.02, freq: 13, groove: 0.5 }),
    cone([0, -0.22, 0.02], [0, -0.37, 0.03], 0.11, 0.09, furD, { k: 0.05, pbr: "fur" }),
    ell([0, -0.41, 0.06], [0.11, 0.05, 0.12], hoof, { k: 0.04, pbr: "shell" }),
    ell([0, -0.41, 0.17], [0.02, 0.06, 0.04], "#000000", { sub: true, k: 0.01 }),
  ], 0.02);
  return {
    height: 1.6,
    parts: [
      { name: "body", geo: merge([body]), at: [0, 0.86, 0] },
      { name: "head", geo: headG.scale(1.12, 1.12, 1.12), at: [0, 0.1, 0.92], parent: "body" },
      { name: "legFL", geo: leg, at: [-0.36, -0.42, 0.52], parent: "body" },
      { name: "legFR", geo: leg, at: [0.36, -0.42, 0.52], parent: "body" },
      { name: "legBL", geo: leg, at: [-0.34, -0.42, -0.62], parent: "body" },
      { name: "legBR", geo: leg, at: [0.34, -0.42, -0.62], parent: "body" },
    ],
  };
}
