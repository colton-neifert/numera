/**
 * NUM-63 TITLE_PEAK (Kal t1284u-t1295u): the opening is the REAL 3D hero standing on a REAL mountain top in the
 * world at a warm painted sunset (it replaces the interim painting public/game/title/peak-opening.jpg, which stays
 * as the no-WebGL fallback).
 *
 * The place: the island's highest summit, the 205 m peak on the north mountain spine (islandShape PEAKS, the
 * ?isle=peak spot). It is ordinary island ground, so the player can walk and climb up to it in the game (NUM-82 made
 * steep hills climbable). The title scene samples the SAME islandMacro() ground the overworld uses around it, so the
 * hills, forests, the spine's other peaks and the sea far below are the real land, seen from the real top.
 *
 * The pose (the painting): his left foot up high on a rock, the right foot down, left hand resting on the raised
 * knee, sword out and down in his right hand, looking out over the land toward the setting sun.
 *
 * Pure data + math (no React, no WebGL): node tests load it directly.
 */
import * as THREE from "three";
import { ISLE_SPOTS, SEA_Y, islandMacro, vnoise } from "./island/islandShape";

/** The real summit (world x / z, metres). Same spot as the ?isle=peak debug spawn. */
export const TITLE_PEAK = { id: "peak", x: ISLE_SPOTS.peak!.x, z: ISLE_SPOTS.peak!.z } as const;

/** Ground height the overworld uses at (x, z) on the island (outside the heartland it is islandMacro). */
export function titleGround(x: number, z: number) {
  return islandMacro(x, z);
}

/**
 * Where everything points, as compass directions (radians, 0 = north / +Z, PI/2 = east / +X) and the sun's height.
 * The camera looks out west-south-west, down the spine toward its other peaks with the island's forests below; the
 * low sun sits a little right of the middle of the frame; the hero faces the sun side, turned three-quarters to
 * the camera like the painting.
 */
export const TITLE_VIEW = {
  /** Camera look direction (compass). */
  look: -1.74,
  /** Sun direction (compass) and elevation above the horizon. */
  sun: -2.47,
  sunElev: 0.035,
  /** Hero facing (compass). */
  hero: -3.95,
  /** Camera: metres back from the hero along -look, to the side (+ = right of the view), above his ground. */
  back: 4.6,
  side: -1.05,
  up: 1.05,
  /** Aim point: metres ahead of the hero along look, to the side, above his ground. */
  aimAhead: 6,
  aimSide: 3.4,
  aimUp: 0.55,
  fov: 38,
} as const;

/** Compass angle to a horizontal unit vector (x = east, z = north). */
export function compass(a: number) {
  return { x: Math.sin(a), z: Math.cos(a) };
}

/** three.js rotation.y that turns a model facing -Z (the hero) to face compass angle a. */
export function yawForCompass(a: number) {
  const f = compass(a);
  return Math.atan2(-f.x, -f.z);
}

/**
 * The summit pose, per joint of the hero rig (HeroProposalRig), as XYZ Euler angles in the joint's parent space.
 * Legs: +x swings the thigh forward; a negative shin x bends the knee. Torso: -x leans forward. Arms: +x swings
 * forward, +z on the right arm lifts it out to the side. Index 0 = his left, 1 = his right.
 */
export const SUMMIT_POSE = {
  raisedFoot: "left" as const,
  holding: "sword" as const,
  swordOut: true,
  torso: [-0.14, -0.12, 0.02],
  head: [0.08, -0.3, -0.03],
  arm: [
    [0.66, 0.1, 0.1], // left upper arm reaches down-forward to the raised knee
    [0.42, -0.12, 0.3], // right upper arm out from his side
  ],
  fore: [
    [0.28, 0, 0], // left forearm: the hand rests on the knee
    [0.62, 0, 0.1], // right forearm forward: sword held out and down
  ],
  hand: [
    [0.1, -0.9, 0],
    [-0.4, 1.9, 0.35],
  ],
  leg: [
    [1.34, 0.1, 0.07], // left thigh up near level: foot up high on the rock
    [-0.08, -0.05, -0.05], // right leg down, a touch back
  ],
  shin: [
    [-1.28, 0, 0],
    [-0.06, 0, 0],
  ],
  boot: [
    [-0.02, 0, 0],
    [0.12, 0, 0],
  ],
} as const;

export type PoseJoint = "torso" | "head" | "arm" | "fore" | "hand" | "leg" | "shin" | "boot";

