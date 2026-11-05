/**
 * Run 177 BATCH 10 v2 (Payton): rebuilt from the compendium cards.
 *  - Whirlgust (Tornado card): a twisting spiral tornado — see-through swirling wind bands winding up a funnel,
 *    a darker churning core, glaring red eyes deep in the swirl, debris caught in the spin.
 *  - Bubble Clutch (Bubbles card): a big translucent bubble with a glossy rim, a mean little face floating inside
 *    (glowing eyes, fanged grin) and two smaller see-through bubbles stuck to it.
 *  - Finfolk Raider / Spearman (Zora / Zora Warrior cards): scary fish-men — big finned heads, huge fanged grins,
 *    yellow eyes, scaly blue-teal skin, orange fin crests and arm fins, webbed claws; the Spearman wears dark
 *    scale armour and carries a long barbed spear.
 * Same part names / pivots as the batch models, so poses and brains are unchanged. Forward +Z, up +Y.
 */
import * as THREE from "three";
import { eye, horn, limb, merge, paint, paint2, surf, blob } from "./foeGeo";
import { sculpt, ell, cone, box, type Prim } from "./foeSculpt";
import { both, leaf } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const stub = () => paint(blob(0.01, 0.01, 0.01, 99, 0), "#000000", 0, 99);
const TOOTH = "#f2ead2";

function fangs(n: number, span: number, len: number, dir: number, seed: number, bow = 0): G[] {
  return Array.from({ length: n }, (_, i) => {
    const h = Math.abs(Math.sin(i * 12.99 + seed * 78.2) * 43758.5) % 1;
    const u = i / (n - 1) - 0.5;
    const t = surf(paint(horn(0.014 + h * 0.008, len * (0.6 + h * 0.7) * (Math.abs(u) > 0.3 ? 1.3 : 1), 0, 4), TOOTH, 0.06, seed + i), "tooth");
    if (dir < 0) R(t, Math.PI, 0, 0);
    return T(t, u * span, 0, -Math.abs(u) * bow);
  });
}

// ---------------------------------------------------------------- Whirlgust
/** A flat ribbon winding up a widening helix (wind band). */
function windBand(turns: number, r0: number, r1: number, h: number, w: number, phase: number, c0: string, c1: string): G {
  const N = 90;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const a0 = new THREE.Color(c0), a1 = new THREE.Color(c1), c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = phase + u * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * Math.pow(u, 1.4);
    const y = u * h;
    const ww = w * (0.4 + u * 0.9);
    // ribbon tilts with the funnel wall
    const tilt = (r1 - r0) / h;
    for (const s of [-1, 1]) {
      const rr = r + s * ww * 0.5 * tilt;
      pos.push(Math.cos(a) * rr, y + s * ww * 0.5, Math.sin(a) * rr);
      c.copy(a0).lerp(a1, u).multiplyScalar(s > 0 ? 1.08 : 0.86);
      col.push(c.r, c.g, c.b);
    }
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return surf(g.toNonIndexed(), "wet");
}

