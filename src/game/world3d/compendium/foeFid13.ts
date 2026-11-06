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
  // MASK_FID7: Giant Masked Man — FID6 mask/hood + lighter grey iron gauntlets (card metal, not navy arms); legs still FID4 separate
  const navy = "#243048", navyD = "#141828", gold = "#d0a030", mask = "#f0e8d8", maskD = "#c8b898";
  const socket = "#0a0a10", gem = "#e03028", iron = "#8a8a94", ironD = "#505058", skin = "#6a5848"; // MASK_FID7: lighter iron so gauntlets read grey
  const CL = { lump: 0.003, freq: 8, groove: 0.2, pbr: "cloth" as const };

  // torso only — hem ends above the hips so legs stay readable
  const body = sculpt([
    cone([0, 0.95, 0], [0, 0.28, 0.02], 0.28, 0.38, navy, { ...CL }),
    ell([0, 0.95, 0], [0.40, 0.24, 0.30], navy, { k: 0.08, ...CL }), // MASK_FID5: broader shoulders
    ell([0, 0.55, 0.02], [0.40, 0.26, 0.32], navyD, { paint: true, k: 0.12 }),
    // short flap hem just below belt (not a long skirt that swallows legs)
    ell([0, 0.36, 0.02], [0.30, 0.045, 0.26], navy, { k: 0.04, ...CL }), // raised hem for leg read
    // gold X harness across chest
    box([0.0, 0.85, 0.28], [0.22, 0.035, 0.03], gold, { rad: 0.01, k: 0.015, pbr: "metal", rot: [0, 0, 0.55] }),
    box([0.0, 0.85, 0.28], [0.22, 0.035, 0.03], gold, { rad: 0.01, k: 0.015, pbr: "metal", rot: [0, 0, -0.55] }),
    ell([0, 0.85, 0.3], [0.07, 0.07, 0.04], gold, { k: 0.02, pbr: "metal" }),
    // belt with three gold skull buckles (card)
    ell([0, 0.42, 0.05], [0.4, 0.05, 0.34], ironD, { paint: true, k: 0.03 }),
    ell([-0.12, 0.42, 0.32], [0.05, 0.05, 0.03], gold, { k: 0.015, pbr: "metal" }),
    ell([0.0, 0.42, 0.34], [0.055, 0.055, 0.035], gold, { k: 0.015, pbr: "metal" }),
    ell([0.12, 0.42, 0.32], [0.05, 0.05, 0.03], gold, { k: 0.015, pbr: "metal" }),
  ], 0.016);

  // MASK_FID7b: legs SEPARATE — dark leather/iron (not navy) so they read against the robe
  const legs = sculpt([
    ...[-1, 1].flatMap((s) => [
      // thick thighs, WIDE stance — dark leather
      cone([s * 0.28, 0.32, 0.02], [s * 0.34, -0.06, 0.06], 0.155, 0.135, "#2a2018", { k: 0.03, pbr: "leather" }),
      // longer shins angled out
      cone([s * 0.34, -0.06, 0.06], [s * 0.42, -0.52, 0.12], 0.13, 0.12, "#1a1410", { k: 0.028, pbr: "leather" }),
      // knee + shin plate rings
      ell([s * 0.34, -0.06, 0.10], [0.13, 0.08, 0.13], iron, { k: 0.025, pbr: "metal" }),
      ell([s * 0.38, -0.28, 0.10], [0.14, 0.045, 0.14], gold, { paint: true, k: 0.02 }),
      // big forward boots planted wide
      ell([s * 0.42, -0.62, 0.20], [0.18, 0.13, 0.30], iron, { k: 0.04, pbr: "metal" }),
      ell([s * 0.42, -0.48, 0.10], [0.15, 0.05, 0.15], gold, { paint: true, k: 0.02 }),
      ell([s * 0.42, -0.38, 0.08], [0.135, 0.04, 0.135], ironD, { paint: true, k: 0.02 }),
    ]),
  ], 0.01);

  const head = sculpt([
    // MASK_FID6: bulkier navy cowl + taller pointed hood + thicker ear-horns (card silhouette)
    ell([0, 0.08, -0.02], [0.40, 0.40, 0.36], navy, { k: 0.1, ...CL }),
    ell([0, 0.24, -0.06], [0.36, 0.24, 0.32], navyD, { k: 0.08, ...CL }),
    cone([0, 0.36, -0.06], [0, 0.64, -0.14], 0.32, 0.06, navy, { k: 0.07, ...CL }),
    // ear-horns flare out + up (card: two pointed nubs on hood)
    ...both([cone([0.28, 0.32, -0.02], [0.44, 0.56, -0.1], 0.085, 0.022, navyD, { k: 0.03, ...CL })]),
    ...both([ell([0.26, 0.30, 0.02], [0.09, 0.09, 0.09], navy, { k: 0.035, ...CL })]),
    // white skull MASK PLATE — flatter face disk with chin (not a smooth blob)
    ell([0, 0.04, 0.26], [0.30, 0.32, 0.10], mask, { k: 0.035, pbr: "bone" }),
    ell([0, -0.08, 0.28], [0.26, 0.18, 0.09], maskD, { paint: true, k: 0.045 }),
    // jaw / chin plate under the grin
    ell([0, -0.22, 0.26], [0.20, 0.10, 0.08], mask, { k: 0.04, pbr: "bone" }),
    // LARGE black panda eye sockets (card: dramatic hollows)
    ...both([
      ell([0.12, 0.10, 0.32], [0.13, 0.13, 0.06], socket, { k: 0.025, pbr: "skin" }),
      ell([0.12, 0.10, 0.34], [0.08, 0.08, 0.045], "#050508", { sub: true, k: 0.018 }),
    ]),
    // nose cavity
    ell([0, -0.02, 0.34], [0.045, 0.05, 0.04], socket, { k: 0.012 }),
    // wide open grinning mouth cavity (card: jagged open grin)
    ell([0, -0.16, 0.32], [0.18, 0.09, 0.07], socket, { sub: true, k: 0.025 }),
    // gold/copper diamond crest on forehead (card emblem)
    box([0, 0.38, 0.22], [0.07, 0.07, 0.035], gold, { rad: 0.01, k: 0.015, pbr: "metal", rot: [0, 0, 0.785] }),
    ell([0, 0.38, 0.24], [0.035, 0.035, 0.025], gem, { k: 0.01, pbr: "glow" }),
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
    T(surf(paint(new THREE.SphereGeometry(0.042, 10, 8), "#ffc028", 0.02, 2), "glow"), -0.11, 0.10, 0.31),
    T(surf(paint(new THREE.SphereGeometry(0.028, 8, 6), "#6a4010", 0.02, 4), "glow"), 0.11, 0.10, 0.31),
  ];

  // heavy grey gauntlet arms held out to the sides (card stance)
  const arm = (s: number) => {
    // MASK_FID5c: navy sleeve bridges shoulder→gauntlet (no Rayman float gap)
    const g = sculpt([
      // short navy cuff at shoulder (card: grey gauntlets dominate the arm)
      cone([0, 0, 0], [s * 0.08, -0.12, 0.03], 0.14, 0.12, navy, { k: 0.045, ...CL }),
      // iron pauldron + gauntlet mass (card metal)
      ell([s * 0.1, -0.08, 0.05], [0.19, 0.13, 0.17], iron, { k: 0.04, pbr: "metal" }),
      ell([s * 0.12, -0.02, 0.07], [0.14, 0.07, 0.14], gold, { paint: true, k: 0.025 }),
      // thick grey gauntlet forearm
      cone([s * 0.1, -0.16, 0.04], [s * 0.22, -0.52, 0.08], 0.15, 0.18, iron, { k: 0.045, pbr: "metal" }),
      ell([s * 0.17, -0.34, 0.06], [0.18, 0.06, 0.18], gold, { paint: true, k: 0.025 }),
      // fist brick
      ell([s * 0.24, -0.58, 0.1], [0.18, 0.16, 0.18], ironD, { k: 0.04, pbr: "metal" }),
      ell([s * 0.24, -0.68, 0.12], [0.15, 0.09, 0.15], iron, { k: 0.035, pbr: "metal" }),
      ...[-1, 0, 1].map((i) =>
        ell([s * 0.24 + i * 0.05, -0.76, 0.15], [0.04, 0.05, 0.045], ironD, { k: 0.012, pbr: "metal" })),
    ], 0.012);
    return g;
  };

  // attach at shoulder edge of broadened torso (was -0.58 float)
  const bodyG = merge([body, legs, T(merge([head, ...eyes, ...teeth]), 0, 1.22, 0.02), T(arm(-1), -0.42, 0.98, 0.02), T(arm(1), 0.42, 0.98, 0.02)]);
  return { height: 2.85, parts: [{ name: "body", geo: bodyG, at: [0, 0.68, 0] }] }; // MASK_FID7b: raise for longer boots
}
