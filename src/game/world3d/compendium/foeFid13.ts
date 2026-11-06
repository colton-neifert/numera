/**
 * Run 177 FIDELITY: Masked Colossus (Giant Masked Man card) — stocky navy-hooded figure with a white skull
 * mask (black eye sockets + yellow glow eyes, toothy grin), red forehead gem, gold X harness + belt buckles,
 * heavy grey gauntlets, short sturdy legs. Same single "body" part the pose expects.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function maskedcolossusFid(): ModelDef {
  // MASK_FID10b: legs outside + leather X + arms out (standing) + grey plates/black fists
  const navy = "#1e2a44", navyD = "#101628", gold = "#d0a030", mask = "#f4ecdc", maskD = "#c8b898";
  const socket = "#0a0a10", gem = "#e03028", iron = "#9a9aa4", ironD = "#585860", skin = "#6a5848";
  const CL = { lump: 0.003, freq: 8, groove: 0.2, pbr: "cloth" as const };

  // torso only — hem ends above the hips so legs stay readable
  const body = sculpt([
    cone([0, 0.95, 0], [0, 0.42, 0.02], 0.32, 0.40, navy, { ...CL }),
    ell([0, 0.95, 0], [0.46, 0.26, 0.34], navy, { k: 0.08, ...CL }), // MASK_FID9: stockier shoulders
    ell([0, 0.62, 0.02], [0.44, 0.22, 0.34], navyD, { paint: true, k: 0.10 }),
    ell([0, 0.44, 0.02], [0.36, 0.05, 0.28], navy, { k: 0.04, ...CL }),
    // leather X harness + gold medallion (card: dark straps, not gold bow-tie)
    box([0.0, 0.78, 0.34], [0.30, 0.05, 0.045], "#3a2818", { rad: 0.01, k: 0.012, pbr: "leather", rot: [0, 0, 0.55] }),
    box([0.0, 0.78, 0.34], [0.30, 0.05, 0.045], "#3a2818", { rad: 0.01, k: 0.012, pbr: "leather", rot: [0, 0, -0.55] }),
    box([0.0, 0.78, 0.36], [0.28, 0.035, 0.03], "#2a1c10", { rad: 0.008, k: 0.01, pbr: "leather", rot: [0, 0, 0.55] }),
    box([0.0, 0.78, 0.36], [0.28, 0.035, 0.03], "#2a1c10", { rad: 0.008, k: 0.01, pbr: "leather", rot: [0, 0, -0.55] }),
    ell([0, 0.78, 0.40], [0.10, 0.10, 0.055], gold, { k: 0.02, pbr: "metal" }),
    ell([0, 0.78, 0.42], [0.055, 0.055, 0.03], "#e8c050", { k: 0.015, pbr: "metal" }),
    // belt with three gold skull buckles (card)
    ell([0, 0.46, 0.05], [0.38, 0.05, 0.32], ironD, { paint: true, k: 0.03 }),
    ell([-0.12, 0.46, 0.30], [0.05, 0.05, 0.03], gold, { k: 0.015, pbr: "metal" }),
    ell([0.0, 0.46, 0.32], [0.055, 0.055, 0.035], gold, { k: 0.015, pbr: "metal" }),
    ell([0.12, 0.46, 0.30], [0.05, 0.05, 0.03], gold, { k: 0.015, pbr: "metal" }),
  ], 0.016);

  // MASK_FID10: legs OUTSIDE robe silhouette — wide planted stance (card)
  const legs = sculpt([
    ...[-1, 1].flatMap((s) => [
      // thighs start at hip edge and push OUT past torso
      cone([s * 0.34, 0.40, 0.02], [s * 0.55, 0.02, 0.06], 0.16, 0.14, "#3a2a1c", { k: 0.028, pbr: "leather" }),
      // shins angle further out
      cone([s * 0.55, 0.02, 0.06], [s * 0.68, -0.55, 0.14], 0.135, 0.125, "#2a1c14", { k: 0.025, pbr: "leather" }),
      // knee + shin plate rings (lighter so they read)
      ell([s * 0.55, 0.02, 0.10], [0.14, 0.09, 0.14], iron, { k: 0.022, pbr: "metal" }),
      ell([s * 0.60, -0.22, 0.12], [0.145, 0.045, 0.145], gold, { paint: true, k: 0.018 }),
      // big forward boots planted WIDE outside body
      ell([s * 0.68, -0.66, 0.22], [0.20, 0.14, 0.32], "#4a4a52", { k: 0.035, pbr: "metal" }),
      ell([s * 0.68, -0.52, 0.12], [0.16, 0.05, 0.16], gold, { paint: true, k: 0.018 }),
      ell([s * 0.68, -0.42, 0.10], [0.14, 0.04, 0.14], ironD, { paint: true, k: 0.018 }),
    ]),
  ], 0.009);

  const head = sculpt([
    // MASK_FID8: bulkier navy cowl + taller pointed hood peak + thicker ear-horns
    ell([0, 0.06, -0.04], [0.42, 0.38, 0.38], navy, { k: 0.1, ...CL }),
    ell([0, 0.26, -0.08], [0.38, 0.26, 0.34], navyD, { k: 0.08, ...CL }),
    cone([0, 0.40, -0.08], [0, 0.78, -0.18], 0.34, 0.05, navy, { k: 0.07, ...CL }),
    ell([0, 0.70, -0.16], [0.10, 0.10, 0.10], navyD, { k: 0.04, ...CL }),
    // ear-horns flare out + up (card: two pointed nubs on hood)
    ...both([cone([0.30, 0.34, -0.02], [0.50, 0.62, -0.12], 0.095, 0.02, navyD, { k: 0.03, ...CL })]),
    ...both([ell([0.28, 0.32, 0.02], [0.10, 0.10, 0.10], navy, { k: 0.035, ...CL })]),
    // MASK_FID8: flatter white SKULL PLATE — thin face disk + jaw (card mask, not blob)
    ell([0, 0.02, 0.30], [0.32, 0.34, 0.075], mask, { k: 0.028, pbr: "bone" }),
    ell([0, -0.10, 0.32], [0.28, 0.18, 0.07], maskD, { paint: true, k: 0.04 }),
    ell([0, -0.24, 0.30], [0.22, 0.12, 0.07], mask, { k: 0.035, pbr: "bone" }),
    // cheek bone ridges
    ...both([ell([0.18, -0.02, 0.30], [0.08, 0.12, 0.05], maskD, { k: 0.03, pbr: "bone" })]),
    // MASK_FID9b: LARGER black panda eye sockets (card: dramatic hollows)
    ...both([
      ell([0.14, 0.10, 0.34], [0.16, 0.16, 0.06], socket, { k: 0.022, pbr: "skin" }),
      ell([0.14, 0.10, 0.37], [0.10, 0.10, 0.045], "#050508", { sub: true, k: 0.016 }),
    ]),
    // nose cavity
    ell([0, -0.02, 0.36], [0.05, 0.055, 0.04], socket, { k: 0.012 }),
    // wide open grinning mouth cavity
    ell([0, -0.16, 0.34], [0.19, 0.095, 0.065], socket, { sub: true, k: 0.025 }),
    // gold diamond crest on forehead (card emblem) — higher on plate
    box([0, 0.28, 0.30], [0.08, 0.08, 0.04], gold, { rad: 0.01, k: 0.015, pbr: "metal", rot: [0, 0, 0.785] }),
    ell([0, 0.28, 0.32], [0.04, 0.04, 0.028], gem, { k: 0.01, pbr: "glow" }),
  ], 0.011);

  // teeth along the grin — more of them, slightly uneven (card grimace)
  const teeth: G[] = [];
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) - 0.5;
    const h = 0.04 + (i % 2) * 0.012;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.032, h, 0.025, 1, 1, 1), "#f8f0e0", 0.04, 40 + i), "tooth"), u * 0.24, -0.13, 0.32));
  }
  // MASK_FID6: left eye (s=-1) brighter gold glow; right eye dim ember (card: one lit eye)
  const eyes = [
    T(surf(paint(new THREE.SphereGeometry(0.055, 10, 8), "#ffc028", 0.02, 2), "glow"), -0.13, 0.10, 0.34),
    T(surf(paint(new THREE.SphereGeometry(0.028, 8, 6), "#5a3010", 0.02, 4), "glow"), 0.13, 0.10, 0.34),
  ];

  // MASK_FID10b: arms OUT to sides (standing read) + lighter grey plates + black fists
  const arm = (s: number) => {
    const g = sculpt([
      // short navy cuff then OUTWARD (not hanging to the ground)
      cone([0, 0, 0], [s * 0.28, -0.08, 0.06], 0.14, 0.13, navy, { k: 0.04, ...CL }),
      ell([s * 0.28, -0.04, 0.08], [0.20, 0.15, 0.18], "#8a8a94", { k: 0.035, pbr: "metal" }),
      ell([s * 0.30, 0.02, 0.10], [0.14, 0.07, 0.13], gold, { paint: true, k: 0.02 }),
      // forearm continues out+slightly down
      cone([s * 0.28, -0.08, 0.08], [s * 0.55, -0.28, 0.14], 0.15, 0.17, "#7a7a84", { k: 0.035, pbr: "metal" }),
      ell([s * 0.38, -0.14, 0.10], [0.17, 0.05, 0.17], "#4a4a52", { paint: true, k: 0.018 }),
      ell([s * 0.46, -0.20, 0.12], [0.175, 0.05, 0.175], gold, { paint: true, k: 0.02 }),
      ell([s * 0.52, -0.26, 0.13], [0.16, 0.045, 0.16], "#4a4a52", { paint: true, k: 0.016 }),
      // BLACK glove fist at end of outstretched arm
      ell([s * 0.60, -0.34, 0.16], [0.16, 0.14, 0.16], "#121018", { k: 0.03, pbr: "leather" }),
      ell([s * 0.64, -0.42, 0.18], [0.13, 0.09, 0.13], "#0a0a10", { k: 0.025, pbr: "leather" }),
      ...[-1, 0, 1].map((i) =>
        ell([s * 0.64 + i * 0.05, -0.50, 0.20], [0.035, 0.05, 0.045], "#1a1418", { k: 0.01, pbr: "leather" })),
    ], 0.011);
    return g;
  };

  // attach at shoulder edge of broadened torso (was -0.58 float)
  const bodyG = merge([body, legs, T(merge([head, ...eyes, ...teeth]), 0, 1.22, 0.02), T(arm(-1), -0.48, 1.02, 0.02), T(arm(1), 0.48, 1.02, 0.02)]);
  return { height: 2.95, parts: [{ name: "body", geo: bodyG, at: [0, 0.78, 0] }] }; // MASK_FID10: raise for wide planted boots
}
