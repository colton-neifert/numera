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
  // MASK_FID4: Giant Masked Man — separate-sculpt legs (no remesh blob into robe), wide short stance, raised hem
  const navy = "#243048", navyD = "#141828", gold = "#d0a030", mask = "#f0e8d8", maskD = "#c8b898";
  const socket = "#0a0a10", gem = "#e03028", iron = "#4a4a52", ironD = "#2a2a30", skin = "#6a5848";
  const CL = { lump: 0.003, freq: 8, groove: 0.2, pbr: "cloth" as const };

  // torso only — hem ends above the hips so legs stay readable
  const body = sculpt([
    cone([0, 0.95, 0], [0, 0.28, 0.02], 0.28, 0.38, navy, { ...CL }),
    ell([0, 0.95, 0], [0.34, 0.22, 0.28], navy, { k: 0.08, ...CL }),
    ell([0, 0.55, 0.02], [0.36, 0.26, 0.3], navyD, { paint: true, k: 0.12 }),
    // short flap hem just below belt (not a long skirt that swallows legs)
    ell([0, 0.34, 0.02], [0.32, 0.05, 0.28], navy, { k: 0.04, ...CL }),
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

  // MASK_FID4: legs sculpted SEPARATELY then merge()'d — remeshing into body was the bean silhouette
  const legs = sculpt([
    ...[-1, 1].flatMap((s) => [
      // thick thighs, WIDE stance so crotch gap reads against card silhouette
      cone([s * 0.30, 0.30, 0.02], [s * 0.36, -0.02, 0.06], 0.16, 0.14, navyD, { k: 0.03, ...CL }),
      // shins angled slightly out
      cone([s * 0.36, -0.02, 0.06], [s * 0.40, -0.38, 0.10], 0.135, 0.125, navy, { k: 0.028, ...CL }),
      // knee + shin plate rings (break the navy cylinder)
      ell([s * 0.36, -0.02, 0.10], [0.13, 0.08, 0.13], iron, { k: 0.025, pbr: "metal" }),
      ell([s * 0.38, -0.18, 0.08], [0.14, 0.045, 0.14], gold, { paint: true, k: 0.02 }),
      // big forward boots planted wide
      ell([s * 0.40, -0.46, 0.18], [0.17, 0.12, 0.28], iron, { k: 0.04, pbr: "metal" }),
      ell([s * 0.40, -0.32, 0.08], [0.15, 0.05, 0.15], gold, { paint: true, k: 0.02 }),
      ell([s * 0.40, -0.22, 0.06], [0.135, 0.04, 0.135], ironD, { paint: true, k: 0.02 }),
    ]),
  ], 0.01);

  const head = sculpt([
    // oversized head under navy hood
    ell([0, 0.08, 0.02], [0.32, 0.34, 0.3], navy, { k: 0.08, ...CL }),
    cone([0, 0.28, -0.02], [0, 0.52, -0.08], 0.28, 0.06, navy, { k: 0.06, ...CL }), // pointed hood top
    // small hood horns / ears
    ...both([cone([0.22, 0.28, -0.02], [0.3, 0.42, -0.06], 0.05, 0.02, navyD, { k: 0.02, ...CL })]),
    // white skull mask plate
    ell([0, 0.05, 0.22], [0.26, 0.28, 0.1], mask, { k: 0.04, pbr: "bone" }),
    ell([0, -0.02, 0.24], [0.22, 0.14, 0.08], maskD, { paint: true, k: 0.05 }),
    // black eye sockets (large circular panda markings)
    ...both([
      ell([0.1, 0.1, 0.28], [0.1, 0.1, 0.05], socket, { k: 0.02, pbr: "skin" }),
      ell([0.1, 0.1, 0.3], [0.06, 0.06, 0.04], "#050508", { sub: true, k: 0.015 }),
    ]),
    // nose + open grinning mouth cavity
    ell([0, 0.0, 0.3], [0.035, 0.04, 0.03], socket, { k: 0.01 }),
    ell([0, -0.14, 0.28], [0.14, 0.07, 0.06], socket, { sub: true, k: 0.02 }),
    // red forehead gem on the hood
    ell([0, 0.32, 0.18], [0.045, 0.045, 0.03], gem, { k: 0.015, pbr: "glow" }),
  ], 0.012);

  // teeth along the grin
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i / 4) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.035, 0.045, 0.025, 1, 1, 1), "#f8f0e0", 0.04, 40 + i), "tooth"), u * 0.2, -0.12, 0.3));
  }
  const eyes = [-1, 1].map((s) => T(surf(paint(new THREE.SphereGeometry(0.035, 10, 8), "#ffb020", 0.02, 3 + s), "glow"), s * 0.1, 0.1, 0.29));

  // heavy grey gauntlet arms held out to the sides (card stance)
  const arm = (s: number) => {
    // MASK_FID3: segmented upper arm plate + heavy gauntlet + knuckle fingers (less nub/bean)
    const g = sculpt([
      cone([0, 0, 0], [s * 0.1, -0.22, 0.03], 0.12, 0.11, navy, { k: 0.05, ...CL }),
      ell([s * 0.1, -0.12, 0.03], [0.13, 0.06, 0.13], iron, { k: 0.03, pbr: "metal" }), // shoulder plate
      cone([s * 0.1, -0.22, 0.03], [s * 0.14, -0.42, 0.05], 0.11, 0.13, iron, { k: 0.04, pbr: "metal" }),
      ell([s * 0.14, -0.3, 0.05], [0.145, 0.05, 0.145], gold, { paint: true, k: 0.02 }),
      ell([s * 0.14, -0.48, 0.06], [0.14, 0.14, 0.14], ironD, { k: 0.035, pbr: "metal" }),
      ell([s * 0.14, -0.58, 0.08], [0.12, 0.08, 0.12], iron, { k: 0.03, pbr: "metal" }),
      // knuckle bumps
      ...[-1, 0, 1].map((i) =>
        ell([s * 0.14 + i * 0.04, -0.64, 0.12], [0.035, 0.04, 0.04], ironD, { k: 0.015, pbr: "metal" })),
    ], 0.012);
    return g;
  };

  const bodyG = merge([body, legs, T(merge([head, ...eyes, ...teeth]), 0, 1.18, 0.02), T(arm(-1), -0.52, 0.98, 0), T(arm(1), 0.52, 0.98, 0)]);
  return { height: 2.65, parts: [{ name: "body", geo: bodyG, at: [0, 0.52, 0] }] };
}
