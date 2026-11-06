/**
 * Run 177 LIZARD v2 (Payton): Reedscale Archer rebuilt from its compendium card — a lean, scary lizard-man:
 * long toothy snout with an open jaw, yellow slit eyes under heavy brows, spined crest down the back of the skull
 * (no hat), a lean hunched scaly torso in a brown leather vest + belt, a long tail sweeping to the ground,
 * clawed hands and digitigrade clawed feet. Sculpted SDF parts; same part names / pivots as the batch model
 * (body / head / armL / armR / legL / legR) so its pose and brain are unchanged. Forward +Z, up +Y.
 */
import * as THREE from "three";
import { eye, horn, limb, merge, paint, surf, lathe } from "./foeGeo";
import { sculpt, ell, cone, box, type Prim } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

const SC = "#3f8a34", SCD = "#24561f", SCL = "#7ab048", BELLY = "#d8e8a8", VEST = "#6a4424", VESTD = "#3e2614", MOUTH = "#3a0c0a", TOOTH = "#efe6c8", CLAW = "#1a1410";

function teeth(n: number, span: number, len: number, dir: number, seed: number): G[] {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const h = Math.abs(Math.sin(i * 12.99 + seed * 78.2) * 43758.5) % 1;
    const t = surf(paint(horn(0.012 + h * 0.006, len * (0.7 + h * 0.6), 0, 4), TOOTH, 0.06, seed + i), "tooth");
    if (dir < 0) R(t, Math.PI, 0, 0);
    out.push(T(t, 0, 0, (i / (n - 1)) * span));
  }
  return out;
}

