/**
 * Run 177 FIDELITY pass, part 8: the skeletons — Rattlebones (Stalfos card) and Shambler (Redead card).
 * One sculpted skeleton: a hard bone skull (boneSkull, Run 177 SKULL v2) with an open hinged jaw, a real
 * ribcage, knobby joints, long clawed fingers, a ragged loincloth. Same part names / pivots as the batch models.
 */
import * as THREE from "three";
import { blob, horn, merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box, type Prim } from "./foeSculpt";
import { both, leaf, teethRow } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

type SkPal = { bone: string; shade: string; grime: string; cloth: string; clothD: string; glow: string };
const BONE = { lump: 0.003, freq: 38, groove: 0.35, pbr: "bone" as const };

function torso(p: SkPal): G {
  const ps: Prim[] = [
    // pelvis with hollows
    ell([0, 0.02, 0], [0.19, 0.09, 0.11], p.bone, BONE),
    ...both([ell([0.08, -0.01, 0.08], [0.045, 0.04, 0.05], p.grime, { sub: true, k: 0.015 })]),
    // spine
    cone([0, 0.06, -0.06], [0, 0.86, -0.1], 0.035, 0.03, p.shade, { k: 0.02, ...BONE }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Prim => ell([0, 0.12 + i * 0.1, -0.075 - i * 0.003], [0.05, 0.03, 0.05], p.bone, { k: 0.02, ...BONE })),
    // sternum + clavicles + shoulder knobs
    cone([0, 0.44, 0.16], [0, 0.8, 0.13], 0.03, 0.035, p.bone, { k: 0.02, ...BONE }),
    ...both([
      cone([0.02, 0.84, 0.1], [0.34, 0.87, 0.0], 0.03, 0.03, p.bone, { k: 0.03, ...BONE }),
      ell([0.36, 0.86, 0.0], [0.07, 0.06, 0.07], p.bone, { k: 0.03, ...BONE }),
      ell([0.22, 0.78, -0.12], [0.1, 0.1, 0.03], p.bone, { k: 0.04, rot: [0.3, 0.4, 0], ...BONE }), // shoulder blade
    ]),
  ];
  // ribs: arcs from the spine around to the sternum
  for (let i = 0; i < 5; i++) {
    const y = 0.46 + i * 0.075, rx = 0.25 - Math.abs(i - 1.5) * 0.025 - (i > 3 ? 0.03 : 0), rz = 0.17;
    for (const s of [-1, 1]) {
      let prev: V3 = [s * 0.02, y + 0.03, -0.08];
      for (let k = 1; k <= 6; k++) {
        const a = (k / 6) * Math.PI;
        const pt: V3 = [s * Math.sin(a) * rx, y - Math.sin(a * 0.5) * 0.06, -Math.cos(a) * rz * (a > Math.PI / 2 ? 1 : 0.6) + 0.01];
        ps.push(cone(prev, pt, 0.027, 0.024, k % 2 ? p.bone : p.shade, { k: 0.014, ...BONE }));
        prev = pt;
      }
    }
  }
  // ragged loincloth with a rope belt
  ps.push(ell([0, 0.05, 0], [0.215, 0.055, 0.14], p.cloth, { k: 0.03, lump: 0.01, freq: 20, groove: 0.5, pbr: "cloth" }));
  ps.push(ell([0, 0.09, 0], [0.22, 0.018, 0.145], p.clothD, { paint: true, k: 0.01 }));
  const bones = sculpt(ps, 0.011);
  // ragged hanging strips, front and back
  const flaps = [0, 1].flatMap((i) => [-1, 0, 1].map((j) => {
    const f = surf(leaf(0.24 + (j === 0 ? 0.06 : 0) - i * 0.03, 0.09, 0.012, j === 0 ? p.cloth : p.clothD, 0.01 * j), "cloth");
    R(f, 0, 0, -Math.PI / 2 + j * 0.12);
    R(f, i ? -0.1 : 0.1, i ? Math.PI : 0, 0);
    return T(f, j * 0.085, 0.07, (i ? -0.15 : 0.15) - Math.abs(j) * 0.02 * (i ? -1 : 1));
  }));
  return merge([bones, ...flaps]);
}

/**
 * Run 177 SKULL v2 (Payton: "FIIIIXXXX" — the old skull read as a round, fuzzy, puffy ball with yellow glow eyes):
 * a HARD, smooth bone skull. Taller cranium, flat temples, sharp cheekbones, a narrower angular mandible hinged OPEN
 * under a dark open mouth gap (NO teeth, Payton), very large round black sockets with small pale pinpoint pupils, and a nose hole.
 * Shared by Rattlebones, Shambler and Rattlebones Archer (bonesarcher). Origin ~ the top of the neck.
 */
