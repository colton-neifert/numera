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
  // WRAP_FID2: Gibdo card — cream wraps, huge head grin, yellow glow eyes, brown boots/cuffs
  const wrap = "#e8dcc0", wrapD = "#c8b898", stain = "#a89060", brown = "#5a3a22";
  const CL = { lump: 0.004, freq: 8, pbr: "cloth" as const };

  const torso = sculpt([
    cone([0, 0.7, 0.02], [0, 0.05, 0.02], 0.22, 0.32, wrap, { ...CL }),
    ell([0, 0.7, 0.02], [0.28, 0.18, 0.24], wrap, { k: 0.08, ...CL }),
    ell([0, 0.25, 0.02], [0.32, 0.2, 0.28], wrapD, { paint: true, k: 0.1 }),
    // wrap bands
    ...[0.15, 0.35, 0.55].map((y) =>
      ell([0, y, 0.02], [0.34, 0.04, 0.3], stain, { paint: true, k: 0.025 })),
    // chest cross wraps (card)
    box([0, 0.55, 0.26], [0.2, 0.035, 0.03], stain, { rad: 0.01, k: 0.015, rot: [0, 0, 0.5] }),
    box([0, 0.55, 0.26], [0.2, 0.035, 0.03], stain, { rad: 0.01, k: 0.015, rot: [0, 0, -0.5] }),
    // belt
    ell([0, 0.12, 0.05], [0.33, 0.045, 0.28], brown, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.12, 0.3], [0.05, 0.05, 0.03], "#d0a028", { k: 0.015, pbr: "metal" }),
  ], 0.014);

  const head = sculpt([
    // oversized wrapped skull
    ell([0, 0.05, 0.02], [0.34, 0.34, 0.32], wrap, { k: 0.1, lump: 0.005, freq: 10 }),
    ell([0, 0.2, -0.04], [0.28, 0.18, 0.26], wrapD, { k: 0.07, ...CL }),
    // loose wrap tassels
    ...both([cone([0.22, 0.15, -0.05], [0.34, -0.05, -0.1], 0.05, 0.02, wrap, { k: 0.025, ...CL })]),
    // big yellow glow eye sockets
    ...both([
      ell([0.12, 0.08, 0.28], [0.12, 0.12, 0.06], "#1a0a08", { k: 0.025, pbr: "skin" }),
    ]),
    // wide open grin
    ell([0, -0.12, 0.28], [0.18, 0.1, 0.1], "#140808", { sub: true, k: 0.035, pbr: "wet" }),
    ell([0, -0.2, 0.22], [0.16, 0.08, 0.1], wrapD, { paint: true, k: 0.04 }),
  ], 0.012);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.07, 10, 8), "#ffb020", 0.02, 3 + s), "glow"), s * 0.11, 0.08, 0.28));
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
      { name: "legL", geo: leg(-1), at: [-0.18, 0.05, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.18, 0.05, 0], parent: "body" },
    ],
  };
}

