/**
 * Run 474 DUNE JACKALS: an original jackal raider of the Golden Sands (style reference: Payton's enemy concept sheet;
 * geometry is our own). Slim upright body with fur, a leather vest with brass studs, baggy sand trousers, a bright blue
 * scarf with two long trailing tails, a sash, banded wrists, a bushy dark-tipped tail, and a clear jackal head: a long
 * pointed snout with a black nose and cream muzzle, two tall pointed ears (dark inside), amber eyes under a sly brow.
 * Same six-part rig as the other soldiers (Soldiers.tsx poses any SoldierRig). Faces +Z, feet at y = 0, about 1.7 m
 * tall. One geometry set per tier. tier colours: armor = fur, trim = vest leather, cloth = scarf blue.
 */
import * as THREE from "three";
import { blob, lathe, limb, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import { bandPaint, darker, lighter } from "./soldierPaint";
import type { SoldierRig } from "./rustbackModel";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const BRASS = "#d8a83a", BLACK = "#14100e", CREAM = "#f0e4cc", CLAW = "#e8dcc0";

function build(tier: number): SoldierRig {
  const t = kindOf("dunejackal").tiers[tier] ?? kindOf("dunejackal").tiers[0]!;
  const { armor: fur, trim: vest, cloth: scarf } = t;
  const furD = darker(fur, 0.16);
  const furL = lighter(fur, 0.22, -0.05);
  const pants = tier === 2 ? "#cdbb94" : "#e0cf9c";
  const pantsD = darker(pants, 0.14);
  const scarfD = darker(scarf, 0.14);

  // ---- body (pivot at the hips): fur chest, studded vest, sash with trailing ends, scarf, bushy tail ----
  const torso = surf(paint2(lathe([[0.0, -0.08], [0.2, -0.06], [0.23, 0.1], [0.25, 0.32], [0.29, 0.52], [0.26, 0.7], [0.11, 0.8], [0.0, 0.81]], 12), fur, furL, 0.3, 0.7, 2), "fur");
  torso.scale(1, 1, 0.74);
  const chestV = surf(paint(T(blob(0.13, 0.22, 0.06, 3, 0.04), 0, 0.55, 0.2), furL, 0.08, 3), "fur");
  const vestL: G[] = [-1, 1].map((s) => surf(paint(T(R(blob(0.15, 0.26, 0.07, 4, 0.04), 0, s * 0.35, 0), s * 0.15, 0.52, 0.17), vest, 0.1, 4), "leather"));
  const studs: G[] = [-1, 1].flatMap((s) => [0.4, 0.52, 0.64].map((y, k) => surf(paint(T(blob(0.014, 0.014, 0.012, 5 + k, 0, 5, 4), s * 0.19, y, 0.255), BRASS, 0.03, 5 + k), "metal")));
  const sash = surf(bandPaint(lathe([[0.245, 0], [0.265, 0.1], [0.25, 0.13]], 12), scarf, scarfD, 1, 0.045, 0.35, 8), "cloth");
  sash.scale(1, 1, 0.76);
  const knot = surf(paint(T(blob(0.07, 0.06, 0.04, 9, 0, 6, 4), 0.14, 0.06, 0.2), scarfD, 0.06, 9), "cloth");
  const sashTails: G[] = [0, 1].map((k) => surf(paint(T(R(petal(0.05, 0.3, 0.18, 4), Math.PI - 0.1 * k, 0, 0.18 - k * 0.4), 0.16 + k * 0.03, 0.08, 0.2), scarf, 0.08, 10 + k), "cloth"));
  // the blue scarf: a thick wrap round the neck with two long tails flowing back
  const wrap = surf(bandPaint(lathe([[0.17, 0], [0.2, 0.03], [0.19, 0.1], [0.14, 0.13]], 10), scarf, scarfD, 1, 0.05, 0.3, 12), "cloth");
  T(wrap, 0, 0.75, 0.0);
  wrap.scale(1.1, 1, 0.95);
  const scarfKnot = surf(paint(T(blob(0.06, 0.06, 0.05, 13, 0, 6, 5), -0.12, 0.8, 0.14), scarfD, 0.06, 13), "cloth");
  const scarfTails: G[] = [0, 1].map((k) => surf(paint(T(R(petal(0.15, 0.62, 0.22, 5), -1.9 - k * 0.12, 0, (k ? -1 : 1) * 0.2), (k ? -1 : 1) * 0.1, 0.78 - k * 0.03, -0.12), k ? scarfD : scarf, 0.08, 14 + k), "cloth"));
  const tailFur = surf(paint2(T(R(blob(0.12, 0.1, 0.34, 20, 0.08), -0.5, 0, 0), 0, 0.0, -0.38), fur, furL, -0.6, 0.0, 20, 2), "fur");
  const tailTip = surf(paint(T(R(blob(0.1, 0.09, 0.18, 21, 0.06), -0.7, 0, 0), 0, -0.13, -0.68), BLACK, 0.06, 21), "fur");
  const body = merge([torso, chestV, ...vestL, ...studs, sash, knot, ...sashTails, wrap, scarfKnot, ...scarfTails, tailFur, tailTip]);

  // ---- head (pivot at the neck): pointed snout, cream muzzle, black nose, TALL pointed ears, amber eyes ----
  const skull = surf(paint2(blob(0.16, 0.15, 0.17, 30, 0.03), fur, furL, 0.0, 0.2, 30), "fur");
  T(skull, 0, 0.13, -0.01);
  const snout = surf(paint2(T(R(lathe([[0.1, 0], [0.09, 0.14], [0.065, 0.28], [0.04, 0.38], [0.0, 0.41]], 10), Math.PI / 2, 0, 0), 0, 0.09, 0.1), fur, CREAM, 0.1, 0.5, 31, 2), "fur");
  snout.scale(1, 0.72, 1);
  snout.translate(0, 0.02, 0);
  const jaw = surf(paint(T(R(blob(0.06, 0.028, 0.2, 32, 0.02, 8, 5), 0.08, 0, 0), 0, -0.01, 0.26), CREAM, 0.05, 32), "fur");
  const nose = surf(paint(T(blob(0.04, 0.032, 0.034, 33, 0, 7, 5), 0, 0.105, 0.5), BLACK, 0.02, 33), "wet");
  const fangs: G[] = [-1, 1].map((s) => surf(paint(T(R(new THREE.ConeGeometry(0.012, 0.05, 4), Math.PI, 0, 0), s * 0.045, 0.04, 0.4), CLAW, 0, 34), "tooth"));
  const cheekTuft: G[] = [-1, 1].flatMap((s) => [0, 1].map((k) => surf(paint(T(R(petal(0.03, 0.14, 0.3, 4), 0, 0, s * (1.3 + k * 0.4)), s * 0.15, 0.04 - k * 0.04, 0.0), CREAM, 0.06, 35 + k), "fur")));
  const eyes: G[] = [-1, 1].flatMap((s) => {
    const white = surf(paint(T(blob(0.04, 0.034, 0.025, 40, 0, 6, 5), s * 0.1, 0.18, 0.12), "#ffd25a", 0, 40), "glow");
    const pupil = surf(paint(T(new THREE.BoxGeometry(0.012, 0.045, 0.01), s * 0.1, 0.18, 0.142), BLACK, 0, 41), "wet");
    const lid = surf(paint(T(R(blob(0.055, 0.016, 0.035, 42, 0, 6, 4), 0, 0, s * -0.35), s * 0.1, 0.215, 0.12), furD, 0.05, 42), "fur");
    return [white, pupil, lid];
  });
  const ears: G[] = [-1, 1].flatMap((s) => {
    const outer = surf(paint2(T(R(petal(0.085, 0.36, 0.32, 4), -0.15, 0, s * -0.22), s * 0.1, 0.22, -0.06), fur, furD, 0.0, 0.5, 43, 1), "fur");
    const inner = surf(paint(T(R(petal(0.05, 0.28, 0.2, 4), -0.15, 0, s * -0.22), s * 0.1, 0.235, -0.04), "#4a2a2a", 0.05, 44), "fur");
    const ring = surf(paint(T(new THREE.TorusGeometry(0.018, 0.007, 4, 8), s * 0.108, 0.3, -0.045), BRASS, 0.03, 45), "metal");
    return [outer, inner, ring];
  });
  const brow = surf(paint(T(new THREE.BoxGeometry(0.2, 0.02, 0.04), 0, 0.235, 0.12), furD, 0.06, 46), "fur");
  const head = merge([skull, snout, jaw, nose, ...fangs, ...cheekTuft, ...eyes, ...ears, brow]);

  // ---- arms: fur, banded wrist wraps in blue, clawed paws ----
  const arm = (s: number) => {
    const upper = surf(paint2(limb(0.08, 0.065, 0.56, 7), fur, furD, -0.56, 0, 50 + s), "fur");
    const wrapA = surf(bandPaint(T(new THREE.CylinderGeometry(0.085, 0.08, 0.2, 8, 1), 0, -0.4, 0), scarf, scarfD, 1, 0.05, 0.35, 51), "cloth");
    const cuff = surf(paint(T(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 8, 1), 0, -0.3, 0), BRASS, 0.03, 52), "metal");
    const paw = surf(paint(T(blob(0.075, 0.07, 0.085, 53 + s, 0.04), 0, -0.62, 0.02), furD, 0.06, 53), "fur");
    const claws: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.012, 0.07, 4), 0.6, 0, 0), k * 0.036, -0.69, 0.08), CLAW, 0, 54), "tooth"));
    return merge([upper, wrapA, cuff, paw, ...claws]);
  };
  // ---- legs: baggy sand trousers gathered at the ankle, fur feet ----
  const leg = (s: number) => {
    const baggy = surf(bandPaint(T(new THREE.CylinderGeometry(0.14, 0.11, 0.46, 9, 2), 0, -0.25, 0), pants, pantsD, 1, 0.14, 0.18, 60 + s), "cloth");
    const thigh = surf(paint(limb(0.13, 0.12, 0.14, 7), pants, 0.08, 61), "cloth");
    const ankle = surf(bandPaint(T(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8, 1), 0, -0.46, 0), scarf, scarfD, 1, 0.05, 0.35, 62), "cloth");
    const shin = surf(paint(T(new THREE.CylinderGeometry(0.06, 0.055, 0.14, 7, 1), 0, -0.55, 0), fur, 0.08, 63), "fur");
    const foot = surf(paint(T(blob(0.085, 0.06, 0.15, 64 + s, 0.04), 0, -0.59, 0.07), furD, 0.06, 64), "fur");
    const toes: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.014, 0.07, 4), Math.PI / 2, 0, 0), k * 0.04, -0.6, 0.22), CLAW, 0, 65), "tooth"));
    return merge([baggy, thigh, ankle, shin, foot, ...toes]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    at: { body: [0, 0.62, 0], head: [0, 0.86, 0.04], armL: [0.37, 0.62, 0], armR: [-0.37, 0.62, 0], legL: [0.16, 0.62, 0], legR: [-0.16, 0.62, 0] },
    handR: [0, -0.64, 0.05],
    handL: [0.1, -0.44, 0.06],
    height: 1.72,
  };
}

const cache = new Map<number, SoldierRig>();
export function dunejackalRig(tier: number): SoldierRig {
  let r = cache.get(tier);
  if (!r) {
    r = build(tier);
    cache.set(tier, r);
  }
  return r;
}