export function boneSkull(p: { bone: string; shade: string; grime: string; pupil?: string }): G {
  const HARD = { pbr: "bone" as const };
  const hole = "#070505";
  const ps: Prim[] = [
    // tall cranium, slightly flattened at the temples, back of the skull swept up
    ell([0, 0.12, -0.03], [0.195, 0.19, 0.21], p.bone, HARD),
    ell([0, 0.15, -0.09], [0.17, 0.16, 0.16], p.bone, { k: 0.05, ...HARD }),
    // face / upper jaw (maxilla): narrower than the cranium, set forward
    ell([0, -0.005, 0.1], [0.165, 0.125, 0.14], p.bone, { k: 0.05, ...HARD }),
    // sharp cheekbones + zygomatic arches back to the ear
    ...both([
      ell([0.125, -0.01, 0.13], [0.05, 0.035, 0.06], p.bone, { k: 0.025, ...HARD }),
      cone([0.14, -0.01, 0.1], [0.17, 0.02, -0.04], 0.024, 0.02, p.bone, { k: 0.02, ...HARD }),
    ]),
    // brow ridge over the sockets
    ell([0, 0.112, 0.175], [0.135, 0.026, 0.045], p.bone, { k: 0.025, ...HARD }),
    // VERY large, perfectly round, deep sockets (crisp rims)
    ...both([ell([0.084, 0.04, 0.215], [0.078, 0.078, 0.1], p.bone, { sub: true, k: 0.005 })]),
    // nose: a recessed upside-down heart cavity (two lobes + a point), no bump
    ...both([ell([0.017, -0.045, 0.245], [0.02, 0.026, 0.08], p.bone, { sub: true, k: 0.004, rot: [0, 0, 0.45] })]),
    ell([0, -0.07, 0.24], [0.011, 0.018, 0.07], p.bone, { sub: true, k: 0.004 }),
    // underside of the upper jaw hollowed, so the mouth is a real opening
    ell([0, -0.12, 0.08], [0.11, 0.035, 0.1], hole, { sub: true, k: 0.012 }),
    // lower jaw, hinged OPEN: angular rami from the hinge down to the jaw angle, then forward to a narrow chin
    ...both([
      cone([0.125, -0.06, 0.02], [0.11, -0.18, 0.04], 0.026, 0.024, p.shade, { k: 0.015, ...HARD }),
      cone([0.11, -0.18, 0.04], [0.045, -0.235, 0.155], 0.03, 0.026, p.shade, { k: 0.015, ...HARD }),
    ]),
    ell([0, -0.24, 0.16], [0.07, 0.034, 0.05], p.shade, { k: 0.02, ...HARD }),
    // dark throat behind the open mouth (no see-through)
    ell([0, -0.12, 0.03], [0.1, 0.035, 0.07], "#1a120c", { k: 0.01 }),
    ell([0, -0.215, 0.08], [0.07, 0.016, 0.065], "#2a1a12", { k: 0.02 }),
    // aged-bone grime + a hairline crack
    ell([0.06, 0.26, 0.1], [0.01, 0.07, 0.012], p.grime, { paint: true, k: 0.008, rot: [0, 0, 0.5] }),
    ell([0, 0.29, -0.12], [0.2, 0.07, 0.18], p.shade, { paint: true, k: 0.08 }),
    // pitch-black backs for the sockets + nose (a dark wall deep inside each cavity, so they read solid black)
    ...both([ell([0.084, 0.04, 0.13], [0.07, 0.07, 0.03], hole, { k: 0.004, pbr: "wet" })]),
    ell([0, -0.05, 0.17], [0.04, 0.04, 0.03], hole, { k: 0.004 }),
    // crisp black paint inside the socket / nose openings (no brown halo)
    ...both([ell([0.084, 0.04, 0.2], [0.081, 0.081, 0.12], hole, { paint: true, k: 0.003 })]),
    ...both([ell([0.017, -0.045, 0.23], [0.023, 0.029, 0.08], hole, { paint: true, k: 0.003, rot: [0, 0, 0.45] })]),
    ell([0, -0.07, 0.23], [0.014, 0.021, 0.07], hole, { paint: true, k: 0.003 }),
  ];
  const g = sculpt(ps, 0.01);
  // one small white pinpoint centred in each socket (a faint glow so it reads in the dark, not a yellow lamp)
  const pupils = [-1, 1].map((s) => T(surf(paint(blob(0.012, 0.012, 0.008, 20 + s, 0, 8, 6), p.pupil ?? "#ffffff", 0.0, 20), [0.3, 0, 0.6]), s * 0.084, 0.04, 0.17));
  return merge([g, ...pupils]);
}
const skull = (p: SkPal) => boneSkull(p);

