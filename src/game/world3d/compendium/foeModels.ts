/**
 * Run 177 COMPENDIUM batch 1 models (Tuskrump, Flitwing/Frostwing/Cinderwing, Grubgob, Snapvine, Hopplegs/Ember Hopplegs).
 * Each builder returns named parts (one merged vertex-colour geometry each) plus their pivots, so the view can pose
 * them per state. Built once per species and cached; all parts share one Lambert material.
 * Forward is +Z, up is +Y, feet at y = 0.
 */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SpeciesId } from "./foeDefs";
import { blob, eye, horn, lathe, limb, merge, paint, paint2, petal, wingFan } from "./foeGeo";
import { gritAnt, hisslet, rookbeak, shellbug, stingtail, webskitter } from "./foeModels2";
import { brambleback, dashclaw, hogbrute, needlewasp, rattlebones, ropesnap } from "./foeModels3";
import { boulderback, broodweaver, coilcrusher, hangspinner, ironback, snapshell } from "./foeModels4";
import { grubgobFid, hogbruteFid, tuskrumpFid } from "./foeFid1";
import { dashclawFid, gulpblobFid, snapvineFid } from "./foeFid2";
import { broodweaverFid, hangspinnerFid, hopperFid, webskitterFid } from "./foeFid3";
import { boulderbackFid, coilcrusherFid, hissletFid, ropesnapFid, snapshellFid } from "./foeFid4";
import { gritantFid, ironbackFid, shellbugFid, stingtailFid } from "./foeFid5";
import { batFid } from "./foeFid6";
import { buzzbeeFid, needlewaspFid, rookbeakFid } from "./foeFid7";
import { rattlebonesFid, shamblerFid } from "./foeFid8";
import { lanternwispFid, stonesentryFid } from "./foeFid9";
import { bramblebackFid, maskedGobFid } from "./foeFid10";
import { maskedcolossusFid } from "./foeFid13";
import { gullbrigFid } from "./foeFid14";
import { stonemageFid, tidemageFid, hexrobeFid, duskmageFid } from "./foeFid15";
import { wrapwalkerFid, tombshufflerFid, ironhulkFid } from "./foeFid16";
import { gloomknightFid, bonesarcherFid, cragmawFid, cragpupFid, gildedhangFid } from "./foeFid17";
import { glimmerbubFid, blastbloomFid, fusemouseFid, snapfinFid, glowgulperFid, sentinelnightFid, bombletFid } from "./foeFid18";
import { reedscaleFid } from "./foeFid11";
import { bubbleclutchFid, finfolkFidR, finfolkFidS, whirlgustFid } from "./foeFid12";
import { buzzbee, gulpblob, lanternwisp, maskedGob, shambler, stonesentry } from "./foeModels5";
import { bonesarcher, cragmaw, cragpup, gildedhang, gloomknight } from "./foeModels6";
import { duskmage, glimmerbub, hexrobe, ironhulk, tombshuffler, wrapwalker } from "./foeModels7";
import { fusemouse, glowgulper, sentinelnight, snapfin } from "./foeModels8";
import { blastbloom, blazejelly, bomblet, frostjelly, stonemage, tidemage } from "./foeModels9";
import { cairntitan3, magmahulk3, mossgolem3, rubblehulk3, thornhulk3 } from "./foeHulk3";

type G = THREE.BufferGeometry;
export type Part = { name: string; geo: G; at: [number, number, number]; parent?: string; /** see-through (FOE_GLASS) */ glass?: boolean };
export type ModelDef = { parts: Part[]; height: number };

/** After a mirror (negative scale) the triangles face inward; swap two corners of every triangle back. */
function flipWinding(g: G) {
  // mirrored parts: normals are already mirrored by the scale; only the triangle winding needs swapping back
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    const w = a.itemSize;
    for (let t = 0; t + 2 < a.count; t += 3) {
      for (let k = 0; k < w; k++) {
        const i1 = (t + 1) * w + k, i2 = (t + 2) * w + k;
        const tmp = arr[i1]!;
        arr[i1] = arr[i2]!;
        arr[i2] = tmp;
      }
    }
    a.needsUpdate = true;
  }
}

const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

