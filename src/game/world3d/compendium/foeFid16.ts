/**
 * Run 177 FIDELITY: Wrapwalker / Tombshuffler / Ironhulk — cream bandage mummy with oversized grinning head,
 * big yellow glow eyes, brown boots/cuffs, clawed hands. body/head/armL/armR/legL/legR parts.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function wrapwalkerFid(): ModelDef {
  // WRAP_FID4: Gibdo — larger recessed glow eyes; no chest X, shoulder pads, thin waist
  const wrap = "#e8dcc0", wrapD = "#c8b898", stain = "#a89060", brown = "#5a3a22";
  const CL = { lump: 0.004, freq: 8, pbr: "cloth" as const };

  const torso = sculpt([
    // wider shoulders taper to thinner waist (Gibdo card — not pill)
    cone([0, 0.78, 0.02], [0, 0.18, 0.02], 0.30, 0.22, wrap, { ...CL }),
    ell([0, 0.78, 0.02], [0.34, 0.18, 0.26], wrap, { k: 0.07, ...CL }),
    ell([0, 0.45, 0.02], [0.26, 0.18, 0.24], wrapD, { paint: true, k: 0.08 }),
    ell([0, 0.22, 0.02], [0.24, 0.12, 0.22], wrap, { k: 0.05, ...CL }),
    // layered wrap bands (no chest X — card has none)
    ...[0.20, 0.38, 0.55, 0.70].map((y) =>
      ell([0, y, 0.02], [0.28 + (y > 0.5 ? 0.06 : 0), 0.035, 0.26], stain, { paint: true, k: 0.02 })),
    // shoulder wrap pads
    ...both([ell([0.30, 0.82, 0.02], [0.14, 0.12, 0.14], wrapD, { k: 0.04, ...CL })]),
    ...both([ell([0.32, 0.86, 0.06], [0.08, 0.06, 0.08], stain, { paint: true, k: 0.025 })]),
    // belt
    ell([0, 0.14, 0.04], [0.28, 0.045, 0.24], brown, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.14, 0.26], [0.05, 0.05, 0.03], "#d0a028", { k: 0.015, pbr: "metal" }),
  ], 0.014);

  const head = sculpt([
    // oversized wrapped skull
    ell([0, 0.05, 0.02], [0.34, 0.34, 0.32], wrap, { k: 0.1, lump: 0.005, freq: 10 }),
    ell([0, 0.2, -0.04], [0.28, 0.18, 0.26], wrapD, { k: 0.07, ...CL }),
    // loose wrap tassels
    ...both([cone([0.22, 0.15, -0.05], [0.34, -0.05, -0.1], 0.05, 0.02, wrap, { k: 0.025, ...CL })]),
    // WRAP_FID4: deeper eye sockets for recessed glow
    ...both([
      ell([0.12, 0.08, 0.28], [0.14, 0.14, 0.08], "#1a0a08", { k: 0.03, pbr: "skin" }),
    ]),
    // wide open grin
    ell([0, -0.12, 0.28], [0.18, 0.1, 0.1], "#140808", { sub: true, k: 0.035, pbr: "wet" }),
    ell([0, -0.2, 0.22], [0.16, 0.08, 0.1], wrapD, { paint: true, k: 0.04 }),
  ], 0.012);

  // WRAP_FID4: larger yellow glow eyes sitting forward in deep sockets (Gibdo card)
  const eyes = [-1, 1].flatMap((s) => {
    const orb = T(surf(paint(new THREE.SphereGeometry(0.1, 10, 8), "#ffc028", 0.02, 3 + s), "glow"), s * 0.12, 0.08, 0.30);
    const hi = T(surf(paint(new THREE.SphereGeometry(0.03, 8, 6), "#fff4c8", 0.01, 5 + s), "glow"), s * 0.12 + 0.025, 0.1, 0.36);
    return [orb, hi];
  });
  const teeth: G[] = [];
  for (let i = 0; i < 6; i++) {
    const u = (i / 5) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.03, 0.045, 0.022, 1, 1, 1), "#f4ecd8", 0.04, 20 + i), "tooth"), u * 0.2, -0.08, 0.28));
  }
  const headG = merge([head, ...eyes, ...teeth]);

  const arm = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.15, -0.28, 0.05], 0.1, 0.09, wrap, { k: 0.04, ...CL }),
    cone([s * 0.15, -0.28, 0.05], [s * 0.28, -0.5, 0.1], 0.085, 0.08, wrapD, { k: 0.035, ...CL }),
    // brown cuff
    ell([s * 0.2, -0.32, 0.06], [0.11, 0.05, 0.11], brown, { paint: true, k: 0.025 }),
    // clawed hand
    ell([s * 0.3, -0.55, 0.12], [0.09, 0.08, 0.09], wrap, { k: 0.03 }),
    ...[-1, 0, 1].map((i) =>
      cone([s * 0.3, -0.55, 0.12], [s * 0.3 + i * 0.04, -0.7, 0.18], 0.025, 0.01, "#2a1810", { k: 0.01 })),
  ], 0.011);

  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.08, -0.35, 0.04], 0.12, 0.1, wrapD, { k: 0.04, ...CL }),
    ell([s * 0.08, -0.42, 0.12], [0.13, 0.08, 0.2], brown, { k: 0.03, pbr: "leather" }),
    ell([s * 0.08, -0.28, 0.06], [0.12, 0.045, 0.12], "#d0a028", { paint: true, k: 0.02 }),
  ], 0.012);

  return {
    height: 2.0,
    parts: [
      { name: "body", geo: torso, at: [0, 0.5, 0] },
      { name: "head", geo: headG, at: [0, 1.15, 0.04], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.38, 0.95, 0], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.38, 0.95, 0], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.24, 0.05, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.24, 0.05, 0], parent: "body" },
    ],
  };
}

export function tombshufflerFid(): ModelDef {
  // TOMB_FID3: Mummy card — denser bandage wraps, larger yellow glow eyes, wide grin
  const clay = "#c8b080", clayD = "#8a7048", wrap = "#ebe4c8", wrapD = "#d8ccb0", brown = "#5a3a22";
  const CL = { lump: 0.005, freq: 14, groove: 0.45, pbr: "cloth" as const };

  const torso = sculpt([
    cone([0, 0.72, 0.02], [0, 0.05, 0.02], 0.24, 0.36, wrap, { ...CL }),
    ell([0, 0.72, 0.02], [0.3, 0.2, 0.26], wrap, { k: 0.09, ...CL }),
    ell([0, 0.28, 0.02], [0.34, 0.22, 0.3], wrapD, { paint: true, k: 0.11 }),
    ...[0.12, 0.24, 0.36, 0.48, 0.60, 0.72].map((y) =>
      ell([0, y, 0.02], [0.37, 0.04, 0.33], y % 0.24 < 0.12 ? wrapD : clayD, { paint: true, k: 0.02 })),
    ell([0, 0.14, 0.05], [0.35, 0.05, 0.3], brown, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.14, 0.32], [0.055, 0.055, 0.035], "#d0a028", { k: 0.015, pbr: "metal" }),
  ], 0.014);

  const head = sculpt([
    ell([0, 0.05, 0.02], [0.32, 0.3, 0.3], wrap, { k: 0.09, lump: 0.006, freq: 12, groove: 0.4, pbr: "cloth" }),
    ell([0, 0.18, -0.02], [0.26, 0.14, 0.24], wrapD, { k: 0.06, pbr: "cloth" }),
    ...both([
      ell([0.12, 0.08, 0.28], [0.13, 0.13, 0.06], "#1a0a08", { k: 0.025, pbr: "skin" }),
    ]),
    ell([0, -0.1, 0.26], [0.16, 0.09, 0.09], "#140808", { sub: true, k: 0.03, pbr: "wet" }),
    ell([0, -0.18, 0.2], [0.14, 0.07, 0.09], wrapD, { paint: true, k: 0.035 }),
  ], 0.012);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.085, 10, 8), "#ffb020", 0.02, 3 + s), "glow"), s * 0.11, 0.08, 0.28));
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i / 4) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.03, 0.04, 0.02, 1, 1, 1), "#f4ecd8", 0.04, 20 + i), "tooth"), u * 0.18, -0.06, 0.26));
  }
  const headG = merge([head, ...eyes, ...teeth]);

  const arm = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.14, -0.26, 0.05], 0.1, 0.09, clay, { k: 0.04, ...CL }),
    cone([s * 0.14, -0.26, 0.05], [s * 0.26, -0.48, 0.1], 0.085, 0.08, clayD, { k: 0.035, ...CL }),
    ell([s * 0.18, -0.3, 0.06], [0.11, 0.05, 0.11], wrap, { paint: true, k: 0.025 }),
    ell([s * 0.28, -0.52, 0.12], [0.09, 0.08, 0.09], clay, { k: 0.03 }),
  ], 0.011);

  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.08, -0.32, 0.04], 0.125, 0.11, clayD, { k: 0.04, ...CL }),
    ell([s * 0.08, -0.38, 0.12], [0.14, 0.09, 0.2], brown, { k: 0.03, pbr: "leather" }),
  ], 0.012);

  return {
    height: 1.95,
    parts: [
      { name: "body", geo: torso, at: [0, 0.48, 0] },
      { name: "head", geo: headG, at: [0, 1.12, 0.04], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.4, 0.92, 0], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.4, 0.92, 0], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.2, 0.05, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.2, 0.05, 0], parent: "body" },
    ],
  };
}


export function ironhulkFid(): ModelDef {
  // IRON_FID4: Iron Knuckle V-torso + angular pauldrons + bigger gauntlets (card)
  const plate = "#8a8478", plateL = "#b0a898", plateD = "#5a5448", rust = "#a06838";
  const glow = "#ff7020", glowL = "#ffc048", trim = "#c8a848";
  const CL = { lump: 0.004, freq: 7, pbr: "metal" as const };

  // V-torso: wide shoulders taper to narrower waist (card — not pear belly)
  const torso = sculpt([
    cone([0, 1.05, 0], [0, 0.22, 0.02], 0.48, 0.36, plateD, { ...CL }),
    ell([0, 1.05, 0], [0.58, 0.30, 0.40], plate, { k: 0.08, ...CL }),
    ell([0, 0.70, 0.02], [0.46, 0.26, 0.36], plateD, { paint: true, k: 0.10 }),
    ell([0, 0.38, 0.02], [0.34, 0.16, 0.28], plate, { k: 0.06, ...CL }),
    // segmented breastplate slabs
    box([0, 0.95, 0.34], [0.36, 0.28, 0.10], plateL, { rad: 0.025, k: 0.03, pbr: "metal" }),
    box([-0.18, 0.78, 0.32], [0.16, 0.18, 0.08], plate, { rad: 0.02, k: 0.025, pbr: "metal" }),
    box([0.18, 0.78, 0.32], [0.16, 0.18, 0.08], plate, { rad: 0.02, k: 0.025, pbr: "metal" }),
    // orange glow chest seam + core
    ell([0, 0.85, 0.42], [0.06, 0.22, 0.04], glow, { k: 0.015, pbr: "glow" }),
    ell([0, 0.72, 0.44], [0.08, 0.10, 0.05], glowL, { k: 0.015, pbr: "glow" }),
    // waist furnace glow ring
    ell([0, 0.28, 0.04], [0.36, 0.06, 0.30], glow, { paint: true, k: 0.025 }),
    ell([0, 0.28, 0.04], [0.32, 0.04, 0.26], plateD, { paint: true, k: 0.02 }),
    ell([0, 0.28, 0.30], [0.06, 0.05, 0.04], glowL, { k: 0.012, pbr: "glow" }),
    // hip skirt plates
    ell([0, 0.12, 0.02], [0.40, 0.12, 0.32], plate, { k: 0.045, ...CL }),
    ...both([box([0.20, 0.10, 0.18], [0.12, 0.14, 0.10], plateL, { rad: 0.02, k: 0.03, pbr: "metal" })]),
  ], 0.013);

  const head = sculpt([
    ell([0, 0.04, 0.02], [0.22, 0.24, 0.22], plate, { k: 0.07, ...CL }),
    ell([0, 0.16, -0.02], [0.18, 0.10, 0.18], plateD, { k: 0.05, ...CL }),
    // dark visor band + mouth vent
    ell([0, 0.04, 0.20], [0.18, 0.04, 0.05], "#0a0808", { k: 0.018 }),
    ell([0, -0.08, 0.20], [0.11, 0.05, 0.05], "#0a0808", { sub: true, k: 0.02 }),
    ell([0, -0.08, 0.22], [0.08, 0.03, 0.035], glow, { k: 0.012, pbr: "glow" }),
    // side spikes / ear nubs (card)
    ...both([cone([0.14, 0.14, -0.02], [0.22, 0.36, -0.08], 0.045, 0.014, plateD, { k: 0.018, ...CL })]),
    ...both([ell([0.14, 0.0, 0.08], [0.06, 0.10, 0.08], plateL, { k: 0.03, pbr: "metal" })]),
  ], 0.01);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.055, 10, 8), glowL, 0.02, 2 + s), "glow"), s * 0.08, 0.06, 0.20));
  const headG = merge([head, ...eyes]);

  // angular layered pauldrons (card: sharp plate stacks, not soft blobs)
  const pauldron = (s: number) => sculpt([
    box([0, 0.02, 0], [0.34, 0.22, 0.34], plate, { rad: 0.045, k: 0.04, pbr: "metal" }),
    box([s * 0.08, 0.12, 0.06], [0.26, 0.14, 0.28], plateL, { rad: 0.035, k: 0.03, pbr: "metal" }),
    box([s * 0.06, -0.10, 0.08], [0.24, 0.12, 0.26], plateD, { rad: 0.03, k: 0.028, pbr: "metal" }),
    ell([s * 0.04, 0.02, 0.02], [0.30, 0.18, 0.30], plate, { k: 0.05, ...CL }),
    // 3 upright spikes on pauldron
    ...[0, 1, 2].map((i) =>
      cone([s * (0.02 + i * 0.06), 0.16, -0.08 + i * 0.08], [s * (0.04 + i * 0.07), 0.40, -0.10 + i * 0.08], 0.05, 0.012, rust, { k: 0.012 })),
  ], 0.011);

  const arm = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.12, -0.36, 0.04], 0.17, 0.15, plate, { k: 0.04, ...CL }),
    ell([s * 0.06, -0.16, 0.04], [0.17, 0.08, 0.17], plateL, { paint: true, k: 0.028 }),
    // thick gauntlet forearm
    cone([s * 0.12, -0.36, 0.04], [s * 0.22, -0.78, 0.10], 0.17, 0.20, plateD, { k: 0.035, ...CL }),
    ell([s * 0.16, -0.50, 0.06], [0.19, 0.07, 0.19], trim, { paint: true, k: 0.022 }),
    ell([s * 0.18, -0.62, 0.08], [0.20, 0.06, 0.20], plateL, { paint: true, k: 0.02 }),
    // big 3-finger fist
    ell([s * 0.24, -0.88, 0.12], [0.20, 0.16, 0.18], plate, { k: 0.035, pbr: "metal" }),
    ell([s * 0.24, -1.00, 0.14], [0.17, 0.10, 0.15], plateL, { k: 0.03, pbr: "metal" }),
    ...[-1, 0, 1].map((i) =>
      ell([s * 0.24 + i * 0.07, -1.10, 0.18], [0.055, 0.09, 0.06], plateD, { k: 0.014, pbr: "metal" })),
  ], 0.01);

  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.12, -0.38, 0.04], 0.18, 0.15, plate, { k: 0.035, ...CL }),
    ell([s * 0.06, -0.18, 0.04], [0.16, 0.08, 0.16], plateL, { paint: true, k: 0.025 }),
    // shin plate + broad boot
    cone([s * 0.12, -0.38, 0.04], [s * 0.14, -0.58, 0.10], 0.14, 0.15, plateD, { k: 0.03, ...CL }),
    ell([s * 0.14, -0.66, 0.18], [0.20, 0.12, 0.28], plateD, { k: 0.035, pbr: "metal" }),
    ell([s * 0.14, -0.56, 0.08], [0.15, 0.05, 0.15], trim, { paint: true, k: 0.018 }),
  ], 0.011);

  return {
    height: 2.85,
    parts: [
      { name: "body", geo: torso, at: [0, 0.70, 0] },
      { name: "chest", geo: sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], plate, { k: 0.005 })], 0.02), at: [0, 0.7, 0.4], parent: "body" },
      { name: "pauldronL", geo: pauldron(-1), at: [-0.78, 1.24, 0.04], parent: "body" },
      { name: "pauldronR", geo: pauldron(1), at: [0.78, 1.24, 0.04], parent: "body" },
      { name: "head", geo: headG, at: [0, 1.48, 0.04], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.62, 1.00, 0.02], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.62, 1.00, 0.02], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.28, 0.08, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.28, 0.08, 0], parent: "body" },
    ],
  };
}
