/**
 * Run 177 FIDELITY: Glimmerbub / Blastbloom / Fusemouse / Snapfin / Glowgulper.
 */
import * as THREE from "three";
import { merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);

export function glimmerbubFid(): ModelDef {
  // GLIM_FID3: Bubble card — floating full sphere (not grounded dome), asymmetric eyes, jagged mouth
  const bubble = "#70c8e8", bubbleL = "#a8e8f8", dark = "#2a1840", glow = "#e8f8ff";
  const CL = { lump: 0.002, freq: 6, pbr: "wet" as const };

  const body = sculpt([
    ell([0, 0, 0], [0.40, 0.40, 0.40], bubble, { k: 0.1, ...CL }),
    ell([0, 0.06, 0.04], [0.34, 0.32, 0.34], bubbleL, { paint: true, k: 0.09 }),
    // specular highlight
    ell([-0.14, 0.16, 0.30], [0.10, 0.08, 0.06], glow, { k: 0.03, pbr: "glow" }),
    // cheek blush
    ...both([ell([0.16, -0.08, 0.34], [0.08, 0.055, 0.04], "#d080a0", { k: 0.02 })]),
    // jagged frown mouth — larger + forward (card scribble mouth)
    ell([0, -0.20, 0.38], [0.18, 0.06, 0.07], dark, { k: 0.025 }),
    ell([0, -0.20, 0.42], [0.14, 0.035, 0.045], "#140820", { sub: true, k: 0.02 }),
    ...[-2, -1, 0, 1, 2].map((i) =>
      ell([i * 0.035, -0.16, 0.42], [0.02, 0.025, 0.015], dark, { k: 0.01 })),
  ], 0.012);

  // GLIM_FID2b: asymmetric eyes pushed forward (card: one lit, one dark)
  const eyes = [
    T(surf(paint(new THREE.SphereGeometry(0.10, 12, 10), glow, 0.02, 2), "glow"), -0.13, 0.04, 0.36),
    T(surf(paint(new THREE.SphereGeometry(0.045, 8, 6), "#c0a0ff", 0.02, 3), "glow"), -0.13, 0.04, 0.44),
    T(surf(paint(new THREE.SphereGeometry(0.095, 12, 10), dark, 0.02, 4), "skin"), 0.13, 0.04, 0.36),
    T(surf(paint(new THREE.SphereGeometry(0.04, 8, 6), "#1a1028", 0.02, 5), "skin"), 0.13, 0.04, 0.42),
  ];
  // thin glow rim (not a covering shell)
  const rim = sculpt([
    ell([0, 0, 0], [0.46, 0.46, 0.46], "#80e0ff", { k: 0.08, pbr: "glow" }),
  ], 0.02);

  const bodyG = merge([rim, body, ...eyes]);
  // tiny fin nubs (pose expects wings)
  const wing = (s: number) => sculpt([
    ell([0, 0, 0], [0.10, 0.06, 0.14], bubbleL, { k: 0.04, ...CL }),
  ], 0.01);

  // tiny invisible wing stubs for pose (no side nubs that read as grounded hemispheres)
  const stub = (s: number) => sculpt([
    ell([0, 0, 0], [0.01, 0.01, 0.01], bubble, { k: 0.005 }),
  ], 0.005);

  return {
    height: 1.15,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.95, 0] }, // GLIM_FID3: float clear of ground
      { name: "wingL", geo: stub(-1), at: [-0.40, 0.0, -0.05], parent: "body" },
      { name: "wingR", geo: stub(1), at: [0.40, 0.0, -0.05], parent: "body" },
    ],
  };
}