function tuskrump(): ModelDef {
  const fur = "#9a6838", dark = "#6a4426", mane = "#4a2e1a", snout = "#eab29a", tusk = "#fff6e0", hoof = "#3a2818";
  // body: heavy barrel, high shoulders, a dark bristle ridge down the back
  const body = paint2(blob(0.78, 0.66, 1.0, 2, 0.08, 12, 9), "#c09a6a", fur, -0.5, 0.25, 3);
  T(body, 0, 0, -0.05);
  const hump = paint(blob(0.55, 0.42, 0.5, 5, 0.1), fur, 0.1, 5);
  T(hump, 0, 0.36, 0.42);
  const ridge: G[] = [];
  for (let i = 0; i < 7; i++) {
    const c = paint(horn(0.11, 0.42 - Math.abs(i - 2) * 0.04, -0.25, 5), i % 2 ? mane : dark, 0.12, 20 + i);
    R(c, -0.5 + i * 0.12, 0, 0);
    T(c, 0, 0.5 + Math.sin((i / 6) * Math.PI) * 0.12, 0.7 - i * 0.24);
    ridge.push(c);
  }
  const tail = paint(limb(0.05, 0.03, 0.35, 5), dark, 0.1, 40);
  R(tail, -0.6, 0, 0);
  T(tail, 0, 0.2, -1.0);
  const tuft = paint(petal(0.1, 0.2, 0.6, 5), mane, 0.1, 41);
  R(tuft, Math.PI + 0.6, 0, 0);
  T(tuft, 0, 0.0, -1.25);
  const bodyG = merge([body, hump, ...ridge, tail, tuft]);
  // head: wedge skull + big pink snout disc + upturned tusks + ears + angry brow
  const skull = paint2(blob(0.46, 0.42, 0.5, 7, 0.06), "#b08050", fur, -0.3, 0.2, 7);
  T(skull, 0, 0, 0.25);
  const snt = paint(lathe([[0.0, 0], [0.24, 0.02], [0.27, 0.16], [0.2, 0.3], [0.0, 0.31]], 10), snout, 0.06, 8);
  R(snt, Math.PI / 2, 0, 0);
  T(snt, 0, -0.08, 0.58);
  const nost: G[] = [-1, 1].map((s) => T(paint(blob(0.05, 0.06, 0.03, 9, 0, 6, 4), "#5a3028", 0.02, 9), s * 0.08, -0.06, 0.9));
  const tusks: G[] = [-1, 1].map((s) => {
    const t = paint(horn(0.08, 0.52, 0.6, 6), tusk, 0.04, 10 + s);
    R(t, 0.1, 0, s * -0.35);
    return T(t, s * 0.2, -0.22, 0.62);
  });
  const ears: G[] = [-1, 1].map((s) => {
    const e = paint(petal(0.14, 0.3, 0.35, 5), dark, 0.08, 12 + s);
    R(e, -0.5, 0, s * -0.9);
    return T(e, s * 0.3, 0.28, 0.05);
  });
  const eyes: G[] = [-1, 1].flatMap((s) => eye(0.08, "#ff4020", "#200c06", 14 + s, s).map((g) => T(R(g, 0, s * 0.45, 0), s * 0.22, 0.12, 0.6)));
  const brow: G[] = [-1, 1].map((s) => {
    const b = paint(blob(0.13, 0.04, 0.06, 16, 0, 6, 4), mane, 0.05, 16);
    R(b, 0, 0, s * 0.45);
    return T(b, s * 0.2, 0.22, 0.62);
  });
  const mohawk = paint(horn(0.12, 0.38, -0.5, 5), mane, 0.1, 18);
  R(mohawk, -0.4, 0, 0);
  T(mohawk, 0, 0.32, 0.1);
  const headG = merge([skull, snt, ...nost, ...tusks, ...ears, ...eyes, ...brow, mohawk]);
  const leg = () => merge([paint(limb(0.19, 0.14, 0.26, 7), dark, 0.08, 30), T(paint(lathe([[0.15, 0], [0.14, 0.1], [0.0, 0.12]], 7), hoof, 0.05, 31), 0, -0.4, 0)]);
  const legG = leg();
  return {
    height: 1.6,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0.86, 0] },
      { name: "head", geo: headG, at: [0, 0.14, 0.9], parent: "body" },
      { name: "legFL", geo: legG, at: [-0.4, -0.42, 0.52], parent: "body" },
      { name: "legFR", geo: legG, at: [0.4, -0.42, 0.52], parent: "body" },
      { name: "legBL", geo: legG, at: [-0.4, -0.42, -0.58], parent: "body" },
      { name: "legBR", geo: legG, at: [0.4, -0.42, -0.58], parent: "body" },
    ],
  };
}

