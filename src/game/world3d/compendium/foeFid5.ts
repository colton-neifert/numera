/**
 * Run 177 FIDELITY pass, part 5: the bugs — Shellbug (Beetle card), Ironback (Iron Beetle card), Grit Ant (Giant Ant
 * card), Stingtail (Scorpion card). Glossy sculpted shells with seams and stripes, segmented sculpted legs.
 * Same part names / pivots as the batch models so poses and brains are unchanged.
 */
import * as THREE from "three";
import { horn, merge, paint, surf, type PbrKind } from "./foeGeo";
import { sculpt, ell, cone, type Prim } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

/** One side of insect legs: knees up and out, feet on the ground (y = ground in part space). */
export function bugLegs(s: number, zs: number[], reach: number, kneeH: number, ground: number, r: number, col: string, joint: string, tip: string, pbr: PbrKind = "chitin", x0 = 0.18): G {
  const prims: Prim[] = [];
  const claws: G[] = [];
  zs.forEach((z, i) => {
    const f = ((i / Math.max(1, zs.length - 1)) - 0.5) * -1.3;
    const dx = Math.cos(f), dz = Math.sin(f);
    const root: V3 = [s * x0, 0, z];
    const knee: V3 = [s * (x0 + dx * reach * 0.62), kneeH, z + dz * reach * 0.6];
    const foot: V3 = [s * (x0 + dx * reach * 0.9), ground + r * 0.5, z + dz * reach * 1.0];
    prims.push(cone(root, knee, r, r * 0.8, col, { pbr, k: 0.02 }));
    prims.push(ell(knee, [r * 0.95, r * 0.95, r * 0.95], joint, { k: 0.02, pbr }));
    prims.push(cone(knee, foot, r * 0.8, r * 0.35, col, { pbr, k: 0.02 }));
    const c = surf(paint(horn(r * 0.4, r * 2.2, 0.4, 5), tip, 0.04, 40 + i), "tooth");
    R(c, Math.PI / 2, 0, 0);
    R(c, 0, s * (Math.PI / 2 - f) * 0.6, 0);
    claws.push(T(c, foot[0], foot[1] - r * 0.2, foot[2]));
  });
  return merge([sculpt(prims, Math.max(0.012, r * 0.35)), ...claws]);
}