function arm(p: SkPal, claw: number): G {
  const ps: Prim[] = [
    ell([0, -0.02, 0], [0.065, 0.065, 0.065], p.bone, BONE),
    cone([0, -0.02, 0], [0, -0.27, 0.01], 0.042, 0.034, p.bone, { k: 0.025, ...BONE }),
    ell([0, -0.28, 0.01], [0.058, 0.05, 0.056], p.shade, { k: 0.025, ...BONE }),
    cone([0.02, -0.29, 0.01], [0.02, -0.52, 0.03], 0.026, 0.022, p.bone, { k: 0.018, ...BONE }),
    cone([-0.02, -0.29, 0.01], [-0.02, -0.52, 0.03], 0.023, 0.02, p.shade, { k: 0.018, ...BONE }),
    ell([0, -0.56, 0.035], [0.055, 0.045, 0.035], p.bone, { k: 0.02, ...BONE }),
  ];
  // long bony fingers, hooked into claws
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.032;
    const a: V3 = [x, -0.58, 0.04], b: V3 = [x * 1.4, -0.67 - claw * 0.3, 0.07], c: V3 = [x * 1.6, -0.75 - claw * 0.5, 0.13];
    ps.push(cone(a, b, 0.014, 0.012, p.bone, { k: 0.008, ...BONE }), ell(b, [0.015, 0.015, 0.015], p.shade, { k: 0.006 }), cone(b, c, 0.012, 0.003, p.shade, { k: 0.006, ...BONE }));
  }
  ps.push(cone([0.04, -0.57, 0.04], [0.07, -0.62, 0.1], 0.011, 0.004, p.bone, { k: 0.008, ...BONE }));
  return sculpt(ps, 0.008);
}

function leg(p: SkPal): G {
  return sculpt([
    ell([0, -0.01, 0], [0.065, 0.055, 0.06], p.bone, BONE),
    cone([0, -0.01, 0], [0, -0.22, 0.02], 0.048, 0.04, p.bone, { k: 0.025, ...BONE }),
    ell([0, -0.23, 0.03], [0.062, 0.055, 0.062], p.shade, { k: 0.025, ...BONE }),
    cone([0.015, -0.24, 0.02], [0.015, -0.42, 0.0], 0.032, 0.026, p.bone, { k: 0.018, ...BONE }),
    cone([-0.02, -0.24, 0.02], [-0.02, -0.42, 0.0], 0.022, 0.018, p.shade, { k: 0.018, ...BONE }),
    ell([0, -0.44, 0.0], [0.05, 0.035, 0.05], p.bone, { k: 0.02, ...BONE }),
    ...[-1, 0, 1].map((i): Prim => cone([i * 0.025, -0.45, 0.02], [i * 0.045, -0.47, 0.17], 0.02, 0.013, p.bone, { k: 0.015, ...BONE })),
    cone([0, -0.45, 0.0], [0, -0.47, -0.06], 0.02, 0.016, p.bone, { k: 0.015, ...BONE }),
  ], 0.009);
}

function blade(): G {
  // a notched, rust-eaten shortsword held point-forward
  const g = sculpt([
    box([0, 0, 0.36], [0.045, 0.01, 0.32], "#8a8a90", { rad: 0.006, pbr: "rust" }),
    cone([0, 0, 0.66], [0, 0, 0.8], 0.044, 0.002, "#8a8a90", { k: 0.01, pbr: "rust" }),
    ell([0.035, 0, 0.3], [0.02, 0.02, 0.025], "#5a3a20", { sub: true, k: 0.005 }),
    ell([-0.035, 0, 0.46], [0.018, 0.02, 0.02], "#5a3a20", { sub: true, k: 0.005 }),
    ell([0.02, 0.009, 0.2], [0.03, 0.004, 0.08], "#7a4a24", { paint: true, k: 0.03 }),
    ell([-0.01, 0.009, 0.5], [0.025, 0.004, 0.06], "#7a4a24", { paint: true, k: 0.03 }),
    box([0, 0, 0.03], [0.1, 0.02, 0.02], "#4a3a2a", { rad: 0.008, pbr: "rust" }),
    cone([0, 0, 0.02], [0, 0, -0.12], 0.022, 0.024, "#3a2414", { k: 0.01, pbr: "leather" }),
  ], 0.008);
  return T(g, 0, -0.58, 0.06);
}