function bat(kind: "flitwing" | "frostwing" | "cinderwing"): ModelDef {
  const pal = {
    flitwing: { fur: "#2e2a5e", belly: "#4a4280", skin: "#3a3478", bone: "#1e1a3a", eye: "#ff3a20", ear: "#4a3c86" },
    frostwing: { fur: "#2448c0", belly: "#7aa8f0", skin: "#2e5ad8", bone: "#dceeff", eye: "#80e8ff", ear: "#5a8af0" },
    cinderwing: { fur: "#a02a1c", belly: "#e8803a", skin: "#d0401e", bone: "#ffc040", eye: "#ffe030", ear: "#ff8030" },
  }[kind];
  const body = paint2(blob(0.3, 0.34, 0.28, 3, 0.1), pal.belly, pal.fur, -0.2, 0.15, 3);
  const ears: G[] = [-1, 1].map((s) => {
    const e = paint(petal(0.1, 0.32, 0.4, 5), pal.ear, 0.08, 4 + s);
    R(e, 0, 0, s * -0.35);
    return T(e, s * 0.14, 0.22, 0);
  });
  const eyes: G[] = [-1, 1].flatMap((s) => eye(0.08, pal.eye, "#1a0a10", 6 + s, s).map((g) => T(g, s * 0.11, 0.06, 0.22)));
  const fangs: G[] = [-1, 1].map((s) => T(R(paint(horn(0.035, 0.15, 0, 4), "#fffaf0", 0.02, 8), Math.PI, 0, 0), s * 0.05, -0.07, 0.25));
  const mouth = T(paint(blob(0.09, 0.05, 0.04, 8, 0, 7, 4), "#c0202a", 0.04, 8), 0, -0.07, 0.24);
  fangs.push(mouth);
  const feet: G[] = [-1, 1].map((s) => T(paint(horn(0.04, 0.14, 0.2, 4), pal.bone, 0.05, 9), s * 0.1, -0.42, -0.02));
  const extra: G[] = [];
  if (kind === "frostwing") {
    for (let i = 0; i < 3; i++) extra.push(T(R(paint(horn(0.05, 0.22, -0.2, 4), "#e8f8ff", 0.03, 30 + i), -0.4, 0, 0), (i - 1) * 0.1, 0.25, -0.12));
  }
  if (kind === "cinderwing") {
    for (let i = 0; i < 3; i++) extra.push(T(R(paint(petal(0.08, 0.3, 0.5, 5), i === 1 ? "#ffd040" : "#ff7020", 0.08, 30 + i), -0.3, 0, (i - 1) * 0.4), (i - 1) * 0.08, 0.26, -0.08));
  }
  const bodyG = merge([body, ...ears, ...eyes, ...fangs, ...feet, ...extra]);
  const wingR = wingFan(0.95, 0.75, pal.skin, pal.bone, 11);
  const wingL = wingR.clone();
  wingL.scale(-1, 1, 1);
  flipWinding(wingL);
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingR", geo: wingR, at: [0.2, 0.05, 0], parent: "body" },
      { name: "wingL", geo: wingL, at: [-0.2, 0.05, 0], parent: "body" },
    ],
  };
}

