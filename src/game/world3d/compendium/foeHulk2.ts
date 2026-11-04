/**
 * Run 177 HULK v2: the rock golems rebuilt from many faceted rock plates (foeRock.ts) instead of smooth lathed blobs.
 * Magmahulk (Volcanic Golem card), Rubblehulk (Rock Golem), Cairn Titan (Stone Talus), Thornhulk (stone-leaf Plant
 * Golem), Mossgolem (moss Plant Golem). Same part names / pivots as before, so foeBrain / CompendiumFoes are untouched;
 * the knuckle-walk pose lives in foePose ("rockgolem" branch). Forward +Z, up +Y, feet at y = 0.
 */
import * as THREE from "three";
import { merge, petal, paint, surf } from "./foeGeo";
import { knuckles, pal, shell, stone, type Ell, type V3 } from "./foeRock";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type ColFn = (n: THREE.Vector3, p: THREE.Vector3, k: number) => string;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

type Kit = { col: ColFn; core: string | ((y: number) => string); corePbr: "glow" | "ember" | "stone"; cover: number; thick: number; dens: number; seam: string; seamPbr: "glow" | "ember" | "stone" };
/** plates on one mass: count scales with its surface (dens plates per m^2) */
function mass(e: Ell, kit: Kit, seed: number, extra: Partial<Parameters<typeof shell>[1]> = {}): G[] {
  const [a, b, c] = e.r;
  const area = 4 * Math.PI * Math.pow((Math.pow(a * b, 1.6) + Math.pow(a * c, 1.6) + Math.pow(b * c, 1.6)) / 3, 1 / 1.6);
  const n = Math.max(6, Math.round(area * kit.dens));
  return shell(e, { n, seed, col: kit.col, core: kit.core, corePbr: kit.corePbr, seam: kit.seam, seamPbr: kit.seamPbr, cover: kit.cover, thick: kit.thick, ...extra });
}

type Body = {
  kit: Kit; seed: number; hipY: number; shoulder: V3; hip: V3; head: V3;
  torso: Ell[]; skull: Ell; jaw?: Ell; upper: Ell; fore: Ell; fist: Ell; thigh: Ell; foot: Ell;
  knuckle: { n: number; w: number; y: number; z: number; s: number; col: string };
  eye: { col: string; x: number; y: number; z: number; r: number };
  brow: string;
  extra?: { body?: G[]; head?: G[]; arm?: G[]; leg?: G[] };
};

/** The shared hulk rig: torso masses, a low heavy-browed head, long arms with knuckle fists, short thick legs. */
function hulk(b: Body): ModelDef {
  const k = b.kit;
  const bodyG = merge([...b.torso.flatMap((e, i) => mass(e, k, b.seed + i * 17)), ...(b.extra?.body ?? [])]);
  const [ex, ey, ez] = [b.eye.x, b.eye.y, b.eye.z];
  const eyes = [-1, 1].map((s) => stone([s * ex, ey, ez], [b.eye.r * 1.2, b.eye.r * 0.6, b.eye.r * 0.6], b.seed + 300 + s, b.eye.col, { pbr: "glow", jit: 0.12 }));
  // a heavy brow: three angular chunks shading the eyes (eyes peer out from under it)
  const brow = [-1, 0, 1].map((i) => stone([i * ex * 1.05, ey + b.eye.r * 1.15, ez + 0.015 - Math.abs(i) * 0.03], [ex * 0.75, b.eye.r * 0.85, b.eye.r * 1.4], b.seed + 310 + i, b.brow, { rot: [0.25, 0, -i * 0.28], jit: 0.18 }));
  const headG = merge([...mass(b.skull, k, b.seed + 200), ...(b.jaw ? mass(b.jaw, k, b.seed + 230) : []), ...eyes, ...brow, ...(b.extra?.head ?? [])]);
  const arm = (side: number) => merge([
    ...mass(b.upper, k, b.seed + 400 + side),
    ...mass(b.fore, k, b.seed + 420 + side),
    ...mass(b.fist, k, b.seed + 440 + side),
    ...knuckles(b.knuckle.n, b.knuckle.w, b.knuckle.y, b.knuckle.z, b.knuckle.s, b.seed + 460 + side, b.knuckle.col),
    ...(b.extra?.arm ?? []).map((g) => g.clone()),
  ]);
  const leg = (side: number) => merge([...mass(b.thigh, k, b.seed + 500 + side), ...mass(b.foot, k, b.seed + 520 + side), ...(b.extra?.leg ?? []).map((g) => g.clone())]);
  const [sx, sy, sz] = b.shoulder, [hx, hy, hz] = b.hip;
  return {
    height: b.hipY + Math.max(...b.torso.map((e) => e.c[1] + e.r[1])),
    parts: [
      { name: "body", geo: bodyG, at: [0, b.hipY, 0] },
      { name: "head", geo: headG, at: b.head, parent: "body" },
      { name: "armL", geo: arm(-1), at: [-sx, sy, sz], parent: "body" },
      { name: "armR", geo: arm(1), at: [sx, sy, sz], parent: "body" },
      { name: "legL", geo: leg(-1), at: [-hx, hy, hz], parent: "body" },
      { name: "legR", geo: leg(1), at: [hx, hy, hz], parent: "body" },
    ],
  };
}

