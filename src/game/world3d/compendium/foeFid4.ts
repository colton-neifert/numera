/**
 * Run 177 FIDELITY pass, part 4: turtles (Snapshell = Turtle card, Boulderback = Giant Turtle card) and snakes
 * (Hisslet = Snake card, Coilcrusher = Giant Snake card, Ropesnap = Rope card). Sculpted SDF parts + per-vertex PBR;
 * same part names / pivots as the batch models so poses and brains are unchanged.
 */
import * as THREE from "three";
import { eye, horn, merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, type Prim } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

// ---------------------------------------------------------------- turtles
function turtleFid(big: boolean): ModelDef { // BOULD_FID3: round orange eyes (no sleepy slits) + darker rocky knee plates
  const S = big ? 1.5 : 1;
  const bodyY = big ? 0.55 : 0.4;
  const g0 = -bodyY / S; // ground in body space (unscaled)
  const shellC = big ? "#5a7a38" : "#4a7a2e", seam = big ? "#3a4a20" : "#7a4a1e", plateHi = big ? "#7a9a48" : "#6a9a3a";
  const skin = big ? "#6a8a38" : "#9ab040", skinD = big ? "#3a5020" : "#5a7a24", belly = "#e8d498", beak = "#3a2a18";
  // shell (pivot slightly above the body origin): a high dome tiled with raised polygonal scutes (Voronoi cells
  // with dark seams, lighter centres), a ring of marginal scutes around the rim, a cream plastron underneath
  const cells: [number, number, number][] = [[0, 0.5, 0]];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; cells.push([Math.sin(a) * 0.42, 0.38, Math.cos(a) * 0.46]); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; cells.push([Math.sin(a) * 0.68, 0.12, Math.cos(a) * 0.74]); }
  const cellDist = (x: number, y: number, z: number) => {
    let d1 = 1e9, d2 = 1e9, k1 = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!;
      const d = Math.hypot(x - c[0], (y - c[1]) * 1.3, z - c[2]);
      if (d < d1) { d2 = d1; d1 = d; k1 = i; } else if (d < d2) d2 = d;
    }
    return { e: d2 - d1, d1, k1 };
  };
  const cPlate = new THREE.Color(shellC), cHi = new THREE.Color(plateHi), cSeam = new THREE.Color(seam), cBelly = new THREE.Color(belly), cMud = new THREE.Color(big ? "#5a4a2a" : "#6a6a24");
  const shell = sculpt([
    ell([0, 0.08, 0], [0.7, 0.42, 0.76], shellC, { pbr: "chitin", lump: big ? 0.012 : 0.003, freq: big ? 10 : 24 }),
    ell([0, -0.1, 0], [0.62, 0.1, 0.68], belly, { k: 0.06, pbr: "chitin" }),
  ], big ? 0.026 : 0.02, {
    fieldFn: (x, y, z) => (y > -0.02 ? -Math.min(0.035, cellDist(x, y, z).e * 0.25) : 0),
    colorFn: (x, y, z, c) => {
      if (y < -0.04) { c.copy(cBelly); return; }
      const { e, d1, k1 } = cellDist(x, y, z);
      if (e < 0.035) { c.copy(cSeam); return; }
      c.copy(k1 % 3 === 1 ? cHi : k1 % 4 === 2 ? cMud : cPlate).lerp(cHi, Math.max(0, 0.5 - d1 * 2.2));
      if (e < 0.07) c.lerp(cSeam, (0.07 - e) / 0.07 * 0.6);
    },
  });
  const shellG = merge([shell]).scale(S, S, S);
  // head (pivot at the body origin; the neck reaches forward out of the shell): heavy beaked skull, angry brow
  // BOULD_FID2 / SNAP_FID: bigger head + large orange eyes for Giant Turtle card
  const hs = big ? 1.22 : 1;
  const head = sculpt([
    cone([0, 0.0, 0.45], [0, 0.1, 0.82], 0.15 * hs, 0.13 * hs, skin, { lump: 0.006, freq: 24, groove: 0.3 }),
    ell([0, 0.13 * hs, 0.92], [0.2 * hs, 0.17 * hs, 0.24 * hs], skin, { k: 0.08, lump: 0.004, freq: 20 }),
    ell([0, (big ? 0.24 : 0.20) * hs, 0.98], [0.17 * hs, (big ? 0.05 : 0.035) * hs, 0.12 * hs], skinD, { k: 0.05, rot: [big ? -0.3 : -0.12, 0, 0] }), // SNAPSH_FID2: softer brow
    cone([0, 0.12 * hs, 1.02], [0, 0.04 * hs, 1.16 + (big ? 0.06 : 0)], 0.1 * hs, 0.035 * hs, beak, { k: 0.04, pbr: "shell" }),
    ell([0, 0.0, 1.04], [0.12 * hs, 0.04 * hs, 0.1 * hs], "#5a1410", { sub: true, k: 0.02, pbr: "wet" }),
    ell([0, -0.02, 0.88], [0.17 * hs, 0.08 * hs, 0.2 * hs], belly, { paint: true, k: 0.06 }),
    ...[0, 1, 2].map((i) => ell([0, 0.12 + i * 0.03, 0.55 + i * 0.12], [0.14 * hs, 0.03, 0.04], skinD, { paint: true, k: 0.03 })),
  ], 0.016);
  // SNAPSH_FID2: Turtle card = large round dark eyes + yellow pupils. BOULD_FID3: round orange eyes + dark pupils (no angry lids).
  const eyes = big
    ? [-1, 1].flatMap((s) => {
        // BOULD_FID3: round orange glow orbs + dark pupils proud of the surface (no angry/sleepy lids)
        const orb = surf(paint(sculpt([ell([0, 0, 0], [0.115, 0.115, 0.075], "#ff9020", { k: 0.035, pbr: "glow" })], 0.01), "#ff9020", 0.02, 13 + s), "glow");
        const pupil = surf(paint(sculpt([ell([0, 0, 0.055], [0.05, 0.055, 0.03], "#100804", { k: 0.015 })], 0.008), "#100804", 0.01, 15 + s), "wet");
        return [T(orb, s * 0.16 * hs, 0.19 * hs, 1.02), T(pupil, s * 0.16 * hs, 0.19 * hs, 1.02)];
      })
    : [-1, 1].flatMap((s) => {
        // SNAPSH_FID3: larger dark orbs + brighter yellow pupils (Turtle card)
        const orb = surf(paint(sculpt([ell([0, 0, 0], [0.105, 0.105, 0.07], "#141c0c", { k: 0.03, pbr: "wet" })], 0.01), "#141c0c", 0.015, 13 + s), "wet");
        const pupil = surf(paint(sculpt([ell([0, 0, 0.055], [0.05, 0.055, 0.032], "#ffe040", { k: 0.015, pbr: "glow" })], 0.008), "#ffe040", 0.01, 15 + s), "glow");
        const hi = surf(paint(sculpt([ell([0.025, 0.03, 0.06], [0.02, 0.016, 0.012], "#6a8050", { k: 0.01 })], 0.006), "#6a8050", 0.008, 17 + s), "wet");
        return [T(orb, s * 0.15 * hs, 0.18 * hs, 1.0), T(pupil, s * 0.15 * hs, 0.18 * hs, 1.0), T(hi, s * 0.15 * hs, 0.18 * hs, 1.0)];
      });
  const headG = merge([head, ...eyes]).scale(S, S, S);
  // body: four thick scaly legs with claws + a pointed tail (static under the shell)
  const legPrims: Prim[] = [];
  const claws: G[] = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const top: [number, number, number] = [sx * 0.46, -0.02, sz * 0.42], foot: [number, number, number] = [sx * 0.56, g0 + 0.06, sz * 0.5];
    const legR = big ? 0.20 : 0.16, legR2 = big ? 0.17 : 0.13;
    legPrims.push(cone(top, foot, legR, legR2, skin, { k: 0.04, lump: 0.01, freq: 18, groove: 0.4 }));
    // rocky knee plates (Giant Turtle card)
    if (big) {
      // BOULD_FID3: darker jagged rocky knee plates (Giant Turtle card — shell-like pads on front of thighs)
      const kx = (top[0] + foot[0]) * 0.48 + sx * 0.04;
      const ky = (top[1] + foot[1]) * 0.55 + 0.02;
      const kz = (top[2] + foot[2]) * 0.48 + sz * 0.04;
      legPrims.push(ell([kx, ky, kz], [0.18, 0.14, 0.18], "#4a3820", { k: 0.04, pbr: "stone", lump: 0.02, freq: 10 }));
      legPrims.push(ell([kx + sx * 0.02, ky - 0.08, kz + sz * 0.02], [0.14, 0.09, 0.14], "#2e2414", { k: 0.03, pbr: "stone", lump: 0.015, freq: 12 }));
      legPrims.push(ell([kx + sx * 0.06, ky - 0.02, kz + sz * 0.06], [0.08, 0.1, 0.08], "#5a4830", { k: 0.025, pbr: "stone" }));
    }
    legPrims.push(ell([foot[0], g0 + 0.05, foot[2] + 0.05], [big ? 0.18 : 0.15, 0.06, big ? 0.20 : 0.17], skinD, { k: 0.05 }));
    for (let i = -1; i <= 1; i++) claws.push(T(R(surf(paint(horn(0.025, 0.07, 0.3, 5), "#2a2018", 0.05, 20 + i), "tooth"), Math.PI / 2, 0, 0), foot[0] + i * 0.06, g0 + 0.03, foot[2] + 0.2));
  }
  legPrims.push(cone([0, -0.02, -0.6], [0, -0.1, -0.92], 0.1, 0.02, skin, { k: 0.05 }));
  const bodyG = merge([sculpt(legPrims, 0.02), ...claws]).scale(S, S, S);
  return {
    height: big ? 1.5 : 0.95,
    parts: [
      { name: "body", geo: bodyG, at: [0, bodyY, 0] },
      { name: "shell", geo: shellG, at: [0, big ? 0.08 : 0.05, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, big ? 0.05 : 0.05, 0], parent: "body" },
    ],
  };
}
export const snapshellFid = () => turtleFid(false); // SNAPSH_FID3: larger yellow pupils
export const boulderbackFid = () => turtleFid(true);

