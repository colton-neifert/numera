/**
 * Run 177 COMPENDIUM batch 2 models: Stingtail (scorpion), Grit Ant, Shellbug (beetle), Webskitter (spider),
 * Hisslet (snake), Rookbeak (crow). Same rules as batch 1: merged vertex-colour parts, one shared material,
 * chunky rounded shapes like the sheet. Leg sets are merged per side (one mesh each) and rocked as a whole.
 */
import * as THREE from "three";
import { blob, eye, horn, limb, merge, paint, paint2, petal } from "./foeGeo";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

/** One side's legs (side = +1 right / -1 left), insect style: up-and-out thigh, knee, shin down to the ground. */
/** `ground` = how far the body pivot sits above the ground, so the shins reach the ground (Run 177 SCARY: long legs). */
function legSet(side: number, n: number, zs: number[], len: number, col: string, tip: string, seed: number, y0: number, ground = 0): G {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const z = zs[i]!;
    const spread = (z / (Math.abs(zs[0]!) + 0.001)) * 0.5;
    const thigh = paint(limb(0.065, 0.05, len * 0.55, 5), col, 0.08, seed + i);
    R(thigh, 0, 0, side * 2.1);
    R(thigh, 0, side * spread, 0);
    T(thigh, side * 0.1, y0, z);
    const kx = side * (0.1 + Math.sin(2.1) * len * 0.55 * Math.cos(spread));
    const ky = y0 - Math.cos(2.1) * len * 0.55;
    const kz = z + Math.sin(spread) * len * 0.3;
    const shin = paint(limb(0.05, 0.015, ky + ground, 5), tip, 0.08, seed + 10 + i);
    R(shin, 0, 0, side * 0.3);
    T(shin, kx, ky, kz);
    out.push(thigh, shin);
  }
  return merge(out);
}

export function stingtail(): ModelDef {
  const shell = "#4a3426", plate = "#6a4a30", belly = "#d8c098", dark = "#2a1c14", eyeC = "#ff3a1e";
  const segs: G[] = [];
  for (let i = 0; i < 4; i++) segs.push(T(paint2(blob(0.42 - i * 0.04, 0.2, 0.26, 3 + i, 0.05), belly, i % 2 ? shell : plate, -0.1, 0.1, 3 + i), 0, 0, -0.1 - i * 0.3));
  const head = T(paint2(blob(0.4, 0.22, 0.32, 9, 0.05), belly, shell, -0.1, 0.1, 9), 0, 0.02, 0.32);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#140a04", 10 + s, s).map((g) => T(g, s * 0.14, 0.18, 0.55)));
  const mouth = T(paint(blob(0.12, 0.05, 0.05, 12, 0, 6, 4), "#a02828", 0.04, 12), 0, -0.02, 0.62);
  const bodyG = merge([...segs, head, ...eyes, mouth]);
  // tail: 5 beads rising in a curl, ending in a hooked stinger (pivot at the body's back)
  const tailParts: G[] = [];
  // tail: 9 beads arching up from the back and over the body (sheet: tail curled high), stinger hooked forward
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * 2.45;
    const r0 = 0.19 - i * 0.011;
    tailParts.push(T(paint(blob(r0, r0, r0 * 1.15, 20 + i, 0.04), i % 2 ? shell : plate, 0.08, 20 + i), 0, Math.sin(a) * 1.0, 0.5 * (1 - Math.cos(a)) - 0.12));
  }
  const sting = paint(horn(0.08, 0.34, 0.5, 5), "#f0e0b0", 0.04, 30);
  R(sting, 2.3, 0, 0);
  T(sting, 0, 0.62, 0.92);
  const bulb = T(paint(blob(0.15, 0.14, 0.17, 31, 0.03), "#c83a2a", 0.06, 31), 0, 0.68, 0.82);
  const tailG = merge([...tailParts, sting, bulb]);
  const claw = (s: number) => {
    const arm = paint(limb(0.1, 0.09, 0.5, 6), shell, 0.08, 40);
    R(arm, -1.45, s * -0.5, 0);
    const pinA = T(R(paint(horn(0.13, 0.46, 0.3, 5), "#2a1e16", 0.06, 41), -1.6, 0, s * 0.3), s * 0.22, 0.03, 0.56);
    const pinB = T(R(paint(horn(0.1, 0.38, -0.3, 5), "#1a120c", 0.06, 42), -1.6, 0, s * -0.4), s * 0.1, -0.03, 0.56);
    const palm = T(paint(blob(0.22, 0.16, 0.24, 43, 0.04), "#3a2a20", 0.06, 43), s * 0.15, 0, 0.48);
    return merge([arm, palm, pinA, pinB]);
  };
  const legs = merge([legSet(1, 4, [0.1, -0.15, -0.4, -0.65], 0.6, shell, dark, 50, 0, 0.3), legSet(-1, 4, [0.1, -0.15, -0.4, -0.65], 0.6, shell, dark, 60, 0, 0.3)]);
  return {
    height: 1.2,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.34, 0] },
      { name: "legs", geo: legs, at: [0, 0, 0], parent: "body" },
      { name: "tail", geo: tailG, at: [0, 0.05, -1.05], parent: "body" },
      { name: "clawL", geo: claw(-1), at: [-0.3, 0, 0.5], parent: "body" },
      { name: "clawR", geo: claw(1), at: [0.3, 0, 0.5], parent: "body" },
    ],
  };
}

