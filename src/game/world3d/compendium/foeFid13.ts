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
  // MASK_FID8: Giant Masked Man — flatter skull plate, taller pointed hood, thicker grey gauntlets, navy reads bluer
  const navy = "#1e2a44", navyD = "#101628", gold = "#d0a030", mask = "#f4ecdc", maskD = "#c8b898";
  const socket = "#0a0a10", gem = "#e03028", iron = "#9a9aa4", ironD = "#585860", skin = "#6a5848";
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
    // LARGE black panda eye sockets (card: dramatic hollows)
    ...both([
      ell([0.13, 0.10, 0.34], [0.145, 0.145, 0.055], socket, { k: 0.022, pbr: "skin" }),
      ell([0.13, 0.10, 0.36], [0.09, 0.09, 0.04], "#050508", { sub: true, k: 0.016 }),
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
    T(surf(paint(new THREE.SphereGeometry(0.05, 10, 8), "#ffc028", 0.02, 2), "glow"), -0.12, 0.10, 0.33),
    T(surf(paint(new THREE.SphereGeometry(0.026, 8, 6), "#5a3010", 0.02, 4), "glow"), 0.12, 0.10, 0.33),
  ];

  // heavy grey gauntlet arms held out to the sides (card stance)
  const arm = (s: number) => {
    // MASK_FID8: thicker segmented grey gauntlets + short navy cuff bridge
    const g = sculpt([
      cone([0, 0, 0], [s * 0.10, -0.14, 0.03], 0.15, 0.13, navy, { k: 0.045, ...CL }),
      // iron pauldron plate
      ell([s * 0.12, -0.06, 0.06], [0.22, 0.15, 0.19], iron, { k: 0.04, pbr: "metal" }),
      ell([s * 0.14, 0.0, 0.08], [0.16, 0.08, 0.15], gold, { paint: true, k: 0.025 }),
      // segmented gauntlet forearm (card plate rings)
      cone([s * 0.12, -0.14, 0.05], [s * 0.24, -0.54, 0.10], 0.17, 0.20, iron, { k: 0.045, pbr: "metal" }),
      ell([s * 0.16, -0.26, 0.08], [0.19, 0.055, 0.19], ironD, { paint: true, k: 0.022 }),
      ell([s * 0.19, -0.38, 0.08], [0.20, 0.06, 0.20], gold, { paint: true, k: 0.025 }),
      // fist brick + knuckles
      ell([s * 0.26, -0.60, 0.12], [0.20, 0.17, 0.19], ironD, { k: 0.04, pbr: "metal" }),
      ell([s * 0.26, -0.72, 0.14], [0.17, 0.10, 0.16], iron, { k: 0.035, pbr: "metal" }),
      ...[-1, 0, 1].map((i) =>
        ell([s * 0.26 + i * 0.055, -0.80, 0.17], [0.045, 0.055, 0.05], ironD, { k: 0.012, pbr: "metal" })),
    ], 0.012);
    return g;
  };

  // attach at shoulder edge of broadened torso (was -0.58 float)
  const bodyG = merge([body, legs, T(merge([head, ...eyes, ...teeth]), 0, 1.22, 0.02), T(arm(-1), -0.42, 0.98, 0.02), T(arm(1), 0.42, 0.98, 0.02)]);
  return { height: 2.85, parts: [{ name: "body", geo: bodyG, at: [0, 0.68, 0] }] }; // MASK_FID7b: raise for longer boots
}
