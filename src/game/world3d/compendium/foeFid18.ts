/**
 * Run 177 FIDELITY: Glimmerbub (Bubble) + Blastbloom (Bomb Flower) + Fusemouse.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function glimmerbubFid(): ModelDef {
  // GLIM_FID2: Bubble card — translucent cyan sphere, asymmetric eyes (one lit), jagged mouth, soft glow aura
  const bubble = "#70c8e8", bubbleL = "#a8e8f8", dark = "#2a1840", glow = "#e8f8ff";
  const CL = { lump: 0.002, freq: 6, pbr: "wet" as const };

  const body = sculpt([
    ell([0, 0, 0], [0.42, 0.42, 0.42], bubble, { k: 0.1, ...CL }),
    ell([0, 0.08, 0.05], [0.36, 0.34, 0.36], bubbleL, { paint: true, k: 0.09 }),
    // specular highlight blob
    ell([-0.12, 0.18, 0.28], [0.10, 0.08, 0.06], glow, { k: 0.03, pbr: "glow" }),
    // cheek blush
    ...both([ell([0.16, -0.06, 0.32], [0.07, 0.05, 0.04], "#d080a0", { k: 0.02 })]),
    // jagged frown mouth
    ell([0, -0.16, 0.36], [0.14, 0.04, 0.05], dark, { sub: true, k: 0.02 }),
  ], 0.012);

  // asymmetric eyes — left lit white, right dark (card)
  const eyes = [
    T(surf(paint(new THREE.SphereGeometry(0.09, 12, 10), glow, 0.02, 2), "glow"), -0.12, 0.02, 0.34),
    T(surf(paint(new THREE.SphereGeometry(0.04, 8, 6), "#a080e0", 0.02, 3), "glow"), -0.12, 0.02, 0.40),
    T(surf(paint(new THREE.SphereGeometry(0.085, 12, 10), dark, 0.02, 4), "skin"), 0.12, 0.02, 0.34),
  ];
  // soft outer aura (slightly larger translucent shell)
  const aura = surf(paint(new THREE.SphereGeometry(0.50, 16, 12), "#80e0ff", 0.08, 5), "glow");
  aura.translate(0, 0, 0);

  const bodyG = merge([aura, body, ...eyes]);
  // tiny fin nubs (pose expects wings)
  const wing = (s: number) => sculpt([
    ell([0, 0, 0], [0.10, 0.06, 0.14], bubbleL, { k: 0.04, ...CL }),
  ], 0.01);

  return {
    height: 1.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.5, 0] },
      { name: "wingL", geo: wing(-1), at: [-0.40, 0.0, -0.05], parent: "body" },
      { name: "wingR", geo: wing(1), at: [0.40, 0.0, -0.05], parent: "body" },
    ],
  };
}

export function blastbloomFid(): ModelDef {
  // BLAST_FID2: Bomb Flower — connected leafy base + stem + red/cream striped bud, yellow eyes in petal slit
  const leaf = "#2e6a1e", leafDk = "#1a4010", stem = "#3a5a20";
  const red = "#c02828", cream = "#f0d8c0", eyeC = "#ffe040", dark = "#5a1010";
  const CL = { lump: 0.003, freq: 8, pbr: "cloth" as const };

  const base = sculpt([
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return ell([Math.sin(a) * 0.28, 0.04, Math.cos(a) * 0.28], [0.18, 0.05, 0.22], i % 2 ? leaf : leafDk, {
        k: 0.04, ...CL, rot: [0.4, a, 0],
      });
    }),
    ell([0, 0.08, 0], [0.16, 0.08, 0.16], leafDk, { k: 0.04, ...CL }),
  ], 0.012);

  const stalk = sculpt([
    cone([0, 0, 0], [0, 0.32, 0], 0.08, 0.07, stem, { k: 0.03, ...CL }),
    ell([0, 0.16, 0], [0.09, 0.05, 0.09], leaf, { paint: true, k: 0.025 }),
  ], 0.01);

  const bud = sculpt([
    ell([0, 0.05, 0], [0.34, 0.34, 0.34], cream, { k: 0.09, ...CL }),
    // vertical red/cream stripes around bud
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (i / 8) * Math.PI * 2;
      return ell([Math.sin(a) * 0.30, 0.05, Math.cos(a) * 0.30], [0.07, 0.30, 0.10], i % 2 ? red : cream, {
        k: 0.04, ...CL,
      });
    }),
    // horizontal eye slit (card: open petal mouth)
    ell([0, 0.06, 0.30], [0.26, 0.08, 0.10], dark, { k: 0.03 }),
    ell([0, 0.06, 0.32], [0.22, 0.05, 0.06], "#2a0808", { sub: true, k: 0.025 }),
  ], 0.011);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.075, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.10, 0.06, 0.34));
  const pupil = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.03, 8, 6), "#1a0808", 0.02, 4 + s), "skin"), s * 0.10, 0.06, 0.40));
  const fruitG = merge([bud, ...eyes, ...pupil]);

  // stub jaws for pose compatibility
  const stub = () => sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], cream, { k: 0.005 })], 0.02);

  return {
    height: 1.05,
    parts: [
      { name: "base", geo: base, at: [0, 0, 0] },
      { name: "stem", geo: stalk, at: [0, 0.10, 0], parent: "base" },
      { name: "body", geo: fruitG, at: [0, 0.48, 0], parent: "stem" },
      { name: "jawU", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "jawL", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

export function fusemouseFid(): ModelDef {
  // FUSE_FID2: brown mouse + black bomb on back + lit fuse, orange eyes, white fangs
  const fur = "#8a6a48", furL = "#a88860", dark = "#3a2a20";
  const bomb = "#2a2a2a", fuse = "#e89838", eyeC = "#ff5030", tooth = "#f0e8d0";
  const CL = { lump: 0.004, freq: 9, pbr: "cloth" as const };

  const body = sculpt([
    ell([0, 0.05, -0.02], [0.32, 0.24, 0.40], fur, { k: 0.09, ...CL }),
    ell([0, 0.12, -0.02], [0.28, 0.16, 0.36], furL, { paint: true, k: 0.08 }),
    // head
    ell([0, 0.10, 0.38], [0.22, 0.18, 0.22], fur, { k: 0.07, ...CL }),
    ell([0, 0.06, 0.48], [0.14, 0.12, 0.12], furL, { paint: true, k: 0.05 }),
    // ears
    ...both([ell([0.14, 0.22, 0.32], [0.07, 0.10, 0.05], fur, { k: 0.03, ...CL })]),
    ...both([ell([0.14, 0.22, 0.34], [0.04, 0.06, 0.03], "#c09070", { k: 0.02 })]),
    // bomb on back
    ell([0, 0.28, -0.15], [0.14, 0.14, 0.14], bomb, { k: 0.04, pbr: "metal" }),
    cone([0, 0.38, -0.15], [0.04, 0.55, -0.12], 0.025, 0.015, fuse, { k: 0.012 }),
    ell([0.05, 0.56, -0.10], [0.04, 0.05, 0.04], "#ffe060", { k: 0.015, pbr: "glow" }),
    // legs
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.16, -0.05, 0.18], [s * 0.18, -0.28, 0.20], 0.06, 0.05, dark, { k: 0.025, pbr: "leather" }),
      cone([s * 0.16, -0.02, -0.22], [s * 0.18, -0.26, -0.24], 0.06, 0.05, dark, { k: 0.025, pbr: "leather" }),
    ]),
  ], 0.011);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.045, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.09, 0.12, 0.52));
  const fangs = [-1, 1].map((s) =>
    T(surf(paint(new THREE.ConeGeometry(0.03, 0.08, 5), tooth, 0.04, 4 + s), "tooth"), s * 0.05, 0.0, 0.55));

  const stub = () => sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], fur, { k: 0.005 })], 0.02);

  return {
    height: 0.75,
    parts: [
      { name: "body", geo: merge([body, ...eyes, ...fangs]), at: [0, 0.35, 0] },
      { name: "legFL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legFR", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legBL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legBR", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "head", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}