// ---------------------------------------------------------------- snakes
/** Run 177 SNAKE v2 (Payton): big coiled silhouette, scary open mouth, glowing yellow eyes, green + orange stripes — NOT a flat tube. */
type SnakePal = { back: string; belly: string; band: string; band2: string; eye: string; pattern: "diamond" | "band" | "rope"; fat: number; r: number[]; lens: number[]; headS: number; y0: number };
function snakeFid(p: SnakePal): ModelDef {
  const scales = p.pattern === "rope" ? { lump: 0.012, freq: 26, groove: 0.6 } : { lump: 0.006, freq: 28, groove: 0.45 };
  const seg = (i: number): G => {
    const r = p.r[i]! * p.fat, r1 = (p.r[i + 1] ?? p.r[i]! * 0.6) * p.fat, len = p.lens[i] ?? 0.5;
    const prims: Prim[] = [
      cone([0, 0, 0.06], [0, 0, -len], r, r1, p.back, { pbr: "chitin", ...scales }),
      ell([0, 0, 0], [r * 1.05, r * 1.02, r * 1.05], p.back, { k: 0.04, pbr: "chitin", ...scales }),
      cone([0, -r * 0.4, 0.06], [0, -r1 * 0.4, -len], r * 1.0, r1 * 1.0, p.belly, { paint: true, k: r * 0.3 }), // HISS_FID: wide gold underbelly
    ];
    // orange/contrast rings wrap the body (Payton: green and orange stripes)
    const n = Math.max(2, Math.round(len / (r * (p.pattern === "band" ? 0.85 : p.pattern === "diamond" ? 1.1 : 1.4))));
    for (let j = 0; j < n; j++) {
      const z = -((j + 0.5) / n) * len, rr = r + (r1 - r) * ((j + 0.5) / n);
      if (p.pattern === "diamond") {
        prims.push(ell([0, rr * 0.15, z], [rr * 1.12, rr * 0.95, rr * 0.28], j % 2 ? p.band : p.band2, { paint: true, k: rr * 0.1 }));
        prims.push(ell([0, rr * 0.7, z], [rr * 0.5, rr * 0.28, rr * 0.4], p.band, { paint: true, k: rr * 0.12, rot: [0, Math.PI / 4, 0] }));
      }
      if (p.pattern === "band") prims.push(ell([0, rr * 0.55, z], [rr * 1.0, rr * 0.5, rr * 0.22], j % 2 ? p.band : p.band2, { paint: true, k: rr * 0.08 })); // HISS_FID: dorsal edge bands
      if (p.pattern === "rope") prims.push(ell([Math.sin(j * 2.1) * rr * 0.6, rr * 0.6, z], [rr * 0.5, rr * 0.35, rr * 0.25], p.band, { paint: true, k: rr * 0.2, rot: [0, 0.7, 0.4] }));
    }
    if (i === p.lens.length) prims.push(cone([0, 0, -0.1], [0, 0.05, -r * 4], r * 0.9, 0.01, p.back, { k: 0.04, pbr: "chitin", ...scales }));
    return sculpt(prims, Math.max(0.014, r * 0.1));
  };
  // head: tall viper skull, heavy brow, BIG glowing yellow eyes, wide hinged open jaw + fangs + tongue
  const H = p.headS;
  const head = sculpt([
    ell([0, 0.05, 0.08], [0.24, 0.17, 0.28], p.back, { pbr: "chitin", ...scales }),
    cone([0, 0.02, 0.12], [0, -0.01, 0.5], 0.19, 0.08, p.back, { k: 0.07, pbr: "chitin", ...scales }),
    ...both([ell([0.15, 0.13, 0.2], [0.09, 0.055, 0.15], p.back, { k: 0.04, pbr: "chitin" })]), // brow ridges
    ell([0, 0.18, 0.12], [0.17, 0.045, 0.11], p.back, { k: 0.04, pbr: "chitin", rot: [-0.25, 0, 0] }), // brow ridge above eyes
    // lower jaw dropped wide open (Payton: scary open mouth)
    cone([0, -0.16, 0.06], [0, -0.28, 0.46], 0.14, 0.055, p.belly, { k: 0.04 }),
    ell([0, -0.1, 0.3], [0.16, 0.1, 0.2], "#6a0a0a", { sub: true, k: 0.03, pbr: "wet", rot: [0.4, 0, 0] }),
    ell([0, -0.04, 0.34], [0.12, 0.07, 0.14], "#c02828", { k: 0.03, pbr: "wet" }), // throat fill
    ell([0, 0.02, 0.22], [0.14, 0.05, 0.16], p.belly, { paint: true, k: 0.05 }), // yellow cheek/jaw hinge
    ell([0, 0.14, 0.0], [0.1, 0.05, 0.12], p.band, { paint: true, k: 0.04 }),
  ], 0.012);
  // yellow eyes with clear dark pupils (Snake card) — wet sclera + slight glow rim
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.095, 0.095, 0.085], p.eye, { k: 0.04, pbr: "wet" })], 0.01), p.eye, 0.02, 2 + s), "wet");
    const glow = surf(paint(sculpt([ell([0, 0, -0.02], [0.1, 0.1, 0.04], p.eye, { k: 0.03, pbr: "glow" })], 0.01), p.eye, 0.02, 8 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.06], [0.022, 0.06, 0.025], "#0a0804", { k: 0.012 })], 0.007), "#0a0804", 0.01, 3 + s), "wet"); // HISS_FID2: larger vertical slit
    return [
      T(R(orb, -0.12, s * 0.35, 0), s * 0.16, 0.13, 0.28),
      T(R(glow, -0.12, s * 0.35, 0), s * 0.16, 0.13, 0.28),
      T(R(pupil, -0.12, s * 0.35, 0), s * 0.16, 0.13, 0.28),
    ];
  });
  const fangs = [-1, 1].flatMap((s) => [
    T(R(surf(paint(horn(0.022, 0.14, -0.3, 6), "#f6eedc", 0.02, 5), "tooth"), Math.PI, 0, 0), s * 0.07, -0.02, 0.4), // upper
    T(R(surf(paint(horn(0.016, 0.08, 0.2, 5), "#f6eedc", 0.02, 6), "tooth"), 0, 0, 0), s * 0.06, -0.18, 0.36), // lower
  ]);
  const tongue = [-1, 1].map((s) => T(R(surf(paint(horn(0.014, 0.2, 0, 5), "#d02838", 0.04, 4), "wet"), Math.PI / 2, s * 0.3, 0), s * 0.018, -0.08, 0.48));
  const headG = merge([head, ...eyes, ...fangs, ...tongue]).scale(H, H, H);
  const parts: ModelDef["parts"] = [
    { name: "seg0", geo: seg(0), at: [0, p.y0, 0] },
    { name: "head", geo: headG, at: [0, 0.06, 0.08], parent: "seg0" },
  ];
  for (let i = 1; i <= p.lens.length; i++) parts.push({ name: `seg${i}`, geo: seg(i), at: [0, 0, -p.lens[i - 1]!], parent: `seg${i - 1}` });
  return { height: p.y0 * 4.5, parts };
}
// Hisslet (Snake card / HISS_FID4): teal-blue back + gold belly, dark dorsal blotches (no orange), scary open mouth
export const hissletFid = () =>
  snakeFid({ back: "#1a6a68", belly: "#ffd84a", band: "#0a3030", band2: "#061818", eye: "#ffe040", pattern: "diamond", fat: 0.95, r: [0.20, 0.20, 0.19, 0.17, 0.14, 0.11, 0.08], lens: [0.66, 0.64, 0.60, 0.56, 0.50, 0.44], headS: 1.18, y0: 0.14 }); // HISS_FID4: teal palette + smaller head/eyes vs card