/** Seeded random (same idea as painterly paintRng): the title land always looks the same. */
export function peakRng(seed = 63) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Rings / spokes of the polar ground mesh around the summit, and how far it reaches. */
export const TITLE_LAND = { rings: 60, spokes: 112, reach: 3200, curve: 2.35 } as const;

/** Ring radius (m) of ring i: very fine at the top (the rock under his feet), coarse far out. */
export function ringR(i: number) {
  const { rings, reach, curve } = TITLE_LAND;
  return i === 0 ? 0 : i * 1.1 + reach * Math.pow(i / rings, curve);
}

export const LAND_COL = {
  snow: [0.96, 0.84, 0.8],
  rockHi: [0.66, 0.47, 0.31], // warm lit stone
  rockLo: [0.37, 0.25, 0.19], // deeper warm umber shadow stone
  meadow: [0.54, 0.52, 0.2], // golden meadow
  forest: [0.22, 0.35, 0.12], // deeper lush green
  forestDeep: [0.14, 0.25, 0.09],
  sand: [0.86, 0.7, 0.5],
} as const;

function mix(a: readonly number[], b: readonly number[], t: number) {
  return [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The title land: a polar grid of the real ground around the summit, positions relative to the summit top
 * (x = east, y = up, z = north in world terms, so the summit is (0, 0, 0)), painted vertex colours, triangle index,
 * and spots for trees. ~6.7k samples of islandMacro: cheap enough to build once while the title fades in.
 */
/** Painted forest patches (0..1): woods and open meadows like the painting. */
export function forestPatch(x: number, z: number) {
  return vnoise(x * 0.0045 + 11, z * 0.0045 - 3) * 0.7 + vnoise(x * 0.017, z * 0.017) * 0.3;
}

export function buildTitleLand(ground: (x: number, z: number) => number = titleGround, treeCap = 2600) {
  const { rings, spokes } = TITLE_LAND;
  const cx = TITLE_PEAK.x;
  const cz = TITLE_PEAK.z;
  const top = ground(cx, cz);
  const n = 1 + rings * spokes;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const rnd = peakRng(63);
  pos[1] = 0;
  const putCol = (k: number, c: number[]) => {
    col[k * 3] = c[0]!;
    col[k * 3 + 1] = c[1]!;
    col[k * 3 + 2] = c[2]!;
  };
  putCol(0, LAND_COL.rockHi as unknown as number[]);
  const hs = new Float32Array(n);
  hs[0] = 0;
  for (let i = 1; i <= rings; i++) {
    const r = ringR(i);
    for (let j = 0; j < spokes; j++) {
      const a = (j / spokes) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const y = ground(cx + x, cz + z) - top;
      const k = 1 + (i - 1) * spokes + j;
      pos[k * 3] = x;
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = z;
      hs[k] = y + top;
    }
  }
  // Colours: slope from the inner neighbour ring, height bands, a little painted mottling.
  for (let i = 1; i <= rings; i++) {
    for (let j = 0; j < spokes; j++) {
      const k = 1 + (i - 1) * spokes + j;
      const kin = i === 1 ? 0 : k - spokes;
      const dr = ringR(i) - ringR(i - 1);
      const slope = Math.abs(hs[k]! - hs[kin]!) / Math.max(0.3, dr);
      const h = hs[k]!;
      // Smooth painted mottling (not per-vertex noise: the fine rings at the top would streak).
      const wx = cx + pos[k * 3]!, wz = cz + pos[k * 3 + 2]!;
      const m = vnoise(wx * 0.09, wz * 0.09) * 0.55 + vnoise(wx * 0.011 + 5, wz * 0.011) * 0.45;
      let c: number[];
      if (h < SEA_Y + 1.6) c = LAND_COL.sand as unknown as number[];
      else {
        const x = pos[k * 3]!, z = pos[k * 3 + 2]!;
        const patch = clamp01((forestPatch(cx + x, cz + z) - 0.38) / 0.2);
        const forestK = clamp01((120 - h) / 50) * clamp01(1 - (slope - 0.55) / 0.5) * (0.35 + 0.65 * patch);
        const rockK = clamp01((h - 95) / 60) + clamp01((slope - 0.6) / 0.6);
        c = mix(LAND_COL.meadow, m > 0.5 ? LAND_COL.forest : LAND_COL.forestDeep, forestK);
        c = mix(c, m > 0.4 ? LAND_COL.rockHi : LAND_COL.rockLo, clamp01(rockK));
        // Polish: steeper rock faces fall into warm shadow, so the summit and cliff ridges read as stone, not flat tan.
        if (rockK > 0.05) {
          const sh = clamp01((slope - 0.35) / 0.9) * clamp01(rockK);
          c = mix(c, LAND_COL.rockLo, sh * 0.55);
        }
        if (h > 212 && slope < 0.9) c = mix(c, LAND_COL.snow, clamp01((h - 212) / 8) * 0.55 * (m > 0.35 ? 1 : 0.4));
      }
      const v = 0.88 + m * 0.22 + (rnd() - 0.5) * 0.04 * Math.min(1, ringR(i) / 40);
      putCol(k, [c[0]! * v, c[1]! * v, c[2]! * v]);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < spokes; j++) idx.push(0, 1 + j, 1 + ((j + 1) % spokes));
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < spokes; j++) {
      const a = 1 + (i - 1) * spokes + j;
      const b = 1 + (i - 1) * spokes + ((j + 1) % spokes);
      const c2 = a + spokes;
      const d = b + spokes;
      idx.push(a, c2, b, b, c2, d);
    }
  }
  // Trees: forest ground well below the top (round broadleaf canopies like the painting, a few pines).
  const trees: { x: number; y: number; z: number; s: number; pine: boolean; shade: number }[] = [];
  for (let tries = 0; tries < treeCap * 10 && trees.length < treeCap; tries++) {
    const r = 120 + Math.pow(rnd(), 0.8) * 2300;
    const a = rnd() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    // Woods first (cheap noise), so most rejected spots never sample the ground.
    if (rnd() > 0.15 + 0.85 * clamp01((forestPatch(cx + x, cz + z) - 0.38) / 0.2)) continue;
    const h = ground(cx + x, cz + z);
    if (h < SEA_Y + 2.5 || h > 150) continue;
    const h2 = ground(cx + x + 6, cz + z);
    const h3 = ground(cx + x, cz + z + 6);
    const sl = Math.hypot(h2 - h, h3 - h) / 6;
    if (sl > 0.75) continue;
    trees.push({ x, y: h - top, z, s: 7 + rnd() * 7 + r * 0.002, pine: rnd() < 0.3, shade: rnd() });
  }
  return { pos, col, idx, trees, top, samples: n };
}

/** The camera, aim point and sun direction (relative to the summit top), from TITLE_VIEW. */
export function titleCamera(groundRel: (x: number, z: number) => number) {
  const V = TITLE_VIEW;
  const f = compass(V.look);
  const r = { x: -f.z, z: f.x }; // right of the view on screen (three.js: look x up)
  const camX = -f.x * V.back + r.x * V.side;
  const camZ = -f.z * V.back + r.z * V.side;
  const camY = Math.max(groundRel(camX, camZ) + 0.6, V.up);
  const aim = { x: f.x * V.aimAhead + r.x * V.aimSide, y: V.aimUp, z: f.z * V.aimAhead + r.z * V.aimSide };
  const s = compass(V.sun);
  const ce = Math.cos(V.sunElev);
  const sun = { x: s.x * ce, y: Math.sin(V.sunElev), z: s.z * ce };
  return { cam: { x: camX, y: camY, z: camZ }, aim, sun };
}

type JRef = { current: { quaternion: { setFromEuler: (e: never) => unknown } } | null };
/** The rig joints applySummitPose drives (HeroProposalRig's J). */
export type SummitJoints = { torso: JRef; head: JRef; arm: JRef[]; fore: JRef[]; hand: JRef[]; leg: JRef[]; shin: JRef[]; boot: JRef[] };
let breathT = 0;
const _e = new THREE.Euler();
/**
 * Hold the summit pose on the rig's own joints (after the live copy, before the shoulder caps follow the arms).
 * A slow breath moves the chest and the sword arm a hair so he is alive, not a statue.
 */
export function applySummitPose(J: SummitJoints, dt: number) {
  breathT += Math.min(0.1, Math.max(0, dt));
  const b = Math.sin(breathT * 1.6);
  const set = (ref: JRef | undefined, e: readonly number[], dx = 0) => {
    const o = ref?.current;
    if (o) o.quaternion.setFromEuler(_e.set(e[0]! + dx, e[1]!, e[2]!) as never);
  };
  const P = SUMMIT_POSE;
  set(J.torso, P.torso, b * 0.012);
  set(J.head, P.head, -b * 0.01);
  for (let i = 0; i < 2; i++) {
    set(J.arm[i], P.arm[i]!, i === 1 ? b * 0.015 : 0);
    set(J.fore[i], P.fore[i]!);
    set(J.hand[i], P.hand[i]!);
    set(J.leg[i], P.leg[i]!);
    set(J.shin[i], P.shin[i]!);
    set(J.boot[i], P.boot[i]!);
  }
}
