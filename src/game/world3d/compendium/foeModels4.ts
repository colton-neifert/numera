/**
 * Run 177 COMPENDIUM batch 4 models: Ironback Beetle, Snapshell, Boulderback, Coilcrusher,
 * Broodweaver, Hangspinner. Same rules: merged vertex-colour parts, one shared material,
 * chunky rounded sheet-like shapes.
 */
import * as THREE from "three";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

/** Insect legs (side = +1 right / -1 left). */
function legSet(side: number, n: number, zs: number[], len: number, col: string, tip: string, seed: number, y0: number): G {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const z = zs[i]!;
    const spread = (z / (Math.abs(zs[0]!) + 0.001)) * 0.5;
    const thigh = paint(limb(0.05, 0.04, len * 0.55, 5), col, 0.08, seed + i);
    R(thigh, 0, 0, side * 2.1);
    R(thigh, 0, side * spread, 0);
    T(thigh, side * 0.1, y0, z);
    const kx = side * (0.1 + Math.sin(2.1) * len * 0.55 * Math.cos(spread));
    const ky = y0 - Math.cos(2.1) * len * 0.55;
    const kz = z + Math.sin(spread) * len * 0.3;
    const shin = paint(limb(0.04, 0.02, ky, 5), tip, 0.08, seed + 10 + i);
    R(shin, 0, 0, side * 0.3);
    T(shin, kx, ky, kz);
    out.push(thigh, shin);
  }
  return merge(out);
}

/** Ironback Beetle: heavy grey-steel shell beetle (sheet Iron Beetle), bigger than Shellbug. */
export function ironback(): ModelDef {
  const steel = "#7a8498", dark = "#2a3038", rivet = "#d8c080", belly = "#5a6050", eyeC = "#ffe070"; // IRONB_FID
  const belly0 = paint(blob(0.58, 0.22, 0.72, 1, 0.04), belly, 0.08, 1);
  const head = T(paint(blob(0.34, 0.24, 0.28, 2, 0.04), dark, 0.06, 2), 0, 0.06, 0.72);
  const eyes = [-1, 1].flatMap((s) => eye(0.085, eyeC, "#100804", 3 + s, s).map((g) => T(R(g, 0, s * 0.5, 0), s * 0.2, 0.12, 0.9)));
  const hornG = T(R(paint(horn(0.1, 0.42, 0.35, 5), "#3a4450", 0.05, 5), 0.55, 0, 0), 0, 0.16, 0.86);
  const mand = [-1, 1].map((s) => T(R(paint(horn(0.05, 0.22, 0.2 * s, 4), "#1a2028", 0.04, 6), Math.PI / 2, 0, 0), s * 0.12, -0.02, 0.92));
  const bodyG = merge([belly0, head, ...eyes, hornG, ...mand]);
  const dome = paint2(blob(0.66, 0.42, 0.78, 7, 0.04, 12, 8), dark, steel, 0, 0.28, 7);
  {
    const p = dome.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.08);
  }
  const plates = [-1, 1].map((s) => T(R(paint(blob(0.22, 0.08, 0.55, 8, 0), rivet, 0.05, 8), 0, 0, s * 0.35), s * 0.28, 0.3, -0.05));
  const seam = T(paint(blob(0.04, 0.05, 0.72, 9, 0), "#12161c", 0.02, 9), 0, 0.4, 0);
  const rivets = [-0.4, -0.1, 0.2].flatMap((z) => [-1, 1].map((s) => T(paint(blob(0.05, 0.04, 0.05, 10, 0), rivet, 0.03, 10), s * 0.42, 0.36, z)));
  const shellG = merge([dome, ...plates, seam, ...rivets]);
  const legsL = legSet(-1, 3, [0.32, 0, -0.32], 1.1, "#3a4450", dark, 20, 0.02);
  const legsR = legSet(1, 3, [0.32, 0, -0.32], 1.1, "#3a4450", dark, 30, 0.02);
  return {
    height: 1.05,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.42, 0] },
      { name: "shell", geo: shellG, at: [0, 0.1, -0.04], parent: "body" },
      { name: "legsL", geo: legsL, at: [0, -0.02, 0], parent: "body" },
      { name: "legsR", geo: legsR, at: [0, -0.02, 0], parent: "body" },
    ],
  };
}