export function gritAnt(): ModelDef {
  const red = "#b8301e", dark = "#4a1810", hi = "#e0583a", eyeC = "#ffb020";
  const thorax = T(paint2(blob(0.22, 0.2, 0.3, 1, 0.04), dark, red, -0.1, 0.15, 1), 0, 0, 0);
  const waist = T(paint(blob(0.1, 0.1, 0.12, 2, 0), dark, 0.05, 2), 0, 0.02, -0.32);
  const abdomen = T(paint2(blob(0.38, 0.32, 0.5, 3, 0.05), dark, red, -0.2, 0.2, 3), 0, 0.12, -0.8);
  const stripe = T(paint(blob(0.39, 0.06, 0.2, 4, 0), hi, 0.05, 4), 0, 0.3, -0.75);
  const bodyG = merge([thorax, waist, abdomen, stripe]);
  const skull = paint2(blob(0.28, 0.24, 0.26, 5, 0.04), dark, red, -0.1, 0.15, 5);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#140804", 6 + s, s).map((g) => T(R(g, 0, s * 0.5, 0), s * 0.19, 0.06, 0.16)));
  const mand = [-1, 1].map((s) => T(R(paint(horn(0.06, 0.3, -0.35 * s, 5), "#2a0e08", 0.05, 8), Math.PI / 2, 0, 0), s * 0.12, -0.1, 0.2));
  const ant = [-1, 1].map((s) => T(R(paint(limb(0.02, 0.015, 0.5, 4), dark, 0.05, 9), -0.6, 0, s * -0.5), s * 0.1, 0.2, 0.1));
  const headG = merge([skull, ...eyes, ...mand.map((m) => { m.rotateY(0); return m; }), ...ant.map((a) => R(a, Math.PI, 0, 0))]);
  const legsL = legSet(-1, 3, [0.15, 0, -0.15], 0.75, red, dark, 20, 0.0, 0.48);
  const legsR = legSet(1, 3, [0.15, 0, -0.15], 0.75, red, dark, 30, 0.0, 0.48);
  return {
    height: 1.0,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.5, 0] },
      { name: "head", geo: headG, at: [0, 0.08, 0.38], parent: "body" },
      { name: "legsL", geo: legsL, at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: legsR, at: [0, 0, 0], parent: "body" },
    ],
  };
}

