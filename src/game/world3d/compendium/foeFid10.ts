/**
 * Run 177 FIDELITY pass, part 10: Masked Grubgob (Mask Moblin card: a tall robed shaman in a crooked wizard hat behind
 * a gold goggle-mask, heavy gloves, gnarled staff) and Brambleback (Thorny card: a red-crowned seed-pod head with a
 * toothy maw, wrapped in thorny curling vines). Same part names / pivots as the batch models.
 */
import * as THREE from "three";
import { horn, merge, paint, paint2, surf } from "./foeGeo";
import { sculpt, ell, cone, box, type Prim } from "./foeSculpt";
import { both, leaf, teethRow } from "./foeFid1";
import { roundEye } from "./foeFid7";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

// ---------------------------------------------------------------- Masked Grubgob (sheet: Mask Moblin)
export function maskedGobFid(): ModelDef {
  // MGOB_FID3: floppy purple hat + tan upper arms + purple gloves (Mask Moblin card)
  const robe = "#5a2a72", robeD = "#36184a", trim = "#c8962a", glove = "#5a1a3a", gloveD = "#3a0e24", boot = "#3a2414", wood = "#6a4424", skin = "#d4a878";
  const CL = { lump: 0.003, freq: 9, groove: 0.25, pbr: "cloth" as const };
  const body = sculpt([
    cone([0, 0.6, 0], [0, -0.32, 0.0], 0.27, 0.42, robe, { ...CL }),
    ell([0, 0.62, -0.12], [0.34, 0.12, 0.16], robeD, { k: 0.06, ...CL }), // shoulder cape
    ell([0, -0.33, 0], [0.47, 0.06, 0.42], robe, { k: 0.06, ...CL }),
    ell([0, 0.5, 0], [0.38, 0.2, 0.26], robe, { k: 0.1, ...CL }),
    ell([0, 0.7, -0.02], [0.24, 0.09, 0.2], robeD, { k: 0.05, ...CL }), // high collar
    ell([0, -0.33, 0], [0.48, 0.035, 0.43], trim, { paint: true, k: 0.02 }),
    ell([0, 0.18, 0], [0.37, 0.04, 0.32], "#2a1a10", { paint: true, k: 0.01 }),
    ell([0, -0.05, 0.36], [0.025, 0.36, 0.06], robeD, { paint: true, k: 0.02 }), // front seam
    ell([0, 0.14, 0.33], [0.035, 0.25, 0.04], trim, { paint: true, k: 0.02 }),
    box([0, 0.18, 0.34], [0.06, 0.045, 0.02], trim, { rad: 0.012, k: 0.01, pbr: "metal" }), // buckle
    ...both([ell([0.3, 0.58, 0.0], [0.14, 0.1, 0.16], robeD, { k: 0.05, ...CL })]), // shoulder folds
  ], 0.016);
  // head: shadowed face behind a gold goggle-mask, under a tall crooked hat
  // MGOB_FID2: larger ornate gold face-mask with cheek ridges (Mask Moblin card)
  const head = sculpt([
    ell([0, 0.02, 0.02], [0.22, 0.24, 0.22], "#2a1424", { pbr: "skin" }),
    ell([0, 0.0, 0.14], [0.24, 0.28, 0.14], trim, { k: 0.05, pbr: "metal" }), // full face plate
    ...both([
      ell([0.10, 0.08, 0.26], [0.08, 0.08, 0.05], "#c8a030", { k: 0.02, pbr: "metal" }), // goggle rim
      ell([0.10, 0.08, 0.30], [0.05, 0.05, 0.06], "#0c0604", { sub: true, k: 0.01 }),
      ell([0.18, 0.0, 0.22], [0.05, 0.10, 0.04], "#a8781c", { k: 0.025, pbr: "metal" }), // cheek ridge
      ell([0.17, -0.08, 0.2], [0.012, 0.08, 0.02], "#b02018", { paint: true, k: 0.01, rot: [0, 0, 0.3] }),
    ]),
    cone([0, 0.04, 0.26], [0, -0.12, 0.32], 0.03, 0.035, "#c8a030", { k: 0.02, pbr: "metal" }), // nose ridge
    ell([0, -0.18, 0.26], [0.12, 0.03, 0.07], "#0c0604", { sub: true, k: 0.015 }), // jagged mouth
    // MGOB_FID3: wider brim + taller softer flop (card — not rigid cone)
    ell([0, 0.18, 0], [0.50, 0.035, 0.48], robe, { k: 0.03, ...CL }),
    cone([0, 0.20, -0.01], [0, 0.52, -0.08], 0.28, 0.16, robe, { k: 0.05, ...CL }),
    cone([0, 0.52, -0.08], [0.12, 0.78, -0.38], 0.16, 0.04, robe, { k: 0.06, ...CL }),
    cone([0.12, 0.78, -0.38], [0.22, 0.72, -0.55], 0.04, 0.02, robeD, { k: 0.03, ...CL }), // soft tip flop
    ell([0, 0.26, -0.01], [0.28, 0.045, 0.28], trim, { paint: true, k: 0.015 }),
    ell([0, 0.185, 0], [0.51, 0.012, 0.49], robeD, { paint: true, k: 0.02 }),
  ], 0.011);
  // larger yellow goggle glow (card)
  const eyes = [-1, 1].map((s) => T(surf(paint(new THREE.SphereGeometry(0.045, 10, 8), "#ffc028", 0.02, 3), "glow"), s * 0.10, 0.08, 0.26));
  const teeth = teethRow(6, 0.15, 0.03, 0.012, "#efe4c8", -1, 5).map((g) => T(g, 0, -0.14, 0.27));
  const headG = merge([head, ...eyes, ...teeth]);
  // MGOB_FID3: tan upper arm + purple gauntlet (card)
  const arm = () => sculpt([
    cone([0, 0, 0], [0, -0.22, 0.02], 0.11, 0.10, skin, { lump: 0.003, freq: 8, pbr: "skin" }),
    ell([0, -0.22, 0.02], [0.12, 0.05, 0.12], trim, { paint: true, k: 0.02 }), // gold cuff ring
    cone([0, -0.22, 0.02], [0, -0.40, 0.03], 0.13, 0.14, glove, { k: 0.04, pbr: "leather" }),
    ell([0, -0.44, 0.04], [0.11, 0.10, 0.11], glove, { k: 0.04, pbr: "leather" }),
    ell([0, -0.40, 0.03], [0.12, 0.05, 0.12], gloveD, { k: 0.03, pbr: "leather" }),
    ...[-1, 0, 1].map((i): Prim => cone([i * 0.04, -0.5, 0.05], [i * 0.05, -0.58, 0.1], 0.03, 0.022, glove, { k: 0.02, pbr: "leather" })),
  ], 0.012);
  const staff = sculpt([
    cone([0, -0.52, -0.3], [0, -0.5, 0.6], 0.035, 0.03, wood, { lump: 0.006, freq: 20, groove: 0.5, pbr: "wood" }),
    cone([0, -0.5, 0.6], [0, -0.38, 0.82], 0.03, 0.045, wood, { k: 0.02, pbr: "wood" }),
    ell([0, -0.36, 0.84], [0.07, 0.07, 0.07], wood, { k: 0.03, lump: 0.01, freq: 18, groove: 0.5, pbr: "wood" }),
    ell([0, -0.38, 0.9], [0.04, 0.04, 0.04], "#ff7a20", { k: 0.01, pbr: "ember" }),
  ], 0.01);
  const legG = sculpt([cone([0, 0, 0], [0, -0.3, 0.02], 0.09, 0.08, robeD, { ...CL }), ell([0, -0.35, 0.06], [0.1, 0.07, 0.16], boot, { k: 0.04, pbr: "leather" })], 0.012);
  return {
    height: 1.9,
    parts: [
      { name: "body", geo: body, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.92, 0.05], parent: "body" },
      { name: "armL", geo: arm(), at: [-0.48, 0.62, 0.02], parent: "body" },
      { name: "armR", geo: merge([arm(), staff]), at: [0.48, 0.62, 0.02], parent: "body" },
      { name: "legL", geo: legG, at: [-0.21, 0.02, 0], parent: "body" },
      { name: "legR", geo: legG.clone(), at: [0.21, 0.02, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Brambleback (sheet: Thorny)
// BRAMBLE_FID3: bulb head, dark eyes, woody brown thorns, gnarlier vine-arms, blunt briar tips, splayed root legs.
export function bramblebackFid(): ModelDef {
  const green = "#4a8a28", greenD = "#2a5a14", vine = "#3a6a1c", maroon = "#6a1830", maroonD = "#3a0c18";
  // BRAMBLE_FID3: woody brown thorns + gnarlier vine arms (Thorny plant card)
  const eyeY = "#ffe14a", tooth = "#c82828", bark = "#5a3a1a", barkHi = "#7a5230", claw = "#3a2410";
  // BODY: bulb head on a thin vine stalk + splayed root legs + face
  const pod = sculpt([
    // bulb head — maroon crown fading to green chin (card)
    ell([0, 0.58, 0.02], [0.36, 0.34, 0.34], green, { lump: 0.008, freq: 10, groove: 0.25, pbr: "skin" }),
    ell([0, 0.74, -0.02], [0.32, 0.2, 0.3], maroon, { paint: true, k: 0.12 }),
    ell([0, 0.84, -0.04], [0.2, 0.1, 0.18], maroonD, { paint: true, k: 0.08 }),
    // thin vine stalk torso
    cone([0, 0.36, 0], [0, 0.02, 0.02], 0.1, 0.14, vine, { k: 0.05, pbr: "wood", lump: 0.006, freq: 16, groove: 0.4 }),
    ell([0, 0.0, 0.02], [0.18, 0.1, 0.16], greenD, { k: 0.06, pbr: "skin" }),
    // larger dark eye sockets (card: black circles)
    ...both([
      ell([0.13, 0.62, 0.30], [0.09, 0.085, 0.05], "#080808", { sub: true, k: 0.02 }),
      ell([0.13, 0.62, 0.32], [0.07, 0.065, 0.035], "#100808", { k: 0.015 }),
    ]),
    // jagged red maw
    ell([0, 0.44, 0.32], [0.22, 0.08, 0.1], "#2a0608", { sub: true, k: 0.02 }),
    ell([0, 0.44, 0.3], [0.24, 0.1, 0.08], "#5a1018", { paint: true, k: 0.03 }),
    // four splayed root/leaf legs
    ...[0, 1, 2, 3].map((i): Prim => {
      const a = i * Math.PI / 2 + Math.PI / 4;
      return cone(
        [Math.sin(a) * 0.1, -0.02, Math.cos(a) * 0.1],
        [Math.sin(a) * 0.42, -0.50, Math.cos(a) * 0.42],
        0.11, 0.045, i % 2 ? green : greenD,
        { k: 0.05, pbr: "wood", lump: 0.008, freq: 14, groove: 0.35 },
      );
    }),
  ], 0.014);
  // leg thorns (card: brambles on roots too)
  const legThorns: G[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    for (const t of [0.25, 0.5, 0.75]) {
      const x = Math.sin(a) * (0.1 + t * 0.32);
      const y = -0.02 - t * 0.48;
      const z = Math.cos(a) * (0.1 + t * 0.32);
      const th = surf(paint2(horn(0.022, 0.09, 0, 5), bark, barkHi, 0, 0.1, 200 + i * 3 + Math.floor(t * 4)), "tooth");
      R(th, 0.6, a, 0);
      legThorns.push(T(th, x, y, z));
    }
  }
  // dark iris + small white pupil (card) — not glowing yellow orbs
  const eyes = [-1, 1].flatMap((s) => [
    T(surf(paint(new THREE.SphereGeometry(0.055, 10, 8), "#1a1010", 0.02, 4 + s), "skin"), s * 0.13, 0.62, 0.32),
    T(surf(paint(new THREE.SphereGeometry(0.022, 8, 6), "#f0f0e8", 0.02, 6 + s), "skin"), s * 0.13, 0.62, 0.36),
  ]);
  const teeth: G[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.048;
    const t = surf(paint(horn(0.022, 0.075 + (i % 2) * 0.025, 0, 5), tooth, 0.03, 20 + i), "tooth");
    R(t, Math.PI + (i % 2 ? 0.15 : -0.15), 0, 0);
    teeth.push(T(t, x, 0.46, 0.38));
  }
  // small crown thorns on the bulb (body-owned so they stay when spines tuck)
  const crown = [0, 1, 2, 3, 4].map((i) => {
    const a = -0.85 + (i / 4) * 1.7;
    const g = surf(paint2(horn(0.04, 0.15 + (i % 2) * 0.05, -0.05, 5), maroonD, barkHi, 0, 0.12, 70 + i), "tooth");
    R(g, 0.95, 0, a * 0.25);
    R(g, 0, a, 0);
    return T(g, Math.sin(a) * 0.14, 0.86, Math.cos(a) * 0.1 - 0.02);
  });
  const bodyG = merge([pod, ...eyes, ...teeth, ...crown, ...legThorns]);

  // SPINES: thick thorny vine-arms that start at the head sides and curve DOWN/IN (card pose)
  const vp: Prim[] = [];
  const thorns: G[] = [];
  const hands: G[] = [];
  let seed = 50;
  for (const side of [-1, 1] as const) {
    let prev: V3 | null = null;
    // parametric: starts at head side, arches out, then down toward front
    for (let t = 0; t <= 1.001; t += 0.08) {
      const x = side * (0.28 + Math.sin(t * Math.PI) * 0.38);
      const y = 0.55 - t * 0.85;
      const z = 0.08 + Math.sin(t * Math.PI * 0.9) * 0.22;
      const p: V3 = [x, y, z];
      // BRAMBLE_FID3: lumpier gnarled vine segments
      if (prev) vp.push(cone(prev, p, 0.11 - t * 0.04, 0.095 - t * 0.035, t > 0.7 ? greenD : vine, { k: 0.03, pbr: "wood", lump: 0.014, freq: 12, groove: 0.4 }));
      prev = p;
      if (t > 0.04 && t < 0.95) {
        // woody brown thorns (card) — not bright red spikes
        const th = surf(paint2(horn(0.024, 0.11 + (seed % 3) * 0.025, 0.05, 5), bark, barkHi, 0, 0.1, seed++), "tooth");
        R(th, 0.2 * ((seed % 3) - 1), 0, -side * Math.PI / 2);
        thorns.push(T(th, x + side * 0.06, y + 0.02, z + ((seed % 2) * 0.03 - 0.015)));
        if (seed % 2 === 0) {
          const th2 = surf(paint2(horn(0.02, 0.09, 0.04, 5), bark, "#8a6040", 0, 0.1, seed++), "tooth");
          R(th2, -0.3, 0, side * Math.PI / 2);
          thorns.push(T(th2, x - side * 0.045, y - 0.01, z));
        }
      }
    }
    // BRAMBLE_FID3: blunt woody tip cluster (card — rounded briar ends, not sharp claws)
    {
      const tip: V3 = [side * 0.28, -0.3, 0.08];
      const pad = surf(paint(sculpt([ell([0, 0, 0], [0.07, 0.06, 0.07], greenD, { k: 0.03, pbr: "wood" })], 0.01), greenD, 0.03, 90), "wood");
      hands.push(T(pad, tip[0], tip[1], tip[2] + 0.04));
      for (const i of [-1, 0, 1]) {
        const f = surf(paint(horn(0.022, 0.08, 0.15, 5), bark, 0.03, 90 + i), "tooth");
        R(f, 0.9, 0, side * (0.35 + i * 0.4));
        hands.push(T(f, tip[0] + i * 0.035, tip[1] + 0.01, tip[2] + 0.07));
      }
    }
  }
  const vines = sculpt(vp, 0.012);
  return {
    height: 1.35,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.48, 0] },
      { name: "spines", geo: merge([vines, ...thorns, ...hands]), at: [0, 0.05, 0], parent: "body" },
    ],
  };
}
