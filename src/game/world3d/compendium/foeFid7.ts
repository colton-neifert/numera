/**
 * Run 177 FIDELITY pass, part 7: the flyers — Needlewasp (Stinger card), Buzzblade Bee (Peahat card: orange-faced
 * bee with a toothy grin), Rookbeak (Craw card: a ragged black crow with a toothed beak). Same part names / pivots
 * (body, wingL, wingR) as the batch models so the flying pose and brains are unchanged.
 */
import * as THREE from "three";
import { blob, horn, merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, type Prim } from "./foeSculpt";
import { both, leaf, teethRow } from "./foeFid1";
import { bugLegs } from "./foeFid5";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

/** Round glowing eye with a slit pupil and an angry lid (inner end low). side = +1 on +X. */
export function roundEye(r: number, col: string, lidCol: string, side: number, seed = 1): G[] {
  const w = surf(paint(blob(r, r * 0.88, r * 0.52, seed, 0, 12, 8), col, 0.03, seed), "glow");
  const pu = surf(paint(blob(r * 0.2, r * 0.66, r * 0.18, seed + 1, 0, 8, 6), "#100604", 0.02, seed + 1), "wet");
  T(pu, 0, 0, r * 0.44);
  const lid = paint(blob(r * 1.18, r * 0.38, r * 0.66, seed + 2, 0, 10, 6), lidCol, 0.03, seed + 2);
  R(lid, 0, 0, side * 0.45);
  T(lid, side * -r * 0.15, r * 0.6, r * 0.24);
  return [w, pu, lid];
}

/** Insect wing (+X outward, swept back), pale and glassy with a dark leading-edge vein. */
function insectWing(side: number, len: number, wid: number, sweep: number, tint: string): G {
  const parts = [0, 1].map((i) => {
    const l = leaf(len * (1 - i * 0.3), wid * (1 - i * 0.25), 0.01, tint, 0, "#f4fbff");
    surf(l, "wet");
    const vein = sculpt([cone([0, wid * 0.32, 0], [len * (1 - i * 0.3) * 0.9, wid * 0.05, 0], 0.012, 0.005, "#2a1a10", { pbr: "chitin" })], 0.006);
    const g = merge([l, vein]);
    g.rotateX(Math.PI / 2); // width (Y) -> -Z (back), thin axis -> Y
    g.rotateY(sweep + i * 0.35);
    return T(g, 0, -i * 0.01, -i * 0.04);
  });
  const g = merge(parts);
  g.rotateX(-0.25); // tilt the membrane so it catches the light
  g.rotateZ(0.5); // raised: reads from the side and the front
  if (side < 0) { g.scale(-1, 1, 1); flipW(g); }
  return g;
}

