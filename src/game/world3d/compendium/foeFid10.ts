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
  const robe = "#5a2a72", robeD = "#36184a", trim = "#c8962a", glove = "#5a1a3a", gloveD = "#3a0e24", boot = "#3a2414", wood = "#6a4424";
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
  const head = sculpt([
    ell([0, 0.02, 0.02], [0.22, 0.24, 0.22], "#2a1424", { pbr: "skin" }),
    ell([0, 0.02, 0.15], [0.21, 0.25, 0.1], trim, { k: 0.04, pbr: "metal" }),
    ...both([
      ell([0.09, 0.07, 0.24], [0.065, 0.065, 0.04], "#a8781c", { k: 0.02, pbr: "metal" }), // goggle rim
      ell([0.09, 0.07, 0.27], [0.045, 0.045, 0.06], "#0c0604", { sub: true, k: 0.01 }),
      ell([0.17, -0.06, 0.2], [0.012, 0.08, 0.02], "#b02018", { paint: true, k: 0.01, rot: [0, 0, 0.3] }), // war paint
    ]),
    cone([0, 0.04, 0.25], [0, -0.1, 0.3], 0.025, 0.03, "#a8781c", { k: 0.02, pbr: "metal" }), // nose ridge
    ell([0, -0.16, 0.24], [0.1, 0.025, 0.06], "#0c0604", { sub: true, k: 0.01 }),
    // hat: wide brim, tall cone bent back at the tip, gold band
    ell([0, 0.2, 0], [0.44, 0.03, 0.42], robe, { k: 0.03, ...CL }),
    cone([0, 0.22, -0.01], [0, 0.56, -0.06], 0.25, 0.13, robe, { k: 0.04, ...CL }),
    cone([0, 0.56, -0.06], [0.06, 0.84, -0.28], 0.13, 0.02, robe, { k: 0.05, ...CL }),
    ell([0, 0.27, -0.01], [0.26, 0.04, 0.26], trim, { paint: true, k: 0.015 }),
    ell([0, 0.205, 0], [0.45, 0.012, 0.43], robeD, { paint: true, k: 0.02 }),
  ], 0.011);
  const eyes = [-1, 1].map((s) => T(surf(paint(new THREE.SphereGeometry(0.03, 10, 8), "#ffb020", 0.02, 3), "glow"), s * 0.09, 0.07, 0.235));
  const teeth = teethRow(6, 0.15, 0.03, 0.012, "#efe4c8", -1, 5).map((g) => T(g, 0, -0.14, 0.27));
  const headG = merge([head, ...eyes, ...teeth]);
  const arm = () => sculpt([
    cone([0, 0, 0], [0, -0.34, 0.02], 0.12, 0.15, robe, { ...CL }),
    ell([0, -0.36, 0.02], [0.15, 0.04, 0.15], trim, { paint: true, k: 0.02 }),
    ell([0, -0.44, 0.03], [0.1, 0.1, 0.1], glove, { k: 0.04, pbr: "leather" }),
    ell([0, -0.4, 0.03], [0.11, 0.05, 0.11], gloveD, { k: 0.03, pbr: "leather" }), // cuff
    ...[-1, 0, 1].map((i): Prim => cone([i * 0.04, -0.5, 0.05], [i * 0.05, -0.56, 0.1], 0.03, 0.022, glove, { k: 0.02, pbr: "leather" })),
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
export function bramblebackFid(): ModelDef {
  const green = "#4a6a22", greenD = "#2a4012", red = "#8a2a18", redD = "#4a1208", maw = "#3a0606";
  const pod = sculpt([
    ell([0, 0.02, 0], [0.46, 0.42, 0.44], green, { lump: 0.01, freq: 9, groove: 0.3, pbr: "skin" }),
    ell([0, 0.3, -0.04], [0.4, 0.22, 0.38], red, { paint: true, k: 0.14 }),
    // brow ridges + deep sockets
    ...both([
      ell([0.15, 0.16, 0.36], [0.13, 0.04, 0.07], redD, { k: 0.04, rot: [0, 0, 0.45] }),
      ell([0.15, 0.06, 0.4], [0.08, 0.075, 0.06], "#100404", { sub: true, k: 0.02 }),
    ]),
    // the maw
    ell([0, -0.14, 0.4], [0.27, 0.1, 0.14], maw, { sub: true, k: 0.03 }),
    ell([0, -0.14, 0.36], [0.29, 0.13, 0.12], "#5a1010", { paint: true, k: 0.03 }),
    // little root feet
    ...[0, 1, 2, 3].map((i): Prim => { const a = i * Math.PI / 2 + Math.PI / 4; return cone([Math.sin(a) * 0.25, -0.3, Math.cos(a) * 0.25], [Math.sin(a) * 0.36, -0.46, Math.cos(a) * 0.36], 0.08, 0.03, "#5a3a1a", { k: 0.06, pbr: "wood" }); }),
  ], 0.014, {
    // gourd ribs running pole to pole
    fieldFn: (x, y, z) => { const a = Math.atan2(x, z); const r = Math.cos(a * 7); return z > 0.2 && y < 0.25 && y > -0.3 ? 0 : (r > 0.85 ? (r - 0.85) * 0.08 : 0); },
  });
  const eyes = [-1, 1].flatMap((s) => roundEye(0.065, "#ff3a1a", redD, s, 4 + s).map((g) => T(R(g, 0, s * 0.4, 0), s * 0.15, 0.06, 0.41)));
  const teeth = [...teethRow(9, 0.44, 0.07, 0.022, "#f4e8c8", -1, 3).map((g) => T(g, 0, -0.06, 0.48)), ...teethRow(8, 0.38, 0.055, 0.02, "#e8dcb8", 1, 8).map((g) => T(g, 0, -0.22, 0.46))];
  const skirt = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const a = (i / 8) * Math.PI * 2;
    const l = surf(leaf(0.3, 0.16, 0.014, i % 2 ? greenD : green, 0, "#6a8a30"), "skin");
    R(l, 0, 0, -1.2);
    R(l, 0, a - Math.PI / 2, 0);
    return T(l, Math.sin(a) * 0.3, -0.26, Math.cos(a) * 0.3);
  });
  const bodyG = merge([pod, ...eyes, ...teeth, ...skirt]);
  // spines: thorny vines curling up around the pod + a crown of red thorns (scaled flat when it tucks them in)
  const vp: Prim[] = [];
  const thorns: G[] = [];
  let seed = 40;
  for (let v = 0; v < 6; v++) {
    const side = v % 2 ? -1 : 1, a0 = side * (Math.PI * 0.36 + Math.floor(v / 2) * Math.PI * 0.28);
    let prev: V3 | null = null;
    for (let t = 0; t <= 1.001; t += 0.125) {
      const a = a0 + t * 0.9 * side, r = 0.46 + t * 0.22 + Math.sin(t * 6) * 0.03;
      const p: V3 = [Math.sin(a) * r, -0.3 + t * 0.62 + Math.sin(t * 3.14) * 0.12, Math.cos(a) * r];
      if (prev) vp.push(cone(prev, p, 0.05 - t * 0.03, 0.045 - t * 0.03, t > 0.7 ? greenD : green, { k: 0.02, pbr: "wood" }));
      prev = p;
      if (t > 0.05) {
        const th = surf(paint2(horn(0.025, 0.13, 0, 5), greenD, red, 0, 0.13, seed++), "tooth");
        R(th, 0, 0, -Math.PI / 2);
        R(th, 0, a - Math.PI / 2, 0);
        thorns.push(T(th, p[0], p[1] + 0.02, p[2]));
      }
    }
    // curled tip
    const a = a0 + 0.9 * side;
    vp.push(cone(prev!, [Math.sin(a) * 0.62, 0.42, Math.cos(a) * 0.62], 0.02, 0.006, greenD, { k: 0.01, pbr: "wood" }));
  }
  const vines = sculpt(vp, 0.012);
  const crown = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const a = (i / 9) * Math.PI * 2;
    const g = surf(paint2(horn(0.05, 0.18 + (i % 3) * 0.05, -0.1, 6), redD, "#e04a2a", 0, 0.2, 60 + i), "tooth");
    R(g, 0.75, 0, 0);
    R(g, 0, a, 0);
    return T(g, Math.sin(a) * 0.22, 0.34, Math.cos(a) * 0.22 - 0.05);
  });
  return {
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.48, 0] },
      { name: "spines", geo: merge([vines, ...thorns, ...crown]), at: [0, 0.05, 0], parent: "body" },
    ],
  };
}