export function shellbug(): ModelDef {
  const black = "#2a2420", gold = "#f0b028", belly = "#6a5a38", eyeC = "#ffe050"; // SHELL_FID
  const belly0 = paint(blob(0.5, 0.2, 0.62, 1, 0.04), belly, 0.08, 1);
  const head = T(paint(blob(0.3, 0.2, 0.22, 2, 0.04), black, 0.06, 2), 0, 0.05, 0.62);
  const eyes = [-1, 1].flatMap((s) => eye(0.08, eyeC, "#100804", 3 + s, s).map((g) => T(R(g, 0, s * 0.5, 0), s * 0.18, 0.1, 0.76)));
  const hornG = T(R(paint(horn(0.08, 0.36, 0.5, 5), "#3a3228", 0.05, 5), 0.5, 0, 0), 0, 0.12, 0.74);
  const bodyG = merge([belly0, head, ...eyes, hornG]);
  // shell: two domed wing-cases with gold stripes (one mesh; it lifts to "fly" / flips when bashed)
  const dome = paint2(blob(0.56, 0.36, 0.66, 6, 0.04, 12, 8), black, "#3a342c", 0, 0.3, 6);
  {
    const p = dome.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.1);
  }
  const stripes = [-1, 1].map((s) => T(R(paint(blob(0.12, 0.06, 0.58, 7, 0), gold, 0.05, 7), 0, 0, s * 0.5), s * 0.3, 0.26, -0.02));
  const seam = T(paint(blob(0.03, 0.04, 0.62, 8, 0), "#141210", 0.02, 8), 0, 0.36, 0);
  const shellG = merge([dome, ...stripes, seam]);
  const legsL = legSet(-1, 3, [0.3, 0, -0.3], 1.0, "#3a3028", "#2a2218", 20, 0.02, 0.36);
  const legsR = legSet(1, 3, [0.3, 0, -0.3], 1.0, "#3a3028", "#2a2218", 30, 0.02, 0.36);
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.38, 0] },
      { name: "shell", geo: shellG, at: [0, 0.08, -0.04], parent: "body" },
      { name: "legsL", geo: legsL, at: [0, -0.02, 0], parent: "body" },
      { name: "legsR", geo: legsR, at: [0, -0.02, 0], parent: "body" },
    ],
  };
}

export function webskitter(): ModelDef {
  const fur = "#6a482c", dark = "#2a1a10", mark = "#f08830", eyeC = "#ff4a28"; // WEB_FID
  const abd = T(paint2(blob(0.46, 0.4, 0.52, 1, 0.07), dark, fur, -0.2, 0.2, 1), 0, 0.12, -0.5);
  const marks = [0, 1, 2].map((i) => T(paint(blob(0.09 - i * 0.015, 0.03, 0.08, 2 + i, 0), mark, 0.05, 2 + i), 0, 0.5 - i * 0.04, -0.36 - i * 0.2));
  const ceph = paint(blob(0.3, 0.24, 0.3, 5, 0.05), fur, 0.08, 5);
  const eyes = [-1, 1].flatMap((s) => eye(0.085, eyeC, "#100604", 6 + s, s).map((g) => T(g, s * 0.12, 0.1, 0.26)));
  const eyes2 = [-1, 1].flatMap((s) => eye(0.045, eyeC, "#100604", 8 + s, s).map((g) => T(g, s * 0.22, 0.16, 0.18)));
  const fangs = [-1, 1].map((s) => T(R(paint(horn(0.045, 0.16, 0.2, 4), "#e8d8b8", 0.03, 9), Math.PI, 0, 0), s * 0.07, -0.08, 0.28));
  const bodyG = merge([abd, ...marks, ceph, ...eyes, ...eyes2, ...fangs]);
  const legsL = legSet(-1, 4, [0.15, 0.02, -0.1, -0.22], 1.35, fur, dark, 20, 0.05, 0.58);
  const legsR = legSet(1, 4, [0.15, 0.02, -0.1, -0.22], 1.35, fur, dark, 30, 0.05, 0.58);
  return {
    height: 1.1,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.6, 0] },
      { name: "legsL", geo: legsL, at: [0, 0, 0], parent: "body" },
      { name: "legsR", geo: legsR, at: [0, 0, 0], parent: "body" },
    ],
  };
}