export function blastbloomFid(): ModelDef {
  // BLAST_FID3: squat Bomb Flower — short stem, pointed leaves, bud nestled in cup
  const leaf = "#2e6a1e", leafDk = "#1a4010", stem = "#3a5a20";
  const red = "#c02828", cream = "#f0d8c0", eyeC = "#ffe040", dark = "#5a1010";
  const CL = { lump: 0.003, freq: 8, pbr: "cloth" as const };

  const base = sculpt([
    // pointed jagged leaves (card) — not sausage lobes
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      // BLAST_FID3: flatter card-like leaf skirt (not tall cones)
      return cone(
        [Math.sin(a) * 0.06, 0.05, Math.cos(a) * 0.06],
        [Math.sin(a) * 0.42, 0.01, Math.cos(a) * 0.42],
        0.12, 0.015, i % 2 ? leaf : leafDk,
        { k: 0.04, ...CL },
      );
    }),
    ell([0, 0.05, 0], [0.16, 0.05, 0.16], leafDk, { k: 0.035, ...CL }),
  ], 0.011);

  const stalk = sculpt([
    // SHORT stem so bud sits low (card squat read)
    cone([0, 0, 0], [0, 0.22, 0], 0.08, 0.09, stem, { k: 0.025, ...CL }),
    ell([0, 0.12, 0], [0.10, 0.05, 0.10], leaf, { paint: true, k: 0.02 }),
    ell([0, 0.22, 0], [0.14, 0.08, 0.14], leafDk, { k: 0.03, ...CL }), // cup under bud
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
    height: 0.72,
    parts: [
      { name: "base", geo: base, at: [0, 0, 0] },
      { name: "stem", geo: stalk, at: [0, 0.10, 0], parent: "base" },
      { name: "body", geo: fruitG, at: [0, 0.16, 0], parent: "stem" }, // BLAST_FID3: nest low in stem cup
      { name: "jawU", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "jawL", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

export function fusemouseFid(): ModelDef {
  // FUSE_FID4: Bombchu card — navy avian biped (2 thin orange bird legs); BL/BR invisible stubs keep pose API
  const blue = "#1e3a8a", blueL = "#2a4aa0", blueD = "#121e48";
  const beak = "#e8b028", legC = "#e07028", bomb = "#1a1a1a", fuse = "#e89838", eyeC = "#ffe040", dark = "#0a1020";
  const CL = { lump: 0.003, freq: 10, pbr: "cloth" as const };

  const torso = sculpt([
    ell([0, 0.12, 0.0], [0.28, 0.26, 0.32], blue, { k: 0.09, ...CL }),
    ell([0, 0.02, 0.04], [0.22, 0.16, 0.26], blueL, { paint: true, k: 0.07 }),
    // folded wing ovals (card)
    ...both([ell([0.26, 0.12, 0.0], [0.10, 0.14, 0.16], blueD, { k: 0.04, rot: [0.2, 0, 0.5] })]),
    // black bomb on back + lit fuse spark
    ell([0, 0.32, -0.18], [0.16, 0.16, 0.16], bomb, { k: 0.045, pbr: "metal" }),
    ell([0, 0.28, -0.18], [0.17, 0.04, 0.17], "#3a3a3a", { paint: true, k: 0.02 }),
    cone([0, 0.44, -0.18], [0.02, 0.62, -0.14], 0.028, 0.016, fuse, { k: 0.012 }),
    ell([0.03, 0.64, -0.12], [0.05, 0.055, 0.05], "#ffe060", { k: 0.015, pbr: "glow" }),
    // small tail tuft
    cone([0, 0.08, -0.30], [0, 0.04, -0.42], 0.06, 0.02, blueD, { k: 0.02 }),
  ], 0.011);

  const head = sculpt([
    ell([0, 0.0, 0.0], [0.20, 0.18, 0.20], blue, { k: 0.07, ...CL }),
    // sharper forward beak (card — not thick down-pyramid)
    cone([0, -0.02, 0.16], [0, -0.04, 0.38], 0.06, 0.018, beak, { k: 0.02, pbr: "shell" }),
    ell([0, -0.02, 0.22], [0.05, 0.035, 0.06], "#d09820", { paint: true, k: 0.015 }),
  ], 0.01);
  // forward-looking alert eyes (pupils centered, not sad-down)
  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.065, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.10, 0.05, 0.14),
    T(surf(paint(new THREE.SphereGeometry(0.028, 8, 6), dark, 0.02, 4 + s), "skin"), s * 0.10, 0.05, 0.195),
  ]);
  const headG = merge([head, ...eyes]);

  // thin bird legs (card: 2 skinny orange sticks)
  const birdLeg = () => sculpt([
    cone([0, 0, 0], [0, -0.22, 0.02], 0.028, 0.02, legC, { k: 0.015 }),
    cone([0, -0.22, 0.02], [0, -0.38, 0.06], 0.02, 0.016, legC, { k: 0.012 }),
    ell([0, -0.40, 0.10], [0.055, 0.025, 0.08], legC, { k: 0.012 }),
    ...[-1, 0, 1].map((i) =>
      ell([i * 0.028, -0.41, 0.16], [0.015, 0.018, 0.035], "#c05818", { k: 0.008 })),
  ], 0.008);

  // invisible pose stubs so BL/BR anim still exists without showing 4 pillars
  const stub = () => sculpt([
    ell([0, 0, 0], [0.01, 0.01, 0.01], blue, { k: 0.005 }),
  ], 0.005);

  return {
    height: 0.85,
    parts: [
      { name: "body", geo: torso, at: [0, 0.48, 0] },
      { name: "head", geo: headG, at: [0, 0.28, 0.22], parent: "body" },
      { name: "legFL", geo: birdLeg(), at: [-0.08, -0.02, 0.06], parent: "body" },
      { name: "legFR", geo: birdLeg(), at: [0.08, -0.02, 0.06], parent: "body" },
      { name: "legBL", geo: stub(), at: [-0.06, 0.04, -0.10], parent: "body" },
      { name: "legBR", geo: stub(), at: [0.06, 0.04, -0.10], parent: "body" },
    ],
  };
}


export function snapfinFid(): ModelDef {
  // SNAPF_FID6: Fish-card tall raptor silhouette (not chibi). Height baked into mesh (flyer pose zeros body.y).
  const hide = "#2a8a28", hideD = "#1a5a18", belly = "#e8d8a8", bellyD = "#d0c090";
  const wrap = "#d0b878", wrapD = "#b09858", claw = "#e87828", eyeC = "#ffe020", dark = "#0a2010";
  const tongue = "#e87890";
  const CL = { lump: 0.004, freq: 8, pbr: "skin" as const };
  // card proportions: compact upright raptor, legs ~40% — NOT stilts; hips baked so feet hit ground
  const HIP = 0.78;

  const torso = sculpt([
    // thick egg torso (card muscular, not skinny tube)
    ell([0, HIP + 0.28, 0.04], [0.24, 0.30, 0.24], hide, { k: 0.085, ...CL }),
    ell([0, HIP + 0.12, 0.10], [0.20, 0.22, 0.20], belly, { paint: true, k: 0.075 }),
    ell([0, HIP - 0.02, 0.05], [0.15, 0.10, 0.14], bellyD, { paint: true, k: 0.045 }),
    // dorsal sail
    cone([0, HIP + 0.42, -0.08], [0, HIP + 0.72, -0.18], 0.10, 0.022, hideD, { k: 0.024 }),
    ell([0, HIP + 0.62, -0.14], [0.035, 0.12, 0.09], hideD, { k: 0.024 }),
    // LARGE round card head (big relative to body)
    ell([0, HIP + 0.48, 0.24], [0.24, 0.20, 0.22], hide, { k: 0.07, ...CL }),
    ell([0, HIP + 0.44, 0.44], [0.18, 0.16, 0.17], hide, { k: 0.06, ...CL }),
    ell([0, HIP + 0.42, 0.60], [0.14, 0.12, 0.13], hideD, { k: 0.04, ...CL }),
    ell([0, HIP + 0.60, 0.30], [0.20, 0.065, 0.13], hideD, { k: 0.028, rot: [-0.4, 0, 0] }),
    ...both([ell([0.15, HIP + 0.62, 0.26], [0.06, 0.06, 0.06], hideD, { k: 0.02 })]),
    // cream underjaw + open maw + pink tongue
    ell([0, HIP + 0.34, 0.40], [0.17, 0.12, 0.20], belly, { paint: true, k: 0.045 }),
    ell([0, HIP + 0.32, 0.56], [0.14, 0.09, 0.13], bellyD, { paint: true, k: 0.035 }),
    ell([0, HIP + 0.40, 0.54], [0.13, 0.055, 0.13], "#1a1008", { sub: true, k: 0.024, pbr: "wet" }),
    ell([0, HIP + 0.38, 0.62], [0.075, 0.04, 0.065], tongue, { k: 0.018, pbr: "wet" }),
    // tiny clawed arms
    ...[-1, 1].map((s) =>
      cone([s * 0.20, HIP + 0.24, 0.14], [s * 0.32, HIP + 0.10, 0.28], 0.055, 0.025, hide, { k: 0.016, ...CL })),
    ...[-1, 1].map((s) =>
      ell([s * 0.32, HIP + 0.08, 0.30], [0.045, 0.035, 0.055], claw, { k: 0.012 })),
    // tail
    cone([0, HIP + 0.06, -0.18], [0, HIP + 0.0, -0.52], 0.13, 0.06, hideD, { k: 0.026 }),
    cone([0, HIP + 0.0, -0.52], [0, HIP - 0.02, -0.76], 0.06, 0.025, hideD, { k: 0.016 }),
    ell([0, HIP + 0.12, -0.74], [0.03, 0.13, 0.08], hideD, { k: 0.016 }),
    ell([0, HIP - 0.10, -0.74], [0.03, 0.11, 0.08], hideD, { k: 0.016 }),
  ], 0.01);

  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.11, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.15, HIP + 0.52, 0.46),
    T(surf(paint(new THREE.BoxGeometry(0.07, 0.024, 0.018, 1, 1, 1), dark, 0.04, 4 + s), "skin"), s * 0.15, HIP + 0.52, 0.56),
  ]);
  const teeth: G[] = [];
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) - 0.5;
    const up = surf(paint(new THREE.ConeGeometry(0.016, 0.055, 5), "#f8f0e0", 0.04, 10 + i), "tooth");
    up.rotateX(Math.PI);
    teeth.push(T(up, u * 0.16, HIP + 0.44, 0.62 + Math.abs(u) * 0.02));
    const lo = surf(paint(new THREE.ConeGeometry(0.015, 0.045, 5), "#f0e8d0", 0.04, 20 + i), "tooth");
    teeth.push(T(lo, u * 0.15, HIP + 0.34, 0.60 + Math.abs(u) * 0.02));
  }

  const stub = () => sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], hide, { k: 0.005 })], 0.02);

  // thick crouched digitigrade (card: muscular thighs, cream lower legs, orange claws)
  const legG = (s: number) => sculpt([
    ell([0, 0, 0], [0.13, 0.13, 0.13], hide, { k: 0.028, ...CL }),
    // thick thigh → knee slightly back
    cone([0, 0, 0], [s * 0.16, -0.32, -0.10], 0.14, 0.12, hide, { k: 0.028, ...CL }),
    ell([s * 0.16, -0.32, -0.08], [0.12, 0.11, 0.12], hideD, { paint: true, k: 0.024 }),
    // cream inner thigh
    ell([s * 0.06, -0.18, 0.04], [0.09, 0.14, 0.09], belly, { paint: true, k: 0.03 }),
    // shin forward under body
    cone([s * 0.16, -0.32, -0.08], [s * 0.10, -0.68, 0.10], 0.11, 0.09, hideD, { k: 0.022, ...CL }),
    // cream shin wraps
    ell([s * 0.12, -0.52, 0.02], [0.10, 0.14, 0.10], wrap, { paint: true, k: 0.024 }),
    ell([s * 0.11, -0.66, 0.08], [0.095, 0.08, 0.095], wrapD, { paint: true, k: 0.02 }),
    // ankle + cream foot + orange claws (continuous)
    ell([s * 0.10, -0.72, 0.12], [0.09, 0.065, 0.09], "#0a2a0a", { k: 0.016 }),
    ell([s * 0.10, -0.76, 0.28], [0.13, 0.055, 0.18], belly, { k: 0.018 }),
    ell([s * 0.10, -0.78, 0.44], [0.048, 0.026, 0.065], claw, { k: 0.01 }),
    ell([s * 0.04, -0.78, 0.40], [0.038, 0.024, 0.055], claw, { k: 0.009 }),
    ell([s * 0.16, -0.78, 0.40], [0.038, 0.024, 0.055], claw, { k: 0.009 }),
  ], 0.008);

  return {
    height: 1.75,
    parts: [
      { name: "body", geo: merge([torso, ...eyes, ...teeth]), at: [0, 0.0, 0] },
      { name: "legL", geo: legG(-1), at: [-0.15, HIP, 0.04], parent: "body" },
      { name: "legR", geo: legG(1), at: [0.15, HIP, 0.04], parent: "body" },
      { name: "wingL", geo: stub(), at: [0, HIP + 0.24, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, HIP + 0.24, 0], parent: "body" },
    ],
  };
}