// ---------------------------------------------------------------- beetles
function beetleFid(iron: boolean): ModelDef {
  const S = iron ? 1.15 : 1;
  const bodyY = iron ? 0.42 : 0.38;
  const g = -bodyY / S;
  // SHELL_FID3: gold-accent head vs Beetle card (iron keeps stone grey)
  const shellC = iron ? "#1e1c22" : "#1a1612", stripe = iron ? "#d07a1a" : "#e0a020", head = iron ? "#5a5650" : "#c89628", legC = iron ? "#5a4a40" : "#3a2a20";
  // body (pivot at the hips): dark segmented belly, thorax shield, a heavy head with glaring eyes, mandibles / horn
  const body = sculpt([
    ell([0, -0.06, -0.05], [0.42, 0.18, 0.56], "#2a221c", { pbr: "chitin" }),
    ...[0, 1, 2, 3].map((i) => ell([0, -0.14, 0.2 - i * 0.18], [0.36 - i * 0.02, 0.04, 0.06], "#4a3a2a", { paint: true, k: 0.02 })),
    ell([0, 0.06, 0.5], [0.34, 0.2, 0.2], shellC, { k: 0.05, pbr: "shell" }),
    ell([0, 0.02, 0.7], [0.26, 0.17, 0.16], head, { k: 0.05, pbr: iron ? "stone" : "shell" }),
    ...(iron ? [ell([0, -0.02, 0.84], [0.12, 0.05, 0.04], "#1a0a08", { sub: true, k: 0.02 }), ...both([ell([0.1, 0.05, 0.82], [0.07, 0.06, 0.04], "#0c0a08", { sub: true, k: 0.02 })])] : [
      // SHELL_FID3: brighter gold face plate / thorax trim (Beetle card)
      ell([0, 0.08, 0.62], [0.28, 0.06, 0.14], stripe, { paint: true, k: 0.03 }),
    ]),
    ell([0, 0.12, 0.5], [0.36, 0.035, 0.2], stripe, { paint: true, k: 0.02 }),
  ], 0.018);
  // IRONB_FID2: larger glowing yellow-orange orbs. SHELL_FID3: round yellow glow eyes (no angry lids).
  const eyes = iron
    ? [-1, 1].flatMap((s) => {
        // IRONB_FID3: slightly larger orbs + clearer pupils
        const orb = surf(paint(sculpt([ell([0, 0, 0], [0.105, 0.105, 0.075], "#ffb020", { k: 0.03, pbr: "glow" })], 0.01), "#ffb020", 0.02, 3 + s), "glow");
        const pupil = surf(paint(sculpt([ell([0, 0, 0.05], [0.038, 0.045, 0.025], "#100804", { k: 0.012 })], 0.008), "#100804", 0.01, 5 + s), "wet");
        return [T(orb, s * 0.15, 0.08, 0.82), T(pupil, s * 0.15, 0.08, 0.82)];
      })
    : [-1, 1].flatMap((s) => {
        const orb = surf(paint(sculpt([ell([0, 0, 0], [0.09, 0.09, 0.065], "#ffcc20", { k: 0.03, pbr: "glow" })], 0.01), "#ffcc20", 0.02, 3 + s), "glow");
        const pupil = surf(paint(sculpt([ell([0, 0, 0.05], [0.028, 0.035, 0.018], "#100804", { k: 0.01 })], 0.008), "#100804", 0.01, 5 + s), "wet");
        return [T(orb, s * 0.14, 0.08, 0.82), T(pupil, s * 0.14, 0.08, 0.82)];
      });
  const mand = [-1, 1].map((s) => T(R(surf(paint(horn(0.04, 0.2, 0.25 * s, 6), "#1a120c", 0.04, 6), "tooth"), Math.PI / 2, 0, -s * 0.5), s * 0.1, -0.06, 0.82));
  const hornG = iron ? [] : [T(R(surf(paint(horn(0.05, 0.24, 0.45, 7), "#2a221c", 0.04, 7), "shell"), 0.7, 0, 0), 0, 0.12, 0.8)];
  const antennae = [-1, 1].map((s) => {
    const a = sculpt([cone([0, 0, 0], [s * 0.12, 0.2, 0.18], 0.015, 0.012, "#2a2018"), cone([s * 0.12, 0.2, 0.18], [s * 0.2, 0.26, 0.3], 0.012, 0.03, "#2a2018", { k: 0.01 })], 0.01);
    return T(a, s * 0.12, 0.12, 0.78);
  });
  const bodyG = merge([body, ...eyes, ...mand, ...hornG, ...antennae]).scale(S * 1.12, S * 1.12, S * 1.12).translate(0, -0.1, 0);
  // shell (child: lifts / flips): two glossy domed wing-cases with a centre seam, gold side stripes, ridge lines
  const shell = sculpt([
    ell([0, 0.04, -0.06], [0.48, 0.36, 0.6], shellC, { pbr: "shell" }),
    ell([0, -0.3, -0.06], [0.6, 0.3, 0.7], shellC, { sub: true, k: 0.04 }),
    ell([0, 0.4, -0.06], [0.025, 0.06, 0.62], "#060404", { sub: true, k: 0.015 }),
    ...both([
      // SHELL_FID2 / IRONB_FID3: thicker/brighter gold side stripes
      ell([0.42, 0.06, -0.06], [iron ? 0.075 : 0.085, iron ? 0.085 : 0.09, 0.58], stripe, { paint: true, k: 0.02, rot: [0, 0, 0.6] }),
      ell([0.22, 0.31, 0.1], [iron ? 0.055 : 0.055, iron ? 0.055 : 0.055, 0.32], stripe, { paint: true, k: 0.02, rot: [0, 0, 0.3] }),
      ...(iron ? [
        ell([0.3, 0.26, -0.2], [0.06, 0.06, 0.32], stripe, { paint: true, k: 0.02, rot: [0, 0, 0.4] }),
        ell([0.36, 0.18, 0.15], [0.05, 0.05, 0.28], "#f0a028", { paint: true, k: 0.02, rot: [0, 0, 0.5] }), // IRONB_FID3 brighter accent
      ] : [
        ell([0.32, 0.22, -0.18], [0.05, 0.05, 0.28], stripe, { paint: true, k: 0.02, rot: [0, 0, 0.35] }),
      ]),
    ]),
    ...(iron ? [0, 1, 2].map((i) => ell([0, 0.2, 0.26 - i * 0.3], [0.5, 0.25, 0.025], "#0a0a0c", { paint: true, k: 0.01 })) : []),
  ], 0.018);
  const shellG = merge([shell]).scale(S * 1.12, S * 1.12, S * 1.12).translate(0, -0.1, 0);
  // IRONB_FID2: thicker stocky plated legs vs thin spindles (Iron Beetle card)
  const legs = (s: number) => bugLegs(s, [0.34, 0.0, -0.34], iron ? 0.46 : 0.5, iron ? 0.22 : 0.2, g + 0.02, iron ? 0.11 : 0.065, legC, iron ? "#6a5a50" : "#2a201a", "#1a120c", iron ? "metal" : "chitin", iron ? 0.28 : 0.3).scale(S, S, S);
  return {
    height: iron ? 1.05 : 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, bodyY, 0] },
      { name: "shell", geo: shellG, at: [0, iron ? 0.1 : 0.08, -0.04], parent: "body" },
      { name: "legsL", geo: legs(-1), at: [0, -0.02, 0], parent: "body" },
      { name: "legsR", geo: legs(1), at: [0, -0.02, 0], parent: "body" },
    ],
  };
}
export const shellbugFid = () => beetleFid(false); // SHELL_FID3: round yellow eyes + gold head
export const ironbackFid = () => beetleFid(true); // IRONB_FID3: brighter gold + bigger glow eyes