function flipW(g: G): G {
  const ix = g.index;
  if (ix) { const a = ix.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  else for (const name of Object.keys(g.attributes)) {
    const at = g.getAttribute(name) as THREE.BufferAttribute; const n = at.itemSize; const arr = at.array as Float32Array;
    for (let i = 0; i + 2 < at.count; i += 3) for (let k = 0; k < n; k++) { const t = arr[(i + 1) * n + k]; arr[(i + 1) * n + k] = arr[(i + 2) * n + k]; arr[(i + 2) * n + k] = t; }
  }
  const nm = g.getAttribute("normal");
  if (nm) for (let i = 0; i < nm.count; i++) nm.setX(i, -nm.getX(i));
  return g;
}

// ---------------------------------------------------------------- Needlewasp (sheet: Stinger)
// NEEDLE_FID2: solid black oval eyes, long yellow leaf-antennae, dark purple abdomen,
// thick orange stinger curled FORWARD under the body (card) — not a rear needle.
export function needlewaspFid(): ModelDef {
  const yel = "#f0b818", yelD = "#a8700c", blk = "#1e1418", abd = "#2c1a30", abdHi = "#4a3050", org = "#c86818", orgD = "#8a4010";
  const body = sculpt([
    // head: yellow, open maw
    ell([0, 0.06, 0.3], [0.16, 0.15, 0.14], yel, { pbr: "shell" }),
    ell([0, -0.04, 0.36], [0.1, 0.07, 0.07], yelD, { k: 0.04, pbr: "shell" }),
    ell([0, -0.06, 0.42], [0.08, 0.035, 0.04], "#200806", { sub: true, k: 0.015 }),
    // thorax yellow with a black band
    ell([0, 0.04, 0.06], [0.16, 0.15, 0.17], yel, { k: 0.05, pbr: "shell" }),
    ell([0, 0.17, 0.06], [0.12, 0.03, 0.16], blk, { paint: true, k: 0.03 }),
    cone([0, 0.0, -0.08], [0, -0.03, -0.2], 0.06, 0.045, blk, { k: 0.03, pbr: "chitin" }),
    // huge glossy dark-purple abdomen (card) tipped slightly down
    ell([0, -0.1, -0.48], [0.24, 0.24, 0.36], abd, { k: 0.04, pbr: "shell", rot: [0.15, 0, 0] }),
    ...[0, 1, 2].map((i): Prim => ell([0, -0.08 - i * 0.03, -0.34 - i * 0.14], [0.22, 0.22, 0.015], abdHi, { paint: true, k: 0.015, rot: [0.15, 0, 0] })),
    // NEEDLE_FID2: thick stinger curls FORWARD under the abdomen (card silhouette)
    cone([0, -0.22, -0.7], [0, -0.42, -0.55], 0.08, 0.06, org, { k: 0.03, pbr: "shell" }),
    cone([0, -0.42, -0.55], [0, -0.5, -0.22], 0.06, 0.045, orgD, { k: 0.025, pbr: "shell" }),
    cone([0, -0.5, -0.22], [0, -0.42, 0.05], 0.045, 0.02, "#e8c070", { k: 0.02, pbr: "tooth" }),
  ], 0.014);
  // NEEDLE_FID4: flatter oval black eyes flush to head (card)
  const eyes = [-1, 1].map((s) => {
    const g = surf(paint(blob(0.1, 0.075, 0.04, 20 + s, 0, 10, 8), blk, 0.02, 20), "wet");
    return T(R(g, 0, s * 0.35, 0), s * 0.11, 0.1, 0.37);
  });
  const highlight = [-1, 1].map((s) => T(surf(paint(blob(0.02, 0.025, 0.01, 22 + s, 0), "#e8e8f0", 0.01, 22), "wet"), s * 0.08, 0.13, 0.42));
  const mand = [-1, 1].map((s) => T(R(surf(paint(horn(0.025, 0.12, 0.5 * s, 5), "#3a1a08", 0.03, 40 + s), "tooth"), Math.PI, 0, -s * 0.5), s * 0.06, -0.08, 0.42));
  // NEEDLE_FID4: longer swept-back yellow leaf antennae (card) — big and readable from side
  const ant = [-1, 1].map((s) => {
    const leafA = leaf(0.55, 0.13, 0.025, yel, 0.04, yelD);
    R(leafA, 0, Math.PI / 2, 0);
    R(leafA, -1.25, 0, s * 0.55);
    return T(leafA, s * 0.06, 0.26, 0.28);
  });
  const legs = [-1, 1].map((s) => bugLegs(s, [0.14, 0.04, -0.06], 0.3, -0.1, -0.4, 0.022, yel, yelD, "#1a0c04", "shell", 0.08));
  const bodyG = merge([body, ...eyes, ...highlight, ...mand, ...ant, ...legs]);
  return {
    // NEEDLE_FID3b: higher hover so legs + forward-curled stinger clear foelab ground
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.95, 0] },
      { name: "wingL", geo: insectWing(-1, 0.42, 0.14, 0.22, "#c8dce8"), at: [-0.1, 0.16, 0.0], parent: "body" },
      { name: "wingR", geo: insectWing(1, 0.42, 0.14, 0.22, "#c8dce8"), at: [0.1, 0.16, 0.0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Buzzblade Bee (sheet: Peahat — an orange-faced bee)
export function buzzbeeFid(): ModelDef {
  // BUZZ_FID3: Peahat card — orange snout + yellow eyes w/ pupils + visible teeth grin + denser orange feathered tail
  const yel = "#f0b020", blk = "#1e140e", org = "#e8601a", orgD = "#a03a10", orgT = "#ff7a28";
  const fur = { lump: 0.012, freq: 26, groove: 0.45, pbr: "fur" as const };
  const prims: Prim[] = [
    // fat fuzzy striped abdomen
    ell([0, -0.04, -0.46], [0.36, 0.33, 0.42], yel, { ...fur }),
    ...[0, 1, 2].map((i): Prim => ell([0, -0.04, -0.3 - i * 0.2], [0.38, 0.35, 0.05], blk, { paint: true, k: 0.03 })),
    // fuzzy thorax / black ruff collar
    ell([0, 0.04, 0.02], [0.27, 0.26, 0.24], blk, { k: 0.06, ...fur }),
    ell([0, 0.0, 0.2], [0.28, 0.22, 0.08], blk, { ...fur, k: 0.05 }),
    // orange head + proud snout (Peahat card)
    ell([0, 0.06, 0.34], [0.24, 0.2, 0.19], org, { k: 0.05, pbr: "skin" }),
    ell([0, 0.0, 0.52], [0.16, 0.12, 0.12], org, { k: 0.05 }), // longer snout
    ell([0, 0.12, 0.38], [0.18, 0.04, 0.1], orgD, { k: 0.04, rot: [-0.2, 0, 0] }), // soft brow ridge
    ell([0, -0.04, 0.56], [0.14, 0.06, 0.1], "#3a0808", { sub: true, k: 0.025 }), // open mouth cavity
    ell([0, -0.05, 0.5], [0.16, 0.05, 0.1], "#6a1010", { paint: true, k: 0.02 }),
  ];
  const body = sculpt(prims, 0.014);
  // BUZZ_FID3: large yellow-orange eyes + dark pupils (card), no angry lids
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.1, 0.1, 0.075], "#ffb020", { k: 0.03, pbr: "glow" })], 0.01), "#ffb020", 0.02, 13 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.055], [0.04, 0.048, 0.025], "#1a1008", { k: 0.012 })], 0.008), "#1a1008", 0.01, 15 + s), "wet");
    return [T(orb, s * 0.13, 0.12, 0.46), T(pupil, s * 0.13, 0.12, 0.46)];
  });
  // teeth proud of the snout so the manic grin reads in foelab shots
  const teeth = [...teethRow(5, 0.2, 0.04, 0.016, "#fff6e0", -1, 3).map((g) => T(g, 0, -0.01, 0.58)), ...teethRow(4, 0.16, 0.03, 0.014, "#fff6e0", 1, 7).map((g) => T(g, 0, -0.08, 0.56))];
  // denser ruffled orange/red feathered tail fan (card — not a tiny sting tip)
  const tail = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => {
    const g = sculpt([
      cone([0, 0, 0], [i * 0.06, 0.14 + Math.abs(i) * 0.04, -0.55], 0.07, 0.012, i % 2 ? orgT : "#ff5020", { k: 0.035, ...fur }),
    ], 0.012);
    return T(g, i * 0.03, -0.02, -0.68);
  });
  const ant = [-1, 1].map((s) => sculpt([cone([s * 0.08, 0.22, 0.4], [s * 0.14, 0.42, 0.46], 0.014, 0.01, blk), cone([s * 0.14, 0.42, 0.46], [s * 0.2, 0.5, 0.58], 0.01, 0.022, blk, { k: 0.01 })], 0.009));
  const legs = [-1, 1].map((s) => bugLegs(s, [0.12, -0.02, -0.16], 0.36, -0.18, -0.5, 0.034, blk, "#3a2a1a", "#0c0806", "chitin", 0.14));
  const bodyG = merge([body, ...eyes, ...teeth, ...tail, ...ant, ...legs]);
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: insectWing(-1, 0.55, 0.18, 0.55, "#e8f4ff"), at: [-0.14, 0.22, 0.0], parent: "body" },
      { name: "wingR", geo: insectWing(1, 0.55, 0.18, 0.55, "#e8f4ff"), at: [0.14, 0.22, 0.0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Rookbeak (sheet: Craw)
export function rookbeakFid(): ModelDef {
  const blk = "#1c1c26", sheen = "#34344a", bone = "#3e3e4a", boneD = "#2c2c36", claw = "#2a2a30", leg = "#5a5a64";
  const feath = { lump: 0.014, freq: 18, groove: 0.5, pbr: "fur" as const };
  const body = sculpt([
    ell([0, 0, -0.02], [0.28, 0.27, 0.4], blk, { ...feath, rot: [0.2, 0, 0] }),
    ell([0, -0.1, 0.12], [0.2, 0.16, 0.2], sheen, { paint: true, k: 0.08 }),
    ell([0, 0.26, 0.3], [0.2, 0.19, 0.21], blk, { k: 0.08, ...feath }),
    // heavy bony beak: hooked upper bill with a jagged edge, open lower jaw
    cone([0, 0.29, 0.46], [0, 0.2, 0.84], 0.1, 0.018, bone, { k: 0.03, pbr: "shell" }),
    cone([0, 0.13, 0.46], [0, 0.07, 0.74], 0.075, 0.015, boneD, { k: 0.03, pbr: "shell" }),
    ell([0, 0.18, 0.56], [0.075, 0.04, 0.16], "#5a0a10", { sub: true, k: 0.02 }),
    ...both([ell([0.035, 0.31, 0.62], [0.012, 0.012, 0.014], "#100808", { sub: true, k: 0.006 })]),
    ...both([ell([0.1, 0.38, 0.42], [0.1, 0.028, 0.05], "#0a0a10", { k: 0.03, rot: [0, 0, 0.5] })]),
  ], 0.014);
  // ROOK_FID3: round yellow glow eyes + pupils (Crow card — no angry lids)
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.075, 0.075, 0.055], "#ffd020", { k: 0.03, pbr: "glow" })], 0.01), "#ffd020", 0.02, 4 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.04], [0.028, 0.035, 0.018], "#0a0a10", { k: 0.01 })], 0.008), "#0a0a10", 0.01, 6 + s), "wet");
    return [T(orb, s * 0.13, 0.32, 0.42), T(pupil, s * 0.13, 0.32, 0.42)];
  });
  const teeth = [-1, 1].flatMap((s) => [0, 1, 2, 3, 4].flatMap((i) => {
    const t = surf(paint(horn(0.015, 0.055, 0, 4), "#fff4dc", 0.02, 50 + i), "tooth");
    R(t, Math.PI, 0, 0);
    const b = surf(paint(horn(0.012, 0.04, 0, 4), "#fff4dc", 0.02, 60 + i), "tooth");
    return [T(t, s * (0.065 - i * 0.011), 0.235 - i * 0.012, 0.5 + i * 0.055), T(b, s * (0.055 - i * 0.01), 0.13 - i * 0.012, 0.5 + i * 0.045)];
  }));
  // ragged crest + spread tail
  const crest = [0, 1, 2, 3].map((i) => {
    const f = surf(leaf(0.24 - i * 0.03, 0.06, 0.012, i % 2 ? blk : sheen, 0.02), "fur");
    R(f, 0, Math.PI / 2, 0);
    R(f, -2.2 + i * 0.15, 0, (i - 1.5) * 0.25);
    return T(f, (i - 1.5) * 0.04, 0.42, 0.26 - i * 0.03);
  });
  const tail = [-2, -1, 0, 1, 2].map((i) => {
    const f = surf(leaf(0.5 - Math.abs(i) * 0.04, 0.12, 0.014, i % 2 ? sheen : blk, 0.02), "fur");
    R(f, Math.PI / 2, 0, 0);
    R(f, 0, Math.PI / 2 + i * 0.18, 0);
    R(f, -0.25, 0, 0);
    return T(f, i * 0.03, 0.04, -0.36);
  });
  const legs = [-1, 1].map((s) => sculpt([cone([s * 0.1, -0.18, 0.02], [s * 0.11, -0.42, 0.06], 0.035, 0.022, leg, { pbr: "leather" })], 0.01));
  const talons = [-1, 1].flatMap((s) => [-0.5, 0, 0.5, Math.PI].map((a) => T(R(surf(paint(horn(0.012, 0.08, 0.6, 4), claw, 0.02, 3), "tooth"), Math.PI * 0.6, a, 0), s * 0.11, -0.43, 0.06)));
  const bodyG = merge([body, ...eyes, ...teeth, ...crest, ...tail, ...legs, ...talons]);
  const wing = (side: number) => {
    // ROOK_FID2: fuller folded wings + tan/gold underside flash (Crow card)
    const tan = "#c8a878";
    const fs: G[] = [
      sculpt([
        cone([0, 0, 0.02], [0.42, 0.04, 0.0], 0.12, 0.05, blk, { ...feath }),
        ell([0.18, 0.02, 0.0], [0.22, 0.1, 0.14], blk, { ...feath, k: 0.08 }),
        ell([0.22, -0.04, 0.0], [0.2, 0.04, 0.12], tan, { paint: true, k: 0.06 }), // underside flash
      ], 0.014),
    ];
    for (let i = 0; i < 8; i++) {
      const L = 0.4 + i * 0.055;
      const top = surf(leaf(L, 0.18, 0.018, i % 2 ? sheen : blk, -0.02), "fur");
      R(top, Math.PI / 2, 0, 0);
      R(top, 0.1, 0.28 + i * 0.14, 0);
      fs.push(T(top, 0.04 + i * 0.06, -0.01 * i, 0.01));
      if (i % 2 === 0) {
        const under = surf(leaf(L * 0.85, 0.14, 0.012, tan, 0.01), "fur");
        R(under, Math.PI / 2, 0, 0);
        R(under, 0.25, 0.28 + i * 0.14, 0);
        fs.push(T(under, 0.04 + i * 0.06, -0.03 - 0.01 * i, 0.0));
      }
    }
    const g = merge(fs);
    g.rotateX(-0.55);
    g.rotateZ(0.55);
    if (side < 0) { g.scale(-1, 1, 1); flipW(g); }
    return g;
  };
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: wing(-1), at: [-0.22, 0.12, 0.02], parent: "body" },
      { name: "wingR", geo: wing(1), at: [0.22, 0.12, 0.02], parent: "body" },
    ],
  };
}
