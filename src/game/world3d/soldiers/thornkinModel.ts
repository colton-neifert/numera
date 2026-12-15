/**
 * Run 472 THORNKIN: an original small twig goblin of the Ancient Forest (style reference: Payton's enemy concept sheet;
 * geometry is our own). A knobbly bark body, a crown of leaves, mossy shoulders, thin twig limbs ending in root hands and
 * feet, simple glowing amber eyes. Same six-part rig as the Rustback (Soldiers.tsx poses any SoldierRig):
 *   body (hips pivot) > head ; body > armL, armR ; legL, legR (hip pivots).
 * Faces +Z, feet at y = 0, about 1.4 m tall. One geometry set per tier, shared by every copy.
 */
import * as THREE from "three";
import { blob, horn, lathe, limb, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import type { SoldierRig } from "./rustbackModel";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

const LEAF = [0.8, 0, 0] as const;
const BARK_D = "#2e2216", EYE = "#ffc23a", THORN = "#d8c89a";

function leafRing(n: number, r: number, y: number, len: number, col: string, tilt: number, seed: number): G[] {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed * 0.37;
    const l = surf(paint(petal(len * 0.45, len, 0.18, 5), col, 0.14, seed + i), LEAF);
    R(l, -tilt, 0, 0);
    l.rotateY(a);
    T(l, Math.sin(a) * r, y, Math.cos(a) * r);
    out.push(l);
  }
  return out;
}

function build(tier: number): SoldierRig {
  const t = kindOf("thornkin").tiers[tier] ?? kindOf("thornkin").tiers[0]!;
  const { armor: bark, trim: moss, cloth: leaf } = t;

  // ---- body (pivot at the hips): a knobbly bark gourd with a moss mantle and a leaf skirt ----
  const trunk = surf(paint2(lathe([[0.0, -0.06], [0.24, -0.04], [0.3, 0.1], [0.32, 0.28], [0.28, 0.46], [0.2, 0.58], [0.0, 0.62]], 10), BARK_D, bark, -0.05, 0.5, 2), "wood");
  trunk.scale(1, 1, 0.85);
  const knots: G[] = [[0.18, 0.3, 0.2], [-0.2, 0.18, 0.18], [0.05, 0.42, 0.24]].map(([x, y, z], k) => surf(paint(T(blob(0.06, 0.05, 0.04, 40 + k, 0.2), x!, y!, z!), BARK_D, 0.1, 40 + k), "wood"));
  const grain: G[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    grain.push(surf(paint(T(R(new THREE.BoxGeometry(0.02, 0.4, 0.02), 0, -a, 0), Math.sin(a) * 0.29, 0.26, Math.cos(a) * 0.25), BARK_D, 0.08, 44 + i), "wood"));
  }
  const mantle = surf(paint(blob(0.36, 0.12, 0.3, 50, 0.18), moss, 0.16, 50), "cloth");
  T(mantle, 0, 0.55, -0.02);
  const skirt = leafRing(9, 0.27, 0.0, 0.26, leaf, 2.7, 51);
  const thorns: G[] = [-1, 1].flatMap((s) => [0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.025, 0.12, 4), 0, 0, s * -1.1), s * (0.3 - k * 0.04), 0.6 + k * 0.05, -0.05 - k * 0.08), THORN, 0.05, 60 + k), "bone")));
  const body = merge([trunk, ...knots, ...grain, mantle, ...skirt, ...thorns]);

  // ---- head (pivot at the neck): a round bark head, big leaf crown, two glowing eyes, a little twig nose ----
  const skull = surf(paint2(blob(0.22, 0.21, 0.21, 70, 0.08), BARK_D, bark, -0.2, 0.15, 70), "wood");
  T(skull, 0, 0.14, 0);
  const crown = [...leafRing(7, 0.12, 0.3, 0.3, leaf, 0.5, 71), ...leafRing(5, 0.05, 0.36, 0.24, moss, 0.2, 78)];
  const eyes: G[] = [-1, 1].flatMap((s) => {
    const socket = surf(paint(T(blob(0.06, 0.05, 0.03, 80, 0, 6, 5), s * 0.085, 0.15, 0.17), "#120c08", 0, 80), "wet");
    const glow = surf(paint(T(blob(0.036, 0.04, 0.02, 81, 0, 6, 5), s * 0.085, 0.155, 0.19), EYE, 0, 81), "glow");
    return [socket, glow];
  });
  const nose = surf(paint(T(R(horn(0.035, 0.12, 0.25, 5), Math.PI / 2 - 0.3, 0, 0), 0, 0.09, 0.19), bark, 0.1, 82), "wood");
  const mouth = surf(paint(T(new THREE.BoxGeometry(0.11, 0.018, 0.02), 0, 0.02, 0.2), "#120c08", 0, 83), "wet");
  const ears: G[] = [-1, 1].map((s) => surf(paint(T(R(petal(0.08, 0.2, 0.2, 4), 0, s * 1.3, s * -1.0), s * 0.2, 0.18, -0.02), leaf, 0.1, 84), LEAF));
  const head = merge([skull, ...crown, ...eyes, nose, mouth, ...ears]);

  // ---- arms (pivot at the shoulder, hanging down -Y): thin twigs with a moss band and root fingers ----
  const arm = (s: number) => {
    const upper = surf(paint2(limb(0.065, 0.05, 0.5, 6), bark, BARK_D, -0.5, 0, 90 + s), "wood");
    const band = surf(paint(T(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 7, 1), 0, -0.22, 0), moss, 0.12, 91), "cloth");
    const hand = surf(paint(T(blob(0.07, 0.06, 0.07, 92 + s, 0.12), 0, -0.55, 0.02), BARK_D, 0.08, 92), "wood");
    const fingers: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.016, 0.1, 4), 0.5, 0, k * 0.3), k * 0.035, -0.62, 0.06), bark, 0.06, 93), "wood"));
    return merge([upper, band, hand, ...fingers]);
  };
  // ---- legs (pivot at the hip): twig legs with root feet ----
  const leg = (s: number) => {
    const shin = surf(paint2(limb(0.085, 0.06, 0.44, 6), BARK_D, bark, -0.44, -0.05, 95 + s), "wood");
    const foot = surf(paint(T(blob(0.1, 0.06, 0.16, 96 + s, 0.15), 0, -0.47, 0.05), BARK_D, 0.08, 96), "wood");
    const roots: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.025, 0.12, 4), Math.PI / 2, 0, 0), k * 0.05, -0.5, 0.22), bark, 0.06, 97), "wood"));
    return merge([shin, foot, ...roots]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    at: { body: [0, 0.5, 0], head: [0, 0.6, 0.02], armL: [0.34, 0.5, 0], armR: [-0.34, 0.5, 0], legL: [0.14, 0.5, 0], legR: [-0.14, 0.5, 0] },
    handR: [0, -0.56, 0.04],
    handL: [0.06, -0.36, 0.05],
    height: 1.42,
  };
}

const cache = new Map<number, SoldierRig>();
export function thornkinRig(tier: number): SoldierRig {
  let r = cache.get(tier);
  if (!r) {
    r = build(tier);
    cache.set(tier, r);
  }
  return r;
}