function grubgob(): ModelDef {
  const skin = "#c8562e", belly = "#e8a070", dark = "#7a2e1a", cloth = "#6a5030", bone = "#efe4c8", hair = "#2a1a12";
  // torso: pot belly, hunched shoulders, loincloth with belt + bone charm
  const torso = paint2(lathe([[0.0, 0], [0.34, 0.02], [0.44, 0.2], [0.46, 0.42], [0.4, 0.62], [0.3, 0.76], [0.0, 0.8]], 11), belly, skin, 0.1, 0.55, 2);
  const bellyPatch = paint(blob(0.3, 0.28, 0.16, 3, 0.04), belly, 0.05, 3);
  T(bellyPatch, 0, 0.32, 0.3);
  const belt = paint(lathe([[0.46, 0], [0.47, 0.08], [0.45, 0.1]], 11), "#3a2414", 0.06, 4);
  T(belt, 0, 0.08, 0);
  const loin = paint(lathe([[0.48, -0.3], [0.47, -0.12], [0.45, 0.06]], 9), cloth, 0.12, 5);
  const flap = paint(petal(0.22, 0.42, 0.25, 5), "#5a4024", 0.1, 6);
  R(flap, Math.PI, 0, 0);
  T(flap, 0, 0.04, 0.38);
  const charm = paint(horn(0.05, 0.16, 0.1, 5), bone, 0.04, 7);
  T(charm, 0.18, -0.06, 0.44);
  const torsoG = merge([torso, bellyPatch, belt, loin, flap, charm]);
  // head: big, wide, snouted, with long ears, a single horn and a tuft of hair (readable silhouette)
  const skull = paint(blob(0.36, 0.33, 0.34, 8, 0.07), skin, 0.08, 8);
  const snout = paint(blob(0.2, 0.15, 0.16, 9, 0.04), "#d86a40", 0.06, 9);
  T(snout, 0, -0.08, 0.3);
  const nos: G[] = [-1, 1].map((s) => T(paint(blob(0.035, 0.04, 0.02, 10, 0, 5, 4), dark, 0, 10), s * 0.06, -0.06, 0.45));
  const jaw = paint(blob(0.26, 0.1, 0.2, 11, 0.04), "#b44a26", 0.06, 11);
  T(jaw, 0, -0.22, 0.18);
  const teeth: G[] = [-1, 1].map((s) => T(paint(horn(0.03, 0.1, 0, 4), bone, 0.02, 12), s * 0.12, -0.18, 0.33));
  const ears: G[] = [-1, 1].map((s) => {
    const e = paint(petal(0.12, 0.42, 0.3, 5), skin, 0.08, 13 + s);
    R(e, 0.2, 0, s * -1.25);
    return T(e, s * 0.3, 0.06, -0.02);
  });
  const eyes: G[] = [-1, 1].flatMap((s) => eye(0.075, "#fff0b0", "#100804", 15 + s, s).map((g) => T(g, s * 0.14, 0.06, 0.28)));
  const brow = paint(blob(0.26, 0.05, 0.07, 17, 0, 8, 4), dark, 0.05, 17);
  T(brow, 0, 0.15, 0.3);
  const hornG = paint(horn(0.07, 0.24, 0.25, 6), bone, 0.04, 18);
  T(hornG, 0, 0.28, 0.12);
  const tuft = paint(petal(0.14, 0.22, 0.7, 5), hair, 0.1, 19);
  R(tuft, -0.7, 0, 0);
  T(tuft, 0, 0.22, -0.14);
  const headG = merge([skull, snout, ...nos, jaw, ...teeth, ...ears, ...eyes, brow, hornG, tuft]);
  // arms: chunky, hanging from the shoulder pivot (down = -Y); the right one holds a bone club
  const arm = () => merge([paint(limb(0.12, 0.1, 0.42, 7), skin, 0.08, 20), T(paint(blob(0.13, 0.12, 0.13, 21, 0.05), "#b84c28", 0.06, 21), 0, -0.5, 0.02)]);
  const armL = arm();
  const club = merge([
    T(paint(limb(0.05, 0.08, 0.75, 6), "#8a6a44", 0.1, 22), 0, 0.2, 0),
    T(paint(blob(0.15, 0.22, 0.15, 23, 0.12), bone, 0.06, 23), 0, -0.6, 0),
    ...[0, 1, 2].map((i) => T(R(paint(horn(0.035, 0.12, 0, 4), "#d8ccb0", 0.04, 24 + i), 0, 0, Math.PI / 2 + i * 2.1), Math.cos(i * 2.1) * 0.12, -0.62, Math.sin(i * 2.1) * 0.12)),
  ]);
  R(club, Math.PI / 2, 0, 0);
  T(club, 0, -0.5, 0.05);
  const armR = merge([arm(), club]);
  const leg = merge([paint(limb(0.14, 0.12, 0.3, 7), skin, 0.08, 26), T(paint(blob(0.15, 0.08, 0.22, 27, 0.04), dark, 0.05, 27), 0, -0.36, 0.06)]);
  return {
    height: 1.7,
    parts: [
      { name: "body", geo: torsoG, at: [0, 0.42, 0] },
      { name: "head", geo: headG, at: [0, 0.9, 0.05], parent: "body" },
      { name: "armL", geo: armL, at: [-0.46, 0.62, 0.02], parent: "body" },
      { name: "armR", geo: armR, at: [0.46, 0.62, 0.02], parent: "body" },
      { name: "legL", geo: leg, at: [-0.2, 0.02, 0], parent: "body" },
      { name: "legR", geo: leg, at: [0.2, 0.02, 0], parent: "body" },
    ],
  };
}

