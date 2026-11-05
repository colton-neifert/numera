/**
 * Run 177 FIDELITY pass, part 3: the arachnids (Webskitter = Spider card, Broodweaver = Giant Spider card,
 * Hangspinner = Skulltula card) from one sculpted spider builder, and the Hopplegs / Ember Hopplegs (Tektite cards).
 * Same part names / pivots as the batch models so poses and brains are unchanged.
 */
import * as THREE from "three";
import { eye, horn, merge, paint, surf, type PbrKind } from "./foeGeo";
import { sculpt, ell, cone, type Prim } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

type SpiderPal = {
  body: string; abdo: string; mark: string; face: string; leg: string; band: string; tip: string; eye: string;
  abdoPbr: PbrKind; legPbr: PbrKind; hair: number; size: number; bodyY: number; legLen: number; fangs: number; markKind: "chevron" | "spots" | "skull";
};

function spiderFid(p: SpiderPal): ModelDef {
  const S = p.size;
  const ground = -p.bodyY / S; // foot height in body space before scaling
  const hairy = p.hair > 0 ? { lump: 0.008 * p.hair, freq: 40, groove: 0.35 * p.hair } : {};
  // body: cephalothorax + face, a big abdomen with markings, chelicerae with fangs, short pedipalps
  const marks: Prim[] = [];
  if (p.markKind === "chevron") for (let i = 0; i < 4; i++) marks.push(...both([ell([0.12 - i * 0.02, 0.36 - i * 0.03, -0.18 - i * 0.14], [0.11, 0.05, 0.04], p.mark, { paint: true, k: 0.03, rot: [0, 0.6, 0] })]));
  if (p.markKind === "spots") for (let i = 0; i < 7; i++) {
    const a = i * 2.39, r = 0.12 + (i % 3) * 0.08;
    marks.push(ell([Math.cos(a) * r, 0.38 - r * 0.4, -0.32 + Math.sin(a) * r], [0.06, 0.06, 0.06], p.mark, { paint: true, k: 0.03 }));
  }
  if (p.markKind === "skull") {
    marks.push(ell([0, 0.4, -0.3], [0.13, 0.08, 0.12], p.mark, { paint: true, k: 0.03 }));
    marks.push(...both([ell([0.055, 0.42, -0.24], [0.035, 0.03, 0.03], p.abdo, { paint: true, k: 0.01 })]));
  }
  const body = sculpt([
    ell([0, 0.02, 0.12], [0.22, 0.15, 0.24], p.body, { pbr: p.legPbr, ...hairy }),
    ell([0, 0.05, 0.31], [0.17, 0.14, 0.11], p.face, { k: 0.08 }),
    ell([0, 0.14, -0.32], [0.36, 0.3, 0.4], p.abdo, { k: 0.07, pbr: p.abdoPbr, ...(p.abdoPbr === "shell" ? {} : hairy) }),
    cone([0, 0.06, -0.7], [0, 0.04, -0.76], 0.05, 0.02, p.abdo, { k: 0.03 }),
    ...marks,
    ...both([
      cone([0.06, -0.02, 0.34], [0.07, -0.14, 0.42], 0.05, 0.035, p.body, { k: 0.03 }),
      cone([0.13, 0.0, 0.3], [0.2, -0.05, 0.48], 0.03, 0.025, p.leg, { k: 0.02 }),
      cone([0.2, -0.05, 0.48], [0.22, -0.16, 0.54], 0.025, 0.02, p.band, { k: 0.02 }),
    ]),
  ], 0.018);
  const fangs = [-1, 1].map((s) => T(R(surf(paint(horn(0.022 * p.fangs, 0.1 * p.fangs, -0.4, 6), "#e8dcc0", 0.04, 30 + s), "tooth"), Math.PI - 0.2, 0, s * 0.15), s * 0.07, -0.13, 0.43));
  const eyes = [
    ...[-1, 1].flatMap((s) => eye(0.062, p.eye, "#100404", 40 + s, s).map((g) => T(R(g, 0, s * 0.35, 0), s * 0.075, 0.1, 0.4))),
    ...[-1, 1].flatMap((s) => eye(0.035, p.eye, "#100404", 44 + s, s).map((g) => T(R(g, 0, s * 0.7, 0), s * 0.14, 0.13, 0.35))),
    ...[-1, 1].map((s) => T(surf(paint(new THREE.SphereGeometry(0.018, 10, 8), p.eye, 0.02, 48), "glow"), s * 0.035, 0.14, 0.36)),
  ];
  const bodyG = merge([body, ...fangs, ...eyes]).scale(S, S, S);
  // legs: four per side — high knees, three tapering joints, dark tip; hairy where the card is hairy
  const legSide = (s: number) => {
    const prims: Prim[] = [];
    const zs = [0.26, 0.12, -0.02, -0.16];
    const fan = [0.75, 0.25, -0.25, -0.7];
    for (let i = 0; i < 4; i++) {
      const z = zs[i]!, f = fan[i]!;
      const L = p.legLen * (i === 0 || i === 3 ? 1.08 : 1);
      const dx = Math.cos(f), dz = Math.sin(f);
      const root: V3 = [s * 0.16, 0.0, z];
      const knee: V3 = [s * (0.16 + dx * 0.4 * L), 0.3 * L, z + dz * 0.4 * L];
      const ank: V3 = [s * (0.16 + dx * 0.78 * L), 0.04 * L, z + dz * 0.78 * L];
      const foot: V3 = [s * (0.16 + dx * 0.98 * L), ground + 0.02, z + dz * 0.98 * L];
      prims.push(cone(root, knee, 0.065, 0.055, p.leg, { pbr: p.legPbr, k: 0.02, ...hairy }));
      prims.push(ell(knee, [0.062, 0.062, 0.062], p.band, { k: 0.03, pbr: p.legPbr }));
      prims.push(cone(knee, ank, 0.055, 0.04, p.leg, { pbr: p.legPbr, k: 0.02, ...hairy }));
      prims.push(ell(ank, [0.045, 0.045, 0.045], p.band, { k: 0.02, pbr: p.legPbr }));
      prims.push(cone(ank, foot, 0.04, 0.012, p.tip, { pbr: p.legPbr, k: 0.02 }));
    }
    return sculpt(prims, 0.014).scale(S, S, S);
  };
  return {
    height: p.bodyY + 0.5 * S,
    parts: [
      { name: "body", geo: bodyG, at: [0, p.bodyY, 0] },
      { name: "legsL", geo: legSide(-1), at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: legSide(1), at: [0, 0, 0], parent: "body" },
    ],
  };
}

