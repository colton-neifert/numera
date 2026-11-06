/**
 * Run 177 FIDELITY: Stonemage (Earth Wizzrobe) + Tidemage (Water Wizzrobe).
 * Same body/wingL/wingR parts the wizard pose expects.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

function wizardFid(opts: {
  robe: string; robeD: string; robeL: string; skin: string; skinD: string;
  eyeGlow: string; belt: string; accent: string; weapon: "stone" | "ice" | "wood";
  sash?: string;
}): ModelDef {
  const { robe, robeD, robeL, skin, skinD, eyeGlow, belt, accent, weapon, sash } = opts;
  const gold = "#d0a028";
  const CL = { lump: 0.003, freq: 9, pbr: "cloth" as const };

  const body = sculpt([
    cone([0, 0.55, 0.02], [0, -0.15, 0.02], 0.18, 0.32, robe, { ...CL }),
    ell([0, 0.55, 0.02], [0.24, 0.16, 0.2], robeL, { k: 0.08, ...CL }),
    ell([0, 0.15, 0.02], [0.28, 0.18, 0.24], robeD, { paint: true, k: 0.1 }),
    // belt
    ell([0, 0.2, 0.05], [0.3, 0.045, 0.26], belt, { paint: true, k: 0.03, pbr: "leather" }),
    ell([0, 0.2, 0.28], [0.055, 0.055, 0.035], gold, { k: 0.015, pbr: "metal" }),
    // optional bright sash (Dark Wizard card)
    // DUSK_FID4: thicker bright yellow sash band (Dark Wizard card)
    ...(sash ? [
      ell([0, 0.30, 0.08], [0.34, 0.08, 0.30], sash, { paint: true, k: 0.035 }),
      ell([0, 0.30, 0.30], [0.06, 0.06, 0.04], "#f0d050", { k: 0.02, pbr: "metal" }),
    ] : []),
    // pale / skull face under tall hat
    ell([0, 0.72, 0.18], [0.18, 0.16, 0.14], skin, { k: 0.06 }),
    ell([0, 0.68, 0.26], [0.12, 0.1, 0.08], skinD, { paint: true, k: 0.05 }),
    ell([0, 0.78, 0.26], [0.16, 0.04, 0.08], skinD, { k: 0.03, rot: [-0.3, 0, 0] }),
    ell([0, 0.62, 0.28], [0.12, 0.07, 0.08], "#1a0a08", { sub: true, k: 0.03, pbr: "wet" }),
    // HEX_FID3: taller floppy pointed hat (Wizzrobe card) — tip curls back
    ell([0, 0.92, 0.0], [0.36, 0.055, 0.36], robeD, { k: 0.03, ...CL }),
    cone([0, 0.92, -0.02], [0.05, 1.72, -0.28], 0.24, 0.035, robe, { k: 0.07, ...CL }),
    ell([0.06, 1.55, -0.22], [0.09, 0.14, 0.09], robeL, { k: 0.05, ...CL }),
    ell([0.08, 1.72, -0.30], [0.05, 0.06, 0.05], robe, { k: 0.03, ...CL }),
    // hat band + gold buckle
    ell([0, 0.95, 0.08], [0.26, 0.04, 0.24], accent, { k: 0.02, pbr: "metal" }),
    ell([0, 0.96, 0.28], [0.05, 0.05, 0.03], gold, { k: 0.015, pbr: "metal" }),
  ], 0.014);

  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.05, 10, 8), "#1a1008", 0.02, 3 + s), "skin"), s * 0.07, 0.74, 0.28),
    T(surf(paint(new THREE.SphereGeometry(0.024, 8, 6), eyeGlow, 0.02, 5 + s), "glow"), s * 0.07, 0.74, 0.32),
  ]);
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i / 4) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.028, 0.04, 0.02, 1, 1, 1), "#f4ecd8", 0.04, 20 + i), "tooth"), u * 0.14, 0.64, 0.28));
  }
  const bodyG = merge([body, ...eyes, ...teeth]);

  const armL = sculpt([
    cone([0, 0, 0], [-0.22, -0.28, 0.08], 0.09, 0.08, robe, { k: 0.04, ...CL }),
    cone([-0.22, -0.28, 0.08], [-0.38, -0.18, 0.2], 0.07, 0.06, robeD, { k: 0.03, ...CL }),
    ell([-0.4, -0.16, 0.22], [0.08, 0.07, 0.08], skin, { k: 0.03 }),
    ...[-1, 0, 1].map((i) =>
      cone([-0.4, -0.16, 0.22], [-0.48 + i * 0.04, -0.08, 0.32], 0.02, 0.012, skinD, { k: 0.01 })),
  ], 0.012);

  const rock = "#3a3428", rockL = "#6a6050";
  const ice = "#50d8f0", iceL = "#a8f0ff";
  const armR = sculpt([
    cone([0, 0, 0], [0.2, -0.25, 0.06], 0.09, 0.08, robe, { k: 0.04, ...CL }),
    cone([0.2, -0.25, 0.06], [0.32, -0.35, 0.1], 0.07, 0.065, robeD, { k: 0.03, ...CL }),
    ell([0.34, -0.36, 0.12], [0.075, 0.07, 0.075], skin, { k: 0.03 }),
    cone([0.34, -0.2, 0.1], [0.36, 0.35, 0.05], 0.035, 0.028, "#4a3018", { k: 0.015, pbr: "wood" }),
    box([0.36, 0.32, 0.05], [0.12, 0.04, 0.05], weapon === "ice" ? "#2a4058" : rock, { rad: 0.01, k: 0.015, pbr: "metal" }),
    ...(weapon === "stone"
      ? [
          cone([0.36, 0.35, 0.05], [0.38, 0.85, 0.0], 0.12, 0.02, rock, { k: 0.03, pbr: "stone" }),
          ell([0.37, 0.55, 0.04], [0.1, 0.16, 0.05], rockL, { paint: true, k: 0.04 }),
          ell([0.4, 0.7, -0.02], [0.06, 0.1, 0.04], rock, { k: 0.03, pbr: "stone" }),
        ]
      : weapon === "wood"
      ? [
          // gnarled wooden forked staff (Dark Wizard card)
          cone([0.36, 0.35, 0.05], [0.38, 0.8, 0.0], 0.04, 0.025, "#6a4420", { k: 0.02, pbr: "wood" }),
          ell([0.38, 0.78, 0.0], [0.06, 0.06, 0.06], "#3a2410", { k: 0.02, pbr: "wood" }),
          cone([0.38, 0.78, 0.0], [0.48, 0.95, 0.05], 0.025, 0.01, "#3a2410", { k: 0.015, pbr: "wood" }),
          cone([0.38, 0.78, 0.0], [0.28, 0.95, -0.02], 0.025, 0.01, "#6a4420", { k: 0.015, pbr: "wood" }),
        ]
      : [
          // ice / magic crystal wand
          cone([0.36, 0.35, 0.05], [0.38, 0.78, 0.0], 0.06, 0.02, ice, { k: 0.025, pbr: "glow" }),
          ell([0.38, 0.82, 0.0], [0.1, 0.1, 0.1], iceL, { k: 0.03, pbr: "glow" }),
          ell([0.38, 0.55, 0.04], [0.05, 0.12, 0.04], ice, { paint: true, k: 0.03 }),
        ]),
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

export function stonemageFid(): ModelDef {
  // STONE_FID: Earth Wizzrobe — earth-brown tall hat + pale grin + jagged stone blade
  return wizardFid({
    robe: "#8a6230", robeD: "#5a3a18", robeL: "#b88848",
    skin: "#e8d8c0", skinD: "#c8b090", eyeGlow: "#ffb030",
    belt: "#5a3a18", accent: "#d0a028", weapon: "stone",
  });
}

export function tidemageFid(): ModelDef {
  // TIDE_FID2: Water Wizzrobe — bright blue tall hat + skull grin + ice wand
  return wizardFid({
    robe: "#1e6ab0", robeD: "#0a3868", robeL: "#3a90d0",
    skin: "#d8e8f0", skinD: "#a8c0d0", eyeGlow: "#ff9030",
    belt: "#5a3a22", accent: "#d0a028", weapon: "ice",
  });
}

export function hexrobeFid(): ModelDef {
  // HEX_FID3: Wizzrobe — taller floppy purple hat + pale grin + glowing blue staff orb
  return wizardFid({
    robe: "#5a2a88", robeD: "#2a1048", robeL: "#7a48b0",
    skin: "#e8e0f0", skinD: "#c0b0d0", eyeGlow: "#ffb030",
    belt: "#5a3a22", accent: "#d0a028", weapon: "ice", // reuse ice as blue glow orb staff
  });
}

export function duskmageFid(): ModelDef {
  // DUSK_FID3: Dark Wizard — navy tall hat + yellow sash + gnarled wood staff
  return wizardFid({
    robe: "#1a2048", robeD: "#0c1028", robeL: "#2a3870",
    skin: "#e0d0b8", skinD: "#c0b090", eyeGlow: "#1a1008",
    belt: "#5a3a22", accent: "#d0a028", weapon: "wood", sash: "#e8c028",
  });
}