function skeletonFid(kind: "rattlebones" | "shambler"): ModelDef {
  const p: SkPal = kind === "rattlebones"
    ? { bone: "#e6dabc", shade: "#b8a684", grime: "#4a3a26", cloth: "#a04a18", clothD: "#4a2a14", glow: "#ff8a20" }
    : { bone: "#b4aa92", shade: "#857a62", grime: "#2e281c", cloth: "#8a4a1a", clothD: "#3a2a1a", glow: "#ff3a1a" };
  const tor = torso(p), head = skull(p), legG = leg(p);
  if (kind === "rattlebones") {
    // RATTLE_FID3: stockier squat Stalfos + visible teeth grin
    const teeth = [
      ...[-2, -1, 0, 1, 2].map((i) => {
        const g = surf(paint(horn(0.016, 0.045, 0, 4), "#f0e8d0", 0.04, 50 + i), "tooth");
        R(g, Math.PI, 0, 0);
        return T(g, i * 0.026, -0.14, 0.20);
      }),
      ...[-2, -1, 0, 1, 2].map((i) => {
        const g = surf(paint(horn(0.014, 0.035, 0, 4), "#e8dcc0", 0.04, 60 + i), "tooth");
        return T(g, i * 0.024, -0.22, 0.18);
      }),
    ];
    const bigHead = merge([head, ...teeth]).scale(1.14, 1.14, 1.14);
    return {
      height: 1.65,
      parts: [
        { name: "body", geo: tor, at: [0, 0.42, 0] },
        { name: "head", geo: T(bigHead, 0, 0.06, 0), at: [0, 0.98, 0.04], parent: "body" },
        { name: "armL", geo: arm(p, 0.15), at: [-0.40, 0.78, 0.02], parent: "body" },
        { name: "armR", geo: merge([arm(p, 0.05), blade()]), at: [0.40, 0.78, 0.02], parent: "body" },
        { name: "legL", geo: legG, at: [-0.20, 0.02, 0], parent: "body" },
        { name: "legR", geo: legG, at: [0.20, 0.02, 0], parent: "body" },
      ],
    };
  }
  // SHAM_FID3: Redead card — glow core + bigger skull + visible teeth grin
  const wrapA = sculpt([ell([0, -0.4, 0.02], [0.045, 0.06, 0.045], p.cloth, { lump: 0.006, freq: 30, groove: 0.5, pbr: "cloth" })], 0.008);
  const core = sculpt([
    ell([0, 0.18, 0.06], [0.12, 0.14, 0.10], p.glow, { k: 0.05, pbr: "glow" }),
    ell([0, 0.18, 0.06], [0.08, 0.10, 0.07], "#ffd060", { k: 0.04, pbr: "glow" }),
  ], 0.012);
  const torG = merge([tor, core]);
  // SHAM_FID3: flat upper/lower teeth so the Redead grin reads in foelab
  const teeth = [
    ...[-2, -1, 0, 1, 2].map((i) => {
      const g = surf(paint(horn(0.018, 0.05, 0, 4), "#f0e8d0", 0.04, 30 + i), "tooth");
      R(g, Math.PI, 0, 0);
      return T(g, i * 0.028, -0.14, 0.20);
    }),
    ...[-2, -1, 0, 1, 2].map((i) => {
      const g = surf(paint(horn(0.016, 0.04, 0, 4), "#e8dcc0", 0.04, 40 + i), "tooth");
      return T(g, i * 0.026, -0.22, 0.18);
    }),
  ];
  const bigHead = merge([head, ...teeth]).scale(1.18, 1.18, 1.18);
  return {
    height: 1.8,
    parts: [
      { name: "body", geo: torG, at: [0, 0.5, 0] },
      { name: "head", geo: T(bigHead, 0, 0.12, 0), at: [0, 1.0, 0.1], parent: "body" },
      { name: "armL", geo: merge([arm(p, 0.25), wrapA.clone()]), at: [-0.4, 0.76, 0.04], parent: "body" },
      { name: "armR", geo: merge([arm(p, 0.25), wrapA]), at: [0.4, 0.76, 0.04], parent: "body" },
      { name: "legL", geo: legG, at: [-0.15, 0.02, 0], parent: "body" },
      { name: "legR", geo: legG, at: [0.15, 0.02, 0], parent: "body" },
    ],
  };
}
export const rattlebonesFid = () => skeletonFid("rattlebones");
export const shamblerFid = () => skeletonFid("shambler");