// ---------------------------------------------------------------- Grit Ant (sheet: Giant Ant)
export function gritantFid(): ModelDef { // GRIT_FID3: thorax back spikes + bigger dark mandibles (Giant Ant card)
  const red = "#b02a18", redD = "#5a140c", hi = "#e05a30";
  const body = sculpt([
    ell([0, 0.02, 0.02], [0.2, 0.17, 0.3], red, { pbr: "shell", rot: [-0.2, 0, 0] }),
    cone([0, 0.02, -0.25], [0, 0.04, -0.4], 0.08, 0.08, redD, { k: 0.04, pbr: "shell" }),
    ell([0, 0.12, -0.8], [0.36, 0.3, 0.46], red, { k: 0.06, pbr: "shell" }),
    ...[0, 1, 2].map((i) => ell([0, 0.12, -0.62 - i * 0.18], [0.38, 0.32, 0.03], redD, { paint: true, k: 0.02 })),
    ell([0, 0.36, -0.7], [0.2, 0.06, 0.24], hi, { paint: true, k: 0.06 }),
    // GRIT_FID3: dark curved back spikes arching over thorax (Giant Ant card)
    ...[-1, 0, 1].map((s): Prim => cone([s * 0.06, 0.22, -0.05], [s * 0.1, 0.42, -0.28], 0.04, 0.01, redD, { k: 0.02, pbr: "shell" })),
    ...[-1, 1].map((s): Prim => cone([s * 0.1, 0.18, 0.05], [s * 0.16, 0.36, -0.12], 0.03, 0.008, "#2a0c08", { k: 0.015, pbr: "shell" })),
  ], 0.018);
  const head = sculpt([
    ell([0, 0.02, 0.1], [0.25, 0.22, 0.22], red, { pbr: "shell" }),
    ell([0, -0.08, 0.24], [0.14, 0.06, 0.06], "#200606", { sub: true, k: 0.02 }),
  ], 0.014);
  // GRIT_FID2: Giant Ant card — large round dark-yellow glow orbs (no angry lids)
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.10, 0.10, 0.07], "#e0a018", { k: 0.03, pbr: "glow" })], 0.01), "#e0a018", 0.02, 6 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.045], [0.035, 0.045, 0.02], "#1a0c04", { k: 0.012 })], 0.008), "#1a0c04", 0.01, 8 + s), "wet");
    return [T(orb, s * 0.16, 0.07, 0.24), T(pupil, s * 0.16, 0.07, 0.24)];
  });
  // GRIT_FID3: bigger darker serrated mandibles
  const mand = [-1, 1].map((s) => {
    const m = sculpt([
      cone([0, 0, 0], [s * -0.08, -0.05, 0.26], 0.06, 0.022, "#2a0c08", { pbr: "shell" }),
      cone([s * -0.08, -0.05, 0.26], [s * -0.16, -0.06, 0.34], 0.022, 0.008, "#1a0604", { k: 0.01, pbr: "shell" }),
    ], 0.01);
    return T(m, s * 0.1, -0.08, 0.24);
  });
  const ant = [-1, 1].map((s) => {
    const a = sculpt([cone([0, 0, 0], [s * 0.1, 0.32, 0.04], 0.022, 0.018, redD), cone([s * 0.1, 0.32, 0.04], [s * 0.2, 0.36, 0.22], 0.018, 0.014, redD, { k: 0.01 })], 0.01);
    return T(a, s * 0.1, 0.16, 0.16);
  });
  const headG = merge([head, ...eyes, ...mand, ...ant]).scale(1.15, 1.15, 1.15);
  const legs = (s: number) => bugLegs(s, [0.15, 0, -0.15], 0.62, 0.3, -0.48, 0.055, red, redD, "#1a0604", "shell", 0.12);
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: body, at: [0, 0.5, 0] },
      { name: "head", geo: headG, at: [0, 0.08, 0.36], parent: "body" },
      { name: "legsL", geo: legs(-1), at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: legs(1), at: [0, 0, 0], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Stingtail (sheet: Scorpion)
export function stingtailFid(): ModelDef { // STING_FID3: skull face plate + round yellow eyes (Scorpion card)
  const shell = "#4a3020", plate = "#6a4830", belly = "#d8c8a0", dark = "#1e140c", amber = "#a87840", bone = "#c8b898";
  const body = sculpt([
    ...[0, 1, 2, 3].map((i) => ell([0, 0, -0.1 - i * 0.26], [0.4 - i * 0.03, 0.18, 0.2], i % 2 ? shell : plate, { k: 0.05, pbr: "shell" })),
    ell([0, 0.02, 0.3], [0.36, 0.17, 0.26], plate, { k: 0.07, pbr: "shell" }),
    ell([0, -0.12, -0.4], [0.32, 0.08, 0.6], belly, { paint: true, k: 0.06 }),
    // STING_FID3: pale skull/face plate on the head (Scorpion card)
    ell([0, 0.08, 0.48], [0.22, 0.16, 0.18], bone, { k: 0.05, pbr: "shell" }),
    ell([0, 0.02, 0.58], [0.16, 0.1, 0.12], bone, { k: 0.04, pbr: "shell" }),
    ell([0, -0.02, 0.62], [0.14, 0.06, 0.08], "#200606", { sub: true, k: 0.02 }),
    ell([0, -0.04, 0.56], [0.12, 0.04, 0.1], "#5a1010", { paint: true, k: 0.02 }),
  ], 0.02);
  // STING_FID3: large round yellow glow eyes (no angry lids)
  const eyes = [-1, 1].flatMap((s) => {
    const orb = surf(paint(sculpt([ell([0, 0, 0], [0.085, 0.085, 0.06], "#ffcc20", { k: 0.03, pbr: "glow" })], 0.01), "#ffcc20", 0.02, 10 + s), "glow");
    const pupil = surf(paint(sculpt([ell([0, 0, 0.045], [0.035, 0.04, 0.022], "#140a04", { k: 0.012 })], 0.008), "#140a04", 0.01, 12 + s), "wet");
    return [T(orb, s * 0.12, 0.14, 0.58), T(pupil, s * 0.12, 0.14, 0.58)];
  });
  const bodyG = merge([body, ...eyes]);
  // tail: a jointed arch of shrinking plated segments with amber joints, a bulb and a hooked stinger
  const tp: Prim[] = [];
  let prev: V3 = [0, 0, 0];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * 2.5;
    const p: V3 = [0, Math.sin(a) * 1.0, 0.5 * (1 - Math.cos(a)) - 0.12];
    const r = 0.21 - i * 0.012;
    tp.push(ell(p, [r * 1.05, r, r * 1.2], i % 2 ? shell : plate, { k: 0.04, pbr: "shell" }));
    if (i > 0) tp.push(cone(prev, p, r * 0.85, r * 0.85, amber, { k: 0.03 }));
    prev = p;
  }
  tp.push(ell([0, 0.68, 0.84], [0.13, 0.12, 0.15], amber, { k: 0.05, pbr: "shell" }));
  const sting = surf(paint(horn(0.06, 0.3, 0.55, 8), "#f0e0b0", 0.04, 30), "tooth");
  R(sting, 2.3, 0, 0);
  T(sting, 0, 0.62, 0.92);
  const tailG = merge([sculpt(tp, 0.02), sting]);
  // claws: a plated arm forward, a fat palm, two curved pincer fingers
  // STING_FID2: larger plated pincers (Scorpion card)
  const claw = (s: number) => {
    const arm = sculpt([
      cone([0, 0, 0], [s * 0.14, 0.02, 0.30], 0.11, 0.095, shell, { pbr: "shell" }),
      ell([s * 0.14, 0.02, 0.30], [0.10, 0.10, 0.10], amber, { k: 0.025 }),
      ell([s * 0.18, 0.04, 0.55], [0.20, 0.15, 0.26], plate, { k: 0.05, pbr: "shell" }),
      cone([s * 0.26, 0.05, 0.70], [s * 0.12, 0.08, 1.02], 0.09, 0.018, dark, { k: 0.025, pbr: "shell" }),
      cone([s * 0.08, 0.0, 0.66], [s * 0.02, -0.02, 0.95], 0.07, 0.015, dark, { k: 0.02, pbr: "shell" }),
    ], 0.016);
    return arm;
  };
  const legs = merge([bugLegs(1, [0.1, -0.15, -0.4, -0.65], 0.5, 0.22, -0.32, 0.06, shell, amber, dark, "shell", 0.24), bugLegs(-1, [0.1, -0.15, -0.4, -0.65], 0.5, 0.22, -0.32, 0.06, shell, amber, dark, "shell", 0.24)]);
  return {
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.34, 0] },
      { name: "legs", geo: legs, at: [0, 0, 0], parent: "body" },
      { name: "tail", geo: tailG, at: [0, 0.05, -1.0], parent: "body" },
      { name: "clawL", geo: claw(-1), at: [-0.3, 0, 0.5], parent: "body" },
      { name: "clawR", geo: claw(1), at: [0.3, 0, 0.5], parent: "body" },
    ],
  };
}