/** Gorilla proportions shared by Magmahulk / Thornhulk / Mossgolem (scaled per species). */
function gorilla(kit: Kit, seed: number, s = 1): Omit<Body, "knuckle" | "eye" | "brow" | "kit" | "seed"> {
  const S = (v: V3): V3 => [v[0] * s, v[1] * s, v[2] * s];
  const E = (c: V3, r: V3, rot?: V3): Ell => ({ c: S(c), r: S(r), rot });
  return {
    hipY: 0.56 * s, shoulder: S([0.9, 0.98, 0.06]), hip: S([0.34, 0.04, -0.04]), head: S([0, 1.0, 0.5]),
    torso: [
      E([0, 0.14, -0.06], [0.46, 0.3, 0.38]), // pelvis
      E([0, 0.48, 0.06], [0.56, 0.4, 0.46]), // belly
      E([0, 0.86, 0.12], [0.74, 0.44, 0.54]), // barrel chest
      E([-0.66, 1.0, 0.04], [0.38, 0.34, 0.4]), E([0.66, 1.0, 0.04], [0.38, 0.34, 0.4]), // shoulder boulders
      E([0, 1.12, -0.16], [0.5, 0.3, 0.42]), // hunched upper back
    ],
    skull: E([0, 0.06, 0.02], [0.28, 0.25, 0.3]),
    // no jaw / mouth — Payton: rock golems get only small subtle eye glints
    upper: E([0, -0.3, 0], [0.25, 0.38, 0.27]),
    fore: E([0, -0.86, 0.04], [0.3, 0.38, 0.32]),
    fist: E([0, -1.27, 0.08], [0.28, 0.19, 0.3]),
    thigh: E([0, -0.2, 0], [0.27, 0.26, 0.28]),
    foot: E([0, -0.45, 0.07], [0.27, 0.13, 0.33]),
  };
}

/** Magmahulk: black volcanic rock plates over a molten core — glowing orange-yellow cracks, tiny eye glints. */
export function magmahulk2(): ModelDef {
  const rock = pal("#2a231f", "#1e1916", "#332822", "#241d19", "#3a2c24");
  const kit: Kit = {
    col: (n, _p, k) => rock(k),
    // dark basalt inside — orange only on the plate walls (lava cracks), not a cream fill
    core: "#1a100c",
    corePbr: "stone", cover: 1.05, thick: 0.5, dens: 10, seam: "#ff8a18", seamPbr: "ember",
  };
  const g = gorilla(kit, 11);
  // a glowing chest fissure + smouldering seams on the knuckles
  const chestGlow = [0, 1, 2].map((i) => stone([(i - 1) * 0.16, 0.86 + (i % 2) * 0.12, 0.66], [0.06, 0.16, 0.04], 70 + i, "#ffd040", { pbr: "glow", rot: [0, 0, (i - 1) * 0.5] }));
  return hulk({
    ...g, kit, seed: 11,
    knuckle: { n: 4, w: 0.34, y: -1.4, z: 0.18, s: 0.1, col: "#2a221e" },
    // tiny lava pinpricks under the brow (not big cartoon eyes)
    eye: { col: "#ffc040", x: 0.1, y: 0.07, z: 0.28, r: 0.028 },
    brow: "#1a1512",
    extra: { body: chestGlow },
  });
}

