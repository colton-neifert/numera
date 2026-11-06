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
  // GULL_FID6: Pirate card — FID5 face/hat + cream chest sash + plate spaulders; dual curved cutlasses
  const navy = "#1e2c48", navyD = "#121820", gold = "#d0a028", skin = "#d4a878", skinD = "#a87850";
  const belt = "#5a3a22", boot = "#1a1418", eyeW = "#f8f4ec";
  const CL = { lump: 0.002, freq: 10, pbr: "cloth" as const };

  const torso = sculpt([
    cone([0, 0.52, 0.02], [0, 0.02, 0.02], 0.2, 0.3, navy, { ...CL }),
    ell([0, 0.52, 0.02], [0.26, 0.17, 0.2], navy, { k: 0.08, ...CL }),
    ell([0, 0.22, 0.02], [0.29, 0.15, 0.23], navyD, { paint: true, k: 0.1 }),
    // GULL_FID6: cream chest sash / open coat front (Pirate card) — larger readable V
    ell([0, 0.40, 0.20], [0.14, 0.26, 0.08], "#e8dcc8", { k: 0.055 }),
    ell([0, 0.44, 0.22], [0.10, 0.18, 0.05], "#f4ebe0", { paint: true, k: 0.04 }),
    box([0, 0.36, 0.22], [0.04, 0.22, 0.03], "#d8c8b0", { rad: 0.01, k: 0.015 }),
    // gold plate spaulders (card — flat plates, not just spheres)
    ...both([box([0.28, 0.55, 0.04], [0.14, 0.1, 0.12], gold, { rad: 0.03, k: 0.03, pbr: "metal" })]),
    ...both([ell([0.3, 0.55, 0.1], [0.06, 0.05, 0.05], "#e8c050", { k: 0.015, pbr: "metal" })]),
    // brown belt + buckle + hip pouch
    ell([0, 0.1, 0.02], [0.3, 0.045, 0.24], belt, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.1, 0.24], [0.055, 0.055, 0.035], gold, { k: 0.012, pbr: "metal" }),
    ell([0.2, 0.0, 0.16], [0.08, 0.09, 0.055], "#7a5030", { k: 0.03, pbr: "leather" }),
  ], 0.016);

  const head = sculpt([
    // GULL_FID5: simian pirate face — ginger fur mass + muzzle + heavy brow (Pirate card)
    ell([0, 0.02, 0.02], [0.30, 0.28, 0.28], skin, { k: 0.09, lump: 0.004, freq: 12 }),
    // ginger/orange cheek + crown fur (card: ginger pirate)
    ell([0, 0.08, -0.02], [0.28, 0.18, 0.26], "#c87838", { k: 0.08, lump: 0.005, freq: 10 }),
    ...both([ell([0.18, 0.0, 0.06], [0.10, 0.12, 0.12], "#c07030", { k: 0.05 })]),
    // prominent muzzle / snout push
    ell([0, -0.10, 0.20], [0.22, 0.14, 0.20], skin, { k: 0.07 }),
    ell([0, -0.04, 0.30], [0.14, 0.10, 0.12], skinD, { paint: true, k: 0.055 }),
    // heavy brow shelf
    ell([0, 0.14, 0.24], [0.26, 0.06, 0.09], skinD, { k: 0.035, rot: [-0.45, 0, 0] }),
    // gritted open grin cavity
    ell([0, -0.14, 0.28], [0.17, 0.075, 0.10], "#140606", { sub: true, k: 0.03, pbr: "wet" }),
    ell([0, -0.22, 0.22], [0.17, 0.07, 0.10], skinD, { paint: true, k: 0.035 }),
    // ginger beard / chin whiskers (card signature) — push forward so front cam reads orange
    ell([0, -0.26, 0.22], [0.20, 0.14, 0.16], "#c87030", { k: 0.06, lump: 0.007, freq: 9 }),
    ell([0, -0.34, 0.16], [0.14, 0.12, 0.12], "#a85820", { k: 0.05 }),
    ell([0, -0.18, 0.28], [0.14, 0.08, 0.08], "#d08038", { k: 0.04 }),
    ...both([ell([0.14, -0.24, 0.20], [0.09, 0.11, 0.09], "#c06828", { k: 0.04 })]),
    // sideburns under hat brim
    ...both([ell([0.22, 0.02, 0.08], [0.08, 0.14, 0.08], "#b86028", { k: 0.05 })]),
    // cheek / jaw bulk
    ...both([ell([0.16, -0.05, 0.12], [0.09, 0.10, 0.10], skin, { k: 0.04 })]),
    // GULL_FID5: wider pirate hat — thicker brim flare + taller crown + gold emblem
    ell([0, 0.26, -0.02], [0.50, 0.045, 0.46], navyD, { k: 0.03, ...CL }),
    ell([0, 0.24, 0.12], [0.46, 0.04, 0.32], navy, { k: 0.025, ...CL }),
    // brim dips at sides (pirate silhouette)
    ...both([ell([0.36, 0.22, 0.0], [0.14, 0.035, 0.22], navyD, { k: 0.025, ...CL })]),
    ell([0, 0.38, -0.04], [0.26, 0.16, 0.24], navy, { k: 0.08, ...CL }),
    ell([0, 0.48, -0.06], [0.14, 0.08, 0.14], navyD, { k: 0.05, ...CL }),
    // gold hat emblem (larger, readable)
    ell([0, 0.30, 0.34], [0.07, 0.06, 0.035], gold, { k: 0.018, pbr: "metal" }),
    box([0, 0.30, 0.36], [0.04, 0.04, 0.02], "#e8c050", { rad: 0.005, k: 0.01, pbr: "metal" }),
  ], 0.011);

  // GULL_FID5: left eye big white (card); right eye dark/patched
  const eyes = [
    T(surf(paint(new THREE.SphereGeometry(0.085, 10, 8), eyeW, 0.02, 3), "skin"), -0.11, 0.05, 0.26),
    T(surf(paint(new THREE.SphereGeometry(0.042, 8, 6), "#141010", 0.02, 5), "skin"), -0.11, 0.05, 0.32),
    // patched / dark right eye
    T(surf(paint(new THREE.SphereGeometry(0.07, 10, 8), "#2a1810", 0.02, 4), "skin"), 0.11, 0.05, 0.26),
    T(surf(paint(new THREE.SphereGeometry(0.03, 8, 6), "#0a0808", 0.02, 6), "skin"), 0.11, 0.05, 0.30),
    // thin eye-patch strap across brow
    T(surf(paint(new THREE.BoxGeometry(0.34, 0.025, 0.02, 1, 1, 1), "#1a1010", 0.05, 7), "leather"), 0.0, 0.12, 0.22),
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