export function whirlgustFid(): ModelDef {
  const H = 1.9;
  const bands: G[] = [];
  for (let i = 0; i < 7; i++) bands.push(windBand(2.2 + (i % 3) * 0.4, 0.05 + i * 0.01, 0.62 + (i % 2) * 0.16, H - (i % 3) * 0.12, 0.16 + (i % 2) * 0.06, (i / 7) * Math.PI * 2, "#9ab8d0", i % 2 ? "#eef6ff" : "#c8def0"));
  // churning inner core (opaque, darker), a lathe twisted by noise
  const core = sculpt([
    cone([0, 0.02, 0], [0, 0.7, 0], 0.05, 0.16, "#5a7690", { lump: 0.03, freq: 9, groove: 0.6 }),
    cone([0, 0.7, 0], [0, 1.55, 0], 0.16, 0.38, "#6c88a2", { k: 0.1, lump: 0.04, freq: 7, groove: 0.6 }),
    ell([0, 1.6, 0], [0.42, 0.12, 0.42], "#7f9ab2", { k: 0.1, lump: 0.03, freq: 8, groove: 0.5 }),
    ell([0, 1.1, 0.24], [0.16, 0.08, 0.08], "#1a2230", { sub: true, k: 0.04 }), // dark eye hollow
  ], 0.03);
  const eyes = [-1, 1].flatMap((s) => eye(0.055, "#ff3a1a", "#200404", 3 + s, s).map((g) => T(R(g, 0, s * 0.3, 0), s * 0.08, 1.12, 0.27)));
  const debris = Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.39, y = 0.25 + (i / 9) * 1.4, r = 0.2 + (y / H) * 0.55;
    return T(R(paint(i % 3 ? leaf(0.12, 0.06, 0.01, i % 2 ? "#6a8a30" : "#8a6a30") : blob(0.05, 0.04, 0.05, i, 0.2), i % 3 ? (i % 2 ? "#6a8a30" : "#8a6a30") : "#7a6a58", 0.1, 40 + i), i, a, i * 0.7), Math.cos(a) * r, y, Math.sin(a) * r);
  });
  return {
    height: 2.0,
    parts: [
      { name: "body", geo: merge([core, ...eyes, ...debris]), at: [0, 0, 0] },
      { name: "swirl", geo: merge(bands), at: [0, 0, 0], parent: "body", glass: true },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Bubble Clutch
export function bubbleclutchFid(): ModelDef {
  const skin = (r: number, seed: number) => {
    const g = new THREE.SphereGeometry(r, 28, 20);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + Math.sin(x * 9 + seed) * Math.sin(y * 7 + seed * 2) * 0.025;
      p.setXYZ(i, x * n, y * n * 0.96, z * n);
    }
    paint2(g, "#2a7ab8", "#bfeaff", -r, r, seed);
    return surf(g, "wet");
  };
  const main = skin(0.42, 1);
  const s1 = T(skin(0.2, 2), -0.4, -0.12, -0.12);
  const s2 = T(skin(0.15, 3), 0.36, 0.22, -0.2);
  // the face inside: dark wet mass with a glare and a fanged grin
  const face = sculpt([
    ell([0, 0, 0.05], [0.24, 0.22, 0.2], "#1a4a7a", { lump: 0.01, freq: 12 }),
    ell([0, -0.08, 0.2], [0.14, 0.06, 0.08], "#3a0a14", { sub: true, k: 0.02, pbr: "wet" }),
    ...both([ell([0.09, 0.07, 0.2], [0.06, 0.025, 0.04], "#0c1a2a", { k: 0.02, rot: [0, 0, -0.4] })]),
  ], 0.014);
  const eyes = [-1, 1].flatMap((s) => eye(0.05, "#ffde3a", "#100404", 5 + s, s).map((g) => T(g, s * 0.09, 0.03, 0.23)));
  const up = fangs(6, 0.2, 0.05, -1, 7, 0.04).map((g) => T(g, 0, -0.05, 0.25));
  const lo = fangs(5, 0.16, 0.04, 1, 9, 0.04).map((g) => T(g, 0, -0.12, 0.24));
  const mini = [-1, 1].map((s) => T(merge(eye(0.028, "#ffde3a", "#100404", 20 + s, s)), s * 0.03 + (s < 0 ? -0.4 : 0.36), s < 0 ? -0.1 : 0.24, s < 0 ? 0.05 : -0.08));
  const shine = T(R(paint(leaf(0.16, 0.05, 0.01, "#ffffff"), "#ffffff", 0, 30), 0, 0.4, 0.7), -0.2, 0.22, 0.34);
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: merge([face, ...eyes, ...up, ...lo, ...mini, surf(shine, "glow")]), at: [0, 0.45, 0] },
      { name: "bubble", geo: merge([main, s1, s2]), at: [0, 0, 0], parent: "body", glass: true },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Finfolk
function finfolkFid(spear: boolean): ModelDef {
  const sk = spear ? "#2a5a9a" : "#2a8aa0", skD = spear ? "#1a3466" : "#185a6a", belly = spear ? "#9ab8d8" : "#bfe0c8";
  const fin = spear ? "#d84a3a" : "#f08a2a", finD = spear ? "#8a2a20" : "#b05a1a", armor = "#2a3448", armorL = "#4a5a78";
  // head (pivot at neck): big wide skull flowing into a backward fin-tail, giant grin
  const head = sculpt([
    ell([0, 0.1, 0.0], [0.22, 0.2, 0.22], sk, { lump: 0.004, freq: 22, groove: 0.3 }),
    ell([0, 0.02, 0.1], [0.24, 0.13, 0.17], sk, { k: 0.08 }),
    cone([0, 0.2, -0.1], [0, 0.05, -0.48], 0.14, 0.04, sk, { k: 0.1 }), // fish head-tail sweeping back
    ...both([ell([0.1, 0.16, 0.16], [0.07, 0.035, 0.05], skD, { k: 0.03, rot: [0, 0, -0.4] })]), // brow
    ell([0, -0.04, 0.2], [0.19, 0.06, 0.07], "#3a0a10", { sub: true, k: 0.02, pbr: "wet" }), // the grin
    ell([0, -0.1, 0.12], [0.18, 0.06, 0.12], belly, { paint: true, k: 0.04 }),
    ...both([ell([0.18, -0.02, 0.05], [0.02, 0.05, 0.03], skD, { paint: true, k: 0.01 })]), // gills
  ], 0.013);
  const crest = T(R(leaf(0.42, 0.22, 0.02, fin, 0.0, finD), 0, Math.PI / 2, 0.6), 0, 0.28, 0.02);
  const sideFins = [-1, 1].map((s) => T(R(leaf(0.24, 0.14, 0.015, fin, 0.0, finD), 0, s < 0 ? Math.PI : 0, s * 0.5), s * 0.2, 0.08, -0.06));
  const eyes = [-1, 1].flatMap((s) => eye(0.055, "#ffd21e", "#140404", 3 + s, s).map((g) => T(R(g, 0, s * 0.35, 0), s * 0.11, 0.08, 0.2)));
  const up = fangs(9, 0.32, 0.05, -1, 11, 0.08).map((g) => T(g, 0, -0.015, 0.24));
  const lo = fangs(8, 0.28, 0.045, 1, 13, 0.08).map((g) => T(g, 0, -0.075, 0.23));
  const headG = merge([head, crest, ...sideFins, ...eyes, ...up, ...lo]);
  // torso (pivot at hips): lean, hunched, scaly; armour plates for the Spearman, a sash for the Raider
  const torsoP: Prim[] = [
    ell([0, 0.5, 0.03], [0.22, 0.2, 0.15], sk, { rot: [0.3, 0, 0], lump: 0.004, freq: 26, groove: 0.35 }),
    ell([0, 0.3, 0.05], [0.14, 0.14, 0.11], belly, { k: 0.1 }),
    ell([0, 0.12, 0.02], [0.15, 0.1, 0.12], sk, { k: 0.08 }),
    ...both([ell([0.22, 0.6, 0.0], [0.08, 0.07, 0.075], sk, { k: 0.06 })]),
    cone([0, 0.62, 0.0], [0, 0.8, 0.1], 0.07, 0.06, sk, { k: 0.06 }),
    ...[0, 1, 2].map((i): Prim => ell([0, 0.36 + i * 0.08, 0.14], [0.1, 0.012, 0.03], skD, { paint: true, k: 0.01 })),
    box([0, 0.16, 0], [0.155, 0.03, 0.125], spear ? armor : "#5a3a20", { rad: 0.02, k: 0.015, pbr: "leather" }),
    ell([0, 0.06, 0.07], [0.1, 0.09, 0.05], spear ? armor : "#7a5a30", { k: 0.03, pbr: "leather" }),
  ];
  if (spear) torsoP.push(
    ell([0, 0.5, 0.05], [0.235, 0.19, 0.16], armor, { k: 0.015, pbr: "shell", rot: [0.3, 0, 0] }),
    ...both([ell([0.24, 0.64, 0.0], [0.11, 0.07, 0.1], armorL, { k: 0.02, pbr: "shell", rot: [0, 0, -0.4] })]),
    ...[0, 1, 2].map((i): Prim => ell([0, 0.36 + i * 0.09, 0.17], [0.16 - i * 0.01, 0.025, 0.04], armorL, { paint: true, k: 0.01 })),
  );
  else torsoP.push(cone([0.18, 0.62, 0.1], [-0.14, 0.18, 0.13], 0.03, 0.03, "#8a3020", { k: 0.01, pbr: "cloth" })); // sash
  const torso = sculpt(torsoP, 0.016);
  const backFin = T(R(leaf(0.34, 0.2, 0.02, fin, 0.0, finD), 0, Math.PI / 2, 1.9), 0, 0.68, -0.14);
  const torsoG = merge([torso, backFin]);
  const armFor = (m: number) => {
    const ps: Prim[] = [
      ell([0, 0, 0], [0.06, 0.06, 0.06], sk, {}),
      cone([0, 0, 0], [0, -0.3, 0.02], 0.052, 0.04, sk, { k: 0.03, lump: 0.003, freq: 26 }),
      cone([0, -0.3, 0.02], [0, -0.55, 0.07], 0.04, 0.032, sk, { k: 0.02 }),
      ell([0, -0.6, 0.08], [0.055, 0.06, 0.05], skD, { k: 0.03 }),
      ...[-1, 0, 1].map((i): Prim => cone([i * 0.025, -0.63, 0.09], [i * 0.035, -0.72, 0.13], 0.016, 0.012, skD, { k: 0.01 })),
    ];
    if (spear) ps.push(cone([0, -0.3, 0.02], [0, -0.48, 0.05], 0.05, 0.045, armorL, { k: 0.01, pbr: "shell" }));
    const armFin = T(R(leaf(0.3, 0.12, 0.015, fin, 0.0, finD), 0, Math.PI / 2, -1.9), 0, -0.3, -0.04);
    const claws = [-1, 0, 1].map((i) => T(R(surf(paint(horn(0.011, 0.055, -0.6, 4), "#101418", 0.04, 50 + i), "tooth"), Math.PI * 0.8, 0, 0), i * 0.035, -0.73, 0.14));
    return merge([sculpt(ps, 0.011), armFin, ...claws]);
  };
  let armR = armFor(-1);
  if (spear) {
    const sp = merge([
      T(paint(limb(0.022, 0.022, 1.7, 5), "#4a3420", 0.06, 30), 0, 1.1, 0),
      T(surf(paint(horn(0.06, 0.32, 0, 4), "#c8d0d8", 0.04, 31), "metal"), 0, 1.1, 0),
      ...[-1, 1].map((s) => T(R(surf(paint(horn(0.025, 0.12, 0, 3), "#c8d0d8", 0.04, 32), "metal"), 0, 0, s * 2.5), s * 0.05, 1.12, 0)),
    ]);
    T(sp, 0, -0.2, 0.12); // held upright like the card
    armR = merge([armR, sp]);
  } else {
    // jagged bone knife
    const kn = T(R(surf(paint(horn(0.04, 0.34, 0.3, 4), "#e8dcc0", 0.05, 33), "bone"), Math.PI / 2, 0, 0), 0, -0.68, 0.14);
    armR = merge([armR, kn]);
  }
  const leg = sculpt([
    cone([0, 0, 0], [0, -0.16, 0.1], 0.075, 0.055, sk, { lump: 0.003, freq: 24 }),
    cone([0, -0.16, 0.1], [0, -0.38, -0.01], 0.05, 0.036, sk, { k: 0.03 }),
    ell([0, -0.4, 0.08], [0.07, 0.025, 0.13], skD, { k: 0.03 }),
  ], 0.012);
  const toeFin = T(R(leaf(0.18, 0.1, 0.01, fin, 0.0, finD), 0, -Math.PI / 2, 0), 0, -0.4, 0.12);
  const legG = merge([leg, toeFin]);
  return {
    height: spear ? 1.95 : 1.8,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.86, 0.12], parent: "body" },
      { name: "armL", geo: armFor(1), at: [-0.28, 0.6, 0], parent: "body" },
      { name: "armR", geo: armR, at: [0.28, 0.6, 0], parent: "body" },
      { name: "legL", geo: legG.clone(), at: [-0.13, 0.02, 0], parent: "body" },
      { name: "legR", geo: legG, at: [0.13, 0.02, 0], parent: "body" },
    ],
  };
}
export const finfolkFidR = () => finfolkFid(false);
export const finfolkFidS = () => finfolkFid(true);