/** Snapshell: chunky green river turtle with a snapping beak. */
export function snapshell(): ModelDef {
  const shellC = "#2e8a48", plate = "#246838", belly = "#f0e4b0", skin = "#78b858", eyeC = "#fff070", beak = "#2a2218"; // SNAPSH_FID
  const carapace = paint2(lathe([[0, 0], [0.55, 0.02], [0.72, 0.18], [0.7, 0.38], [0.4, 0.52], [0, 0.56]], 12), plate, shellC, 0.1, 0.45, 1);
  const scutes = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return T(paint(blob(0.14, 0.05, 0.14, 2 + i, 0), plate, 0.04, 2 + i), Math.sin(a) * 0.35, 0.42, Math.cos(a) * 0.28);
  });
  const plastron = T(paint(lathe([[0, 0], [0.58, 0.02], [0.55, 0.1], [0, 0.12]], 10), belly, 0.06, 8), 0, -0.08, 0);
  const shellG = merge([carapace, ...scutes, plastron]);
  const neck = T(R(paint(limb(0.14, 0.12, 0.36, 6), skin, 0.06, 10), -1.2, 0, 0), 0, 0.05, 0.55);
  const skull = T(paint2(blob(0.22, 0.18, 0.28, 11, 0.04), belly, skin, -0.06, 0.06, 11), 0, 0.12, 0.88);
  const beakG = T(R(paint(horn(0.1, 0.22, -0.15, 5), beak, 0.04, 12), Math.PI / 2, 0, 0), 0, 0.05, 1.1);
  const eyes = [-1, 1].flatMap((s) => eye(0.06, eyeC, "#100804", 13 + s, s).map((g) => T(R(g, 0, s * 0.5, 0), s * 0.14, 0.2, 0.95)));
  const headG = merge([neck, skull, beakG, ...eyes]);
  const foot = (sx: number, sz: number) => T(paint(blob(0.14, 0.08, 0.18, 20, 0.03), skin, 0.05, 20), sx * 0.38, -0.22, sz * 0.32);
  const feet = merge([foot(-1, 1), foot(1, 1), foot(-1, -1), foot(1, -1)]);
  const tail = T(R(paint(horn(0.08, 0.28, 0.2, 5), skin, 0.05, 21), -Math.PI / 2 - 0.4, 0, 0), 0, -0.05, -0.7);
  const bodyG = merge([feet, tail]);
  return {
    height: 0.95,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.4, 0] },
      { name: "shell", geo: shellG, at: [0, 0.05, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, 0.05, 0], parent: "body" },
    ],
  };
}

/** Boulderback: huge mossy lake turtle; bomb-under / flip weakness. */
export function boulderback(): ModelDef {
  const rock = "#787e6c", moss = "#3e7a3c", belly = "#d4c498", skin = "#689060", eyeC = "#fff090"; // BOULD_FID
  const carapace = paint2(lathe([[0, 0], [0.85, 0.04], [1.1, 0.28], [1.05, 0.55], [0.55, 0.78], [0, 0.85]], 14), rock, moss, 0.2, 0.65, 1);
  const boulders = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2;
    return T(paint(blob(0.22, 0.12, 0.2, 2 + i, 0.04), i % 2 ? rock : moss, 0.06, 2 + i), Math.sin(a) * 0.55, 0.55, Math.cos(a) * 0.45);
  });
  const crest = T(paint(blob(0.35, 0.18, 0.3, 9, 0.05), moss, 0.06, 9), 0, 0.72, 0);
  const plastron = T(paint(lathe([[0, 0], [0.9, 0.03], [0.85, 0.14], [0, 0.16]], 12), belly, 0.06, 10), 0, -0.1, 0);
  const shellG = merge([carapace, ...boulders, crest, plastron]);
  const neck = T(R(paint(limb(0.2, 0.18, 0.5, 7), skin, 0.06, 11), -1.1, 0, 0), 0, 0.08, 0.85);
  const skull = T(paint2(blob(0.32, 0.26, 0.38, 12, 0.05), belly, skin, -0.08, 0.08, 12), 0, 0.18, 1.28);
  const beak = T(R(paint(horn(0.14, 0.28, -0.1, 5), "#2a2820", 0.04, 13), Math.PI / 2, 0, 0), 0, 0.08, 1.58);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#100804", 14 + s, s).map((g) => T(R(g, 0, s * 0.4, 0), s * 0.2, 0.28, 1.4)));
  const headG = merge([neck, skull, beak, ...eyes]);
  const foot = (sx: number, sz: number) => T(paint(blob(0.22, 0.12, 0.28, 20, 0.04), skin, 0.05, 20), sx * 0.55, -0.28, sz * 0.45);
  const feet = merge([foot(-1, 1), foot(1, 1), foot(-1, -1), foot(1, -1)]);
  const tail = T(R(paint(horn(0.12, 0.4, 0.25, 5), skin, 0.05, 21), -Math.PI / 2 - 0.3, 0, 0), 0, -0.05, -1.05);
  const bodyG = merge([feet, tail]);
  return {
    height: 1.5,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.55, 0] },
      { name: "shell", geo: shellG, at: [0, 0.08, 0], parent: "body" },
      { name: "head", geo: headG, at: [0, 0.05, 0], parent: "body" },
    ],
  };
}

