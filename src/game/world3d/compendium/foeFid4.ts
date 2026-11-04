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
function turtleFid(big: boolean): ModelDef {
  const S = big ? 1.5 : 1;
  const bodyY = big ? 0.55 : 0.4;
  const g0 = -bodyY / S; // ground in body space (unscaled)
  const shellC = big ? "#6a6a3a" : "#4a7a2e", seam = big ? "#4a3a22" : "#7a4a1e", plateHi = big ? "#8a8048" : "#6a9a3a";
  const skin = big ? "#7a9440" : "#9ab040", skinD = big ? "#4a6024" : "#5a7a24", belly = "#e8d498", beak = "#3a2a18";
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
  const head = sculpt([
    cone([0, 0.0, 0.45], [0, 0.1, 0.82], 0.15, 0.13, skin, { lump: 0.006, freq: 24, groove: 0.3 }),
    ell([0, 0.13, 0.92], [0.2, 0.17, 0.24], skin, { k: 0.08, lump: 0.004, freq: 20 }),
    ell([0, 0.24, 0.98], [0.17, 0.05, 0.12], skinD, { k: 0.05, rot: [-0.3, 0, 0] }),
    cone([0, 0.12, 1.02], [0, 0.04, 1.16], 0.1, 0.035, beak, { k: 0.04, pbr: "shell" }),
    ell([0, 0.0, 1.04], [0.12, 0.04, 0.1], "#5a1410", { sub: true, k: 0.02, pbr: "wet" }),
    ell([0, -0.02, 0.88], [0.17, 0.08, 0.2], belly, { paint: true, k: 0.06 }),
    ...[0, 1, 2].map((i) => ell([0, 0.12 + i * 0.03, 0.55 + i * 0.12], [0.14, 0.03, 0.04], skinD, { paint: true, k: 0.03 })),
  ], 0.016);
  const eyes = [-1, 1].flatMap((s) => eye(0.065, "#ffd020", "#100804", 13 + s, s).map((g) => T(R(g, 0, s * 0.55, 0), s * 0.15, 0.2, 1.0)));
  const headG = merge([head, ...eyes]).scale(S, S, S);
  // body: four thick scaly legs with claws + a pointed tail (static under the shell)
  const legPrims: Prim[] = [];
  const claws: G[] = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const top: [number, number, number] = [sx * 0.46, -0.02, sz * 0.42], foot: [number, number, number] = [sx * 0.56, g0 + 0.06, sz * 0.5];
    legPrims.push(cone(top, foot, 0.16, 0.13, skin, { k: 0.04, lump: 0.01, freq: 18, groove: 0.4 }));
    legPrims.push(ell([foot[0], g0 + 0.05, foot[2] + 0.05], [0.15, 0.06, 0.17], skinD, { k: 0.05 }));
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
export const snapshellFid = () => turtleFid(false);
export const boulderbackFid = () => turtleFid(true);

// ---------------------------------------------------------------- snakes
type SnakePal = { back: string; belly: string; band: string; band2: string; eye: string; pattern: "diamond" | "band" | "rope"; fat: number; r: number[]; lens: number[]; headS: number; y0: number };
function snakeFid(p: SnakePal): ModelDef {
  const scales = p.pattern === "rope" ? { lump: 0.012, freq: 26, groove: 0.6 } : { lump: 0.004, freq: 40, groove: 0.3 };
  const seg = (i: number): G => {
    const r = p.r[i]! * p.fat, r1 = (p.r[i + 1] ?? p.r[i]! * 0.6) * p.fat, len = p.lens[i] ?? 0.5;
    const prims: Prim[] = [
      cone([0, 0, 0.06], [0, 0, -len], r, r1, p.back, { pbr: "chitin", ...scales }),
      ell([0, 0, 0], [r * 1.02, r * 1.0, r * 1.02], p.back, { k: 0.04, pbr: "chitin", ...scales }),
      cone([0, -r * 0.7, 0.06], [0, -r1 * 0.7, -len], r * 0.62, r1 * 0.62, p.belly, { paint: true, k: r * 0.25 }),
    ];
    const n = Math.max(1, Math.round(len / (r * (p.pattern === "band" ? 1.1 : 1.6))));
    for (let j = 0; j < n; j++) {
      const z = -((j + 0.5) / n) * len, rr = r + (r1 - r) * ((j + 0.5) / n);
      if (p.pattern === "diamond") prims.push(ell([0, rr * 0.85, z], [rr * 0.55, rr * 0.3, rr * 0.5], p.band, { paint: true, k: rr * 0.15, rot: [0, Math.PI / 4, 0] }));
      if (p.pattern === "band") prims.push(ell([0, rr * 0.25, z], [rr * 1.15, rr * 0.95, rr * 0.3], j % 2 ? p.band : p.band2, { paint: true, k: rr * 0.1 }));
      if (p.pattern === "rope") prims.push(ell([Math.sin(j * 2.1) * rr * 0.6, rr * 0.6, z], [rr * 0.5, rr * 0.35, rr * 0.25], p.band, { paint: true, k: rr * 0.2, rot: [0, 0.7, 0.4] }));
    }
    if (i === p.lens.length) prims.push(cone([0, 0, -0.1], [0, 0.05, -r * 4], r * 0.9, 0.01, p.back, { k: 0.04, pbr: "chitin", ...scales }));
    return sculpt(prims, Math.max(0.014, r * 0.1));
  };
  // head: a wedge viper skull with brow ridges, glaring eyes, open red mouth, two long fangs and a forked tongue
  const H = p.headS;
  const head = sculpt([
    ell([0, 0.02, 0.12], [0.2, 0.13, 0.24], p.back, { pbr: "chitin", ...scales }),
    cone([0, 0.02, 0.14], [0, 0.0, 0.42], 0.15, 0.08, p.back, { k: 0.07, pbr: "chitin", ...scales }),
    ...both([ell([0.12, 0.1, 0.24], [0.07, 0.04, 0.12], p.back, { k: 0.04, pbr: "chitin" })]),
    cone([0, -0.07, 0.1], [0, -0.11, 0.38], 0.1, 0.06, p.belly, { k: 0.04 }),
    ell([0, -0.05, 0.3], [0.12, 0.05, 0.16], "#a01a1a", { sub: true, k: 0.02, pbr: "wet", rot: [0.2, 0, 0] }),
    ell([0, 0.12, 0.04], [0.08, 0.04, 0.1], p.band, { paint: true, k: 0.04 }),
  ], 0.012);
  const eyes = [-1, 1].flatMap((s) => eye(0.05, p.eye, "#0c0a04", 2 + s, s).map((g) => T(R(g, 0, s * 0.75, 0), s * 0.13, 0.08, 0.26)));
  const fangs = [-1, 1].map((s) => T(R(surf(paint(horn(0.018, 0.1, -0.25, 6), "#f6eedc", 0.02, 5), "tooth"), Math.PI, 0, 0), s * 0.07, -0.05, 0.36));
  const tongue = [-1, 1].map((s) => T(R(surf(paint(horn(0.012, 0.16, 0, 5), "#d02838", 0.04, 4), "wet"), Math.PI / 2, s * 0.25, 0), s * 0.015, -0.05, 0.42));
  const headG = merge([head, ...eyes, ...fangs, ...tongue]).scale(H, H, H);
  const parts: ModelDef["parts"] = [
    { name: "seg0", geo: seg(0), at: [0, p.y0, 0] },
    { name: "head", geo: headG, at: [0, 0.04, 0.06], parent: "seg0" },
  ];
  for (let i = 1; i <= p.lens.length; i++) parts.push({ name: `seg${i}`, geo: seg(i), at: [0, 0, -p.lens[i - 1]!], parent: `seg${i - 1}` });
  return { height: p.y0 * 3, parts };
}
export const hissletFid = () =>
  snakeFid({ back: "#1e8a7a", belly: "#e8d060", band: "#0e2a24", band2: "#0e2a24", eye: "#ffd020", pattern: "diamond", fat: 1.25, r: [0.2, 0.19, 0.16, 0.12], lens: [0.62, 0.62, 0.58], headS: 1.35, y0: 0.2 });
export const coilcrusherFid = () =>
  snakeFid({ back: "#2e4a16", belly: "#e8c860", band: "#d89a1a", band2: "#1a2a0c", eye: "#ffe040", pattern: "band", fat: 1.1, r: [0.32, 0.3, 0.26, 0.22, 0.16], lens: [0.72, 0.7, 0.66, 0.6], headS: 2.0, y0: 0.32 });
export const ropesnapFid = () =>
  snakeFid({ back: "#8a5a2e", belly: "#c8a070", band: "#4a2e14", band2: "#4a2e14", eye: "#ff4a1e", pattern: "rope", fat: 1.15, r: [0.17, 0.16, 0.13, 0.1], lens: [0.52, 0.5, 0.46], headS: 1.15, y0: 0.17 });
