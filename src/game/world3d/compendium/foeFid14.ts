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
  // GULL_FID9: rounder gold spaulders + cream muzzle + wider pirate stance
  const navy = "#1e2c48", navyD = "#121820", gold = "#d0a028", skin = "#d4a878", skinD = "#a87850";
  const belt = "#5a3a22", boot = "#1a1418", eyeW = "#f8f4ec", cream = "#e8dcc8", creamL = "#f4ebe0";
  const CL = { lump: 0.002, freq: 10, pbr: "cloth" as const };

  const torso = sculpt([
    cone([0, 0.52, 0.02], [0, 0.02, 0.02], 0.2, 0.3, navy, { ...CL }),
    ell([0, 0.52, 0.02], [0.28, 0.18, 0.22], navy, { k: 0.08, ...CL }),
    ell([0, 0.22, 0.02], [0.30, 0.16, 0.24], navyD, { paint: true, k: 0.1 }),
    // GULL_FID8: larger cream open-coat V (Pirate card)
    ell([0, 0.42, 0.22], [0.18, 0.30, 0.10], cream, { k: 0.055 }),
    ell([0, 0.48, 0.24], [0.13, 0.22, 0.06], creamL, { paint: true, k: 0.04 }),
    box([0, 0.40, 0.24], [0.05, 0.26, 0.035], "#d8c8b0", { rad: 0.01, k: 0.015 }),
    // cream waist sash band (card: sash around midsection)
    ell([0, 0.14, 0.04], [0.32, 0.055, 0.26], cream, { paint: true, k: 0.03 }),
    ell([0, 0.14, 0.26], [0.06, 0.06, 0.04], gold, { k: 0.015, pbr: "metal" }),
    // GULL_FID9: rounder gold spaulders (card pauldrons, not bricks)
    ...both([ell([0.30, 0.56, 0.04], [0.14, 0.11, 0.13], gold, { k: 0.04, pbr: "metal" })]),
    ...both([ell([0.32, 0.58, 0.10], [0.09, 0.07, 0.08], "#e8c050", { k: 0.025, pbr: "metal" })]),
    ...both([ell([0.28, 0.50, 0.06], [0.10, 0.06, 0.10], "#b88820", { paint: true, k: 0.02 })]),
    // brown belt under sash + hip pouch
    ell([0, 0.06, 0.02], [0.3, 0.04, 0.24], belt, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0.2, -0.02, 0.16], [0.08, 0.09, 0.055], "#7a5030", { k: 0.03, pbr: "leather" }),
  ], 0.016);

  const head = sculpt([
    // GULL_FID7: denser ginger simian face + wider pirate hat
    ell([0, 0.02, 0.02], [0.30, 0.28, 0.28], skin, { k: 0.09, lump: 0.004, freq: 12 }),
    // ginger crown + cheek fur mass (card: orange pirate)
    ell([0, 0.10, -0.02], [0.30, 0.20, 0.28], "#c87838", { k: 0.08, lump: 0.005, freq: 10 }),
    ...both([ell([0.22, 0.0, 0.10], [0.14, 0.16, 0.14], "#c07030", { k: 0.05 })]),
    ...both([ell([0.18, -0.08, 0.18], [0.12, 0.12, 0.12], "#d08038", { k: 0.045 })]),
    // GULL_FID9: creamier muzzle / snout (Pirate card pale face)
    ell([0, -0.10, 0.22], [0.24, 0.15, 0.22], cream, { k: 0.07 }),
    ell([0, -0.04, 0.34], [0.16, 0.12, 0.14], creamL, { paint: true, k: 0.055 }),
    ell([0, -0.12, 0.30], [0.18, 0.10, 0.12], skin, { paint: true, k: 0.04 }),
    // heavy brow shelf
    ell([0, 0.14, 0.26], [0.28, 0.065, 0.10], skinD, { k: 0.035, rot: [-0.45, 0, 0] }),
    // gritted open grin cavity
    ell([0, -0.14, 0.30], [0.18, 0.08, 0.11], "#140606", { sub: true, k: 0.03, pbr: "wet" }),
    ell([0, -0.22, 0.24], [0.18, 0.075, 0.11], skinD, { paint: true, k: 0.035 }),
    // denser ginger beard / chin whiskers (push forward)
    ell([0, -0.28, 0.24], [0.22, 0.16, 0.18], "#c87030", { k: 0.06, lump: 0.007, freq: 9 }),
    ell([0, -0.38, 0.16], [0.15, 0.13, 0.13], "#a85820", { k: 0.05 }),
    ell([0, -0.18, 0.30], [0.15, 0.09, 0.09], "#d08038", { k: 0.04 }),
    ...both([ell([0.15, -0.26, 0.22], [0.10, 0.13, 0.10], "#c06828", { k: 0.04 })]),
    // sideburns under hat brim
    ...both([ell([0.24, 0.02, 0.10], [0.09, 0.16, 0.09], "#b86028", { k: 0.05 })]),
    // cheek / jaw bulk
    ...both([ell([0.17, -0.05, 0.14], [0.10, 0.11, 0.11], skin, { k: 0.04 })]),
    // GULL_FID7: wider pirate hat — thicker brim + taller crown + gold emblem
    ell([0, 0.26, -0.02], [0.56, 0.05, 0.50], navyD, { k: 0.03, ...CL }),
    ell([0, 0.24, 0.14], [0.50, 0.045, 0.34], navy, { k: 0.025, ...CL }),
    ...both([ell([0.40, 0.22, 0.0], [0.16, 0.04, 0.24], navyD, { k: 0.025, ...CL })]),
    ell([0, 0.40, -0.04], [0.26, 0.18, 0.24], navy, { k: 0.08, ...CL }),
    cone([0, 0.48, -0.04], [0, 0.68, -0.10], 0.18, 0.04, navyD, { k: 0.05, ...CL }),
    ell([0, 0.62, -0.08], [0.08, 0.06, 0.08], navyD, { k: 0.03, ...CL }),
    // gold hat emblem
    ell([0, 0.30, 0.36], [0.08, 0.07, 0.04], gold, { k: 0.018, pbr: "metal" }),
    box([0, 0.30, 0.38], [0.045, 0.045, 0.022], "#e8c050", { rad: 0.005, k: 0.01, pbr: "metal" }),
  ], 0.011);

  // GULL_FID5: left eye big white (card); right eye dark/patched
  const eyes = [
    T(surf(paint(new THREE.SphereGeometry(0.095, 10, 8), eyeW, 0.02, 3), "skin"), -0.12, 0.05, 0.28),
    T(surf(paint(new THREE.SphereGeometry(0.048, 8, 6), "#141010", 0.02, 5), "skin"), -0.12, 0.05, 0.34),
    // patched / dark right eye
    T(surf(paint(new THREE.SphereGeometry(0.075, 10, 8), "#2a1810", 0.02, 4), "skin"), 0.12, 0.05, 0.28),
    T(surf(paint(new THREE.SphereGeometry(0.03, 8, 6), "#0a0808", 0.02, 6), "skin"), 0.12, 0.05, 0.32),
    // eye-patch strap across brow
    T(surf(paint(new THREE.BoxGeometry(0.36, 0.028, 0.02, 1, 1, 1), "#1a1010", 0.05, 7), "leather"), 0.0, 0.12, 0.24),
  ];
  const teeth: G[] = [];
  for (let i = 0; i < 6; i++) {
    const u = (i / 5) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.028, 0.045, 0.022, 1, 1, 1), "#f4ecd8", 0.04, 20 + i), "tooth"), u * 0.18, -0.11, 0.28));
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

  // GULL_FID9: wider pirate stance + baggier trousers
  const leg = (s: number) => sculpt([
    cone([0, 0, 0], [s * 0.16, -0.34, 0.05], 0.13, 0.11, navyD, { k: 0.04, ...CL }),
    ell([s * 0.08, -0.12, 0.04], [0.12, 0.10, 0.12], navy, { paint: true, k: 0.035 }),
    ell([s * 0.16, -0.42, 0.14], [0.14, 0.09, 0.22], boot, { k: 0.03, pbr: "leather" }),
  ], 0.012);

  return {
    height: 1.7,
    parts: [
      { name: "body", geo: torso, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.92, 0.04], parent: "body" },
      { name: "armL", geo: arm(-1), at: [-0.32, 0.66, 0], parent: "body" },
      { name: "armR", geo: arm(1), at: [0.32, 0.66, 0], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-0.30, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg(1), at: [0.30, 0.02, 0], parent: "body" },
    ],
  };
}