// Coilcrusher (Giant Snake / COIL_FID2): thick coiled mass, gold belly, dark olive+black jagged bands, hooded head
export const coilcrusherFid = () => // COIL_FID3: muted olive camo + smaller head/eyes vs Giant Snake card
  snakeFid({ back: "#3a4a1a", belly: "#e8c040", band: "#1a2810", band2: "#0a1008", eye: "#ffe040", pattern: "diamond", fat: 1.05, r: [0.32, 0.32, 0.30, 0.28, 0.24, 0.20, 0.14], lens: [0.88, 0.86, 0.84, 0.80, 0.74, 0.68], headS: 1.18, y0: 0.22 });
// ROPE_FID3: Rope card — pretzel arches + bandage wraps + toothy mouth
export function ropesnapFid(): ModelDef {
  const rope = "#7a4a24", ropeL = "#a87848", ropeD = "#3a2210", wrap = "#c8a878", eyeC = "#1a1008";
  const RS = { lump: 0.014, freq: 16, groove: 0.55, pbr: "leather" as const };
  // one arch as a short chain of cones (keep counts low for SDF)
  const arch = (s: number): Prim[] => [
    cone([s * 0.08, 0.12, 0], [s * 0.36, 0.50, 0.04], 0.14, 0.12, rope, { k: 0.05, ...RS }),
    cone([s * 0.36, 0.50, 0.04], [s * 0.42, 0.88, 0], 0.12, 0.11, rope, { k: 0.05, ...RS }),
    cone([s * 0.42, 0.88, 0], [s * 0.18, 1.05, -0.02], 0.11, 0.12, ropeL, { k: 0.05, ...RS }),
    cone([s * 0.18, 1.05, -0.02], [s * 0.04, 0.55, 0.02], 0.12, 0.14, rope, { k: 0.05, ...RS }),
    ell([s * 0.38, 0.10, 0.02], [0.14, 0.08, 0.12], ropeD, { k: 0.04, ...RS }),
    // ROPE_FID3: bandage/segment wraps along the arch (Rope card)
    ell([s * 0.28, 0.35, 0.03], [0.13, 0.05, 0.13], wrap, { paint: true, k: 0.03 }),
    ell([s * 0.40, 0.70, 0.01], [0.11, 0.045, 0.11], wrap, { paint: true, k: 0.03 }),
    ell([s * 0.22, 0.95, -0.01], [0.11, 0.045, 0.11], wrap, { paint: true, k: 0.03 }),
  ];
  const knot = sculpt([
    ell([0, 0.40, 0], [0.24, 0.22, 0.24], rope, { k: 0.07, ...RS }),
    ell([0, 0.46, 0.10], [0.18, 0.14, 0.14], ropeL, { paint: true, k: 0.05 }),
    ell([0, 0.42, 0.0], [0.26, 0.06, 0.26], wrap, { paint: true, k: 0.04 }), // central wrap
    ...arch(-1),
    ...arch(1),
  ], 0.02);
  const face = sculpt([
    ell([0, 0.52, 0.20], [0.1, 0.09, 0.08], ropeD, { k: 0.025 }),
    ell([0, 0.46, 0.26], [0.09, 0.05, 0.06], "#2a1008", { sub: true, k: 0.02 }), // wider mouth cavity
    ell([0, 0.44, 0.22], [0.1, 0.04, 0.05], "#5a2010", { paint: true, k: 0.02 }),
  ], 0.012);
  const eyes = [-1, 1].map((s) =>
    T(surf(paint(sculpt([ell([0, 0, 0], [0.028, 0.028, 0.022], eyeC, { k: 0.01, pbr: "wet" })], 0.01), eyeC, 0.015, 2 + s), "wet"), s * 0.055, 0.56, 0.22));
  // ROPE_FID3: jagged teeth in the central mouth (card)
  const teeth = [...[-2, -1, 0, 1, 2].map((i) => {
    const g = surf(paint(horn(0.015, 0.055, 0, 4), "#e8d8b0", 0.03, 10 + i), "tooth");
    R(g, Math.PI, 0, 0);
    return T(g, i * 0.022, 0.48, 0.28);
  })];
  const bodyG = merge([knot, face, ...eyes, ...teeth]);
  const stub = () => sculpt([ell([0, 0, 0], [0.03, 0.03, 0.03], rope, { k: 0.008 })], 0.02);
  return {
    height: 1.25,
    parts: [
      { name: "seg0", geo: bodyG, at: [0, 0.05, 0] },
      { name: "head", geo: stub(), at: [0, 0.5, 0.18], parent: "seg0" },
      { name: "seg1", geo: stub(), at: [0, 0, -0.08], parent: "seg0" },
      { name: "seg2", geo: stub(), at: [0, 0, -0.04], parent: "seg1" },
      { name: "seg3", geo: stub(), at: [0, 0, -0.04], parent: "seg2" },
      { name: "seg4", geo: stub(), at: [0, 0, -0.04], parent: "seg3" },
      { name: "seg5", geo: stub(), at: [0, 0, -0.04], parent: "seg4" },
      { name: "seg6", geo: stub(), at: [0, 0, -0.04], parent: "seg5" },
    ],
  };
}