export const webskitterFid = () =>
  spiderFid({ body: "#5a3a22", abdo: "#3e2a1a", mark: "#a06a30", face: "#7a7468", leg: "#5a3a22", band: "#3a2414", tip: "#1e140c", eye: "#ffc020", abdoPbr: "chitin", legPbr: "fur", hair: 1, size: 1.55, bodyY: 0.6, legLen: 0.95, fangs: 1.2, markKind: "chevron" });
export const broodweaverFid = () =>
  spiderFid({ body: "#7a4a22", abdo: "#5a3014", mark: "#e08a2a", face: "#8a5a30", leg: "#7a4a22", band: "#d08030", tip: "#2a180c", eye: "#ffd030", abdoPbr: "fur", legPbr: "fur", hair: 1.6, size: 1.95, bodyY: 0.72, legLen: 0.95, fangs: 1.6, markKind: "spots" });
export const hangspinnerFid = () =>
  spiderFid({ body: "#1e1a22", abdo: "#18141c", mark: "#c8b8a0", face: "#3a3440", leg: "#1e1a22", band: "#3a3040", tip: "#0c0a0e", eye: "#ffcc20", abdoPbr: "shell", legPbr: "chitin", hair: 0, size: 1.5, bodyY: 0.65, legLen: 1.0, fangs: 1.1, markKind: "skull" });