/** Thornhulk: brown stone-leaf plates with leafy fronds, a glowing core gem in the chest. Subtle eyes. */
export function thornhulk2(): ModelDef {
  const st = pal("#7a5a3a", "#6a4e32", "#86664a", "#5e442c", "#735638");
  const kit: Kit = { col: (_n, _p, k) => st(k), core: "#2a1c10", corePbr: "stone", cover: 1.08, thick: 0.45, dens: 8, seam: "#3a2814", seamPbr: "stone" };
  const g = gorilla(kit, 23, 0.92);
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    const l = surf(paint(petal(0.14, 0.42, 0.18, 4), i % 2 ? "#4a6a2a" : "#5a7a30", 0.06, 40 + i), "skin");
    R(l, -0.9, a, 0);
    return T(l, Math.sin(a) * 0.45, 1.05 + (i % 3) * 0.06, Math.cos(a) * 0.38 - 0.1);
  });
  const gem = stone([0, 0.62, 0.55], [0.09, 0.1, 0.06], 60, "#ffd040", { pbr: "glow", detail: 1 });
  return hulk({
    ...g, kit, seed: 23,
    knuckle: { n: 3, w: 0.3, y: -1.3, z: 0.17, s: 0.1, col: "#5e442c" },
    eye: { col: "#ff9a40", x: 0.1, y: 0.07, z: 0.27, r: 0.026 },
    brow: "#4a3622",
    extra: { body: [...leaves, gem] },
  });
}

/** Mossgolem: rock chunks blanketed in moss on every upward face, bark-brown undersides, a glowing ember core. */
export function mossgolem2(): ModelDef {
  const moss = pal("#3f7a2a", "#356a24", "#4a8a30", "#2e5e20");
  const under = pal("#4a4030", "#3c3428", "#554a36");
  const kit: Kit = { col: (n, _p, k) => (n.y > -0.15 ? moss(k) : under(k)), core: "#1a2410", corePbr: "stone", cover: 1.1, thick: 0.45, dens: 8, seam: "#2e2a1e", seamPbr: "stone" };
  const g = gorilla(kit, 37, 0.9);
  const tufts = Array.from({ length: 7 }, (_, i) => {
    const l = surf(paint(petal(0.1, 0.3, 0.3, 4), i % 2 ? "#4a8a30" : "#5a9a38", 0.06, 50 + i), "fur");
    R(l, -0.5, 0, (i - 3) * 0.32);
    return T(l, (i - 3) * 0.08, 0.22, -0.05);
  });
  const core = stone([0, 0.66, 0.52], [0.1, 0.1, 0.06], 61, "#ff7020", { pbr: "glow", detail: 1 });
  return hulk({
    ...g, kit, seed: 37,
    knuckle: { n: 3, w: 0.28, y: -1.25, z: 0.16, s: 0.09, col: "#3c3428" },
    eye: { col: "#ff6a30", x: 0.095, y: 0.07, z: 0.26, r: 0.024 },
    brow: "#2e5e20",
    extra: { body: [core], head: tufts },
  });
}

