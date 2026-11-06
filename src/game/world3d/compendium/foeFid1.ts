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
/** Jagged, uneven, crooked teeth along a grin (Run 177 GOBLIN v2): random lengths, tilts, gaps. dir -1 = hang down. */
function jagTeeth(n: number, span: number, len: number, r: number, col: string, dir: number, seed: number, bow: number, tiltZ = 0): G[] {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const h = Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1, h2 = Math.abs(Math.sin(i * 7.13 + seed * 3.7) * 9631.7) % 1;
    if (h2 < 0.12 && i > 0 && i < n - 1) continue; // a missing tooth
    const u = (i + (h2 - 0.5) * 0.5) / (n - 1);
    const l = len * (0.55 + h * 0.85) * (i === 1 || i === n - 2 ? 1.35 : 1);
    const t = surf(paint(horn(r * (0.8 + h2 * 0.5), l, (h - 0.5) * 0.4, 4), col, 0.1, seed + i), "tooth");
    if (dir < 0) R(t, Math.PI, 0, 0);
    R(t, (h2 - 0.5) * 0.35, 0, (h - 0.5) * 0.5);
    const x = (u - 0.5) * span;
    T(t, x, x * tiltZ, Math.cos((u - 0.5) * Math.PI) * bow);
    out.push(t);
  }
  return out;
}

