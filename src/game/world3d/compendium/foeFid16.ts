/**
 * Run 177 FIDELITY: Wrapwalker (Gibdo card) — cream bandage mummy with oversized grinning head,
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