/** Rubblehulk: one big round boulder body of many grey stone blocks, dark eye holes with a yellow glint, stubby legs. */
export function rubblehulk2(): ModelDef {
  const grey = pal("#8a8676", "#7a766a", "#9a9686", "#6e6a5e", "#85806e");
  const kit: Kit = { col: (_n, _p, k) => grey(k), core: "#2a2822", corePbr: "stone", cover: 1.08, thick: 0.5, dens: 9, seam: "#4a463c", seamPbr: "stone" };
  const E = (c: V3, r: V3): Ell => ({ c, r });
  const holes = [-1, 1].map((s) => stone([s * 0.17, 0.12, 0.44], [0.08, 0.07, 0.05], 80 + s, "#141210", { jit: 0.15 }));
  const glint = stone([0.17, 0.12, 0.48], [0.028, 0.024, 0.02], 85, "#ffd040", { pbr: "glow" });
  return hulk({
    kit, seed: 47, hipY: 0.42, shoulder: [0.78, 0.62, 0.0], hip: [0.3, 0.02, 0], head: [0, 0.75, 0.3],
    torso: [E([0, 0.55, 0], [0.8, 0.72, 0.72]), E([0, 0.12, 0.02], [0.55, 0.3, 0.5])],
    // the face is part of the boulder: the "head" is a brow ledge with eye holes set into the front
    skull: E([0, 0.06, 0.32], [0.3, 0.16, 0.14]),
    upper: E([0, -0.22, 0], [0.24, 0.28, 0.26]),
    fore: E([0, -0.6, 0.04], [0.26, 0.26, 0.27]),
    fist: E([0, -0.92, 0.06], [0.26, 0.17, 0.28]),
    thigh: E([0, -0.14, 0], [0.24, 0.2, 0.26]),
    foot: E([0, -0.32, 0.06], [0.26, 0.11, 0.3]),
    knuckle: { n: 3, w: 0.28, y: -1.02, z: 0.16, s: 0.1, col: "#6e6a5e" },
    eye: { col: "#2a2016", x: 0.17, y: 0.0, z: 0.4, r: 0.0001 },
    brow: "#6e6a5e",
    extra: { head: [...holes, glint] },
  });
}

/** Cairn Titan: an upright humanoid of stacked angular stones, rock head with tiny orange eye glints, chunky fists, ore on its back. */
export function cairntitan2(): ModelDef {
  const grey = pal("#8a8678", "#7a7668", "#6a665a", "#948f80");
  const kit: Kit = { col: (_n, _p, k) => grey(k), core: "#2e2c26", corePbr: "stone", cover: 1.08, thick: 0.6, dens: 5, seam: "#4e4a40", seamPbr: "stone" };
  const E = (c: V3, r: V3, rot?: V3): Ell => ({ c, r, rot });
  const ore = [0, 1, 2].map((i) => stone([(i - 1) * 0.14, 1.12 + (i % 2) * 0.12, -0.5], [0.09, 0.13, 0.07], 90 + i, "#40e0ff", { pbr: "glow", rot: [0.3, 0, (i - 1) * 0.4] }));
  const spikes = [-1, 1].map((s) => stone([s * 0.62, 1.42, -0.05], [0.12, 0.2, 0.12], 95 + s, "#5a564a", { rot: [0, 0, -s * 0.4] }));
  return hulk({
    kit, seed: 59, hipY: 0.9, shoulder: [0.78, 1.25, 0.0], hip: [0.3, 0.0, 0], head: [0, 1.55, 0.08],
    torso: [
      E([0, 0.1, 0], [0.46, 0.24, 0.36]), // hip stone
      E([0, 0.5, 0.02], [0.5, 0.26, 0.38], [0, 0.3, 0]), // belly stone
      E([0, 0.98, 0.04], [0.7, 0.34, 0.46], [0, -0.2, 0.05]), // chest slab
      E([-0.56, 1.22, 0], [0.3, 0.26, 0.32]), E([0.56, 1.22, 0], [0.3, 0.26, 0.32]), // shoulder stones
    ],
    skull: E([0, 0.12, 0], [0.3, 0.26, 0.28]),
    upper: E([0, -0.28, 0], [0.22, 0.32, 0.24]),
    fore: E([0, -0.78, 0.03], [0.25, 0.3, 0.26]),
    fist: E([0, -1.16, 0.06], [0.28, 0.2, 0.28]),
    thigh: E([0, -0.32, 0], [0.24, 0.34, 0.26]),
    foot: E([0, -0.74, 0.08], [0.26, 0.16, 0.34]),
    knuckle: { n: 3, w: 0.3, y: -1.28, z: 0.15, s: 0.11, col: "#6a665a" },
    eye: { col: "#ff8a20", x: 0.11, y: 0.12, z: 0.27, r: 0.028 },
    brow: "#5a564a",
    extra: { body: [...ore, ...spikes] },
  });
}