export function glowgulperFid(): ModelDef {
  // GLOW_FID4: bigger orange jagged teeth + brighter side glow ribs (Lantern Fish card)
  const bodyC = "#2a4a8a", bodyD = "#122048", belly = "#3a6a8a";
  const muzzle = "#e08030", eyeC = "#ffe040", dark = "#0a1020", fin = "#5a3070", glow = "#ffe060";
  const CL = { lump: 0.004, freq: 7, pbr: "skin" as const };

  const body = sculpt([
    // taller/deeper fish body (card — not ground slug)
    ell([0, 0.12, -0.05], [0.28, 0.36, 0.48], bodyC, { k: 0.09, ...CL }),
    ell([0, -0.08, -0.05], [0.22, 0.20, 0.42], belly, { paint: true, k: 0.08 }),
    // orange muzzle / lower jaw mass
    ell([0, 0.06, 0.40], [0.22, 0.20, 0.24], muzzle, { k: 0.07, ...CL }),
    ell([0, -0.08, 0.46], [0.20, 0.14, 0.20], "#c06020", { paint: true, k: 0.05 }),
    ell([0, -0.14, 0.52], [0.16, 0.08, 0.14], "#a05018", { paint: true, k: 0.04 }),
    // dorsal fin (purple)
    cone([0, 0.42, 0.0], [0, 0.72, -0.10], 0.12, 0.025, fin, { k: 0.03 }),
    ell([0, 0.58, -0.04], [0.04, 0.14, 0.10], fin, { k: 0.025 }),
    // side fins
    ...both([ell([0.28, 0.0, 0.05], [0.14, 0.04, 0.18], fin, { k: 0.03, rot: [0, 0, 0.4] })]),
    // belly fins
    ...both([ell([0.10, -0.22, 0.10], [0.06, 0.10, 0.10], fin, { k: 0.025 })]),
    // tail
    cone([0, 0.08, -0.48], [0, 0.08, -0.78], 0.14, 0.03, bodyD, { k: 0.03 }),
    ell([0, 0.22, -0.74], [0.04, 0.16, 0.10], fin, { k: 0.03 }),
    ell([0, -0.06, -0.74], [0.04, 0.14, 0.10], fin, { k: 0.03 }),
    // angler lure
    cone([0, 0.28, 0.30], [0.04, 0.62, 0.52], 0.025, 0.02, dark, { k: 0.012 }),
    ell([0.05, 0.66, 0.56], [0.09, 0.09, 0.09], glow, { k: 0.025, pbr: "glow" }),
    // GLOW_FID4: brighter longer side glow ribs (card orange skeletal lines)
    ...[-0.10, 0.05, 0.20, 0.32].flatMap((z) => [
      ell([0.22, 0.10, z], [0.04, 0.08, 0.04], "#ff9040", { k: 0.014, pbr: "glow" }),
      ell([-0.22, 0.10, z], [0.04, 0.08, 0.04], "#ff9040", { k: 0.014, pbr: "glow" }),
    ]),
  ], 0.011);

  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.09, 10, 8), eyeC, 0.02, 2 + s), "glow"), s * 0.14, 0.16, 0.48));
  // GLOW_FID4: larger orange jagged teeth (card)
  const teeth: G[] = [];
  for (let i = 0; i < 9; i++) {
    const u = (i / 8) - 0.5;
    const h = 0.10 + (i % 2) * 0.05;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.032, h, 0.028, 1, 1, 1), "#ffc050", 0.04, 10 + i), "tooth"), u * 0.22, -0.04, 0.60));
  }
  const stub = () => sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], bodyC, { k: 0.005 })], 0.02);

  return {
    height: 1.15,
    parts: [
      { name: "body", geo: merge([body, ...eyes, ...teeth]), at: [0, 0.48, 0] },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}


export function sentinelnightFid(): ModelDef {
  // SENT_FID4: Armos Knight — larger round glow eyes + pointed bronze pauldrons (card)
  const plate = "#8a7a58", plateL = "#b8a878", plateD = "#4a4030", dark = "#2a2418";
  const glow = "#ffe040", trim = "#d0b048";
  const CL = { lump: 0.004, freq: 7, pbr: "metal" as const };

  const body = sculpt([
    // V-silhouette wide shoulders (Armos Knight card — not pear)
    cone([0, 1.15, 0], [0, 0.30, 0.02], 0.48, 0.34, plateD, { ...CL }),
    ell([0, 1.12, 0], [0.54, 0.28, 0.40], plate, { k: 0.08, ...CL }),
    ell([0, 0.70, 0.02], [0.42, 0.26, 0.36], plateD, { paint: true, k: 0.09 }),
    ell([0, 0.38, 0.02], [0.34, 0.16, 0.30], plate, { k: 0.05, ...CL }),
    // breastplate slabs
    box([0, 1.0, 0.34], [0.28, 0.26, 0.08], plateL, { rad: 0.025, k: 0.03, pbr: "leather" }),
    box([-0.14, 0.82, 0.32], [0.14, 0.16, 0.06], plate, { rad: 0.02, k: 0.025, pbr: "leather" }),
    box([0.14, 0.82, 0.32], [0.14, 0.16, 0.06], plate, { rad: 0.02, k: 0.025, pbr: "leather" }),
    // small chest glow gem
    ell([0, 0.88, 0.40], [0.06, 0.07, 0.04], "#50f0ff", { k: 0.02, pbr: "glow" }),
    // skirt plates
    ell([0, 0.22, 0.02], [0.40, 0.12, 0.32], plate, { k: 0.05, ...CL }),
    // pointed flared pauldrons (card spikes, not cream blobs)
    ...both([ell([0.52, 1.20, 0], [0.26, 0.18, 0.26], plateL, { k: 0.05, pbr: "metal" })]),
    ...both([cone([0.58, 1.22, 0.02], [0.82, 1.38, 0.08], 0.12, 0.03, plateL, { k: 0.03, pbr: "metal" })]),
    ...both([ell([0.58, 1.26, 0.06], [0.12, 0.09, 0.12], trim, { k: 0.03, pbr: "metal" })]),
    // arms + 3-finger fists
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.48, 1.05, 0.05], [s * 0.55, 0.55, 0.10], 0.14, 0.16, plate, { k: 0.04, ...CL }),
      ell([s * 0.52, 0.80, 0.08], [0.14, 0.06, 0.14], trim, { paint: true, k: 0.025 }),
      ell([s * 0.56, 0.42, 0.12], [0.16, 0.14, 0.16], plateD, { k: 0.04, pbr: "metal" }),
      ...[-1, 0, 1].map((i) =>
        ell([s * 0.56 + i * 0.05, 0.28, 0.16], [0.04, 0.06, 0.045], plateD, { k: 0.012, pbr: "metal" })),
    ]),
    // short sturdy legs
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.20, 0.15, 0.02], [s * 0.24, -0.35, 0.06], 0.16, 0.14, plate, { k: 0.04, ...CL }),
      ell([s * 0.24, -0.42, 0.16], [0.18, 0.12, 0.26], plateD, { k: 0.04, pbr: "metal" }),
      ell([s * 0.24, -0.32, 0.08], [0.14, 0.05, 0.14], trim, { paint: true, k: 0.02 }),
    ]),
    // head / helm
    ell([0, 1.45, 0.04], [0.26, 0.26, 0.26], plate, { k: 0.08, ...CL }),
    ell([0, 1.58, -0.02], [0.20, 0.14, 0.20], plateD, { k: 0.06, ...CL }),
    // pointed crest
    cone([0, 1.65, -0.04], [0, 1.95, -0.12], 0.12, 0.03, dark, { k: 0.03, ...CL }),
    // visor cavity
    ell([0, 1.46, 0.26], [0.22, 0.08, 0.06], dark, { k: 0.025 }),
  ], 0.013);

  // SENT_FID4: large round yellow glow eyes in visor (card)
  const eyes = [-1, 1].map((s) =>
    T(surf(paint(new THREE.SphereGeometry(0.11, 12, 10), glow, 0.02, 2 + s), "glow"), s * 0.11, 1.46, 0.28));

  return {
    height: 2.5,
    parts: [{ name: "body", geo: merge([body, ...eyes]), at: [0, 0.55, 0] }],
  };
}


