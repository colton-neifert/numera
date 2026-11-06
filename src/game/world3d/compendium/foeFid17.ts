/**
 * Run 177 FIDELITY: Gloomknight / Bonesarcher / Cragmaw / Cragpup / Gildedhang fidelity.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function gloomknightFid(): ModelDef {
  // GLOOM_FID5: V-torso + bigger forward glow eyes + wider stance (Darknut card)
  const plate = "#2a2e38", plateL = "#3e4450", plateD = "#14161c";
  const gold = "#c09030", glow = "#ffe028", cloth = "#3a2030";
  const CL = { lump: 0.003, freq: 8, pbr: "metal" as const };

  const torso = sculpt([
    // V-silhouette: wide shoulders taper to waist (card — not egg blob)
    cone([0, 0.90, 0], [0, 0.22, 0.02], 0.42, 0.30, plateD, { ...CL }),
    ell([0, 0.90, 0], [0.50, 0.26, 0.36], plate, { k: 0.08, ...CL }),
    ell([0, 0.55, 0.02], [0.38, 0.22, 0.32], plateD, { paint: true, k: 0.09 }),
    ell([0, 0.30, 0.02], [0.30, 0.12, 0.26], plate, { k: 0.05, ...CL }),
    // gold X harness (card)
    box([0, 0.78, 0.32], [0.26, 0.045, 0.04], gold, { rad: 0.01, k: 0.015, pbr: "metal", rot: [0, 0, 0.55] }),
    box([0, 0.78, 0.32], [0.26, 0.045, 0.04], gold, { rad: 0.01, k: 0.015, pbr: "metal", rot: [0, 0, -0.55] }),
    ell([0, 0.78, 0.36], [0.08, 0.08, 0.045], gold, { k: 0.02, pbr: "metal" }),
    // belt
    ell([0, 0.26, 0.04], [0.34, 0.05, 0.28], gold, { paint: true, k: 0.03 }),
    // tattered cloth skirt (card)
    ell([0, 0.06, 0.02], [0.34, 0.16, 0.28], cloth, { k: 0.05, pbr: "cloth" }),
    ell([0, -0.06, 0.08], [0.12, 0.16, 0.10], cloth, { k: 0.04, pbr: "cloth" }),
  ], 0.014);

  const chestPlate = sculpt([
    ell([0, 0, 0], [0.36, 0.28, 0.12], plateL, { k: 0.06, ...CL }),
    box([0, 0, 0.04], [0.22, 0.22, 0.05], plate, { rad: 0.02, k: 0.025, pbr: "metal" }),
  ], 0.012);

  const head = sculpt([
    ell([0, 0.06, 0.02], [0.26, 0.28, 0.26], plate, { k: 0.08, ...CL }),
    ell([0, 0.22, -0.02], [0.22, 0.14, 0.22], plateD, { k: 0.06, ...CL }),
    // pointed crest (card — dark pointed helm, not red spike)
    cone([0, 0.28, -0.04], [0, 0.58, -0.12], 0.14, 0.03, plateD, { k: 0.04, ...CL }),
    ell([0, 0.52, -0.10], [0.05, 0.08, 0.05], plate, { k: 0.025, ...CL }),
    // side horns
    ...both([cone([0.16, 0.22, 0], [0.28, 0.40, -0.06], 0.055, 0.018, plateD, { k: 0.02, ...CL })]),
    // visor slit
    ell([0, 0.06, 0.24], [0.22, 0.045, 0.055], "#0a080c", { k: 0.02 }),
    // neck cloth
    ell([0, -0.14, 0.08], [0.18, 0.10, 0.16], cloth, { k: 0.04, pbr: "cloth" }),
  ], 0.011);

  // GLOOM_FID5: bigger yellow glow eyes pushed forward through visor
  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.06, 10, 8), glow, 0.02, 2 + s), "glow"), s * 0.10, 0.07, 0.28),
    T(surf(paint(new THREE.SphereGeometry(0.035, 8, 6), "#fff0a0", 0.02, 4 + s), "glow"), s * 0.10, 0.07, 0.32),
  ]);
  const headG = merge([head, ...eyes]);

  const pauldron = (s: number) => sculpt([
    ell([0, 0, 0], [0.26, 0.18, 0.26], plate, { k: 0.06, ...CL }),
    ell([s * 0.06, 0.08, 0.04], [0.20, 0.12, 0.20], plateL, { k: 0.05, pbr: "metal" }),
    ell([s * 0.04, 0.10, 0.10], [0.08, 0.06, 0.06], gold, { k: 0.02, pbr: "metal" }),
  ], 0.012);

  const arm = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.12, -0.36, 0.04], 0.14, 0.12, plate, { k: 0.04, ...CL }),
    ell([s * 0.06, -0.16, 0.04], [0.14, 0.07, 0.14], plateL, { paint: true, k: 0.03 }),
    cone([s * 0.12, -0.36, 0.04], [s * 0.18, -0.68, 0.08], 0.12, 0.14, plateD, { k: 0.035, ...CL }),
    ell([s * 0.15, -0.50, 0.06], [0.14, 0.055, 0.14], gold, { paint: true, k: 0.025 }),
    ell([s * 0.20, -0.76, 0.10], [0.14, 0.12, 0.14], plate, { k: 0.035, pbr: "metal" }),
  ], 0.011);

  const sword = sculpt([
    cone([0, 0, 0], [0, -0.95, 0.04], 0.035, 0.03, "#4a3a28", { k: 0.012, pbr: "leather" }),
    box([0, -0.08, 0.04], [0.16, 0.04, 0.05], gold, { rad: 0.01, k: 0.015, pbr: "metal" }),
    cone([0, -0.10, 0.04], [0, -0.95, 0.06], 0.07, 0.02, "#c8d0dc", { k: 0.015, pbr: "metal" }),
    ell([0, -0.50, 0.07], [0.03, 0.28, 0.02], "#e0e8f0", { paint: true, k: 0.015 }),
  ], 0.01);

  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.08, -0.38, 0.04], 0.15, 0.13, plate, { k: 0.035, ...CL }),
    ell([s * 0.04, -0.18, 0.04], [0.14, 0.06, 0.14], plateL, { paint: true, k: 0.025 }),
    ell([s * 0.08, -0.48, 0.14], [0.16, 0.10, 0.24], plateD, { k: 0.035, pbr: "metal" }),
  ], 0.012);

  return {
    height: 2.4,
    parts: [
      { name: "body", geo: torso, at: [0, 0.52, 0] },
      { name: "chest", geo: chestPlate, at: [0, 0.72, 0.34], parent: "body" },
      { name: "pauldronL", geo: pauldron(-1), at: [-0.56, 1.00, 0], parent: "body" },
      { name: "pauldronR", geo: pauldron(1), at: [0.56, 1.00, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, 1.22, 0.04], parent: "body" },
      // GLOOM_FID4: dual swords (Darknut card)
      { name: "armL", geo: merge([arm(-1), T(sword, -0.12, -0.55, 0.08)]), at: [-0.50, 0.85, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(1), T(sword, 0.12, -0.55, 0.08)]), at: [0.50, 0.85, 0.02], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.28, 0.05, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.28, 0.05, 0], parent: "body" },
    ],
  };
}

export function bonesarcherFid(): ModelDef {
  // BONESA_FID3: Stalfos Archer — silver spiky helm + brighter lit eye (card)
  const bone = "#c8b090", boneL = "#e0d0b0", boneD = "#8a7048";
  const helm = "#a8b0bc", helmL = "#d0d8e0", helmD = "#5a6470", wood = "#7a5030", glow = "#ffe020", leather = "#3a2818";
  const CL = { lump: 0.004, freq: 9, pbr: "bone" as const };

  const torso = sculpt([
    // spine
    cone([0, 0.75, -0.04], [0, 0.15, -0.02], 0.05, 0.06, boneD, { k: 0.02, ...CL }),
    // ribs
    ...[0.25, 0.40, 0.55, 0.68].map((y, i) =>
      ell([0, y, 0.02], [0.26 - i * 0.02, 0.04, 0.18], i % 2 ? bone : boneL, { k: 0.025, ...CL })),
    // pelvis
    ell([0, 0.12, 0.02], [0.22, 0.10, 0.16], bone, { k: 0.04, ...CL }),
    // belt + gold buckle
    ell([0, 0.18, 0.04], [0.24, 0.04, 0.18], leather, { paint: true, k: 0.025, pbr: "leather" }),
    ell([0, 0.18, 0.18], [0.05, 0.05, 0.03], "#d0a028", { k: 0.012, pbr: "metal" }),
    // chest glow emblem (card)
    ell([0, 0.55, 0.18], [0.07, 0.07, 0.04], glow, { k: 0.02, pbr: "glow" }),
  ], 0.012);

  const head = sculpt([
    // skull
    ell([0, 0.04, 0.02], [0.22, 0.24, 0.22], boneL, { k: 0.07, ...CL }),
    ell([0, -0.08, 0.04], [0.18, 0.10, 0.16], bone, { k: 0.05, ...CL }),
    // sockets
    ...both([ell([0.09, 0.08, 0.18], [0.08, 0.09, 0.05], "#0a0808", { k: 0.02, pbr: "skin" })]),
    // nose cavity
    ell([0, 0.0, 0.20], [0.04, 0.05, 0.04], "#0a0808", { k: 0.015 }),
    // open jaw grin
    ell([0, -0.12, 0.16], [0.14, 0.06, 0.10], "#140c08", { sub: true, k: 0.03 }),
    ell([0, -0.18, 0.12], [0.14, 0.06, 0.10], boneD, { paint: true, k: 0.03 }),
    // BONESA_FID3: silver spiky Stalfos helm (card — jagged crest + side spikes, not brown cone)
    ell([0, 0.16, -0.02], [0.26, 0.12, 0.26], helm, { k: 0.05, pbr: "metal" }),
    ell([0, 0.22, -0.04], [0.22, 0.08, 0.22], helmL, { paint: true, k: 0.04, pbr: "metal" }),
    // central jagged crest
    cone([0, 0.26, -0.02], [0, 0.52, -0.08], 0.10, 0.02, helmL, { k: 0.03, pbr: "metal" }),
    cone([0, 0.40, -0.06], [0.06, 0.58, -0.02], 0.04, 0.012, helmD, { k: 0.015, pbr: "metal" }),
    cone([0, 0.40, -0.06], [-0.06, 0.58, -0.02], 0.04, 0.012, helmD, { k: 0.015, pbr: "metal" }),
    // side spikes
    ...both([cone([0.18, 0.18, 0.0], [0.34, 0.36, -0.06], 0.05, 0.015, helm, { k: 0.02, pbr: "metal" })]),
    ...both([cone([0.16, 0.12, 0.08], [0.28, 0.22, 0.16], 0.04, 0.012, helmD, { k: 0.015, pbr: "metal" })]),
    ...both([ell([0.14, 0.14, 0.04], [0.07, 0.08, 0.08], helmD, { k: 0.03, pbr: "metal" })]),
  ], 0.011);

  // one bright lit yellow eye (card); other dark socket
  const eyes = [
    // card: viewer's-left eye lit (character's right = +X)
    T(surf(paint(new THREE.SphereGeometry(0.055, 10, 8), glow, 0.02, 2), "glow"), 0.09, 0.08, 0.18),
    T(surf(paint(new THREE.SphereGeometry(0.03, 8, 6), "#ffe080", 0.02, 3), "glow"), 0.09, 0.08, 0.22),
    T(surf(paint(new THREE.SphereGeometry(0.03, 8, 6), "#1a1010", 0.02, 4), "skin"), -0.09, 0.08, 0.18),
  ];
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i / 4) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.025, 0.035, 0.02, 1, 1, 1), boneL, 0.04, 20 + i), "tooth"), u * 0.16, -0.10, 0.16));
  }
  const headG = merge([head, ...eyes, ...teeth]);

  const arm = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.10, -0.30, 0.04], 0.06, 0.05, bone, { k: 0.025, ...CL }),
    ell([s * 0.05, -0.15, 0.02], [0.07, 0.05, 0.07], boneL, { k: 0.025 }),
    cone([s * 0.10, -0.30, 0.04], [s * 0.16, -0.55, 0.08], 0.05, 0.055, boneD, { k: 0.02, ...CL }),
    // gauntlet cuff
    ell([s * 0.16, -0.58, 0.08], [0.08, 0.07, 0.08], leather, { k: 0.025, pbr: "leather" }),
  ], 0.01);

  const bow = sculpt([
    cone([0, 0.35, 0], [0, -0.35, 0], 0.025, 0.025, wood, { k: 0.012, pbr: "leather" }),
    cone([0, 0.35, 0], [0.08, 0.55, 0.04], 0.03, 0.015, wood, { k: 0.012, pbr: "leather" }),
    cone([0, -0.35, 0], [0.08, -0.55, 0.04], 0.03, 0.015, wood, { k: 0.012, pbr: "leather" }),
    // string
    cone([0.08, 0.50, 0.04], [0.08, -0.50, 0.04], 0.008, 0.008, "#d0c8a8", { k: 0.005 }),
  ], 0.01);

  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.06, -0.32, 0.04], 0.07, 0.06, bone, { k: 0.025, ...CL }),
    ell([s * 0.03, -0.16, 0.02], [0.07, 0.05, 0.07], boneL, { k: 0.02 }),
    // boot
    ell([s * 0.06, -0.40, 0.10], [0.10, 0.07, 0.16], leather, { k: 0.025, pbr: "leather" }),
  ], 0.011);

  return {
    height: 1.9,
    parts: [
      { name: "body", geo: torso, at: [0, 0.48, 0] },
      { name: "head", geo: headG, at: [0, 1.12, 0.02], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.32, 0.85, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(1), T(bow, 0.05, -0.25, 0.05)]), at: [0.32, 0.85, 0.02], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.14, 0.05, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.14, 0.05, 0], parent: "body" },
    ],
  };
}


export function cragmawFid(): ModelDef {
  // CRAG_FID4: sharper wedge snout + large swept horns + slit eyes (Dodongo card)
  const hide = "#c02818", hideL = "#e04028", dark = "#6a1810", belly = "#e8d0a0";
  const eyeC = "#ffe020", spike = "#f0d878", hornC = "#3a1810";
  const CL = { lump: 0.005, freq: 7, pbr: "skin" as const };

  const body = sculpt([
    // elongated torso — longer than stock blob
    ell([0, 0.08, -0.05], [0.48, 0.38, 0.72], hide, { k: 0.1, ...CL }),
    ell([0, -0.02, -0.05], [0.42, 0.28, 0.68], belly, { paint: true, k: 0.1 }),
    // haunches
    ell([0, 0.12, -0.55], [0.42, 0.34, 0.36], hideL, { k: 0.09, ...CL }),
    // neck bridge
    ell([0, 0.18, 0.55], [0.28, 0.24, 0.28], hide, { k: 0.08, ...CL }),
    // dorsal yellow rocky spikes along spine
    ...[0.5, 0.25, 0.0, -0.25, -0.5].map((z, i) =>
      cone([0, 0.38, z], [0, 0.62 - Math.abs(i - 2) * 0.03, z - 0.02], 0.09, 0.025, spike, { k: 0.025 })),
    // front legs
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.32, -0.05, 0.35], [s * 0.38, -0.42, 0.40], 0.12, 0.10, hide, { k: 0.04, ...CL }),
      ell([s * 0.38, -0.48, 0.48], [0.12, 0.08, 0.16], belly, { k: 0.03 }),
    ]),
    // back legs
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.36, -0.02, -0.45], [s * 0.42, -0.40, -0.50], 0.14, 0.11, hideL, { k: 0.04, ...CL }),
      ell([s * 0.42, -0.46, -0.42], [0.13, 0.09, 0.17], belly, { k: 0.03 }),
    ]),
    // stubby tail
    cone([0, 0.08, -0.85], [0, 0.02, -1.15], 0.16, 0.05, hide, { k: 0.04, ...CL }),
  ], 0.014);

  const head = sculpt([
    // CRAG_FID4: longer wedge skull (card predatory snout, not bulb)
    cone([0, 0.06, -0.05], [0, 0.02, 0.55], 0.28, 0.12, hide, { k: 0.07, ...CL }),
    ell([0, 0.08, 0.05], [0.28, 0.24, 0.30], hide, { k: 0.07, ...CL }),
    ell([0, -0.02, 0.35], [0.18, 0.14, 0.22], dark, { k: 0.05, ...CL }),
    ell([0, 0.0, 0.52], [0.12, 0.10, 0.12], dark, { k: 0.04, ...CL }), // hooked tip
    // heavy brow shelf
    ell([0, 0.18, 0.22], [0.26, 0.07, 0.14], dark, { k: 0.03, rot: [-0.35, 0, 0] }),
    ...both([ell([0.14, 0.16, 0.20], [0.10, 0.07, 0.10], dark, { k: 0.03 })]),
    // LARGE swept-back horns (card)
    ...both([cone([0.16, 0.22, 0.0], [0.38, 0.48, -0.28], 0.08, 0.02, hornC, { k: 0.025 })]),
    ...both([ell([0.18, 0.20, 0.02], [0.08, 0.08, 0.08], hornC, { k: 0.03 })]),
    // forehead crest
    cone([0, 0.22, 0.05], [0, 0.42, -0.08], 0.07, 0.02, hornC, { k: 0.02 }),
    // upper teeth
    ...[-2, -1, 0, 1, 2].map((i) =>
      ell([i * 0.045, -0.06, 0.48], [0.022, 0.04, 0.02], "#f0e8d0", { k: 0.01 })),
  ], 0.011);

  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.075, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.15, 0.12, 0.30),
    T(surf(paint(new THREE.BoxGeometry(0.055, 0.022, 0.018, 1, 1, 1), "#101010", 0.04, 4 + s), "skin"), s * 0.15, 0.12, 0.37),
  ]);
  const headG = merge([head, ...eyes]);

  const jaw = sculpt([
    ell([0, 0, 0.05], [0.24, 0.12, 0.30], dark, { k: 0.05, ...CL }),
    ell([0, 0.04, 0.08], [0.20, 0.08, 0.26], belly, { paint: true, k: 0.045 }),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) =>
      ell([i * 0.06, 0.06, 0.30], [0.025, 0.04, 0.02], "#f0e8d0", { k: 0.01 })),
  ], 0.01);

  return {
    height: 1.55,
    parts: [
      { name: "body", geo: body, at: [0, 0.55, 0] },
      { name: "head", geo: headG, at: [0, 0.35, 0.85], parent: "body" },
      { name: "jaw", geo: jaw, at: [0, -0.12, 0.12], parent: "head" },
    ],
  };
}


export function cragpupFid(): ModelDef {
  // CRAGP_FID4: Dodongo Jr. — tan hide + royal-blue segmented shell (card), yellow eyes, no red pup
  const hide = "#d4b078", hideD = "#a07848", belly = "#f0e0b8", shell = "#1e3a8a", shellL = "#2a4caa", shellD = "#142860";
  const eyeC = "#ffe028", claw = "#3a2818";
  const CL = { lump: 0.005, freq: 9, pbr: "skin" as const };
  const SH = { lump: 0.004, freq: 7, pbr: "shell" as const };

  // tan body + cream belly + stout legs with blue elbow plates
  const body = sculpt([
    ell([0, 0.06, -0.02], [0.30, 0.22, 0.38], hide, { k: 0.08, ...CL }),
    ell([0, -0.04, 0.02], [0.26, 0.14, 0.34], belly, { paint: true, k: 0.08 }),
    // short pointed tail with blue tip
    cone([0, 0.04, -0.36], [0, 0.02, -0.62], 0.08, 0.04, hide, { k: 0.03, ...CL }),
    cone([0, 0.02, -0.58], [0, 0.0, -0.72], 0.045, 0.018, shell, { k: 0.02, ...SH }),
    // front legs
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.18, -0.02, 0.22], [s * 0.22, -0.22, 0.28], 0.075, 0.06, hide, { k: 0.03, ...CL }),
      // blue elbow plate (card)
      ell([s * 0.20, -0.10, 0.24], [0.07, 0.06, 0.08], shell, { k: 0.025, ...SH }),
      ell([s * 0.22, -0.28, 0.32], [0.075, 0.045, 0.09], hideD, { k: 0.02 }),
      ell([s * 0.22, -0.30, 0.38], [0.04, 0.025, 0.035], claw, { k: 0.012 }),
    ]),
    // hind legs
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.20, 0.0, -0.20], [s * 0.24, -0.22, -0.24], 0.085, 0.065, hide, { k: 0.03, ...CL }),
      ell([s * 0.22, -0.08, -0.20], [0.07, 0.055, 0.07], shell, { k: 0.022, ...SH }),
      ell([s * 0.24, -0.28, -0.20], [0.08, 0.045, 0.10], hideD, { k: 0.02 }),
      ell([s * 0.24, -0.30, -0.14], [0.04, 0.025, 0.035], claw, { k: 0.012 }),
    ]),
  ], 0.012);

  // royal-blue segmented shell plates + white spine scutes
  const shellPlates = sculpt([
    ell([0, 0.28, 0.05], [0.28, 0.12, 0.22], shell, { k: 0.05, ...SH }),
    ell([0, 0.26, -0.12], [0.30, 0.14, 0.20], shellL, { k: 0.05, ...SH }),
    ell([0, 0.24, -0.28], [0.26, 0.12, 0.16], shellD, { k: 0.045, ...SH }),
    // ridge seams
    ell([0, 0.34, 0.0], [0.06, 0.04, 0.36], shellD, { paint: true, k: 0.03 }),
    // white spine scutes (card)
    ...[0.10, -0.02, -0.16, -0.28].map((z) =>
      cone([0, 0.34, z], [0, 0.46, z - 0.01], 0.035, 0.012, "#f0ece0", { k: 0.012 })),
  ], 0.01);

  // tan head + blue skull cap, yellow round eyes, open mouth
  const head = sculpt([
    ell([0, 0.02, 0.02], [0.20, 0.16, 0.22], hide, { k: 0.06, ...CL }),
    // blue head plate / cap (card)
    ell([0, 0.10, -0.02], [0.18, 0.10, 0.18], shell, { k: 0.05, ...SH }),
    ell([0, 0.12, -0.08], [0.14, 0.08, 0.12], shellD, { paint: true, k: 0.04 }),
    // snout
    ell([0, -0.02, 0.20], [0.12, 0.10, 0.14], hideD, { k: 0.04, ...CL }),
    ell([0, -0.04, 0.28], [0.10, 0.07, 0.08], hide, { k: 0.03 }),
    // open mouth
    ell([0, -0.06, 0.26], [0.09, 0.04, 0.08], "#6a1810", { sub: true, k: 0.02, pbr: "wet" }),
    // tiny teeth
    ...[-1, 0, 1].map((i) =>
      ell([i * 0.035, -0.04, 0.32], [0.015, 0.02, 0.012], "#f0e8d0", { k: 0.006 })),
    // tiny ear nubs (card)
    ...both([ell([0.16, 0.10, -0.02], [0.03, 0.045, 0.03], hideD, { k: 0.015 })]),
  ], 0.01);

  // round yellow eyes + dark pupils (card — not sleepy slits)
  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.055, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.10, 0.06, 0.18),
    T(surf(paint(new THREE.SphereGeometry(0.028, 8, 6), "#101010", 0.04, 4 + s), "wet"), s * 0.10, 0.06, 0.225),
  ]);

  return {
    height: 0.95,
    parts: [
      { name: "body", geo: merge([body, shellPlates]), at: [0, 0.40, 0] },
      { name: "head", geo: merge([head, ...eyes]), at: [0, 0.16, 0.42], parent: "body" },
    ],
  };
}

export function gildedhangFid(): ModelDef {
  // GILD_FID3: Gold Skulltula — skull FACE on abdomen (card), gold body, red eyes, hooked legs
  const gold = "#e0b828", goldL = "#f0d050", dark = "#3a2808", shine = "#fff080";
  const bone = "#f8f0d8", eyeC = "#ff4028", skull = "#e8d878";
  const CL = { lump: 0.003, freq: 8, pbr: "metal" as const };

  const body = sculpt([
    // cephalothorax (front)
    ell([0, 0.02, 0.22], [0.24, 0.20, 0.24], gold, { k: 0.08, ...CL }),
    // gold abdomen mass
    ell([0, 0.05, -0.38], [0.42, 0.36, 0.44], gold, { k: 0.09, ...CL }),
    ell([0, 0.12, -0.38], [0.36, 0.24, 0.38], goldL, { paint: true, k: 0.08 }),
    // SKULL FACE on abdomen toward camera (-Z) — card signature
    ell([0, 0.08, -0.72], [0.32, 0.30, 0.10], skull, { k: 0.04, pbr: "bone" }),
    ell([0, -0.02, -0.74], [0.26, 0.16, 0.08], "#d0b860", { paint: true, k: 0.04 }),
    // large dark sockets
    ...both([ell([0.11, 0.12, -0.78], [0.11, 0.11, 0.05], dark, { k: 0.025 })]),
    ...both([ell([0.11, 0.12, -0.80], [0.07, 0.07, 0.035], "#100804", { sub: true, k: 0.018 })]),
    // nose + jaw grin
    ell([0, 0.0, -0.80], [0.045, 0.05, 0.035], dark, { k: 0.015 }),
    ell([0, -0.12, -0.78], [0.16, 0.07, 0.05], dark, { sub: true, k: 0.025 }),
    // token above skull
    ell([0, 0.38, -0.50], [0.09, 0.04, 0.09], shine, { k: 0.02, pbr: "metal" }),
    box([0, 0.40, -0.50], [0.05, 0.025, 0.05], "#fff8c0", { rad: 0.01, k: 0.012, pbr: "metal" }),
    // fangs under ceph
    ...both([cone([0.06, -0.10, 0.34], [0.08, -0.24, 0.42], 0.04, 0.015, bone, { k: 0.015 })]),
  ], 0.012);

  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.07, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.10, 0.06, 0.36),
    T(surf(paint(new THREE.SphereGeometry(0.035, 8, 6), eyeC, 0.02, 4 + s), "glow"), s * 0.18, 0.10, 0.28),
  ]);
  const bodyG = merge([body, ...eyes]);

  const leg = (s: number) => {
    const segs: G[] = [];
    for (let i = 0; i < 4; i++) {
      const z = 0.14 - i * 0.12;
      const out = 0.58 + i * 0.04;
      segs.push(sculpt([
        cone([0, 0, z], [s * out * 0.55, -0.12, z + s * 0.02], 0.04, 0.035, gold, { k: 0.02, ...CL }),
        cone([s * out * 0.55, -0.12, z + s * 0.02], [s * out, -0.40, z + s * 0.05], 0.035, 0.028, goldL, { k: 0.018, ...CL }),
        cone([s * out, -0.40, z + s * 0.05], [s * out * 1.05, -0.55, z], 0.028, 0.012, dark, { k: 0.012 }),
        ell([s * out, -0.48, z + s * 0.03], [0.035, 0.035, 0.035], dark, { k: 0.012 }),
      ], 0.01));
    }
    return merge(segs);
  };

  return {
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.70, 0] },
      { name: "legsL", geo: leg(-1), at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: leg(1), at: [0, 0, 0], parent: "body" },
    ],
  };
}
