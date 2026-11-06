/**
 * Run 177 FIDELITY: Gullbrig (Pirate card) — stocky dual-cutlass pirate with oversized head under a wide navy
 * hat, gold spaulders, brown belt+pouch, tan simian face with gritted teeth. Same body/head/armL/armR/legL/legR
 * parts the gullbrig pose expects (right arm swings the cutlass).
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function gullbrigFid(): ModelDef {
  // GULL_FID4: Pirate card — face/hat mass — dual CURVED cutlasses held out/down, wider stance, navy coat + gold spaulders
  const navy = "#1e2c48", navyD = "#121820", gold = "#d0a028", skin = "#d4a878", skinD = "#a87850";
  const belt = "#5a3a22", boot = "#1a1418", eyeW = "#f8f4ec";
  const CL = { lump: 0.002, freq: 10, pbr: "cloth" as const };

  const torso = sculpt([
    cone([0, 0.52, 0.02], [0, 0.02, 0.02], 0.2, 0.3, navy, { ...CL }),
    ell([0, 0.52, 0.02], [0.26, 0.17, 0.2], navy, { k: 0.08, ...CL }),
    ell([0, 0.22, 0.02], [0.29, 0.15, 0.23], navyD, { paint: true, k: 0.1 }),
    // gold spaulders (card)
    ...both([ell([0.28, 0.55, 0.02], [0.11, 0.08, 0.11], gold, { k: 0.03, pbr: "metal" })]),
    ...both([ell([0.3, 0.55, 0.08], [0.05, 0.04, 0.045], "#e8c050", { k: 0.015, pbr: "metal" })]),
    // brown belt + buckle + hip pouch
    ell([0, 0.1, 0.02], [0.3, 0.045, 0.24], belt, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.1, 0.24], [0.045, 0.045, 0.03], gold, { k: 0.012, pbr: "metal" }),
    ell([0.2, 0.0, 0.16], [0.08, 0.09, 0.055], "#7a5030", { k: 0.03, pbr: "leather" }),
  ], 0.016);

  const head = sculpt([
    // GULL_FID4: bigger simian face mass + heavy pirate hat (card)
    ell([0, 0.02, 0.02], [0.3, 0.28, 0.28], skin, { k: 0.09, lump: 0.004, freq: 12 }),
    ell([0, -0.12, 0.14], [0.24, 0.16, 0.18], skin, { k: 0.07 }),
    ell([0, -0.02, 0.26], [0.15, 0.1, 0.1], skinD, { paint: true, k: 0.055 }),
    // heavy brow shelf + gritted open grin
    ell([0, 0.12, 0.24], [0.24, 0.055, 0.08], skinD, { k: 0.035, rot: [-0.4, 0, 0] }),
    ell([0, -0.15, 0.26], [0.16, 0.07, 0.09], "#140606", { sub: true, k: 0.03, pbr: "wet" }),
    ell([0, -0.22, 0.2], [0.16, 0.06, 0.09], skinD, { paint: true, k: 0.035 }),
    // cheek / jaw bulk
    ...both([ell([0.16, -0.05, 0.12], [0.09, 0.1, 0.1], skin, { k: 0.04 })]),
    // wide flat pirate hat — thicker brim + taller crown + gold emblem
    ell([0, 0.24, -0.02], [0.46, 0.05, 0.42], navyD, { k: 0.03, ...CL }),
    ell([0, 0.22, 0.1], [0.42, 0.04, 0.3], navy, { k: 0.025, ...CL }),
    ell([0, 0.34, -0.04], [0.24, 0.14, 0.22], navy, { k: 0.07, ...CL }),
    ell([0, 0.28, 0.3], [0.055, 0.05, 0.03], gold, { k: 0.015, pbr: "metal" }),
  ], 0.012);

  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.075, 10, 8), eyeW, 0.02, 3 + s), "skin"), s * 0.11, 0.05, 0.26),
    T(surf(paint(new THREE.SphereGeometry(0.038, 8, 6), "#141010", 0.02, 5 + s), "skin"), s * 0.11, 0.05, 0.31),
  ]);
  const teeth: G[] = [];
  for (let i = 0; i < 6; i++) {
    const u = (i / 5) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.028, 0.04, 0.022, 1, 1, 1), "#f4ecd8", 0.04, 20 + i), "tooth"), u * 0.18, -0.12, 0.26));
  }
  const headG = merge([head, ...eyes, ...teeth]);

  // GULL_FID3: arms out/down with CURVED cutlasses (Pirate card) — not straight sticks held overhead
  const arm = (s: number) => {
    const steel = "#7a8898", steelL = "#a8b4c0";
    // hand sits out to the side; blade arcs outward+down like a scimitar
    const hx = s * 0.34, hy = -0.08, hz = 0.1;
    return sculpt([
      cone([0, 0, 0], [s * 0.18, -0.22, 0.04], 0.09, 0.08, navy, { k: 0.04, ...CL }),
      cone([s * 0.18, -0.22, 0.04], [hx, hy, hz], 0.075, 0.07, navy, { k: 0.03, ...CL }),
      ell([hx, hy, hz], [0.08, 0.08, 0.08], skin, { k: 0.03 }),
      ell([hx, hy + 0.06, hz], [0.09, 0.035, 0.09], gold, { paint: true, k: 0.02 }),
      // guard + hilt
      box([hx, hy - 0.02, hz], [0.1, 0.028, 0.045], gold, { rad: 0.01, k: 0.015, pbr: "metal" }),
      cone([hx, hy - 0.02, hz], [hx - s * 0.02, hy + 0.12, hz - 0.02], 0.03, 0.028, belt, { k: 0.015, pbr: "leather" }),
      // curved cutlass: 3 cone segments arcing out+down (scimitar belly)
      cone([hx, hy - 0.04, hz], [hx + s * 0.08, hy - 0.22, hz + 0.04], 0.06, 0.05, steel, { k: 0.018, pbr: "metal" }),
      cone([hx + s * 0.08, hy - 0.22, hz + 0.04], [hx + s * 0.22, hy - 0.42, hz + 0.1], 0.05, 0.035, steel, { k: 0.016, pbr: "metal" }),
      cone([hx + s * 0.22, hy - 0.42, hz + 0.1], [hx + s * 0.34, hy - 0.52, hz + 0.18], 0.035, 0.012, steelL, { k: 0.012, pbr: "metal" }),
      // highlight belly of the curve
      ell([hx + s * 0.14, hy - 0.30, hz + 0.08], [0.025, 0.12, 0.02], steelL, { paint: true, k: 0.015 }),
    ], 0.011);
  };

  // GULL_FID3: wider pirate stance
  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.1, -0.32, 0.04], 0.115, 0.1, navyD, { k: 0.04, ...CL }),
    ell([s * 0.1, -0.38, 0.12], [0.13, 0.08, 0.2], boot, { k: 0.03, pbr: "leather" }),
  ], 0.012);

  return {
    height: 1.7,
    parts: [
      { name: "body", geo: torso, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.92, 0.04], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.32, 0.66, 0], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.32, 0.66, 0], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.24, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.24, 0.02, 0], parent: "body" },
    ],
  };
}