export function tombshufflerFid(): ModelDef {
  // TOMB_FID2: Mummy card — pale clay body + bright wraps, yellow eyes, wide grin, stubby stance
  const clay = "#c8b080", clayD = "#8a7048", wrap = "#ebe4c8", brown = "#5a3a22";
  const CL = { lump: 0.004, freq: 8, pbr: "stone" as const };

  const torso = sculpt([
    cone([0, 0.72, 0.02], [0, 0.05, 0.02], 0.24, 0.36, clay, { ...CL }),
    ell([0, 0.72, 0.02], [0.3, 0.2, 0.26], clay, { k: 0.09, ...CL }),
    ell([0, 0.28, 0.02], [0.34, 0.22, 0.3], clayD, { paint: true, k: 0.11 }),
    ...[0.2, 0.42, 0.62].map((y) =>
      ell([0, y, 0.02], [0.36, 0.045, 0.32], wrap, { paint: true, k: 0.025 })),
    ell([0, 0.14, 0.05], [0.35, 0.05, 0.3], brown, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.14, 0.32], [0.055, 0.055, 0.035], "#d0a028", { k: 0.015, pbr: "metal" }),
  ], 0.014);

  const head = sculpt([
    ell([0, 0.05, 0.02], [0.32, 0.3, 0.3], clay, { k: 0.09, lump: 0.005, freq: 10 }),
    ell([0, 0.18, -0.02], [0.26, 0.14, 0.24], wrap, { k: 0.06 }),
    ...both([
      ell([0.11, 0.08, 0.26], [0.11, 0.11, 0.055], "#1a0a08", { k: 0.025, pbr: "skin" }),
    ]),
    ell([0, -0.1, 0.26], [0.16, 0.09, 0.09], "#140808", { sub: true, k: 0.03, pbr: "wet" }),
    ell([0, -0.18, 0.2], [0.14, 0.07, 0.09], clayD, { paint: true, k: 0.035 }),
  ], 0.012);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.065, 10, 8), "#ff9020", 0.02, 3 + s), "glow"), s * 0.1, 0.08, 0.26));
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
  // IRON_FID2: Iron Knuckle — bronze-grey plate bulk, orange glow eyes/chest/waist, huge pauldrons, bare 3-finger fists (no axe)
  const plate = "#8a8478", plateL = "#a8a090", plateD = "#5a5448", rust = "#8a5a30"; // IRON_FID2b lighter bronze
  const glow = "#ff7020", glowL = "#ffc048", trim = "#c8a848";
  const CL = { lump: 0.004, freq: 7, pbr: "metal" as const };

  const torso = sculpt([
    cone([0, 1.0, 0], [0, 0.18, 0.02], 0.40, 0.55, plateD, { ...CL }),
    ell([0, 1.0, 0], [0.52, 0.32, 0.42], plate, { k: 0.09, ...CL }),
    ell([0, 0.58, 0.02], [0.54, 0.30, 0.44], plateD, { paint: true, k: 0.12 }),
    // breastplate panels — lighter bronze read
    ell([0, 0.90, 0.32], [0.38, 0.30, 0.14], plateL, { k: 0.06, pbr: "metal" }),
    box([0, 0.90, 0.38], [0.24, 0.24, 0.06], plate, { rad: 0.02, k: 0.025, pbr: "metal" }),
    // orange glow chest core
    ell([0, 0.72, 0.42], [0.10, 0.20, 0.05], glow, { k: 0.02, pbr: "glow" }),
    ell([0, 0.72, 0.44], [0.055, 0.14, 0.035], glowL, { k: 0.015, pbr: "glow" }),
    // waist furnace glow ring
    ell([0, 0.30, 0.05], [0.50, 0.07, 0.42], glow, { paint: true, k: 0.03 }),
    ell([0, 0.30, 0.05], [0.46, 0.045, 0.38], plateD, { paint: true, k: 0.025 }),
    ell([0, 0.30, 0.40], [0.07, 0.055, 0.045], glowL, { k: 0.015, pbr: "glow" }),
    // skirt plates
    ell([0, 0.10, 0.02], [0.48, 0.14, 0.40], plate, { k: 0.05, ...CL }),
    ...both([ell([0.22, 0.08, 0.20], [0.14, 0.12, 0.12], plateL, { k: 0.04, pbr: "metal" })]),
  ], 0.014);

  const head = sculpt([
    ell([0, 0.06, 0.02], [0.24, 0.26, 0.24], plate, { k: 0.08, ...CL }),
    ell([0, 0.20, -0.02], [0.20, 0.12, 0.20], plateD, { k: 0.06, ...CL }),
    ell([0, 0.05, 0.22], [0.20, 0.045, 0.055], "#0a0808", { k: 0.02 }),
    ell([0, -0.08, 0.22], [0.12, 0.055, 0.055], "#0a0808", { sub: true, k: 0.025 }),
    ell([0, -0.08, 0.24], [0.09, 0.035, 0.04], glow, { k: 0.015, pbr: "glow" }),
    ...both([cone([0.12, 0.24, -0.02], [0.18, 0.42, -0.06], 0.05, 0.018, plateD, { k: 0.02, ...CL })]),
    ...both([ell([0.14, 0.0, 0.10], [0.07, 0.11, 0.09], plateL, { k: 0.035, pbr: "metal" })]),
  ], 0.011);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.06, 10, 8), glowL, 0.02, 2 + s), "glow"), s * 0.085, 0.07, 0.22));
  const headG = merge([head, ...eyes]);

  const pauldron = (s: number) => sculpt([
    // huge rounded pauldron mass (card: massive shoulders)
    ell([0, 0, 0], [0.34, 0.24, 0.34], plate, { k: 0.07, ...CL }),
    ell([s * 0.08, 0.10, 0.06], [0.26, 0.14, 0.26], plateL, { k: 0.055, pbr: "metal" }),
    ell([s * 0.04, -0.06, 0.08], [0.22, 0.12, 0.22], plateD, { k: 0.05, pbr: "metal" }),
    ...[0, 1, 2].map((i) =>
      cone([s * (0.10 + i * 0.05), 0.14, -0.08 + i * 0.09], [s * (0.14 + i * 0.06), 0.36, -0.12 + i * 0.09], 0.055, 0.015, rust, { k: 0.015 })),
  ], 0.012);

  const arm = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.14, -0.38, 0.04], 0.18, 0.16, plate, { k: 0.045, ...CL }),
    ell([s * 0.07, -0.18, 0.04], [0.18, 0.09, 0.18], plateL, { paint: true, k: 0.03 }),
    cone([s * 0.14, -0.38, 0.04], [s * 0.20, -0.74, 0.08], 0.16, 0.18, plateD, { k: 0.04, ...CL }),
    ell([s * 0.17, -0.52, 0.06], [0.18, 0.07, 0.18], trim, { paint: true, k: 0.025 }),
    // 3-finger fist (Iron Knuckle — bare fists, no weapon)
    ell([s * 0.22, -0.82, 0.10], [0.18, 0.15, 0.17], plate, { k: 0.04, pbr: "metal" }),
    ell([s * 0.22, -0.92, 0.12], [0.15, 0.08, 0.14], plateL, { k: 0.035, pbr: "metal" }),
    ...[-1, 0, 1].map((i) =>
      ell([s * 0.22 + i * 0.065, -1.00, 0.16], [0.05, 0.08, 0.055], plateD, { k: 0.015, pbr: "metal" })),
  ], 0.011);

  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.10, -0.42, 0.04], 0.20, 0.16, plate, { k: 0.04, ...CL }),
    ell([s * 0.05, -0.20, 0.04], [0.17, 0.08, 0.17], plateL, { paint: true, k: 0.03 }),
    ell([s * 0.10, -0.52, 0.16], [0.20, 0.13, 0.28], plateD, { k: 0.04, pbr: "metal" }),
    ell([s * 0.10, -0.44, 0.08], [0.15, 0.055, 0.15], trim, { paint: true, k: 0.02 }),
  ], 0.012);

  return {
    height: 2.75,
    parts: [
      { name: "body", geo: torso, at: [0, 0.58, 0] },
      { name: "chest", geo: sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], plate, { k: 0.005 })], 0.02), at: [0, 0.7, 0.4], parent: "body" },
      { name: "pauldronL", geo: pauldron(-1), at: [-0.58, 1.12, 0], parent: "body" },
      { name: "pauldronR", geo: pauldron(1), at: [0.58, 1.12, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, 1.42, 0.04], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.58, 0.98, 0.02], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.58, 0.98, 0.02], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.30, 0.05, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.30, 0.05, 0], parent: "body" },
    ],
  };
}
