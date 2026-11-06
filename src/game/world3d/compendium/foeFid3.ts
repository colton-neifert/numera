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
  if (p.markKind === "spots") {
    // BROOD_FID3: denser brighter orange gem spots (Giant Spider card)
    for (let i = 0; i < 18; i++) {
      const a = i * 1.75, r = 0.08 + (i % 5) * 0.06;
      const sz = 0.05 + (i % 4) * 0.014;
      marks.push(ell([Math.cos(a) * r, 0.42 - r * 0.3, -0.25 + Math.sin(a) * r], [sz, sz * 0.85, sz], p.mark, { paint: true, k: 0.025, pbr: "glow" }));
    }
  }
  if (p.markKind === "skull") {
    // HANG_FID3: cream bone mark on abdomen rear (subtle) — main face plate is on cephalothorax front below
    marks.push(ell([0, 0.18, -0.55], [0.14, 0.12, 0.06], "#e8d8b0", { paint: true, k: 0.04 }));
  }
  const body = sculpt([
    ell([0, 0.02, 0.12], [0.22, 0.15, 0.24], p.body, { pbr: p.legPbr, ...hairy }),
    ell([0, 0.05, 0.31], [0.17, 0.14, 0.11], p.face, { k: 0.08 }),
    // HANG_FID3: Skulltula cream face plate on FRONT (card) with 4 glow sockets + grin
    ...(p.markKind === "skull" ? [
      ell([0, 0.08, 0.40], [0.20, 0.18, 0.08], "#f0e0b8", { k: 0.035, pbr: "bone" }),
      ell([0, 0.0, 0.42], [0.16, 0.1, 0.06], "#d8c898", { paint: true, k: 0.03 }),
      ...both([ell([0.08, 0.12, 0.46], [0.06, 0.055, 0.035], "#0a080c", { k: 0.02 })]),
      ...both([ell([0.08, 0.12, 0.48], [0.03, 0.028, 0.02], "#ffb020", { k: 0.012, pbr: "glow" })]),
      ...both([ell([0.045, 0.05, 0.46], [0.035, 0.03, 0.028], "#0a080c", { k: 0.015 })]),
      ...both([ell([0.045, 0.05, 0.48], [0.016, 0.014, 0.012], "#ffb020", { k: 0.01, pbr: "glow" })]),
      ell([0, 0.02, 0.48], [0.025, 0.03, 0.025], "#0a080c", { k: 0.012 }),
      ell([0, -0.06, 0.46], [0.1, 0.04, 0.035], "#0a080c", { sub: true, k: 0.02 }),
    ] as Prim[] : []),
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
  // WEB_FID3: chevron spiders — 2 big + 2 small round glow eyes w/ pupils (Skulltula/Web card); no angry lids
  const eyes = p.markKind === "chevron"
    ? [
        ...[-1, 1].flatMap((s) => {
          const orb = surf(paint(sculpt([ell([0, 0, 0], [0.095, 0.095, 0.065], p.eye, { k: 0.03, pbr: "glow" })], 0.01), p.eye, 0.02, 40 + s), "glow");
          const pupil = surf(paint(sculpt([ell([0, 0, 0.045], [0.035, 0.04, 0.022], "#100404", { k: 0.012 })], 0.008), "#100404", 0.01, 42 + s), "wet");
          return [T(orb, s * 0.1, 0.11, 0.40), T(pupil, s * 0.1, 0.11, 0.40)];
        }),
        ...[-1, 1].flatMap((s) => {
          const orb = surf(paint(sculpt([ell([0, 0, 0], [0.045, 0.045, 0.035], p.eye, { k: 0.02, pbr: "glow" })], 0.008), p.eye, 0.015, 44 + s), "glow");
          const pupil = surf(paint(sculpt([ell([0, 0, 0.03], [0.016, 0.02, 0.012], "#100404", { k: 0.008 })], 0.006), "#100404", 0.01, 46 + s), "wet");
          return [T(orb, s * 0.05, 0.15, 0.36), T(pupil, s * 0.05, 0.15, 0.36)];
        }),
      ]
    : p.markKind === "skull"
    ? [] // HANG_FID3: eyes live on the front skull plate (sculpted above)
    : p.markKind === "spots"
    ? [ // BROOD_FID3: round glow eyes w/ pupils (no angry lids)
        ...[-1, 1].flatMap((s) => {
          const orb = surf(paint(sculpt([ell([0, 0, 0], [0.085, 0.085, 0.06], p.eye, { k: 0.03, pbr: "glow" })], 0.01), p.eye, 0.02, 40 + s), "glow");
          const pupil = surf(paint(sculpt([ell([0, 0, 0.04], [0.03, 0.035, 0.02], "#100404", { k: 0.012 })], 0.008), "#100404", 0.01, 42 + s), "wet");
          return [T(orb, s * 0.09, 0.11, 0.40), T(pupil, s * 0.09, 0.11, 0.40)];
        }),
        ...[-1, 1].flatMap((s) => {
          const orb = surf(paint(sculpt([ell([0, 0, 0], [0.04, 0.04, 0.03], p.eye, { k: 0.02, pbr: "glow" })], 0.008), p.eye, 0.015, 44 + s), "glow");
          return [T(orb, s * 0.14, 0.14, 0.34)];
        }),
      ]
    : [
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

export const webskitterFid = () => // WEB_FID3: 4 glow eyes + brighter orange marks
  spiderFid({ body: "#5a3a22", abdo: "#3e2a1a", mark: "#f08828", face: "#7a7468", leg: "#5a3a22", band: "#3a2414", tip: "#1e140c", eye: "#ffc020", abdoPbr: "chitin", legPbr: "fur", hair: 1, size: 1.55, bodyY: 0.6, legLen: 0.95, fangs: 1.2, markKind: "chevron" });
export const broodweaverFid = () =>
  spiderFid({ body: "#7a4a22", abdo: "#5a3014", mark: "#ff9020", face: "#8a5a30", leg: "#7a4a22", band: "#d08030", tip: "#2a180c", eye: "#ffd030", abdoPbr: "fur", legPbr: "fur", hair: 1.6, size: 1.95, bodyY: 0.72, legLen: 0.95, fangs: 1.6, markKind: "spots" }); // BROOD_FID3
export const hangspinnerFid = () => // HANG_FID3: 4-eye skull plate + round front eyes + bigger fangs
  spiderFid({ body: "#1e1a22", abdo: "#141018", mark: "#e8d8b0", face: "#2a2430", leg: "#1e1a22", band: "#3a3040", tip: "#0c0a0e", eye: "#ffb020", abdoPbr: "shell", legPbr: "chitin", hair: 0, size: 1.5, bodyY: 0.65, legLen: 1.0, fangs: 1.7, markKind: "skull" });
export const gildedhangFid = () => // GILD_FID4: gold Skulltula via shared spiderFid (front skull plate + 8 hooked legs)
  spiderFid({ body: "#e0b828", abdo: "#c89818", mark: "#f8f0d0", face: "#f0d050", leg: "#d0a020", band: "#a07810", tip: "#3a2808", eye: "#ff4028", abdoPbr: "metal", legPbr: "metal", hair: 0, size: 1.55, bodyY: 0.68, legLen: 1.02, fangs: 1.65, markKind: "skull" });

// ---------------------------------------------------------------- Hopplegs / Ember Hopplegs (sheet: Tektite / Tektite (Red))
export function hopperFid(kind: "hopplegs" | "emberhop"): ModelDef {
  // HOP_FID2 (blue Tektite) / EMBER_FID (red Fire Tektite): soft curious face; hopplegs = glossy black round eyes (no angry lids).
  const ember = kind === "emberhop";
  const pal = ember
    ? { shell: "#c8281e", shellD: "#7a1410", spot: "#c8281e", leg: "#5a1812", tip: "#2a0806", eye: "#ffe040", pupil: "#101018" }
    : { shell: "#2a3a8a", shellD: "#18225a", spot: "#d4b050", leg: "#2a3470", tip: "#10142a", eye: "#101018", pupil: "#f4f6ff" };
  const spots: Prim[] = [];
  if (!ember) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.2 + 0.4, e = 0.55 + (i % 3) * 0.25;
      spots.push(ell([Math.cos(a) * Math.cos(e) * 0.45, 0.06 + Math.sin(e) * 0.38, Math.sin(a) * Math.cos(e) * 0.42 - 0.04], [0.07, 0.05, 0.07], pal.spot, { paint: true, k: 0.03 }));
    }
  }
  const body = sculpt([
    // HOP_FID3: bumpier blue shell + wide Tektite grimace (card mouth, not tiny slit)
    ell([0, 0.06, -0.02], [0.48, 0.42, 0.46], pal.shell, { pbr: ember ? "wet" : "shell", lump: ember ? 0.003 : 0.018, freq: ember ? 4 : 10 }),
    ell([0, -0.16, 0.08], [0.36, 0.18, 0.34], pal.shellD, { k: 0.1, pbr: "chitin" }),
    // Mouth: ember keeps soft slit; hopplegs = wide down-turned grimace vs Tektite card
    ell([0, -0.08, 0.42], [ember ? 0.12 : 0.22, ember ? 0.04 : 0.07, ember ? 0.06 : 0.08], "#1a0606", { sub: true, k: 0.025, pbr: "wet" }),
    ...spots,
  ], 0.02);
  // Eyes: both kinds use round orbs — hopplegs = flatter glossy black discs + bright hi (card)
  // EMBER_FID2: larger Fire Tektite glow eyes
  const eyes = ember
    ? [-1, 1].flatMap((s) => {
        // EMBER_FID3: even larger Fire Tektite glow eyes + clear pupils
        const orb = surf(paint(sculpt([ell([0, 0, 0], [0.145, 0.145, 0.1], pal.eye, { k: 0.04, pbr: "glow" })], 0.01), pal.eye, 0.02, 6 + s), "glow");
        const pupil = surf(paint(sculpt([ell([0, 0, 0.06], [0.045, 0.065, 0.025], pal.pupil, { k: 0.015 })], 0.008), pal.pupil, 0.01, 8 + s), "wet");
        return [T(orb, s * 0.19, 0.08, 0.45), T(pupil, s * 0.19, 0.08, 0.45)];
      })
    : [-1, 1].flatMap((s) => {
        // HOP_FID3: flatter disc eyes (less ball-pop) + white specular like card
        const orb = surf(paint(sculpt([ell([0, 0, 0], [0.14, 0.135, 0.06], pal.eye, { k: 0.04, pbr: "wet" })], 0.01), pal.eye, 0.015, 6 + s), "wet");
        const hi = surf(paint(sculpt([ell([0.035, 0.04, 0.035], [0.04, 0.035, 0.018], "#f0f2ff", { k: 0.01 })], 0.008), "#f0f2ff", 0.01, 8 + s), "wet");
        return [T(orb, s * 0.17, 0.08, 0.42), T(hi, s * 0.17, 0.08, 0.42)];
      });
  const teeth = ember
    ? [-0.8, 0.8].map((i) => T(R(surf(paint(horn(0.014, 0.028, 0, 4), "#f0e4c0", 0.04, 9 + i), "tooth"), Math.PI, 0, 0), i * 0.05, -0.07, 0.42)) // tiny teeth
    : [-1.2, -0.4, 0.4, 1.2].map((i) => T(surf(paint(new THREE.BoxGeometry(0.042, 0.036, 0.032, 1, 1, 1), "#e8c060", 0.04, 9 + i), "tooth"), i * 0.05, -0.088, 0.455)); // HOP_FID4: square blocky yellow teeth (card)
  // Ember: two static front pedipalps so silhouette reads 6-legged like the card (pose still drives 4 walk legs)
  const palps = ember
    ? [-1, 1].map((s) => {
        const g = sculpt([
          cone([0, 0, 0], [s * 0.08, -0.12, 0.18], 0.035, 0.022, pal.leg, { k: 0.03, pbr: "chitin" }),
          cone([s * 0.08, -0.12, 0.18], [s * 0.06, -0.22, 0.28], 0.022, 0.012, pal.tip, { k: 0.02, pbr: "chitin" }),
        ], 0.01);
        return T(g, s * 0.22, -0.05, 0.28);
      })
    : [];
  const bodyG = merge([body, ...eyes, ...teeth, ...palps]);
  // Segmented spindly legs — ember shorter so body sits lower like the card.
  const L = ember ? 0.72 : 1;
  const legG = sculpt([
    ell([0.04, 0, 0], [0.09, 0.09, 0.09], pal.leg, { pbr: "chitin" }),
    cone([0.04, 0, 0], [0.28 * L, 0.1 * L, 0], 0.055, 0.042, pal.leg, { k: 0.03, pbr: "chitin" }),
    ell([0.28 * L, 0.1 * L, 0], [0.05, 0.05, 0.05], pal.shellD, { pbr: "chitin" }),
    cone([0.28 * L, 0.1 * L, 0], [0.48 * L, -0.08 * L, 0], 0.042, 0.032, pal.leg, { k: 0.04, pbr: "chitin" }),
    ell([0.48 * L, -0.08 * L, 0], [0.04, 0.04, 0.04], pal.shellD, { pbr: "chitin" }),
    cone([0.48 * L, -0.08 * L, 0], [0.58 * L, -0.28 * L, 0], 0.032, 0.02, pal.leg, { k: 0.03, pbr: "chitin" }),
    cone([0.58 * L, -0.28 * L, 0], [0.62 * L, -0.42 * L, 0], 0.022, 0.008, pal.tip, { k: 0.02, pbr: "chitin" }),
  ], 0.012);
  const leg = (yaw: number): G => legG.clone().rotateY(yaw);
  return {
    height: ember ? 0.95 : 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, ember ? 0.42 : 0.62, 0] },
      { name: "leg0", geo: leg(-0.7), at: [0.32, -0.08, 0.22], parent: "body" },
      { name: "leg1", geo: leg(0.7), at: [0.32, -0.08, -0.22], parent: "body" },
      { name: "leg2", geo: leg(Math.PI + 0.7), at: [-0.32, -0.08, 0.22], parent: "body" },
      { name: "leg3", geo: leg(Math.PI - 0.7), at: [-0.32, -0.08, -0.22], parent: "body" },
    ],
  };
}