export function bombletFid(): ModelDef {
  // BOMB_FID4: Mini Bomb — pupils in eyes + thin orange bird legs + flame fuse/tail
  const shell = "#5a2880", shellL = "#7a40a0", dark = "#1a0c28", gold = "#c8a040";
  const eyeC = "#ff8020", foot = "#c86820", flame = "#ff7020", flameHi = "#ffe060";
  const CL = { lump: 0.003, freq: 8, pbr: "wet" as const };

  const body = sculpt([
    ell([0, 0.05, 0], [0.32, 0.30, 0.32], shell, { k: 0.09, ...CL }),
    ell([-0.08, 0.14, 0.12], [0.14, 0.12, 0.12], shellL, { paint: true, k: 0.06 }),
    // gold fuse cap
    ell([0, 0.32, 0], [0.12, 0.06, 0.12], gold, { k: 0.03, pbr: "metal" }),
    // fuse wick + flame tip (card spark, not soft green orb)
    cone([0.02, 0.36, 0], [0.06, 0.50, 0.03], 0.02, 0.015, "#2a2010", { k: 0.01, pbr: "leather" }),
    cone([0.06, 0.50, 0.03], [0.08, 0.62, 0.06], 0.05, 0.01, flame, { k: 0.015, pbr: "glow" }),
    ell([0.08, 0.58, 0.05], [0.04, 0.05, 0.04], flameHi, { k: 0.012, pbr: "glow" }),
    // mouth cavity
    ell([0, -0.06, 0.28], [0.16, 0.07, 0.08], dark, { k: 0.03 }),
    ell([0, -0.06, 0.30], [0.13, 0.05, 0.05], "#0a0410", { sub: true, k: 0.025 }),
    // longer flame tail (card)
    ell([0, -0.02, -0.34], [0.09, 0.08, 0.14], flame, { k: 0.04, pbr: "glow" }),
    cone([0, 0.0, -0.42], [0, 0.06, -0.62], 0.07, 0.015, flameHi, { k: 0.025, pbr: "glow" }),
    ell([0, 0.08, -0.58], [0.04, 0.06, 0.05], "#fff0a0", { k: 0.015, pbr: "glow" }),
    // BOMB_FID4: thin orange bird legs (card)
    ...[-1, 1].flatMap((s) => [
      cone([s * 0.1, -0.22, 0.06], [s * 0.12, -0.34, 0.1], 0.025, 0.018, foot, { k: 0.015, pbr: "leather" }),
      ell([s * 0.12, -0.36, 0.14], [0.04, 0.02, 0.06], foot, { k: 0.015, pbr: "leather" }),
    ]),
  ], 0.011);

  // BOMB_FID4: orange glow eyes + dark pupils (card)
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.055, 0.055, 0.04], eyeC, { k: 0.02, pbr: "glow" })], 0.01), eyeC, 0.02, 2 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.03], [0.02, 0.025, 0.015], "#100810", { k: 0.01 })], 0.008), "#100810", 0.01, 4 + s), "wet");
    return [T(orb, s * 0.11, 0.08, 0.28), T(pupil, s * 0.11, 0.08, 0.28)];
  });
  const teeth: G[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i / 4) - 0.5;
    teeth.push(T(surf(paint(new THREE.BoxGeometry(0.028, 0.035, 0.02, 1, 1, 1), "#f0c860", 0.04, 10 + i), "tooth"), u * 0.16, -0.03, 0.30));
  }
  const stub = () => sculpt([ell([0, 0, 0], [0.02, 0.02, 0.02], shell, { k: 0.005 })], 0.02);

  return {
    height: 0.72,
    parts: [
      { name: "body", geo: merge([body, ...eyes, ...teeth]), at: [0, 0.35, 0] },
      { name: "legL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "legR", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "head", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "armL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "armR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}
