/**
 * Run 475 HOLLOW KNIGHTS: an original empty suit of living armour (style reference: Payton's enemy concept sheet;
 * geometry is our own). Nobody inside: a great helm with a glowing visor slit and a plume, a breastplate open at the
 * neck, big floating pauldrons, a tattered tabard with a cross, and limbs made of separate plates (cuisse, knee, greave,
 * boot / rerebrace, elbow, vambrace, gauntlet) with small dark gaps between them, so it reads as armour held together
 * by magic. Same six-part rig as the other soldiers; on defeat Soldiers.tsx flies the six parts apart before the dust.
 * Faces +Z, feet at y = 0, about 1.95 m tall. One geometry set per tier.
 * tier colours: armor = plate, trim = dark edges / tabard, cloth = the ghost glow (eyes, plume, tabard cross).
 */
import * as THREE from "three";
import { blob, lathe, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";
import { bandPaint, darker, lighter } from "./soldierPaint";
import type { SoldierRig } from "./rustbackModel";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const VOID = "#07060a", BONE = "#e8e2d2";
const GLOW: readonly [number, number, number] = [1, 0, 2.4];
/** Run 475b: stylized painted steel (the shared "metal" preset is mirror-shiny: roughness 0.32, metalness 0.88). */
const SOFT = "#4fd8ff";
const SOFTG: readonly [number, number, number] = [1, 0, 1.0];
const STEEL: readonly [number, number, number] = [0.66, 0.25, 0];

function build(tier: number): SoldierRig {
  const t = kindOf("hollowknight").tiers[tier] ?? kindOf("hollowknight").tiers[0]!;
  const { armor: plate, trim, cloth: ghost } = t;
  const plateD = darker(plate, 0.16);
  const plateL = lighter(plate, 0.14);
  const rivet = tier === 1 ? "#fff0b0" : "#d8d0c0";
  const cyl = (r0: number, r1: number, h: number, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg, 1);

  // ---- body (pivot at the hips): breastplate open at the neck, dark void inside, tassets, tabard with a cross ----
  const shell = surf(paint2(lathe([[0.16, -0.08], [0.26, -0.06], [0.3, 0.1], [0.34, 0.34], [0.38, 0.56], [0.31, 0.72], [0.17, 0.8]], 12), plateD, plateL, 0.0, 0.7, 2), STEEL);
  shell.scale(1, 1, 0.78);
  const voidCore = surf(paint(T(cyl(0.2, 0.22, 0.7, 10), 0, 0.4, 0), VOID, 0, 3), "wet");
  const ridge = surf(paint(T(new THREE.BoxGeometry(0.05, 0.5, 0.05), 0, 0.44, 0.285), plateL, 0.06, 4), STEEL);
  const collar = surf(paint(T(R(new THREE.TorusGeometry(0.17, 0.035, 5, 14), Math.PI / 2, 0, 0), 0, 0.8, 0), plateL, 0.06, 5), STEEL);
  const belt = surf(paint(lathe([[0.3, 0], [0.32, 0.1], [0.29, 0.11]], 12), trim, 0.06, 6), STEEL);
  belt.scale(1, 1, 0.78);
  const buckle = surf(paint(T(blob(0.06, 0.06, 0.03, 7, 0, 6, 5), 0, 0.05, 0.25), rivet, 0.04, 7), STEEL);
  const tassets: G[] = [-2, -1, 0, 1, 2].map((k) => surf(paint(T(R(new THREE.BoxGeometry(0.14, 0.34, 0.03), 0.18 + Math.abs(k) * 0.04, 0, k * 0.22), k * 0.115, -0.1, 0.27 - Math.abs(k) * 0.03), k % 2 ? plate : plateD, 0.08, 8 + k), STEEL));
  const tabard = surf(paint(T(R(petal(0.12, 0.62, 0.12, 4), Math.PI, 0, 0), 0, 0.58, 0.3), darker(trim, 0.02), 0.1, 16), "cloth");
  const tabardTorn: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.035, 0.14, 4), Math.PI, 0, 0), k * 0.06, -0.06 - Math.abs(k) * 0.03, 0.3), darker(trim, 0.02), 0.1, 17 + k), "cloth"));
  const crossV = surf(paint(T(new THREE.BoxGeometry(0.04, 0.2, 0.012), 0, 0.42, 0.32), BONE, 0.03, 20), "bone");
  const crossH = surf(paint(T(new THREE.BoxGeometry(0.13, 0.04, 0.012), 0, 0.46, 0.32), BONE, 0.03, 21), "bone");
  const pauldrons: G[] = [-1, 1].flatMap((s) => {
    const dome = surf(paint2(T(R(blob(0.2, 0.12, 0.2, 22 + s, 0.04), 0, 0, s * -0.35), s * 0.46, 0.76, 0), plateD, plateL, 0.66, 0.86, 22), STEEL);
    const lip = surf(paint(T(R(new THREE.TorusGeometry(0.17, 0.02, 4, 12), Math.PI / 2, 0, s * -0.35), s * 0.46, 0.7, 0), trim, 0.05, 24), STEEL);
    const spike = surf(paint(T(R(new THREE.ConeGeometry(0.035, 0.18, 5), 0, 0, s * -0.55), s * 0.52, 0.9, 0), plateL, 0.05, 25), STEEL);
    return [dome, lip, spike];
  });
  const body = merge([shell, voidCore, ridge, collar, belt, buckle, ...tassets, tabard, ...tabardTorn, crossV, crossH, ...pauldrons]);

  // ---- head (pivot at the neck): great helm with a visor slit, glowing eyes, a crest fin and a streaming plume ----
  const helm = surf(bandPaint(lathe([[0.0, -0.06], [0.17, -0.06], [0.2, 0.08], [0.205, 0.26], [0.17, 0.38], [0.0, 0.43]], 12), plate, plateD, 1, 0.16, 0.18, 30), STEEL);
  helm.scale(1, 1, 1.08);
  helm.translate(0, 0.0, 0.0);
  const neckVoid = surf(paint(T(cyl(0.14, 0.14, 0.04, 8), 0, -0.04, 0), VOID, 0, 31), "wet");
  const slit = surf(paint(T(new THREE.BoxGeometry(0.3, 0.085, 0.05), 0, 0.22, 0.2), VOID, 0, 32), "wet");
  const slitGlow = surf(paint(T(new THREE.BoxGeometry(0.25, 0.026, 0.02), 0, 0.22, 0.222), SOFT, 0.0, 33), SOFTG);
  const slitFrame = surf(paint(T(new THREE.BoxGeometry(0.33, 0.02, 0.03), 0, 0.272, 0.215), plateL, 0.04, 35), STEEL);
  const slitFrameB = surf(paint(T(new THREE.BoxGeometry(0.33, 0.02, 0.03), 0, 0.168, 0.215), plateD, 0.04, 36), STEEL);
  const ridgeBand = surf(paint(T(new THREE.BoxGeometry(0.03, 0.4, 0.04), 0, 0.22, 0.215), plateL, 0.05, 37), STEEL);
  const fin = surf(paint(T(R(petal(0.05, 0.26, 0.5, 4), -0.1, 0, 0), 0, 0.36, -0.02), plateL, 0.05, 38), STEEL);
  const plume = [0, 1, 2].map((k) => surf(paint(T(R(petal(0.07 - k * 0.012, 0.5 - k * 0.07, 0.14, 5), -1.9 - k * 0.12, 0, 0), 0, 0.4, -0.1 - k * 0.04), ghost, 0.08, 39 + k), "cloth"));
  const rivets: G[] = [-1, 1].flatMap((s) => [0.06, 0.18, 0.3].map((y, k) => surf(paint(T(blob(0.012, 0.012, 0.01, 42 + k, 0, 4, 3), s * 0.185, y, 0.06), rivet, 0.03, 42), STEEL)));
  const head = merge([helm, neckVoid, slit, slitGlow, slitFrame, slitFrameB, fin, ...plume, ...rivets]);

  // ---- arms (pivot at the shoulder): separate plates with dark gaps, a floating gauntlet ----
  const arm = (s: number) => {
    const core = surf(paint(T(cyl(0.05, 0.05, 0.7, 7), 0, -0.34, 0), VOID, 0, 50), "wet");
    const upper = surf(paint2(T(cyl(0.115, 0.1, 0.27, 10), 0, -0.2, 0), plate, plateD, -0.35, -0.05, 51 + s, 1), STEEL);
    const upperRim = surf(paint(T(new THREE.TorusGeometry(0.108, 0.018, 4, 10).rotateX(Math.PI / 2), 0, -0.06, 0), trim, 0.05, 52), STEEL);
    const elbow = surf(paint(T(blob(0.1, 0.09, 0.1, 53, 0.04), 0, -0.4, -0.01), plateL, 0.06, 53), STEEL);
    const elbowSpike = surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.12, 5), -Math.PI / 2, 0, 0), 0, -0.4, -0.12), plateL, 0.05, 54), STEEL);
    const fore = surf(paint2(T(cyl(0.1, 0.085, 0.24, 10), 0, -0.55, 0), plate, plateD, -0.68, -0.43, 55 + s, 1), STEEL);
    const foreRim = surf(paint(T(new THREE.TorusGeometry(0.1, 0.016, 4, 10).rotateX(Math.PI / 2), 0, -0.43, 0), trim, 0.05, 56), STEEL);
    const fist = surf(paint(T(blob(0.09, 0.08, 0.1, 57 + s, 0.05), 0, -0.7, 0.02), plateD, 0.06, 57), STEEL);
    const knuckles: G[] = [-1.5, -0.5, 0.5, 1.5].map((k) => surf(paint(T(new THREE.BoxGeometry(0.035, 0.03, 0.07), k * 0.04, -0.66, 0.1), plateL, 0.05, 58), STEEL));
    return merge([core, upper, upperRim, elbow, elbowSpike, fore, foreRim, fist, ...knuckles]);
  };
  // ---- legs (pivot at the hip): cuisse, knee, greave and boot as separate plates ----
  const leg = (s: number) => {
    const core = surf(paint(T(cyl(0.055, 0.055, 0.6, 7), 0, -0.3, 0), VOID, 0, 60), "wet");
    const cuisse = surf(paint2(T(cyl(0.14, 0.11, 0.3, 10), 0, -0.17, 0), plate, plateD, -0.32, -0.02, 61 + s, 1), STEEL);
    const cRim = surf(paint(T(new THREE.TorusGeometry(0.135, 0.018, 4, 10).rotateX(Math.PI / 2), 0, -0.02, 0), trim, 0.05, 62), STEEL);
    const knee = surf(paint(T(blob(0.12, 0.1, 0.12, 63, 0.04), 0, -0.36, 0.03), plateL, 0.06, 63), STEEL);
    const kneeSpike = surf(paint(T(R(new THREE.ConeGeometry(0.035, 0.13, 5), Math.PI / 2, 0, 0), 0, -0.36, 0.16), plateL, 0.05, 64), STEEL);
    const greave = surf(paint2(T(cyl(0.105, 0.085, 0.22, 10), 0, -0.5, 0), plate, plateD, -0.62, -0.4, 65 + s, 1), STEEL);
    const boot = surf(paint(T(blob(0.1, 0.06, 0.18, 66 + s, 0.04), 0, -0.61, 0.08), plateD, 0.06, 66), STEEL);
    const toe = surf(paint(T(R(new THREE.ConeGeometry(0.06, 0.16, 5), Math.PI / 2, 0, 0), 0, -0.62, 0.27), plateL, 0.05, 67), STEEL);
    return merge([core, cuisse, cRim, knee, kneeSpike, greave, boot, toe]);
  };
  return {
    body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    at: { body: [0, 0.66, 0], head: [0, 0.92, 0.02], armL: [0.46, 0.66, 0], armR: [-0.46, 0.66, 0], legL: [0.17, 0.66, 0], legR: [-0.17, 0.66, 0] },
    handR: [0, -0.74, 0.05],
    handL: [0.1, -0.5, 0.08],
    height: 1.95,
  };
}

const cache = new Map<number, SoldierRig>();
export function hollowknightRig(tier: number): SoldierRig {
  let r = cache.get(tier);
  if (!r) {
    r = build(tier);
    cache.set(tier, r);
  }
  return r;
}
