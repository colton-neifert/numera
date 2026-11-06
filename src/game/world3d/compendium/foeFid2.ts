/**
 * Run 177 FIDELITY pass, part 2: Dashclaw (Raptor card), Gulpblob (Like Like card), Snapvine (Deku Baba card).
 * Sculpted SDF parts + per-vertex PBR; same part names / pivots as the batch models so poses and brains are unchanged.
 */
import * as THREE from "three";
import { eye, horn, merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, type Prim } from "./foeSculpt";
import { both, leaf, teethRow } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

// ---------------------------------------------------------------- Dashclaw (sheet: Raptor)
export function dashclawFid(): ModelDef {
  const red = "#8a2a1c", redD = "#4a140c", cream = "#e8d0a0", stripe = "#2a1008", claw = "#2a1c14", crest = "#2a1810"; // DASH_FID4: longer snout + white-sclera eyes
  const scales = { lump: 0.004, freq: 22, groove: 0.15, pbr: "leather" as const }; // DASH_FID3: leather hide not fur
  // body (pivot at the hips): forward-leaning torso, S-neck up to the head, thin clawed arms, dorsal ridge
  const ridge: Prim[] = [];
  for (let i = 0; i < 7; i++) ridge.push(cone([0, 0.28 - i * 0.02, 0.35 - i * 0.14], [0, 0.42 - i * 0.03, 0.27 - i * 0.14], 0.045, 0.008, redD, { k: 0.03, pbr: "chitin" }));
  const body = sculpt([
    ell([0, 0.02, 0.02], [0.28, 0.3, 0.48], red, { rot: [-0.35, 0, 0], ...scales }),
    cone([0, 0.12, 0.32], [0, 0.4, 0.58], 0.18, 0.11, red, { k: 0.1, ...scales }),
    ell([0, -0.12, 0.1], [0.22, 0.2, 0.36], cream, { paint: true, k: 0.12, rot: [-0.35, 0, 0] }),
    cone([0, 0.0, 0.42], [0, 0.3, 0.62], 0.1, 0.07, cream, { paint: true, k: 0.06 }),
    ...[0, 1, 2, 3].map((i) => ell([0, 0.26 - i * 0.02, 0.22 - i * 0.18], [0.3, 0.035, 0.05], stripe, { paint: true, k: 0.03 })),
    ...ridge,
    ...both([
      cone([0.18, -0.02, 0.45], [0.24, -0.2, 0.55], 0.055, 0.04, red, { k: 0.04 }),
      cone([0.24, -0.2, 0.55], [0.22, -0.3, 0.72], 0.04, 0.03, red, { k: 0.02 }),
    ]),
  ], 0.02);
  const handClaws = [-1, 1].flatMap((s) => [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.018, 0.09, -0.5, 5), claw, 0.04, 30 + i), "tooth"), Math.PI * 0.6, i * 0.3, 0), s * 0.22 + i * 0.025, -0.3, 0.75)));
  const bodyG = merge([body, ...handClaws]);
  // head (pivot at the top of the neck): DASH_FID4 longer pointed snout + white-sclera eyes (Raptor card)
  const head = sculpt([
    ell([0, 0.04, 0.06], [0.14, 0.14, 0.18], red, scales),
    // longer tapering beak snout (card — pointed, not blunt wedge)
    cone([0, 0.04, 0.10], [0, -0.02, 0.62], 0.12, 0.035, red, { k: 0.06, ...scales }),
    cone([0, -0.06, 0.04], [0, -0.14, 0.55], 0.085, 0.03, cream, { k: 0.04 }),
    ell([0, -0.06, 0.36], [0.09, 0.04, 0.26], "#3a0a08", { sub: true, k: 0.02, pbr: "wet", rot: [0.15, 0, 0] }),
    ell([0, 0.12, 0.14], [0.12, 0.035, 0.08], redD, { k: 0.035, rot: [-0.2, 0, 0] }),
  ], 0.014);
  // DASH_FID3: crest runs head→neck (card)
  const fins = [0, 1, 2, 3, 4].map((i) => {
    const f = leaf(0.24 - i * 0.028, 0.075, 0.015, crest, 0.025, "#5a3a28");
    R(f, 0, Math.PI / 2, 0);
    R(f, 0.25 + i * 0.1, 0, 0);
    return T(f, 0, 0.16 - i * 0.04, 0.12 - i * 0.12);
  });
  // DASH_FID4: round white sclera + dark pupil (card — not fierce yellow lids)
  const eyes = [-1, 1].flatMap((s) => {
    const sclera = surf(paint(sculpt([ell([0, 0, 0], [0.06, 0.055, 0.04], "#f4f0e8", { k: 0.02, pbr: "wet" })], 0.008), "#f4f0e8", 0.015, 14 + s), "wet");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.025], [0.028, 0.032, 0.018], "#100804", { k: 0.01 })], 0.006), "#100804", 0.01, 16 + s), "wet");
    return [T(sclera, s * 0.11, 0.09, 0.16), T(pupil, s * 0.11, 0.09, 0.16)];
  });
  const tU = teethRow(6, 0.12, 0.04, 0.012, "#f4ecd2", -1, 3).map((g) => R(T(g, 0, -0.04, 0.42), 0, 0, 0));
  const tL = teethRow(5, 0.1, 0.035, 0.012, "#ece0c4", 1, 7).map((g) => T(g, 0, -0.11, 0.40));
  const headG = merge([head, ...fins, ...eyes, ...tU, ...tL]);
  // tail (pivot at the hips' back): a long tapering whip with the back stripes, tip lifted
  const tail = sculpt([
    cone([0, 0, 0], [0, 0.06, -0.55], 0.2, 0.12, red, scales),
    cone([0, 0.06, -0.55], [0, 0.16, -1.05], 0.12, 0.05, red, { k: 0.04, ...scales }),
    cone([0, 0.16, -1.05], [0, 0.28, -1.35], 0.05, 0.015, redD, { k: 0.03 }),
    ...[0, 1, 2, 3].map((i) => ell([0, 0.18 + i * 0.03, -0.25 - i * 0.28], [0.08, 0.04, 0.05], stripe, { paint: true, k: 0.03 })), // thin dorsal marks
    cone([0, -0.12, 0], [0, -0.02, -0.7], 0.1, 0.05, cream, { paint: true, k: 0.05 }),
  ], 0.02);
  // legs (pivot at the hip): big drumstick thigh, back-bent shin, long foot, sickle claw
  // DASH_FID3: cream drumstick thighs (card), leather hide, dark shin/foot
  const leg = sculpt([
    ell([0, -0.12, 0.02], [0.15, 0.26, 0.20], cream, { rot: [0.3, 0, 0], lump: 0.004, freq: 18, pbr: "leather" }),
    cone([0, -0.28, 0.08], [0, -0.48, -0.1], 0.08, 0.05, redD, { k: 0.05, pbr: "leather" }),
    cone([0, -0.48, -0.1], [0, -0.7, 0.02], 0.05, 0.04, claw, { k: 0.03, pbr: "leather" }),
    ell([0, -0.72, 0.1], [0.07, 0.035, 0.14], claw, { k: 0.03, pbr: "leather" }),
  ], 0.016);
  const toes = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.022, 0.08, 0.3, 5), claw, 0.04, 40 + i), "tooth"), Math.PI / 2, i * 0.35, 0), i * 0.04, -0.73, 0.22));
  const sickle = T(R(surf(paint(horn(0.03, 0.14, -0.8, 6), "#f0e6cc", 0.04, 45), "tooth"), 0.5, 0, 0), 0.04, -0.7, 0.08);
  const legG = merge([leg, ...toes, sickle]);
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.86, 0] },
      { name: "head", geo: headG.scale(1.2, 1.2, 1.2), at: [0, 0.42, 0.62], parent: "body" },
      { name: "tail", geo: tail, at: [0, 0.0, -0.4], parent: "body" },
      { name: "legL", geo: legG, at: [-0.2, -0.08, -0.05], parent: "body" },
      { name: "legR", geo: legG, at: [0.2, -0.08, -0.05], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Gulpblob (sheet: Like Like — a giant toothy maw)
export function gulpblobFid(): ModelDef {
  // GULP_FID4: Like Like card — quilt + irregular cream teeth + leafy green feet
  const shell = "#c4a878", shellD = "#6a4028", shellG = "#4a7a30", moss = "#5a8a28", gum = "#d02838", maw = "#6a0c14", tooth = "#f2ead0", leafC = "#3a7224";
  const plates: Prim[] = [];
  const plateCols = [shell, shellD, shellG, shell, shellG, shellD];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const a = -1.35 + (col / 5) * 2.7;
      const y = 0.18 + row * 0.16;
      const rr = 0.58 + row * 0.04;
      plates.push(ell([Math.sin(a) * rr, y, Math.cos(a) * 0.52 + 0.08], [0.15, 0.08, 0.12], plateCols[(row * 3 + col) % 6], { k: 0.05, pbr: "skin" }));
    }
  }
  const cShell = new THREE.Color(shell), cShellD = new THREE.Color(shellD), cShellG = new THREE.Color(shellG);
  const quilt = (x: number, y: number, z: number, c: THREE.Color) => {
    // irregular green/tan/brown quilt (not a strict 2-tone checker)
    if (y < 0.12) return;
    const u = Math.floor((Math.atan2(x, z) / Math.PI + 1) * 5);
    const v = Math.floor(y * 7);
    const k = (u * 3 + v * 5) % 6;
    // GULP_FID2: ~1/3 green patches so the quilt reads green/tan/brown like the card
    c.copy(k % 3 === 0 ? cShellG : (k % 3 === 1 ? cShell : cShellD));
  };
  const lower = sculpt([
    ell([0, 0.32, 0.08], [0.75, 0.26, 0.72], shell, { pbr: "skin", lump: 0.006, freq: 10, groove: 0.35 }),
    ell([0, 0.5, 0.08], [0.78, 0.07, 0.74], shellD, { paint: true, k: 0.06 }),
    ell([0, 0.5, 0.12], [0.62, 0.16, 0.6], maw, { sub: true, k: 0.08, pbr: "wet" }),
    ell([0, 0.46, 0.16], [0.5, 0.1, 0.48], gum, { k: 0.05, pbr: "wet" }),
    ...plates,
    // GULP_FID3: stub pads; pointed leafy feet added as hard-merge geos below
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      return ell([Math.sin(a) * 0.55, 0.08, Math.cos(a) * 0.5], [0.16, 0.08, 0.14], leafC, { k: 0.06, pbr: "fur", lump: 0.01, freq: 12, groove: 0.35, rot: [0.1, a, 0] });
    }),
  ], 0.03, { colorFn: quilt });
  const leafFeet = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const l = leaf(0.42, 0.18, 0.03, leafC, 0.04, moss);
    R(l, 0.55, 0, 0);
    R(l, 0, a, 0);
    return T(l, Math.sin(a) * 0.72, 0.02, Math.cos(a) * 0.62);
  });
  const lowTeeth: G[] = [];
  for (let i = 0; i < 7; i++) {
    const a = -1.1 + (i / 6) * 2.2;
    const t = surf(paint(horn(0.06 + (i % 2) * 0.02, 0.15 + (i % 2) * 0.07, 0, 6), tooth, 0.08, 20 + i), "tooth");
    R(t, -0.25, 0, 0);
    lowTeeth.push(T(t, Math.sin(a) * 0.55, 0.5, Math.cos(a) * 0.5 + 0.1));
  }
  const bodyG = merge([lower, ...leafFeet, ...lowTeeth]);
  const lid = sculpt([
    ell([0, 0.1, 0.5], [0.78, 0.42, 0.74], shell, { pbr: "skin", lump: 0.008, freq: 12, groove: 0.4 }),
    ell([0, -0.04, 0.5], [0.8, 0.08, 0.76], shellD, { paint: true, k: 0.06 }),
    ell([0, -0.06, 0.52], [0.66, 0.3, 0.64], maw, { sub: true, k: 0.06, pbr: "wet" }),
    ell([0, 0.0, 0.54], [0.58, 0.2, 0.56], gum, { k: 0.04, pbr: "wet" }),
    // quilt patches across the upper dome (green mixed in)
    ...[0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3, 4].map((col) => {
      const u = (col / 4) - 0.5;
      const cols = [shell, shellD, shellG, shell, shellG];
      return ell([u * 1.2, 0.08 + row * 0.14, 0.35 + col * 0.08], [0.15, 0.07, 0.13], cols[(row + col) % 5], { paint: true, k: 0.05 });
    })),
    ell([0, 0.52, 0.42], [0.42, 0.12, 0.42], moss, { k: 0.08, pbr: "fur", lump: 0.02, freq: 18, groove: 0.5 }),
  ], 0.03, { colorFn: quilt });
  const upTeeth: G[] = [];
  const upCols = ["#f2ead0", "#e8d8a0", "#f6eed8", "#e0d090", "#f0e4c0", "#d8c888", "#f4ecd2", "#e8d8a0"];
  for (let i = 0; i < 8; i++) {
    const a = -1.2 + (i / 7) * 2.4;
    const len = 0.14 + (i % 3) * 0.06 + (i % 2) * 0.04;
    const rad = 0.055 + (i % 2) * 0.03;
    const tt = surf(paint(horn(rad, len, (i % 3 - 1) * 0.12, 6), upCols[i]!, 0.1, 40 + i), "tooth");
    R(tt, Math.PI + 0.2 + (i % 3) * 0.06, (i % 2) * -0.08, 0);
    upTeeth.push(T(tt, Math.sin(a) * 0.62, -0.05, Math.cos(a) * 0.58 + 0.52));
  }
  // keep a subtle tongue but darker so red maw reads first (card)
  const tongue = sculpt([cone([0, 0.42, -0.05], [0, 0.48, 0.35], 0.12, 0.08, "#a01828", { pbr: "wet" })], 0.02);
  const jawG = merge([lid, ...upTeeth]);
  jawG.rotateX(-0.5);
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: merge([bodyG, tongue]), at: [0, 0, 0] },
      { name: "jaw", geo: jawG, at: [0, 0.55, -0.42], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Snapvine (sheet: Deku Baba — a sprout with a face)
export function snapvineFid(): ModelDef {
  // SNAPV_FID3: mostly-green head + orange face accents (Deku Baba card), pupil eyes, jagged dark mouth
  const leafC = "#4a8a2a", leafD = "#2a5a1a", stemC = "#3a6a20", head = "#3a7a28", headD = "#2a5a1a", bark = "#a07a3a", headHi = "#e09030", face = "#c87828";
  // base: a ring of big jagged leaves around a bulb
  const baseParts: G[] = [];
  for (let i = 0; i < 7; i++) {
    const l = leaf(0.72, 0.3, 0.03, leafD, 0.06, leafC);
    R(l, 0, 0, 0.35);
    R(l, 0, (i / 7) * Math.PI * 2, 0);
    baseParts.push(l);
  }
  const bulb = sculpt([ell([0, 0.1, 0], [0.26, 0.2, 0.26], leafD, { lump: 0.02, freq: 12, groove: 0.4 })], 0.025);
  const baseG = merge([...baseParts, bulb]);
  // stem: a twisted stalk with knots, and two thorny vine arms reaching out (like the card)
  const stemPrims: Prim[] = [];
  for (let i = 0; i < 5; i++) stemPrims.push(cone([Math.sin(i * 0.9) * 0.05, i * 0.25, 0], [Math.sin((i + 1) * 0.9) * 0.05, (i + 1) * 0.25, 0], 0.11 - i * 0.01, 0.1 - i * 0.01, stemC, { k: 0.05, lump: 0.008, freq: 22, groove: 0.4 }));
  for (const s of [-1, 1]) {
    // longer reaching vine arms with thorn nubs (card)
    stemPrims.push(cone([0, 0.55, 0], [s * 0.38, 0.72, 0.10], 0.055, 0.04, stemC, { k: 0.05 }));
    stemPrims.push(cone([s * 0.38, 0.72, 0.10], [s * 0.62, 0.58, 0.22], 0.04, 0.032, stemC, { k: 0.03 }));
    stemPrims.push(cone([s * 0.62, 0.58, 0.22], [s * 0.78, 0.78, 0.30], 0.032, 0.022, stemC, { k: 0.03 }));
    stemPrims.push(ell([s * 0.78, 0.78, 0.30], [0.05, 0.06, 0.05], leafC, { k: 0.02 })); // tip bud
  }
  const stemBody = sculpt(stemPrims, 0.018);
  const armLeaves = [-1, 1].flatMap((s) => [0, 1].map((j) => {
    const l = leaf(0.3, 0.15, 0.02, leafC, 0.03, "#7ab04a");
    if (s < 0) R(l, 0, Math.PI, 0);
    R(l, 0.4, 0, s * (0.6 - j * 0.9));
    return T(l, s * (0.3 + j * 0.25), 0.8 - j * 0.08, 0.08 + j * 0.06);
  }));
  const thorns = [-1, 1].flatMap((s) => [0, 1, 2].map((j) => T(R(surf(paint(horn(0.02, 0.08, 0, 5), "#c8b070", 0.05, 60 + j), "tooth"), 0, 0, s * -1.2), s * (0.2 + j * 0.15), 0.78 - j * 0.03, 0.06 + j * 0.05)));
  const stemG = merge([stemBody, ...armLeaves, ...thorns]);
  // head (two halves hinged at the back): green gourd + orange face rim (card), dark jagged maw
  const upper = sculpt([
    ell([0, 0.16, 0.24], [0.38, 0.36, 0.36], head, { lump: 0.014, freq: 8, groove: 0.25, pbr: "shell" }),
    // darker green mottling on crown/sides
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => ell([i * 0.16, 0.22, 0.18], [0.10, 0.22, 0.28], headD, { paint: true, k: 0.05 })),
    ell([0, 0.34, 0.10], [0.22, 0.12, 0.22], headD, { paint: true, k: 0.06 }),
    // SNAPV_FID3: orange face accents around cheeks / mouth rim (card)
    ell([0, 0.02, 0.42], [0.34, 0.18, 0.14], face, { paint: true, k: 0.06 }),
    ell([-0.22, 0.10, 0.36], [0.12, 0.14, 0.10], face, { paint: true, k: 0.04 }),
    ell([0.22, 0.10, 0.36], [0.12, 0.14, 0.10], face, { paint: true, k: 0.04 }),
    ell([0.18, 0.08, 0.30], [0.10, 0.08, 0.10], headHi, { paint: true, k: 0.04 }),
    ell([0, -0.08, 0.3], [0.34, 0.14, 0.32], "#1a0604", { sub: true, k: 0.03, pbr: "wet" }),
  ], 0.018);
  const crown = [0, 1, 2].map((i) => {
    const l = leaf(0.28, 0.12, 0.02, leafC, 0.03, "#7ab04a");
    R(l, 0, Math.PI / 2, 0);
    R(l, 1.2 + (i - 1) * 0.3, 0, (i - 1) * 0.5);
    return T(l, (i - 1) * 0.06, 0.46, 0.18);
  });
  // SNAPV_FID3: larger orange-yellow eyes + dark pupils (card)
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.13, 0.13, 0.09], "#ffb428", { k: 0.04, pbr: "glow" })], 0.01), "#ffb428", 0.02, 66 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.055], [0.05, 0.06, 0.025], "#100804", { k: 0.012 })], 0.008), "#100804", 0.01, 70 + s), "wet");
    return [T(orb, s * 0.16, 0.24, 0.52), T(pupil, s * 0.16, 0.24, 0.52)];
  });
  // cream jagged teeth (smaller count so maw reads dark/jagged like card)
  const tU = teethRow(5, 0.38, 0.08, 0.026, "#e8d8a0", -1, 2).map((g) => T(g, 0, 0.0, 0.48));
  const upperG = merge([upper, ...crown, ...eyes, ...tU]);
  const lower = sculpt([
    ell([0, -0.08, 0.22], [0.32, 0.14, 0.3], head, { lump: 0.01, freq: 9, pbr: "shell" }),
    ell([0, 0.02, 0.26], [0.24, 0.08, 0.24], "#1a0604", { sub: true, k: 0.03, pbr: "wet" }),
    // orange chin rim
    ell([0, -0.02, 0.36], [0.28, 0.08, 0.10], face, { paint: true, k: 0.05 }),
    ...[-1, 0, 1].map((i) => ell([i * 0.14, -0.08, 0.20], [0.08, 0.10, 0.22], headD, { paint: true, k: 0.04 })),
  ], 0.018);
  const tL = teethRow(4, 0.32, 0.07, 0.024, "#e8d8a0", 1, 8).map((g) => T(g, 0, 0.0, 0.44));
  const lowerG = merge([lower, ...tL]);
  return {
    height: 1.9,
    parts: [
      { name: "base", geo: baseG, at: [0, 0, 0] },
      { name: "stem", geo: stemG, at: [0, 0.12, 0], parent: "base" },
      { name: "jawU", geo: upperG.scale(1.2, 1.2, 1.2), at: [0, 1.28, -0.1], parent: "stem" },
      { name: "jawL", geo: lowerG.scale(1.2, 1.2, 1.2), at: [0, 1.28, -0.1], parent: "stem" },
    ],
  };
}