export function grubgobFid(): ModelDef {
  // Run 177 GOB_FID3 (Payton Bokoblin card): crouched low; long arms; cream belly/pants + dark boots;
  // thumb + four clawed fingers; belted waist; blunt ears; no hat; yellow-orange glow eyes.
  const skin = "#c24a28", skinD = "#8a3218", skinL = "#d87048", glove = "#2e262c", wrap = "#3a2a22", boot = "#2a2018", cream = "#f0e2c4", cloth = "#e8d8b0", clothD = "#c8b890", mouth = "#1a0606"; // GOB_FID3: cream belly/pants + dark boots vs Bokoblin card
  const head = sculpt([
    ell([0, 0.12, -0.03], [0.24, 0.21, 0.25], skin, { lump: 0.004, freq: 16 }), // rounder, lower cranium
    ell([0, -0.02, 0.1], [0.26, 0.15, 0.2], skin, { k: 0.1 }),
    ell([0, -0.13, 0.17], [0.17, 0.075, 0.12], skin, { k: 0.08 }),
    ...both([ell([0.15, 0.02, 0.2], [0.08, 0.06, 0.065], skin, { k: 0.05 })]),
    ell([0, 0.12, 0.22], [0.2, 0.05, 0.07], skinD, { k: 0.05, rot: [-0.25, 0, 0] }),
    ...both([ell([0.1, 0.14, 0.24], [0.05, 0.035, 0.045], skinD, { k: 0.03 })]),
    // short, round bulb nose (not a spike)
    cone([0, 0.08, 0.27], [0, 0.0, 0.33], 0.045, 0.045, skinD, { k: 0.04 }),
    ell([0, -0.01, 0.34], [0.055, 0.045, 0.045], skinD, { k: 0.03 }),
    ell([0, -0.11, 0.27], [0.19, 0.06, 0.13], mouth, { sub: true, k: 0.03, pbr: "wet", rot: [0.1, 0, 0.09] }),
    ...both([ell([0.16, -0.08, 0.24], [0.05, 0.035, 0.08], mouth, { sub: true, k: 0.03, pbr: "wet" })]),
    ell([0, -0.12, 0.2], [0.17, 0.05, 0.09], mouth, { k: 0.02, pbr: "wet" }),
    ell([0, -0.18, 0.22], [0.15, 0.04, 0.08], skinD, { paint: true, k: 0.05 }),
    ell([0, 0.3, -0.05], [0.2, 0.08, 0.2], skinD, { paint: true, k: 0.1 }),
    cone([0, 0.28, 0.12], [0, 0.38, 0.18], 0.035, 0.01, "#2a1810", { k: 0.02, pbr: "tooth" }), // GOB_FID: small forehead horn
    // GOB_FID4: dark brow/helmet plate across forehead (Bokoblin card)
    ell([0, 0.22, 0.18], [0.22, 0.07, 0.12], "#2a2018", { k: 0.05, pbr: "leather", rot: [-0.35, 0, 0] }),
    ell([0, 0.26, 0.05], [0.2, 0.08, 0.18], "#1e1814", { paint: true, k: 0.08 }),
  ], 0.016);
  const ears = [-1, 1].map((s) => {
    const e = leaf(0.42, 0.22, 0.028, skinD, 0.0, "#f08a5a"); // GOB_FID2: slightly shorter blunt ears vs card
    if (s < 0) R(e, 0, Math.PI, 0);
    R(e, 0, 0, s * 0.12);
    R(e, 0, s * 0.45, 0);
    return T(e, s * 0.21, 0.08, -0.01);
  });
  // GOB_FID4: round yellow-orange glow orbs (no angry lids) vs Bokoblin card
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.07, 0.07, 0.05], "#ffb020", { k: 0.03, pbr: "glow" })], 0.01), "#ffb020", 0.02, 12 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.03], [0.028, 0.038, 0.02], "#1a0804", { k: 0.012 })], 0.008), "#1a0804", 0.01, 14 + s), "wet");
    return [T(orb, s * 0.11, 0.07, 0.29), T(pupil, s * 0.11, 0.07, 0.29)];
  });
  const upper = jagTeeth(8, 0.28, 0.04, 0.028, "#eadcae", -1, 2, 0.05, 0.07).map((g) => T(g, 0, -0.075, 0.24)); // GOB_FID: flatter teeth
  const lower = jagTeeth(7, 0.24, 0.035, 0.026, "#d8c690", 1, 6, 0.045, 0.065).map((g) => T(g, 0, -0.16, 0.24));
  const headG = merge([head, ...ears, ...eyes, ...upper, ...lower]);
  headG.scale(1.08, 1.08, 1.08); // GOB_FID2: slightly less oversized head
  // torso (pivot at hips): broad bony chest + shoulders tapering to a skinny belted waist, hunched back
  const torso = sculpt([
    ell([0, 0.48, 0.02], [0.25, 0.19, 0.17], skin, { lump: 0.004, freq: 20, rot: [0.3, 0, 0] }),
    ell([0, 0.3, 0.05], [0.15, 0.13, 0.12], skinL, { k: 0.1 }),
    ell([0, 0.2, 0.03], [0.12, 0.1, 0.1], skin, { k: 0.08 }), // narrow waist
    ...both([ell([0.25, 0.58, -0.01], [0.09, 0.08, 0.085], skin, { k: 0.06 })]),
    ...both([ell([0.11, 0.5, 0.15], [0.09, 0.06, 0.04], skinL, { k: 0.04 })]), // pecs: visible chest
    cone([0, 0.62, -0.02], [0, 0.8, 0.1], 0.065, 0.06, skin, { k: 0.06 }),
    ell([0, 0.64, -0.12], [0.16, 0.09, 0.07], skinD, { k: 0.06 }),
    ...[0, 1, 2].flatMap((i) => both([ell([0.1, 0.42 - i * 0.05, 0.14], [0.06, 0.008, 0.02], skinD, { paint: true, k: 0.01, rot: [0, 0, -0.3] })])),
    ell([0, 0.28, 0.1], [0.14, 0.16, 0.1], cream, { k: 0.08, pbr: "cloth" }), // GOB_FID3: cream belly panel
    ell([0, 0.1, 0], [0.15, 0.09, 0.13], cream, { k: 0.05, pbr: "cloth" }), // cream hip cloth
    box([0, 0.14, 0], [0.16, 0.03, 0.13], "#3a2410", { rad: 0.025, k: 0.015, pbr: "leather" }),
    ell([0, 0.14, 0.12], [0.035, 0.035, 0.02], "#e0b030", { k: 0.01, pbr: "metal" }), // gold buckle
    ell([0.13, 0.06, 0.09], [0.05, 0.055, 0.04], "#7a5430", { k: 0.02, pbr: "leather", lump: 0.004, freq: 30 }),
  ], 0.016);
  const flaps = [0, 1].flatMap((i) => [-1, 0, 1].map((j) => {
    const f = surf(leaf(0.22 + (j === 0 ? 0.05 : -0.02) - i * 0.02, 0.09, 0.012, j === 0 ? cloth : clothD, 0.012 * j), "cloth");
    R(f, 0, 0, -Math.PI / 2 + j * 0.15);
    R(f, i ? -0.12 : 0.12, i ? Math.PI : 0, 0);
    return T(f, j * 0.07, 0.1, (i ? -0.11 : 0.12) - Math.abs(j) * 0.015 * (i ? -1 : 1));
  }));
  const torsoG = merge([torso, ...flaps]);
  // arms (pivot at shoulder): LONG, thin, hanging; big dark hand = thumb + FOUR fingers, claws curled down/in
  const fx = [-1.5, -0.5, 0.5, 1.5];
  const armFor = (m: number) => {
    // m = +1 left arm (thumb toward +x = body side), -1 right arm: mirrored prims keep normals correct
    const armPrims: Prim[] = [
      ell([0, 0, 0], [0.065, 0.065, 0.065], skin, {}),
      cone([0, 0, 0], [0, -0.33, 0.03], 0.055, 0.042, skin, { k: 0.03 }),
      ell([0, -0.33, 0.03], [0.048, 0.048, 0.048], skinD, { k: 0.02 }),
      cone([0, -0.33, 0.03], [0, -0.62, 0.06], 0.04, 0.036, skin, { k: 0.02 }),
      ell([0, -0.64, 0.06], [0.06, 0.05, 0.06], glove, { k: 0.03, pbr: "leather" }),
      ell([0, -0.72, 0.07], [0.075, 0.09, 0.085], glove, { k: 0.05, pbr: "leather" }),
      ...fx.map((i) => cone([0.0, -0.78, 0.07 + i * 0.04], [-0.02 * m, -0.91, 0.08 + i * 0.05], 0.024, 0.019, glove, { k: 0.012, pbr: "leather" })),
      cone([0.05 * m, -0.7, 0.12], [0.08 * m, -0.82, 0.2], 0.028, 0.02, glove, { k: 0.012, pbr: "leather" }),
    ];
    const claw = (x: number, y: number, z: number, k: number) => T(R(surf(paint(horn(0.016, 0.07, -0.6, 5), "#140e0c", 0.05, 40 + k), "tooth"), Math.PI, 0, 0), x, y, z);
    return merge([sculpt(armPrims, 0.012), ...fx.map((i, k) => claw(-0.02 * m, -0.92, 0.08 + i * 0.05, k)), claw(0.08 * m, -0.83, 0.2, 9)]);
  };
  const armL = armFor(1);
  const armR = armFor(-1);
  // GOB_FID3 bent leg: cream thigh/shin pants (card), dark boot + toe claws
  const leg = sculpt([
    cone([0, 0, 0], [0, -0.13, 0.22], 0.06, 0.045, cream, { pbr: "cloth", lump: 0.004, freq: 22, groove: 0.25 }),
    ell([0, -0.13, 0.22], [0.052, 0.05, 0.052], clothD, { k: 0.02, pbr: "cloth" }),
    cone([0, -0.14, 0.21], [0, -0.34, 0.04], 0.044, 0.036, cream, { k: 0.02, pbr: "cloth", lump: 0.005, freq: 28, groove: 0.35 }),
    ell([0, -0.36, 0.05], [0.055, 0.04, 0.06], boot, { k: 0.025, pbr: "leather" }),
    ell([0, -0.4, 0.1], [0.07, 0.04, 0.13], boot, { k: 0.03, pbr: "leather", lump: 0.004, freq: 26, groove: 0.3 }),
    ...[-1, 0, 1].map((i): Prim => cone([i * 0.035, -0.41, 0.16], [i * 0.05, -0.43, 0.24], 0.025, 0.012, "#1a1410", { k: 0.015, pbr: "tooth" })),
  ], 0.014);
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.4, 0] },
      { name: "head", geo: headG, at: [0, 0.84, 0.14], parent: "body" },
      { name: "armL", geo: armL, at: [-0.32, 0.58, 0.0], parent: "body" },
      { name: "armR", geo: armR, at: [0.32, 0.58, 0.0], parent: "body" },
      { name: "legL", geo: merge([leg.clone()]).rotateZ(-0.2), at: [-0.11, 0.04, 0], parent: "body" },
      { name: "legR", geo: merge([leg.clone()]).rotateZ(0.2), at: [0.11, 0.04, 0], parent: "body" },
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
  // HOG_FID4: round orange glow eyes (Moblin card — no angry lids from eye())
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.075, 0.075, 0.055], "#ffcc30", { k: 0.03, pbr: "glow" })], 0.01), "#ffcc30", 0.02, 15 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.035], [0.03, 0.04, 0.022], "#200804", { k: 0.012 })], 0.008), "#200804", 0.01, 17 + s), "wet");
    return [T(orb, s * 0.12, 0.08, 0.29), T(pupil, s * 0.12, 0.08, 0.29)];
  });
  const upper = teethRow(6, 0.26, 0.05, 0.02, "#ece0c0", -1, 5).map((g) => T(g, 0, -0.03, 0.36));
  const fangs = [-1, 1].map((s) => T(surf(paint(horn(0.03, 0.12, 0.1, 6), "#f4ecd0", 0.04, 33), "tooth"), s * 0.13, -0.16, 0.33));
  const horns = [-1, 1].map((s) => T(R(surf(paint(horn(0.055, 0.3, -0.45, 8), "#e8c840", 0.05, 35 + s), "bone"), -0.1, 0, s * -0.35), s * 0.15, 0.28, 0.02)); // HOG_FID: yellow horns vs Moblin card
  const ears = [-1, 1].map((s) => {
    const e = leaf(0.34, 0.22, 0.03, armor, 0.1, "#6a3a3a");
    if (s < 0) R(e, 0, Math.PI, 0);
    R(e, 0, s * 0.4, s * 0.55);
    return T(e, s * 0.24, 0.12, -0.06);
  });
  const headG = merge([head, ...eyes, ...upper, ...fangs, ...horns, ...ears]);
  // HOG_FID3 arms (card): left pale tan wrap, right dark plate + red forearm + fist
  const mkArm = (upper: string, mid: string, fist: string, bands: boolean) => {
    const prims: Prim[] = [
      cone([0, 0, 0], [0.03, -0.32, 0.02], 0.15, 0.12, upper, { pbr: bands ? "rust" : "cloth", lump: 0.006, freq: 18, groove: 0.3 }),
      cone([0.03, -0.32, 0.02], [0.05, -0.58, 0.1], 0.12, 0.1, mid, { k: 0.06 }),
      ell([0.05, -0.46, 0.07], [0.13, 0.08, 0.13], bands ? armorD : "#a89068", { k: 0.03, pbr: bands ? "rust" : "cloth" }),
      ell([0.05, -0.68, 0.12], [0.15, 0.13, 0.14], fist, { k: 0.06, pbr: "leather" }),
      ...[-1, 0, 1].map((i) => ell([0.05 + i * 0.07, -0.72, 0.24], [0.045, 0.05, 0.05], fist, { k: 0.03, pbr: "leather" })),
    ];
    if (bands) {
      prims.push(ell([0.05, -0.40, 0.08], [0.13, 0.035, 0.13], armorD, { paint: true, k: 0.02 }));
      prims.push(ell([0.05, -0.52, 0.1], [0.12, 0.03, 0.12], armorD, { paint: true, k: 0.02 }));
    }
    return sculpt(prims, 0.022);
  };
  const armL = mkArm(tan, "#e8d0a8", "#5a4838", false);
  const armR = mkArm(armor, red, "#3a2a2c", true);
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
  // HOG_FID2: mismatched legs (card) — left pale tan, right dark
  const mkLeg = (thigh: string, shin: string, foot: string) => {
    const g = sculpt([
      cone([0, 0, 0], [0.03, -0.22, 0.04], 0.17, 0.13, thigh, { pbr: "cloth", lump: 0.006, freq: 20, groove: 0.3 }),
      cone([0.03, -0.22, 0.04], [0, -0.38, 0], 0.12, 0.1, shin, { k: 0.05, pbr: "cloth", lump: 0.006, freq: 30, groove: 0.4 }),
      ell([0, -0.41, 0.08], [0.15, 0.07, 0.21], foot, { k: 0.05, pbr: "leather" }),
    ], 0.02);
    const toes = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.025, 0.08, 0, 5), "#1a1410", 0.05, 70 + i), "tooth"), Math.PI / 2, i * 0.3, 0), i * 0.07, -0.43, 0.27));
    return merge([g, ...toes]);
  };
  const legL = mkLeg(tan, "#e8d0a8", "#5a4838");
  const legR = mkLeg(cloth, "#2e2228", "#1a1410");
  return {
    height: 2.2,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.46, 0] },
      { name: "head", geo: headG.scale(1.05, 1.05, 1.05), at: [0, 0.86, 0.34], parent: "body" },
      { name: "armL", geo: armL.rotateZ(-0.25), at: [-0.72, 0.76, 0.04], parent: "body" },
      { name: "armR", geo: merge([armR, spearG]).rotateZ(0.2), at: [0.72, 0.76, 0.04], parent: "body" },
      { name: "legL", geo: legL.rotateZ(-0.12), at: [-0.24, 0.04, 0], parent: "body" },
      { name: "legR", geo: legR.rotateZ(0.12), at: [0.24, 0.04, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Tuskrump (sheet: Wild Boar)
export function tuskrumpFid(): ModelDef { // TUSK_FID3: round yellow eyes (no lids) + denser neck mane + thicker legs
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
  // TUSK_FID3: denser upright neck/shoulder mane (Wild Boar card — shaggy bristles over the nape)
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const s = (i % 3) - 1;
    const z = 0.85 - u * 0.55;
    const y0 = 0.42 + (1 - u) * 0.12;
    tufts.push(cone([s * 0.1, y0, z], [s * 0.16, y0 + 0.42 - u * 0.08, z - 0.08], 0.11 - u * 0.03, 0.015, i % 2 ? mane : "#2a1810", { k: 0.06, pbr: "fur", lump: 0.012, freq: 22, groove: 0.45 }));
  }
  // TUSK_FID2: jagged dark dorsal spike ridge (Wild Boar card) — readable along the back
  const spikes: Prim[] = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const z = 0.55 - u * 1.35;
    const y = 0.55 + Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5) * 0.18 - u * 0.18;
    const h = 0.28 - u * 0.1;
    spikes.push(cone([0, y, z], [0, y + h, z - 0.04], 0.07 - u * 0.03, 0.008, i % 2 ? mane : "#2a1810", { k: 0.03, pbr: "tooth" }));
  }
  const body = sculpt([
    ell([0, -0.02, -0.15], [0.56, 0.52, 0.78], fur, shag),
    ell([0, 0.2, 0.42], [0.6, 0.62, 0.55], fur, { ...shag, k: 0.25 }),
    ell([0, -0.02, -0.68], [0.46, 0.46, 0.38], fur, { ...shag, k: 0.2 }),
    ell([0, -0.08, 0.78], [0.44, 0.48, 0.32], furL, { ...shag, k: 0.2, lump: 0.035 }),
    ...tufts,
    ...spikes,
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
  // TUSK_FID3: large round yellow eyes + dark pupils (no angry/sleepy lids from eye())
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.1, 0.1, 0.07], "#ffc820", { k: 0.03, pbr: "glow" })], 0.01), "#ffc820", 0.02, 15 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.05], [0.045, 0.05, 0.028], "#140804", { k: 0.012 })], 0.008), "#140804", 0.01, 17 + s), "wet");
    return [T(orb, s * 0.26, 0.16, 0.5), T(pupil, s * 0.26, 0.16, 0.5)];
  });
  const tusks = [-1, 1].flatMap((s) => {
    const tuskG = surf(paint(horn(0.09, 0.58, 0.45, 8), tusk, 0.05, 10 + s), "tooth");
    R(tuskG, -0.35, 0, s * -0.6);
    const ring = surf(paint(sculpt([ell([0, 0, 0], [0.07, 0.07, 0.035], "#e8c040", { k: 0.02, pbr: "metal" })], 0.008), "#e8c040", 0.015, 30 + s), "metal");
    return [T(tuskG, s * 0.19, -0.2, 0.72), T(ring, s * 0.2, -0.16, 0.7)];
  });
  const fangs = [-1, 1].map((s) => T(surf(paint(horn(0.025, 0.08, 0, 5), tusk, 0.04, 20), "tooth"), s * 0.1, -0.24, 0.84));
  const headG = merge([head, ...ears, ...eyes, ...tusks, ...fangs]);
  // legs (pivot at the shoulder/hip): thick furred upper leg, short shin, glossy split hoof
  // TUSK_FID3: thicker pillar legs vs Wild Boar card
  const leg = sculpt([
    cone([0, 0.06, 0], [0, -0.22, 0.02], 0.24, 0.16, fur, { pbr: "fur", lump: 0.02, freq: 13, groove: 0.5 }),
    cone([0, -0.22, 0.02], [0, -0.37, 0.03], 0.14, 0.11, furD, { k: 0.05, pbr: "fur" }),
    ell([0, -0.41, 0.06], [0.13, 0.055, 0.14], hoof, { k: 0.04, pbr: "shell" }),
    ell([0, -0.41, 0.18], [0.025, 0.06, 0.045], "#000000", { sub: true, k: 0.01 }),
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
