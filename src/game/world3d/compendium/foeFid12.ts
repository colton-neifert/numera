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
  // WHIRL_FID3: Tornado card — soft S-curve funnel + wispy wind flecks; NO face/debris.
  const H = 1.75;
  const bands: G[] = [];
  for (let i = 0; i < 12; i++) {
    bands.push(
      windBand(
        2.5 + (i % 3) * 0.32,
        0.028 + i * 0.007,
        0.82 + (i % 2) * 0.2,
        H - (i % 4) * 0.07,
        0.12 + (i % 3) * 0.045,
        (i / 12) * Math.PI * 2,
        i % 2 ? "#9cc8f0" : "#6aa0e0",
        i % 2 ? "#eef6ff" : "#c8e4ff",
      ),
    );
  }
  // WHIRL_FID3: tiny white wind flecks around the funnel (card)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const y = 0.3 + (i % 5) * 0.28;
    const r = 0.35 + (i % 3) * 0.2;
    bands.push(sculpt([ell([Math.cos(a) * r, y, Math.sin(a) * r], [0.04, 0.03, 0.04], "#eef6ff", { k: 0.02, pbr: "glow" })], 0.01));
  }
  const cap = sculpt([
    ell([0, H - 0.02, 0], [0.78, 0.07, 0.78], "#5a98d8", { k: 0.08, lump: 0.018, freq: 6, groove: 0.35 }),
    ell([0, H + 0.02, 0], [0.58, 0.05, 0.58], "#8abef0", { k: 0.06, lump: 0.012, freq: 5 }),
  ], 0.02);
  // WHIRL_FID3: slight S-curve offset in the core column
  const core = sculpt([
    cone([0.08, 0.0, -0.04], [0.04, 0.55, 0.06], 0.028, 0.13, "#7aa0c8", { lump: 0.02, freq: 9, groove: 0.45 }),
    cone([0.04, 0.55, 0.06], [-0.05, 1.35, -0.02], 0.13, 0.4, "#8ab0d8", { k: 0.1, lump: 0.028, freq: 7, groove: 0.45 }),
    ell([-0.02, 1.45, 0], [0.48, 0.09, 0.48], "#a0c4e8", { k: 0.1, lump: 0.02, freq: 7, groove: 0.35 }),
    ell([0, 1.52, 0], [0.3, 0.11, 0.3], "#ffe090", { k: 0.06, pbr: "glow" }),
    ell([0, 1.58, 0], [0.16, 0.06, 0.16], "#fff6c8", { k: 0.04, pbr: "glow" }),
  ], 0.028);
  return {
    height: 2.0,
    parts: [
      { name: "body", geo: merge([core, cap]), at: [0, 0, 0] },
      { name: "swirl", geo: merge(bands), at: [0, 0, 0], parent: "body", glass: true },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Bubble Clutch
export function bubbleclutchFid(): ModelDef {
  // Run 177 BUBBLE_FID: Payton Bubbles card — cute translucent blue cluster, soft purple face, no fangs.
  const skin = (r: number, seed: number, c0 = "#4aa8e0", c1 = "#d8f2ff") => {
    const g = new THREE.SphereGeometry(r, 28, 20);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + Math.sin(x * 9 + seed) * Math.sin(y * 7 + seed * 2) * 0.025;
      p.setXYZ(i, x * n, y * n * 0.96, z * n);
    }
    paint2(g, c0, c1, -r, r, seed);
    return surf(g, "wet");
  };
  // BUBBLE_FID3: floating cluster (pose zeros body.y) — bake lift into mesh; denser satellite bubbles
  const lift = 0.55;
  const main = T(skin(0.44, 1, "#3a98d8", "#c8ecff"), 0, lift, 0);
  const s1 = T(skin(0.24, 2, "#4aa8e0", "#d8f2ff"), -0.4, lift + 0.05, -0.08);
  const s2 = T(skin(0.18, 3, "#5ab4e8", "#e0f6ff"), 0.4, lift + 0.22, -0.16);
  const s3 = T(skin(0.13, 4, "#6ac0f0", "#e8f8ff"), 0.22, lift - 0.22, 0.14);
  const s4 = T(skin(0.11, 5, "#70c8f4", "#f0fbff"), -0.28, lift + 0.28, 0.12);
  // Soft purple face mass inside (card)
  const face = sculpt([
    ell([0, lift + 0.02, 0.06], [0.22, 0.2, 0.18], "#3a2a78", { lump: 0.012, freq: 10 }),
    ell([0, lift - 0.05, 0.2], [0.14, 0.04, 0.045], "#2a1a58", { k: 0.025 }),
  ], 0.012);
  const eyes = [-1, 1].map((s) => T(surf(paint(sculpt([ell([0, 0, 0], [0.045, 0.055, 0.03], "#1a1028", { k: 0.02, pbr: "wet" })], 0.008), "#1a1028", 0.01, 5 + s), "wet"), s * 0.08, lift + 0.06, 0.22));
  const shine = T(R(paint(leaf(0.18, 0.06, 0.01, "#ffffff"), "#ffffff", 0, 30), 0, 0.45, 0.7), -0.18, lift + 0.24, 0.36);
  const droplets = Array.from({ length: 7 }, (_, i) => {
    const a = i * 1.05;
    return T(skin(0.04 + (i % 3) * 0.012, 10 + i, "#a8dcff", "#ffffff"), Math.cos(a) * 0.58, lift + Math.sin(a * 1.3) * 0.28, Math.sin(a) * 0.42);
  });
  return {
    height: 1.2,
    parts: [
      { name: "body", geo: merge([face, ...eyes, surf(shine, "glow"), ...droplets]), at: [0, 0, 0] },
      { name: "bubble", geo: merge([main, s1, s2, s3, s4]), at: [0, 0, 0], parent: "body", glass: true },
      { name: "wingL", geo: stub(), at: [0, 0, 0], parent: "body" },
      { name: "wingR", geo: stub(), at: [0, 0, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Finfolk
/**
 * Run 177 FINFOLK_FID (Payton concept): sleek blue fish/goblin — pointed crest + side fins, round yellow eyes,
 * open mouth with NO shark teeth row, lean humanoid (no ball-joint limbs). Spearman: teal pauldron, chest strap,
 * brown belt, blue tunic + greaves, dark shaft spear with guard + LARGE wide steel blade.
 * Colors sampled from Payton's concept PNG. Forward +Z, up +Y.
 */
function finfolkFid(spear: boolean): ModelDef {
  // Concept hex (sampled): head #3a78c8, belly #a8c8e8, eye #ffd21e, crest #2f6ab8,
  // tunic #1e3a68, pauldron #6a9a98, strap #1a2540, belt #6a4428, limb #5a8aaa, greave #243a5a,
  // shaft #1a1e28, blade #c8d4e0, guard #2a3038.
  const sk = spear ? "#3a78c8" : "#2a8aa0";
  const skD = spear ? "#2a5688" : "#185a6a";
  const belly = spear ? "#a8c8e8" : "#bfe0c8";
  const limbC = spear ? "#5a8aaa" : "#3a9ab0";
  const crest = spear ? "#2f6ab8" : "#f08a2a";
  const crestD = spear ? "#1e4a88" : "#b05a1a";
  const tunic = "#1e3a68";
  const pauldron = "#6a9a98";
  const pauldronL = "#8ab8b0";
  const strap = "#1a2540";
  const belt = "#6a4428";
  const buckle = "#c4a060";
  const greave = "#243a5a";
  const shaft = "#1a1e28";
  const blade = "#c8d4e0";
  const guard = "#2a3038";
  const mouth = "#1a2030";

  // Head: spearman = sleek Payton concept; raider = squat wide Zora-card head (Payton sheet).
  const head = spear
    ? sculpt([
        ell([0, 0.08, 0.02], [0.16, 0.15, 0.18], sk, { lump: 0.003, freq: 24, groove: 0.25 }),
        cone([0, 0.1, 0.08], [0, 0.04, 0.28], 0.12, 0.08, sk, { k: 0.06 }),
        ell([0, -0.02, 0.12], [0.13, 0.08, 0.12], belly, { paint: true, k: 0.04 }),
        ell([0, 0.0, 0.22], [0.09, 0.045, 0.05], mouth, { sub: true, k: 0.02, pbr: "wet" }),
        ...both([ell([0.09, 0.14, 0.1], [0.05, 0.03, 0.05], skD, { k: 0.03, rot: [0, 0, -0.35] })]),
        ...both([ell([0.15, 0.02, 0.04], [0.015, 0.04, 0.025], skD, { paint: true, k: 0.01 })]),
      ], 0.012)
    : sculpt([
        // Run 177 FINFOLK_RAIDER_FID: wide squat head, pale belly, open toothy grin (Zora card).
        ell([0, 0.06, 0.04], [0.24, 0.18, 0.22], sk, { lump: 0.004, freq: 18, groove: 0.3 }),
        ell([0, -0.04, 0.1], [0.2, 0.12, 0.16], belly, { paint: true, k: 0.05 }),
        ell([0, -0.02, 0.24], [0.14, 0.07, 0.06], mouth, { sub: true, k: 0.02, pbr: "wet" }),
        ...both([ell([0.12, 0.12, 0.14], [0.06, 0.04, 0.05], skD, { k: 0.03, rot: [0, 0, -0.3] })]),
        ...both([ell([0.2, 0.0, 0.06], [0.02, 0.05, 0.03], skD, { paint: true, k: 0.01 })]),
      ], 0.012);
  const crestG = spear
    ? T(R(leaf(0.36, 0.16, 0.018, crest, 0.0, crestD), 0, Math.PI / 2, 0.15), 0, 0.26, -0.02)
    : T(R(leaf(0.28, 0.14, 0.02, crest, 0.0, crestD), 0, Math.PI / 2, 0.2), 0, 0.22, -0.02);
  const sideFins = [-1, 1].map((s) =>
    T(R(leaf(spear ? 0.2 : 0.24, spear ? 0.11 : 0.13, 0.014, crest, 0.0, crestD), 0, s < 0 ? Math.PI : 0, s * (spear ? 0.55 : 0.7)), s * (spear ? 0.17 : 0.22), spear ? 0.06 : 0.04, -0.04),
  );
  // FINRAIDER_FID2: Zora card = large round yellow glow eyes (no angry lids). Spearman keeps prior.
  // FINRAIDER_FID2 / FINSPEAR_FID2: large round yellow glow eyes (Zora cards), no angry lids
  const eyes = [-1, 1].flatMap((s) => {
    const er = spear ? 0.072 : 0.095;
    const orb = surf(paint(sculpt([ell([0, 0, 0], [er, er, er * 0.7], "#ffd21e", { k: 0.03, pbr: "glow" })], 0.01), "#ffd21e", 0.02, 3 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, er * 0.5], [er * 0.32, er * 0.42, er * 0.22], "#141008", { k: 0.012 })], 0.008), "#141008", 0.01, 5 + s), "wet");
    const x = spear ? 0.10 : 0.13, y = spear ? 0.10 : 0.10, z = spear ? 0.20 : 0.22;
    return [T(orb, s * x, y, z), T(pupil, s * x, y, z)];
  });
  const teeth = spear ? [] : fangs(5, 0.18, 0.04, -1, 8, 0.035).map((g) => T(g, 0, -0.02, 0.26));
  const headG = merge([head, crestG, ...sideFins, ...eyes, ...teeth]);

  // Torso: spearman lean; raider squat/barrel (Zora card).
  const torsoP: Prim[] = spear
    ? [
        ell([0, 0.48, 0.02], [0.18, 0.18, 0.13], sk, { rot: [0.15, 0, 0], lump: 0.003, freq: 26, groove: 0.3 }),
        ell([0, 0.28, 0.03], [0.12, 0.12, 0.1], belly, { k: 0.08 }),
        ell([0, 0.1, 0.01], [0.13, 0.09, 0.11], sk, { k: 0.06 }),
        ...both([ell([0.18, 0.56, 0.0], [0.07, 0.06, 0.065], sk, { k: 0.05 })]),
        cone([0, 0.58, 0.0], [0, 0.78, 0.06], 0.06, 0.055, sk, { k: 0.05 }),
      ]
    : [
        ell([0, 0.36, 0.04], [0.28, 0.22, 0.2], sk, { rot: [0.1, 0, 0], lump: 0.004, freq: 18, groove: 0.3 }),
        ell([0, 0.2, 0.06], [0.22, 0.16, 0.16], belly, { k: 0.06 }),
        ell([0, 0.06, 0.02], [0.2, 0.1, 0.15], sk, { k: 0.05 }),
        ...both([ell([0.26, 0.42, 0.0], [0.1, 0.09, 0.1], sk, { k: 0.04 })]),
        cone([0, 0.48, 0.0], [0, 0.62, 0.05], 0.1, 0.08, sk, { k: 0.04 }),
      ];
  if (spear) {
    torsoP.push(
      // blue tunic shell
      ell([0, 0.46, 0.02], [0.195, 0.175, 0.14], tunic, { k: 0.012, pbr: "cloth", rot: [0.15, 0, 0] }),
      // left teal pauldron only (concept)
      ell([-0.22, 0.6, 0.02], [0.11, 0.07, 0.1], pauldron, { k: 0.02, pbr: "shell", rot: [0.1, 0.2, 0.45] }),
      ell([-0.24, 0.62, 0.04], [0.06, 0.04, 0.06], pauldronL, { paint: true, k: 0.015 }),
      // diagonal chest strap
      cone([-0.12, 0.62, 0.1], [0.12, 0.22, 0.12], 0.028, 0.028, strap, { k: 0.01, pbr: "leather" }),
      // brown belt + buckle
      box([0, 0.16, 0], [0.15, 0.028, 0.12], belt, { rad: 0.015, k: 0.012, pbr: "leather" }),
      box([0, 0.16, 0.12], [0.028, 0.028, 0.012], buckle, { rad: 0.006, k: 0.005, pbr: "metal" }),
      ell([0, 0.05, 0.06], [0.09, 0.07, 0.04], tunic, { k: 0.025, pbr: "cloth" }),
    );
  } else {
    torsoP.push(
      cone([0.16, 0.6, 0.08], [-0.12, 0.16, 0.1], 0.028, 0.028, "#8a3020", { k: 0.01, pbr: "cloth" }),
      box([0, 0.16, 0], [0.14, 0.025, 0.11], "#5a3a20", { rad: 0.015, k: 0.012, pbr: "leather" }),
    );
  }
  const torso = sculpt(torsoP, 0.014);
  const backFin = T(R(leaf(0.28, 0.14, 0.016, crest, 0.0, crestD), 0, Math.PI / 2, 1.85), 0, 0.58, -0.12);
  const torsoG = merge([torso, backFin]);

  // Arms: continuous tapered cones (NO shoulder balls). Webbed hands.
  const armFor = (m: number) => {
    const ps: Prim[] = [
      cone([0, 0.02, 0], [0, -0.3, 0.02], 0.045, 0.036, limbC, { k: 0.02 }),
      cone([0, -0.3, 0.02], [0, -0.56, 0.05], 0.034, 0.028, limbC, { k: 0.015 }),
      cone([0, -0.56, 0.05], [0, -0.62, 0.07], 0.028, 0.032, skD, { k: 0.015 }),
      // webbed fingers (flat, not claws)
      ...[-1, 0, 1].map((i): Prim => cone([i * 0.022, -0.6, 0.08], [i * 0.04, -0.72, 0.14], 0.014, 0.01, skD, { k: 0.008 })),
      ell([0, -0.66, 0.1], [0.05, 0.01, 0.04], skD, { paint: true, k: 0.008 }), // webbing
    ];
    if (spear) ps.push(cone([0, -0.28, 0.02], [0, -0.46, 0.04], 0.042, 0.04, tunic, { k: 0.01, pbr: "cloth" }));
    const armFin = T(R(leaf(0.22, 0.09, 0.012, crest, 0.0, crestD), 0, Math.PI / 2, -1.7), 0, -0.28, -0.03);
    return merge([sculpt(ps, 0.01), armFin]);
  };
    let armR = armFor(-1);
  if (spear) {
    // limb() hangs down from its origin; flip so the spear stands upright in the hand.
    // Grip near y=-0.55 (hand), tip rises above the head.
    const shaftG = T(R(paint(limb(0.02, 0.022, 1.4, 6), shaft, 0.05, 30), Math.PI, 0, 0), 0.02, -0.55, 0.12);
    const guardBar = T(R(surf(paint(limb(0.012, 0.012, 0.18, 5), guard, 0.04, 31), "metal"), 0, 0, Math.PI / 2), 0.02, 0.82, 0.12);
    const bladeG = sculpt([
      // Broad leaf blade (concept: large wide steel, not a thin cone)
      ell([0, 0.2, 0], [0.16, 0.28, 0.011], blade, { k: 0.008, pbr: "metal" }),
      ell([0, 0.2, 0.008], [0.04, 0.24, 0.006], "#e8eef4", { paint: true, k: 0.006 }), // center ridge highlight
      cone([0, 0.44, 0], [0, 0.62, 0], 0.08, 0.004, blade, { k: 0.008, pbr: "metal" }),
      ell([0, 0.02, 0], [0.06, 0.05, 0.012], blade, { k: 0.008, pbr: "metal" }),
    ], 0.007);
    const tip = T(bladeG, 0.02, 0.84, 0.12);
    armR = merge([armR, shaftG, guardBar, tip]);
  } else {
    const kn = T(R(surf(paint(horn(0.035, 0.3, 0.25, 4), "#e8dcc0", 0.05, 33), "bone"), Math.PI / 2, 0, 0), 0, -0.62, 0.12);
    armR = merge([armR, kn]);
  }

  // Legs: tapered cones into greaves (spearman) / bare (raider). No ball hips.
  const leg = sculpt([
    cone([0, 0.02, 0], [0, -0.2, 0.06], 0.065, 0.048, limbC, { lump: 0.002, freq: 24 }),
    cone([0, -0.2, 0.06], [0, -0.42, 0.0], 0.045, 0.034, limbC, { k: 0.025 }),
    ...(spear
      ? [
          cone([0, -0.28, 0.04], [0, -0.46, 0.02], 0.05, 0.042, greave, { k: 0.015, pbr: "shell" }) as Prim,
          ell([0, -0.44, 0.06], [0.055, 0.022, 0.1], greave, { k: 0.02, pbr: "shell" }) as Prim,
        ]
      : [ell([0, -0.44, 0.06], [0.055, 0.022, 0.1], skD, { k: 0.02 }) as Prim]),
  ], 0.011);
  const toeFin = T(R(leaf(0.14, 0.08, 0.01, crest, 0.0, crestD), 0, -Math.PI / 2, 0), 0, -0.44, 0.1);
  const legG = merge([leg, toeFin]);
  // FINRAIDER_FID3: squat Zora body — seat head on neck (was floating at 0.86)
  return {
    height: spear ? 1.95 : 1.7,
    parts: [
      { name: "body", geo: torsoG, at: [0, spear ? 0.42 : 0.38, 0] },
      { name: "head", geo: headG, at: [0, spear ? 0.86 : 0.68, spear ? 0.1 : 0.08], parent: "body" },
      { name: "armL", geo: armFor(1), at: [spear ? -0.26 : -0.30, spear ? 0.58 : 0.48, 0], parent: "body" },
      { name: "armR", geo: armR, at: [spear ? 0.26 : 0.30, spear ? 0.58 : 0.48, 0], parent: "body" },
      { name: "legL", geo: legG.clone(), at: [spear ? -0.12 : -0.14, 0.02, 0], parent: "body" },
      { name: "legR", geo: legG, at: [spear ? 0.12 : 0.14, 0.02, 0], parent: "body" },
    ],
  };
}
export const finfolkFidR = () => finfolkFid(false);
export const finfolkFidS = () => finfolkFid(true);
