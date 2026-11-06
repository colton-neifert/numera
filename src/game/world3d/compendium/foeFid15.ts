/**
 * Run 177 FIDELITY: Stonemage (Earth Wizzrobe card) — ochre tall-hat caster with pale grinning face,
 * gold hat band, and a jagged dark stone-blade staff. Same body/wingL/wingR parts the wizard pose expects.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function stonemageFid(): ModelDef {
  // STONE_FID: Earth Wizzrobe — mustard/ochre robe + tall floppy hat + pale grin + jagged stone blade
  const ochre = "#8a6230", ochreD = "#5a3a18", ochreL = "#b88848", gold = "#d0a028"; // STONE_FID: earth brown (card)
  const skin = "#e8d8c0", skinD = "#c8b090", rock = "#3a3428", rockL = "#6a6050";
  const CL = { lump: 0.003, freq: 9, pbr: "cloth" as const };

  const body = sculpt([
    // robe body (card: mustard tunic)
    cone([0, 0.55, 0.02], [0, -0.15, 0.02], 0.18, 0.32, ochre, { ...CL }),
    ell([0, 0.55, 0.02], [0.24, 0.16, 0.2], ochreL, { k: 0.08, ...CL }),
    ell([0, 0.15, 0.02], [0.28, 0.18, 0.24], ochreD, { paint: true, k: 0.1 }),
    // chest straps (card)
    box([0, 0.42, 0.2], [0.18, 0.03, 0.03], "#5a3a18", { rad: 0.01, k: 0.015, pbr: "leather" }),
    box([0, 0.32, 0.2], [0.16, 0.025, 0.025], "#5a3a18", { rad: 0.01, k: 0.012, pbr: "leather" }),
    // pale face under tall hat
    ell([0, 0.72, 0.18], [0.18, 0.16, 0.14], skin, { k: 0.06 }),
    ell([0, 0.68, 0.26], [0.12, 0.1, 0.08], skinD, { paint: true, k: 0.05 }),
    // heavy brow + wide grin cavity
    ell([0, 0.78, 0.26], [0.16, 0.04, 0.08], skinD, { k: 0.03, rot: [-0.3, 0, 0] }),
    ell([0, 0.62, 0.28], [0.12, 0.07, 0.08], "#1a0a08", { sub: true, k: 0.03, pbr: "wet" }),
    // tall floppy pointed hat (card silhouette)
    ell([0, 0.92, 0.0], [0.32, 0.06, 0.32], ochreD, { k: 0.03, ...CL }), // brim
    cone([0, 0.92, -0.02], [0, 1.55, -0.18], 0.22, 0.04, ochre, { k: 0.06, ...CL }),
    ell([0, 1.35, -0.12], [0.1, 0.12, 0.1], ochreL, { k: 0.05, ...CL }), // floppy tip curl mass
    // jagged gold band around hat base (card)
    ell([0, 0.95, 0.08], [0.24, 0.04, 0.22], gold, { k: 0.02, pbr: "metal" }),
    ...[-1, 0, 1].map((i) =>
      box([i * 0.12, 1.02, 0.18], [0.04, 0.07, 0.03], gold, { rad: 0.008, k: 0.012, pbr: "metal" })),
    // straw/blonde wisps under brim
    ...both([ell([0.14, 0.86, 0.12], [0.06, 0.08, 0.05], "#d8c060", { k: 0.03 })]),
  ], 0.014);

  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.05, 10, 8), "#1a1008", 0.02, 3 + s), "skin"), s * 0.07, 0.74, 0.28),
    T(surf(paint(new THREE.SphereGeometry(0.022, 8, 6), "#ffb030", 0.02, 5 + s), "glow"), s * 0.07, 0.74, 0.32),
  ]);
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i / 4) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.028, 0.04, 0.02, 1, 1, 1), "#f4ecd8", 0.04, 20 + i), "tooth"), u * 0.14, 0.64, 0.28));
  }
  const bodyG = merge([body, ...eyes, ...teeth]);

  // left arm — open claw reach (card)
  const armL = sculpt([
    cone([0, 0, 0], [-0.22, -0.28, 0.08], 0.09, 0.08, ochre, { k: 0.04, ...CL }),
    cone([-0.22, -0.28, 0.08], [-0.38, -0.18, 0.2], 0.07, 0.06, ochreD, { k: 0.03, ...CL }),
    ell([-0.4, -0.16, 0.22], [0.08, 0.07, 0.08], skin, { k: 0.03 }),
    ...[-1, 0, 1].map((i) =>
      cone([-0.4, -0.16, 0.22], [-0.48 + i * 0.04, -0.08, 0.32], 0.02, 0.012, skinD, { k: 0.01 })),
  ], 0.012);

  // right arm — holds jagged stone blade staff (card)
  const armR = sculpt([
    cone([0, 0, 0], [0.2, -0.25, 0.06], 0.09, 0.08, ochre, { k: 0.04, ...CL }),
    cone([0.2, -0.25, 0.06], [0.32, -0.35, 0.1], 0.07, 0.065, ochreD, { k: 0.03, ...CL }),
    ell([0.34, -0.36, 0.12], [0.075, 0.07, 0.075], skin, { k: 0.03 }),
    // wooden haft
    cone([0.34, -0.2, 0.1], [0.36, 0.35, 0.05], 0.035, 0.028, "#4a3018", { k: 0.015, pbr: "wood" }),
    // ornate dark crossguard
    box([0.36, 0.32, 0.05], [0.14, 0.04, 0.05], rock, { rad: 0.01, k: 0.015, pbr: "metal" }),
    // jagged stone blade (card: oversized dark crystalline blade)
    cone([0.36, 0.35, 0.05], [0.38, 0.85, 0.0], 0.12, 0.02, rock, { k: 0.03, pbr: "stone" }),
    ell([0.37, 0.55, 0.04], [0.1, 0.16, 0.05], rockL, { paint: true, k: 0.04 }),
    ell([0.4, 0.7, -0.02], [0.06, 0.1, 0.04], rock, { k: 0.03, pbr: "stone" }),
    box([0.32, 0.6, 0.08], [0.05, 0.12, 0.03], rockL, { rad: 0.01, k: 0.02, pbr: "stone" }),
  ], 0.011);

  return {
    height: 1.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.55, 0] },
      { name: "wingL", geo: armL, at: [-0.28, 0.85, 0.02], parent: "body" },
      { name: "wingR", geo: armR, at: [0.28, 0.85, 0.02], parent: "body" },
    ],
  };
}