export function hisslet(): ModelDef {
  const green = "#2eaa42", dark = "#24682a", belly = "#f0ec98", eyeC = "#fff050"; // HISS_FID2
  const skull = paint2(blob(0.26, 0.17, 0.34, 1, 0.04), belly, green, -0.08, 0.06, 1);
  const eyes = [-1, 1].flatMap((s) => eye(0.07, eyeC, "#0c0a04", 2 + s, s).map((g) => T(R(g, 0, s * 0.6, 0), s * 0.15, 0.1, 0.12)));
  const tongue = T(R(paint(petal(0.04, 0.22, 0.3, 4), "#d02838", 0.04, 4), Math.PI / 2, 0, 0), 0, -0.03, 0.5);
  const fangsH = [-1, 1].map((s) => T(R(paint(horn(0.035, 0.16, -0.2, 4), "#fffaf0", 0.02, 5), Math.PI, 0, 0), s * 0.08, -0.07, 0.3));
  const headG = merge([skull, ...eyes, tongue, ...fangsH]);
  const seg = (r: number, seed: number) => {
    const b = paint2(blob(r, r * 0.8, 0.38, seed, 0.03), belly, green, -r * 0.4, 0, seed);
    const band = T(paint(blob(r * 1.02, r * 0.5, 0.1, seed + 1, 0), dark, 0.05, seed + 1), 0, r * 0.35, 0);
    return T(merge([b, band]), 0, 0, -0.3);
  };
  const tip = T(R(paint(horn(0.08, 0.5, 0, 5), green, 0.06, 20), -Math.PI / 2, 0, 0), 0, 0, -0.1);
  return {
    height: 0.6,
    parts: [
      { name: "seg0", geo: seg(0.2, 10), at: [0, 0.2, 0] },
      { name: "head", geo: headG, at: [0, 0.06, 0.1], parent: "seg0" },
      { name: "seg1", geo: seg(0.19, 12), at: [0, 0, -0.62], parent: "seg0" },
      { name: "seg2", geo: seg(0.16, 14), at: [0, 0, -0.62], parent: "seg1" },
      { name: "seg3", geo: merge([seg(0.12, 16), T(tip, 0, 0, -0.5)]), at: [0, 0, -0.58], parent: "seg2" },
    ],
  };
}

export function rookbeak(): ModelDef {
  const black = "#24242e", sheen = "#3a3a52", beak = "#e8b030", eyeC = "#ff2a18";
  const body = paint2(blob(0.3, 0.3, 0.42, 1, 0.06), "#2e2e3c", black, -0.2, 0.2, 1);
  const head = T(paint(blob(0.22, 0.21, 0.22, 2, 0.04), black, 0.06, 2), 0, 0.26, 0.32);
  const bk = T(R(paint(horn(0.09, 0.32, -0.12, 5), beak, 0.04, 3), Math.PI / 2, 0, 0), 0, 0.22, 0.48);
  const eyes = [-1, 1].flatMap((s) => eye(0.06, eyeC, "#100604", 4 + s, s).map((g) => T(R(g, 0, s * 0.7, 0), s * 0.13, 0.32, 0.44)));
  const brow = T(paint(blob(0.16, 0.035, 0.05, 6, 0), "#101018", 0.02, 6), 0, 0.4, 0.46);
  const crest = [0, 1, 2].map((i) => T(R(paint(petal(0.05, 0.22, 0.4, 4), sheen, 0.06, 7 + i), -0.9, 0, (i - 1) * 0.3), (i - 1) * 0.05, 0.42, 0.22));
  const tail = [-1, 0, 1].map((i) => T(R(paint(petal(0.09, 0.5, 0.2, 5), i ? black : sheen, 0.06, 10 + i), -1.9, i * 0.3, 0), i * 0.06, 0.05, -0.38));
  const feet = [-1, 1].map((s) => T(paint(limb(0.03, 0.025, 0.28, 4), beak, 0.05, 13), s * 0.1, -0.22, 0.02));
  const bodyG = merge([body, head, bk, ...eyes, brow, ...crest, ...tail, ...feet]);
  const wing = (side: number) => {
    const fs: G[] = [];
    for (let i = 0; i < 5; i++) fs.push(T(R(paint(petal(0.1, 0.55 + i * 0.05, 0.15, 4), i % 2 ? black : sheen, 0.06, 20 + i), 0, 0, -side * (1.45 + i * 0.08)), side * (0.15 + i * 0.1), 0, -0.05 - i * 0.07));
    return merge(fs);
  };
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: wing(-1), at: [-0.22, 0.12, 0.02], parent: "body" },
      { name: "wingR", geo: wing(1), at: [0.22, 0.12, 0.02], parent: "body" },
    ],
  };
}