// ---------------------------------------------------------------- Hopplegs / Ember Hopplegs (sheet: Tektite / Tektite (Red))
export function hopperFid(kind: "hopplegs" | "emberhop"): ModelDef {
  // Run 177 HOP_FID: Payton Tektite card — soft curious face, gold shell marks, segmented spindly legs.
  const pal = kind === "hopplegs"
    ? { shell: "#2a3a8a", shellD: "#18225a", spot: "#d4b050", leg: "#2a3470", tip: "#10142a", eye: "#101018" }
    : { shell: "#b8221a", shellD: "#6a1010", spot: "#ff8a5a", leg: "#7a1812", tip: "#2a0806", eye: "#101018" };
  const spots: Prim[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.2 + 0.4, e = 0.55 + (i % 3) * 0.25;
    spots.push(ell([Math.cos(a) * Math.cos(e) * 0.45, 0.06 + Math.sin(e) * 0.38, Math.sin(a) * Math.cos(e) * 0.42 - 0.04], [0.07, 0.05, 0.07], pal.spot, { paint: true, k: 0.03 }));
  }
  const body = sculpt([
    ell([0, 0.06, -0.02], [0.48, 0.42, 0.46], pal.shell, { pbr: "shell", lump: 0.012, freq: 8 }),
    ell([0, -0.16, 0.08], [0.36, 0.18, 0.34], pal.shellD, { k: 0.1, pbr: "chitin" }),
    // Soft wide mouth (card: flat teeth, not a snarl)
    ell([0, -0.08, 0.4], [0.18, 0.06, 0.07], "#1a0606", { sub: true, k: 0.03, pbr: "wet" }),
    ...both([ell([0.18, 0.08, 0.4], [0.13, 0.12, 0.07], "#0a0a14", { sub: true, k: 0.03, pbr: "wet" })]),
    ...spots,
  ], 0.02);
  // Big soft dark eyes with white glint (card) — not angry yellow glare.
  const eyes = [-1, 1].flatMap((s) => eye(0.12, pal.eye, "#f4f6ff", 6 + s, s).map((g) => T(R(g, 0, s * 0.15, 0), s * 0.18, 0.08, 0.42)));
  const teeth = [-1.5, -0.5, 0.5, 1.5].map((i) => T(R(surf(paint(horn(0.018, 0.035, 0, 4), "#f0e4c0", 0.04, 9 + i), "tooth"), Math.PI, 0, 0), i * 0.055, -0.06, 0.43));
  const bodyG = merge([body, ...eyes, ...teeth]);
  // Segmented spindly legs (card): hip ball + 3 cone segments + tip.
  const legG = sculpt([
    ell([0.04, 0, 0], [0.09, 0.09, 0.09], pal.leg, { pbr: "chitin" }),
    cone([0.04, 0, 0], [0.28, 0.14, 0], 0.055, 0.042, pal.leg, { k: 0.03, pbr: "chitin" }),
    ell([0.28, 0.14, 0], [0.05, 0.05, 0.05], pal.shellD, { pbr: "chitin" }),
    cone([0.28, 0.14, 0], [0.5, -0.1, 0], 0.042, 0.032, pal.leg, { k: 0.04, pbr: "chitin" }),
    ell([0.5, -0.1, 0], [0.04, 0.04, 0.04], pal.shellD, { pbr: "chitin" }),
    cone([0.5, -0.1, 0], [0.62, -0.36, 0], 0.032, 0.02, pal.leg, { k: 0.03, pbr: "chitin" }),
    cone([0.62, -0.36, 0], [0.66, -0.55, 0], 0.022, 0.008, pal.tip, { k: 0.02, pbr: "chitin" }),
  ], 0.012);
  const leg = (yaw: number): G => legG.clone().rotateY(yaw);
  return {
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.62, 0] },
      { name: "leg0", geo: leg(-0.7), at: [0.32, -0.08, 0.22], parent: "body" },
      { name: "leg1", geo: leg(0.7), at: [0.32, -0.08, -0.22], parent: "body" },
      { name: "leg2", geo: leg(Math.PI + 0.7), at: [-0.32, -0.08, 0.22], parent: "body" },
      { name: "leg3", geo: leg(Math.PI - 0.7), at: [-0.32, -0.08, -0.22], parent: "body" },
    ],
  };
}