function snapvine(): ModelDef {
  const leaf = "#3e8a2e", leafDk = "#2a6020", stem = "#4a7a2a", head = "#5e8a2a", spot = "#3a5a1a", mouth = "#3a1410", tooth = "#fff8e0";
  const base: G[] = [];
  for (let i = 0; i < 6; i++) {
    const l = paint2(petal(0.32, 1.0, 0.18, 6), leafDk, leaf, 0, 0.8, 30 + i);
    R(l, 1.25, (i / 6) * Math.PI * 2, 0);
    T(l, 0, 0.05, 0);
    base.push(l);
  }
  const bulb = paint(blob(0.28, 0.2, 0.28, 3, 0.1), leafDk, 0.08, 3);
  T(bulb, 0, 0.1, 0);
  const baseG = merge([...base, bulb]);
  // stem: segmented, slightly curled stalk from the pivot up to the head mount (y 1.25)
  const segs: G[] = [];
  for (let i = 0; i < 5; i++) {
    const s = paint(limb(0.12 - i * 0.012, 0.11 - i * 0.012, 0.3, 7), i % 2 ? stem : "#5a8a32", 0.08, 40 + i);
    R(s, Math.PI, 0, 0);
    T(s, Math.sin(i * 0.9) * 0.05, i * 0.25, 0);
    segs.push(s);
  }
  const sideLeaf: G[] = [-1, 1].map((s) => T(R(paint(petal(0.14, 0.4, 0.2, 5), leaf, 0.08, 50 + s), 0.3, 0, s * 1.1), s * 0.08, 0.55, 0));
  const stemG = merge([...segs, ...sideLeaf]);
  // head = two jaws hinged at the back: an upper dome (red with yellow spots + teeth) and a lower jaw
  const upper = paint2(blob(0.42, 0.32, 0.46, 5, 0.06, 12, 8), mouth, head, -0.05, 0.12, 5);
  {
    const p = upper.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.15);
  }
  const spots: G[] = [0, 1, 2, 3, 4].map((i) => T(paint(blob(0.07, 0.03, 0.07, 60 + i, 0, 6, 4), spot, 0.04, 60 + i), Math.cos(i * 1.3) * 0.22, 0.28 - (i % 2) * 0.04, Math.sin(i * 1.3) * 0.22 - 0.1));
  const veyes: G[] = [-1, 1].flatMap((s) => eye(0.075, "#ff3020", "#120c04", 66 + s, s).map((g) => T(R(g, -0.5, s * 0.35, 0), s * 0.17, 0.22, 0.3)));
  const thorns: G[] = [0, 1, 2, 3].map((i) => T(R(paint(horn(0.04, 0.16, -0.2, 4), "#2a4010", 0.05, 90 + i), -0.3, 0, (i - 1.5) * 0.5), (i - 1.5) * 0.12, 0.3, -0.25));
  spots.push(...veyes, ...thorns);
  const teethU: G[] = [];
  for (let i = 0; i < 7; i++) {
    const a = -1.1 + (i / 6) * 2.2;
    teethU.push(T(R(paint(horn(0.035, 0.13, 0, 4), tooth, 0.03, 70 + i), Math.PI, 0, 0), Math.sin(a) * 0.36, -0.01, Math.cos(a) * 0.38));
  }
  const upperG = merge([upper, ...spots, ...teethU]);
  T(upperG, 0, 0, 0.3);
  const lower = paint2(blob(0.38, 0.18, 0.42, 7, 0.05, 12, 7), head, mouth, -0.12, 0.02, 7);
  {
    const p = lower.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) * 0.15);
  }
  const teethL: G[] = [];
  for (let i = 0; i < 6; i++) {
    const a = -1.0 + (i / 5) * 2.0;
    teethL.push(T(paint(horn(0.03, 0.11, 0, 4), tooth, 0.03, 80 + i), Math.sin(a) * 0.32, 0.0, Math.cos(a) * 0.34));
  }
  const lowerG = merge([lower, ...teethL]);
  T(lowerG, 0, 0, 0.28);
  return {
    height: 1.9,
    parts: [
      { name: "base", geo: baseG, at: [0, 0, 0] },
      { name: "stem", geo: stemG, at: [0, 0.12, 0], parent: "base" },
      { name: "jawU", geo: upperG, at: [0, 1.28, -0.1], parent: "stem" },
      { name: "jawL", geo: lowerG, at: [0, 1.28, -0.1], parent: "stem" },
    ],
  };
}