/** Coilcrusher: giant patterned swamp snake (sheet Giant Snake). */
export function coilcrusher(): ModelDef {
  const gold = "#d8b038", brown = "#7a5028", belly = "#f8e8c0", eyeC = "#fff050", dark = "#3a2010"; // COIL_FID
  const skull = paint2(blob(0.38, 0.26, 0.48, 1, 0.05), belly, gold, -0.1, 0.08, 1);
  const eyes = [-1, 1].flatMap((s) => eye(0.1, eyeC, "#0c0a04", 2 + s, s).map((g) => T(R(g, 0, s * 0.55, 0), s * 0.22, 0.14, 0.18)));
  const brow = T(paint(blob(0.28, 0.06, 0.08, 4, 0), dark, 0.04, 4), 0, 0.22, 0.22);
  const tongue = T(R(paint(petal(0.05, 0.32, 0.25, 4), "#d02838", 0.04, 5), Math.PI / 2, 0, 0), 0, -0.04, 0.7);
  const fangs = [-1, 1].map((s) => T(R(paint(horn(0.035, 0.14, 0, 4), "#fff8e0", 0.02, 6), Math.PI, 0, 0), s * 0.1, -0.08, 0.5));
  const headG = merge([skull, ...eyes, brow, tongue, ...fangs]);
  const seg = (r: number, seed: number) => {
    const b = paint2(blob(r, r * 0.75, 0.42, seed, 0.04), belly, gold, -r * 0.4, 0, seed);
    const diamond = T(paint(blob(r * 0.55, r * 0.35, 0.14, seed + 1, 0), brown, 0.05, seed + 1), 0, r * 0.55, 0);
    const side = [-1, 1].map((s) => T(paint(blob(r * 0.2, r * 0.15, 0.1, seed + 2, 0), dark, 0.04, seed + 2), s * r * 0.7, 0, 0));
    return T(merge([b, diamond, ...side]), 0, 0, -0.34);
  };
  const tip = T(R(paint(horn(0.1, 0.55, 0, 5), gold, 0.06, 30), -Math.PI / 2, 0, 0), 0, 0, -0.12);
  return {
    height: 0.9,
    parts: [
      { name: "seg0", geo: seg(0.32, 10), at: [0, 0.32, 0] },
      { name: "head", geo: headG, at: [0, 0.08, 0.14], parent: "seg0" },
      { name: "seg1", geo: seg(0.3, 12), at: [0, 0, -0.72], parent: "seg0" },
      { name: "seg2", geo: seg(0.26, 14), at: [0, 0, -0.7], parent: "seg1" },
      { name: "seg3", geo: seg(0.22, 16), at: [0, 0, -0.66], parent: "seg2" },
      { name: "seg4", geo: merge([seg(0.16, 18), T(tip, 0, 0, -0.55)]), at: [0, 0, -0.6], parent: "seg3" },
    ],
  };
}