export function reedscaleFid(): ModelDef {
  // ---- head (pivot at the neck top): long flat-topped snout reaching forward, jaw hanging open
  const head = sculpt([
    ell([0, 0.06, -0.02], [0.15, 0.13, 0.17], SC, { lump: 0.004, freq: 22, groove: 0.3 }),
    cone([0, 0.06, 0.04], [0, 0.0, 0.52], 0.12, 0.055, SC, { k: 0.06, lump: 0.003, freq: 26, groove: 0.3 }), // REED_FID3: longer flatter croc snout
    ...both([ell([0.08, 0.13, 0.08], [0.06, 0.04, 0.07], SCD, { k: 0.04 })]), // brow ridges
    ...both([ell([0.035, 0.07, 0.42], [0.016, 0.012, 0.014], "#100806", { sub: true, k: 0.01 })]), // nostrils
    cone([0, -0.07, 0.02], [0, -0.13, 0.44], 0.09, 0.05, SC, { k: 0.05 }), // lower jaw (open)
    ell([0, -0.04, 0.2], [0.075, 0.05, 0.2], MOUTH, { sub: true, k: 0.02, pbr: "wet" }), // the gape
    ell([0, -0.06, 0.18], [0.06, 0.02, 0.16], "#a03a30", { k: 0.02, pbr: "wet" }), // tongue
    ell([0, -0.13, 0.18], [0.07, 0.03, 0.18], BELLY, { paint: true, k: 0.04 }),
    ell([0, 0.15, 0.1], [0.07, 0.03, 0.3], SCD, { paint: true, k: 0.05 }), // dark snout stripe
  ], 0.012);
  const eyes = [-1, 1].flatMap((s) => eye(0.045, "#ffd21e", "#140804", 4 + s, s).map((g) => T(R(g, 0, s * 0.55, 0), s * 0.1, 0.1, 0.12)));
  const upT = [-1, 1].flatMap((s) => teeth(7, 0.28, 0.045, -1, 10 + s).map((g) => T(g, s * 0.055, -0.01, 0.1)));
  const loT = [-1, 1].flatMap((s) => teeth(6, 0.24, 0.04, 1, 20 + s).map((g) => T(g, s * 0.045, -0.085, 0.1)));
  const spines = [0, 1, 2, 3, 4].map((i) => T(R(surf(paint(horn(0.03 - i * 0.003, 0.12 - i * 0.01, 0.3, 4), i % 2 ? SCL : "#c8b040", 0.05, 30 + i), "tooth"), -0.9, 0, 0), 0, 0.17 - i * 0.035, 0.0 - i * 0.07));
  const headG = merge([head, ...eyes, ...upT, ...loT, ...spines]);
  // ---- torso (pivot at hips): lean hunched chest, narrow waist, vest, belt, flaps, long tail behind
  const tailPts: [number, number, number][] = [[0, 0.08, -0.12], [0, 0.0, -0.38], [0.04, -0.18, -0.64], [0.1, -0.34, -0.88], [0.16, -0.4, -1.1]];
  const torso = sculpt([
    ell([0, 0.52, 0.04], [0.21, 0.2, 0.15], SC, { rot: [0.35, 0, 0], lump: 0.004, freq: 22, groove: 0.35 }),
    ell([0, 0.3, 0.03], [0.13, 0.14, 0.11], BELLY, { k: 0.1 }),
    ell([0, 0.12, 0], [0.15, 0.1, 0.12], SC, { k: 0.08 }),
    ...both([ell([0.21, 0.62, 0.0], [0.08, 0.07, 0.075], SC, { k: 0.06 })]), // shoulders
    cone([0, 0.62, 0.02], [0, 0.82, 0.14], 0.07, 0.06, SC, { k: 0.06 }), // neck (forward)
    ...tailPts.slice(0, -1).map((p, i): Prim => cone(p, tailPts[i + 1]!, 0.12 - i * 0.026, 0.1 - i * 0.028, SC, { k: 0.05, lump: 0.003, freq: 24, groove: 0.3 })),
    ...[0, 1, 2, 3, 4].map((i): Prim => ell([0, 0.5 - i * 0.08, -0.15], [0.025, 0.03, 0.03], SCD, { k: 0.02 })), // back ridge
    // leather vest: open front over the scaly belly, dark trim
    ...both([ell([0.1, 0.5, 0.02], [0.13, 0.18, 0.14], VEST, { k: 0.015, pbr: "leather", rot: [0.35, 0, 0], lump: 0.003, freq: 34, groove: 0.4 })]),
    ell([0, 0.52, -0.06], [0.22, 0.2, 0.13], VEST, { k: 0.015, pbr: "leather", rot: [0.35, 0, 0] }),
    // REED_FID3: cream chest + discrete white bandage strips (card — not one solid white blob)
    ell([0, 0.44, 0.14], [0.11, 0.20, 0.09], "#e8e0c8", { paint: true, k: 0.02 }),
    ...[0.52, 0.44, 0.36, 0.28].map((y, i): Prim =>
      ell([0, y, 0.155], [0.13 + (i % 2) * 0.02, 0.035, 0.07], i % 2 ? "#f8f4e8" : "#e8e0c8", { paint: true, k: 0.015, pbr: "cloth" })),
    ...both([cone([0.09, 0.36, 0.15], [0.07, 0.62, 0.12], 0.012, 0.012, VESTD, { paint: true, k: 0.01 })]),
    box([0, 0.17, 0.0], [0.16, 0.035, 0.13], VESTD, { rad: 0.02, k: 0.015, pbr: "leather" }), // belt
    ell([0, 0.17, 0.13], [0.05, 0.05, 0.02], "#d4a028", { k: 0.01, pbr: "metal" }), // gold buckle
    ell([0, 0.17, 0.145], [0.025, 0.025, 0.012], "#f0c040", { k: 0.008, pbr: "metal" }),
    ell([0, 0.05, 0.07], [0.1, 0.09, 0.05], VEST, { k: 0.03, pbr: "leather", lump: 0.004, freq: 30, groove: 0.4 }), // loin flap
    ell([0, 0.05, -0.07], [0.1, 0.08, 0.05], VESTD, { k: 0.03, pbr: "leather" }),
  ], 0.016, {});
  const tailSpines = [1, 2, 3].map((i) => T(R(surf(paint(horn(0.025, 0.08, 0.2, 4), SCD, 0.05, 40 + i), "tooth"), -1.2, 0, 0), tailPts[i]![0], tailPts[i]![1] + 0.09 - i * 0.02, tailPts[i]![2]));
  // bow quiver on the back
  const quiver = T(R(paint(lathe([[0.06, 0], [0.065, 0.36], [0.055, 0.46], [0, 0.47]], 7), VESTD, 0.06, 26), 0, 0, 0.4), 0.12, 0.34, -0.17);
  const arrows = [0, 1, 2].map((i) => T(R(surf(paint(horn(0.012, 0.32, 0, 3), "#d8cca8", 0.03, 27 + i), "bone"), 0, 0, 0.4), -0.06 + i * 0.03, 0.78, -0.17));
  const torsoG = merge([torso, ...tailSpines, quiver, ...arrows]);
  // ---- arms (pivot at shoulder): lean, long, clawed
  const armFor = (m: number) => {
    const ps: Prim[] = [
      ell([0, 0, 0], [0.06, 0.06, 0.06], SC, {}),
      cone([0, 0, 0], [0, -0.3, 0.02], 0.05, 0.04, SC, { k: 0.03, lump: 0.003, freq: 26, groove: 0.3 }),
      cone([0, -0.3, 0.02], [0, -0.56, 0.08], 0.038, 0.032, SC, { k: 0.02 }),
      cone([0, -0.18, 0.03], [0, -0.3, 0.035], 0.042, 0.042, VESTD, { paint: true, k: 0.01 }), // bracer strap
      ell([0, -0.6, 0.09], [0.05, 0.06, 0.05], SCD, { k: 0.03 }),
      ...[-1, 0, 1].map((i): Prim => cone([i * 0.025, -0.63, 0.1], [i * 0.035, -0.72, 0.14], 0.016, 0.012, SCD, { k: 0.01 })),
    ];
    const claws = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.012, 0.06, -0.6, 4), CLAW, 0.04, 50 + i), "tooth"), Math.PI * 0.8, 0, 0), i * 0.035, -0.73, 0.15));
    const thumb = T(R(surf(paint(horn(0.012, 0.05, -0.5, 4), CLAW, 0.04, 55), "tooth"), Math.PI * 0.7, 0, 0), 0.05 * m, -0.66, 0.13);
    return merge([sculpt(ps, 0.011), ...claws, thumb]);
  };
  const bow = merge([
    T(paint(limb(0.022, 0.022, 0.9, 5), "#5a3a1e", 0.08, 22), 0, 0.05, 0),
    T(R(paint(horn(0.035, 0.32, 0.8, 5), "#5a3a1e", 0.05, 23), 0, 0, 0.9), 0, 0.48, 0),
    T(R(paint(horn(0.035, 0.32, -0.8, 5), "#5a3a1e", 0.05, 24), Math.PI, 0, 0.9), 0, -0.38, 0),
    T(paint(limb(0.008, 0.008, 0.7, 4), "#d8d0b8", 0.03, 25), 0.12, 0.05, 0),
  ]);
  R(bow, 0, 0, Math.PI / 2);
  T(bow, 0, -0.62, 0.12);
  // ---- legs (pivot at hip): digitigrade — thigh forward, shin back, long clawed foot
  const leg = sculpt([
    cone([0, 0, 0], [0, -0.16, 0.12], 0.075, 0.055, SC, { lump: 0.003, freq: 24, groove: 0.3 }),
    cone([0, -0.16, 0.12], [0, -0.34, -0.02], 0.05, 0.035, SC, { k: 0.03 }),
    cone([0, -0.34, -0.02], [0, -0.41, 0.04], 0.034, 0.03, SCD, { k: 0.02 }),
    ell([0, -0.4, 0.1], [0.06, 0.025, 0.1], SCD, { k: 0.03 }),
  ], 0.012);
  const toes = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.015, 0.07, -0.5, 4), CLAW, 0.04, 60 + i), "tooth"), Math.PI / 2, 0, 0), i * 0.035, -0.41, 0.22));
  const legG = merge([leg, ...toes]);
  return {
    height: 1.85,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.86, 0.17], parent: "body" },
      { name: "armL", geo: armFor(1), at: [-0.27, 0.6, 0.0], parent: "body" },
      { name: "armR", geo: merge([armFor(-1), bow]), at: [0.27, 0.6, 0.0], parent: "body" },
      { name: "legL", geo: legG.clone(), at: [-0.12, 0.02, 0], parent: "body" },
      { name: "legR", geo: legG, at: [0.12, 0.02, 0], parent: "body" },
    ],
  };
}