function hopper(kind: "hopplegs" | "emberhop"): ModelDef {
  const pal = kind === "hopplegs"
    ? { shell: "#28367a", belly: "#4a5aa8", spot: "#e8c040", leg: "#1a2048", eye: "#ff3a20", iris: "#101018" }
    : { shell: "#c42a1e", belly: "#e0603a", spot: "#3a1010", leg: "#4a1410", eye: "#ffd030", iris: "#101018" };
  const shell = paint2(blob(0.55, 0.42, 0.52, 4, 0.08, 12, 9), pal.belly, pal.shell, -0.15, 0.15, 4);
  const spots: G[] = [0, 1, 2, 3, 4, 5].map((i) => T(paint(blob(0.08, 0.04, 0.08, 10 + i, 0, 6, 4), pal.spot, 0.04, 10 + i), Math.cos(i * 1.05) * 0.34, 0.3 - (i % 2) * 0.05, Math.sin(i * 1.05) * 0.3 - 0.06));
  const big = eye(0.19, pal.eye, pal.iris, 20, 0).map((g) => T(g, 0, 0.08, 0.46)); // one glaring eye (sheet)
  const iris = T(paint(blob(0.1, 0.03, 0.04, 21, 0, 6, 4), "#6a1a14", 0.04, 21), 0, -0.14, 0.5);
  const lid = T(paint(blob(0.36, 0.08, 0.14, 22, 0, 8, 5), pal.shell, 0.06, 22), 0, 0.24, 0.36);
  const hornG = T(paint(horn(0.07, 0.26, -0.3, 5), pal.spot, 0.05, 23), 0, 0.38, 0.05);
  const fangs: G[] = [-1, 1].map((s) => T(R(paint(horn(0.055, 0.22, -0.15, 4), "#fffaf0", 0.03, 24), Math.PI, 0, 0), s * 0.14, -0.18, 0.42));
  const bodyG = merge([shell, ...spots, ...big, iris, lid, hornG, ...fangs]);
  // leg: an upper segment out + up, then a knee and a long shin down to a pointed foot (spider-ish, but chunky)
  const upperL = paint(limb(0.09, 0.07, 0.45, 6), pal.leg, 0.08, 30);
  R(upperL, 0, 0, 1.9); // pointing out (+X) and up
  const knee = T(paint(blob(0.1, 0.1, 0.1, 31, 0, 7, 5), pal.shell, 0.05, 31), 0.42, 0.14, 0);
  const shin = paint(limb(0.07, 0.03, 0.62, 6), pal.leg, 0.08, 32);
  T(R(shin, 0, 0, 0.35), 0.42, 0.14, 0);
  const legG = merge([upperL, knee, shin]);
  const leg = (yaw: number): G => {
    const g = legG.clone();
    g.rotateY(yaw);
    return g;
  };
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

const cache = new Map<SpeciesId, ModelDef>();
export function modelFor(sp: SpeciesId): ModelDef {
  let m = cache.get(sp);
  if (!m) {
    m =
      sp === "tuskrump" ? tuskrumpFid()
      : sp === "reedarcher" ? reedscaleFid()
      : sp === "grubgob" ? grubgobFid()
      : sp === "snapvine" ? snapvineFid()
      : sp === "hopplegs" || sp === "emberhop" ? hopperFid(sp)
      : sp === "stingtail" ? stingtailFid()
      : sp === "gritant" ? gritantFid()
      : sp === "shellbug" ? shellbugFid()
      : sp === "webskitter" ? webskitterFid()
      : sp === "hisslet" ? hissletFid()
      : sp === "rookbeak" ? rookbeakFid()
      : sp === "hogbrute" ? hogbruteFid()
      : sp === "rattlebones" ? rattlebonesFid()
      : sp === "needlewasp" ? needlewaspFid()
      : sp === "ropesnap" ? ropesnapFid()
      : sp === "dashclaw" ? dashclawFid()
      : sp === "brambleback" ? bramblebackFid()
      : sp === "ironback" ? ironbackFid()
      : sp === "snapshell" ? snapshellFid()
      : sp === "boulderback" ? boulderbackFid()
      : sp === "coilcrusher" ? coilcrusherFid()
      : sp === "broodweaver" ? broodweaverFid()
      : sp === "hangspinner" ? hangspinnerFid()
      : sp === "maskedgob" ? maskedGobFid()
      : sp === "stonesentry" ? stonesentryFid()
      : sp === "lanternwisp" ? lanternwispFid()
      : sp === "buzzbee" ? buzzbeeFid()
      : sp === "gulpblob" ? gulpblobFid()
      : sp === "shambler" ? shamblerFid()
      : sp === "bonesarcher" ? bonesarcherFid()
      : sp === "gloomknight" ? gloomknightFid()
      : sp === "cragmaw" ? cragmawFid()
      : sp === "cragpup" ? cragpupFid()
      : sp === "gildedhang" ? gildedhangFid()
      : sp === "glimmerbub" ? glimmerbubFid()
      : sp === "hexrobe" ? hexrobeFid()
      : sp === "duskmage" ? duskmageFid()
      : sp === "wrapwalker" ? wrapwalkerFid()
      : sp === "tombshuffler" ? tombshufflerFid()
      : sp === "ironhulk" ? ironhulkFid()
      : sp === "glowgulper" ? glowgulperFid()
      : sp === "snapfin" ? snapfinFid()
      : sp === "sentinelnight" ? sentinelnightFid()
      : sp === "maskedcolossus" ? maskedcolossusFid()
      : sp === "gullbrig" ? gullbrigFid()
      : sp === "fusemouse" ? fusemouseFid()
      : sp === "blastbloom" ? blastbloomFid()
      : sp === "bomblet" ? bombletFid()
      : sp === "blazejelly" ? blazejelly()
      : sp === "frostjelly" ? frostjelly()
      : sp === "tidemage" ? tidemageFid()
      : sp === "stonemage" ? stonemageFid()
      : sp === "whirlgust" ? whirlgustFid()
      : sp === "bubbleclutch" ? bubbleclutchFid()
      : sp === "finfolk" ? finfolkFidR()
      : sp === "finfolkspear" ? finfolkFidS()
      : sp === "mossgolem" ? mossgolem3()
      : sp === "thornhulk" ? thornhulk3()
      : sp === "rubblehulk" ? rubblehulk3()
      : sp === "cairntitan" ? cairntitan3()
      : sp === "magmahulk" ? magmahulk3()
      : batFid(sp);
    // Run 177 FIDELITY: re-index the merged parts (smooth + many segments would otherwise cost 3x the vertices)
    for (const p of m.parts) {
      if (!p.geo.index) {
        const ud = p.geo.userData;
        p.geo = mergeVertices(p.geo, 1e-4);
        p.geo.userData = ud;
      }
    }
    cache.set(sp, m);
  }
  return m;
}

export { FOE_FLASH, FOE_MAT } from "./foeMats";