/** Broodweaver: big purple-brown cave spider with a glowing eye gem. */
export function broodweaver(): ModelDef {
  const fur = "#5a3458", dark = "#1e1018", mark = "#b85090", gem = "#ff78d0", eyeC = "#fff090"; // BROOD_FID
  const abd = T(paint2(blob(0.62, 0.52, 0.7, 1, 0.08), dark, fur, -0.25, 0.25, 1), 0, 0.16, -0.7);
  const marks = [0, 1, 2].map((i) => T(paint(blob(0.12 - i * 0.02, 0.04, 0.1, 2 + i, 0), mark, 0.05, 2 + i), 0, 0.62 - i * 0.05, -0.5 - i * 0.22));
  const gemG = T(paint(blob(0.1, 0.08, 0.08, 5, 0), gem, 0.04, 5), 0, 0.55, -0.35);
  const ceph = paint(blob(0.4, 0.32, 0.4, 6, 0.06), fur, 0.08, 6);
  const eyes = [-1, 1].flatMap((s) => eye(0.1, eyeC, "#100604", 7 + s, s).map((g) => T(g, s * 0.16, 0.12, 0.34)));
  const eyes2 = [-1, 1].flatMap((s) => eye(0.055, eyeC, "#100604", 9 + s, s).map((g) => T(g, s * 0.28, 0.2, 0.24)));
  const fangs = [-1, 1].map((s) => T(R(paint(horn(0.06, 0.22, 0.25, 4), "#e8d8b8", 0.03, 11), Math.PI, 0, 0), s * 0.1, -0.1, 0.38));
  const bodyG = merge([abd, ...marks, gemG, ceph, ...eyes, ...eyes2, ...fangs]);
  const legsL = legSet(-1, 4, [0.2, 0.05, -0.12, -0.28], 1.25, fur, dark, 20, 0.08);
  const legsR = legSet(1, 4, [0.2, 0.05, -0.12, -0.28], 1.25, fur, dark, 30, 0.08);
  return {
    height: 1.35,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.72, 0] },
      { name: "legsL", geo: legsL, at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: legsR, at: [0, 0, 0], parent: "body" },
    ],
  };
}

/** Hangspinner: skull-marked hanging spider; soft pale belly on the underside. */
export function hangspinner(): ModelDef {
  const fur = "#484640", dark = "#1a1814", bone = "#f0e8d0", mark = "#d4ccb0", eyeC = "#ff5050"; // HANG_FID
  const abd = T(paint2(blob(0.5, 0.42, 0.55, 1, 0.07), bone, fur, -0.35, 0.05, 1), 0, 0.1, -0.48);
  // skull mark on the back (top)
  const skullOval = T(paint(blob(0.22, 0.05, 0.18, 2, 0), mark, 0.04, 2), 0, 0.48, -0.4);
  const sockets = [-1, 1].map((s) => T(paint(blob(0.05, 0.02, 0.05, 3, 0), dark, 0.02, 3), s * 0.07, 0.52, -0.36));
  const jaw = T(paint(blob(0.1, 0.02, 0.06, 4, 0), dark, 0.02, 4), 0, 0.48, -0.52);
  const ceph = paint(blob(0.32, 0.26, 0.32, 5, 0.05), fur, 0.08, 5);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#100604", 6 + s, s).map((g) => T(g, s * 0.12, 0.1, 0.28)));
  const eyes2 = [-1, 1].flatMap((s) => eye(0.045, eyeC, "#100604", 8 + s, s).map((g) => T(g, s * 0.22, 0.16, 0.2)));
  const fangs = [-1, 1].map((s) => T(R(paint(horn(0.045, 0.16, 0.2, 4), bone, 0.03, 10), Math.PI, 0, 0), s * 0.08, -0.08, 0.3));
  const bodyG = merge([abd, skullOval, ...sockets, jaw, ceph, ...eyes, ...eyes2, ...fangs]);
  const legsL = legSet(-1, 4, [0.15, 0.02, -0.1, -0.22], 1.05, fur, dark, 20, 0.05);
  const legsR = legSet(1, 4, [0.15, 0.02, -0.1, -0.22], 1.05, fur, dark, 30, 0.05);
  return {
    height: 1.15,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.65, 0] },
      { name: "legsL", geo: legsL, at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: legsR, at: [0, 0, 0], parent: "body" },
    ],
  };
}
