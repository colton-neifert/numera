import * as THREE from "three";
import { vnoise } from "./grid";
import { fieldHeight, pondU } from "../field";
import { waterU, creekU } from "./waterRuns";
import { riverU } from "../lands";
import { groundPatch, type Patch } from "../groundPatch";
import { BRIGHT_GREENS } from "../grassFoliage105";

/** Key-art meadow palette. Ground and grass blades share it so blades melt into the turf. */
export const GROUND = {
  dark: new THREE.Color(BRIGHT_GREENS.dark), // NUM-105 brighter (was #3b6428)
  base: new THREE.Color(BRIGHT_GREENS.base), // NUM-105 brighter (was #5f8a34)
  light: new THREE.Color(BRIGHT_GREENS.light), // NUM-105 brighter (was #9aaf42)
  // Run 392 GRASS_MIX: a stronger spread of greens and yellow-greens, still not neon lime.
  sun: new THREE.Color(BRIGHT_GREENS.sun), // NUM-105 brighter (was #b3b84a)
  tip: new THREE.Color(BRIGHT_GREENS.tip), // NUM-105 brighter (was #c4c85a)
  // Path-fringe / dry-edge straw: a warmer patch, not washed lemon.
  dry: new THREE.Color("#c9ae62"),
  dirt: new THREE.Color("#b08a55"),
  dirtDark: new THREE.Color("#8a6a40"),
  sand: new THREE.Color("#cbb07a"),
  mud: new THREE.Color("#6a5a38"),
  rock: new THREE.Color("#7d8466"),
};

/** 0 … 1 broad light/dark mottling of the turf. */
export function groundShade(x: number, z: number) {
  const n1 = vnoise(x * 0.03 + 11, z * 0.03 - 7);
  const n2 = vnoise(x * 0.11 - 3, z * 0.11 + 19);
  const n3 = vnoise(x * 0.37, z * 0.37);
  return n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
}

// Run 392 GRASS_MIX (Payton: stronger mix of greens, yellow-greens, and a few warmer patches
// across the fields; lusher in low/damp spots; soft place blends, not a rainbow or per-blade random).
const WARM = new THREE.Color("#9bb034");
const COOL = new THREE.Color("#1c6a38");
const LUSH = new THREE.Color("#16562c");
const PALE_YEL = new THREE.Color("#c8c84e");
const TAN = new THREE.Color("#c9a45c");
const MID_GREEN = new THREE.Color("#3f8a32");
const _patch: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };

function sat(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/**
 * Wide-shot variety, baked into vertex colours (ground) and blade roots (grass), so it costs nothing per pixel:
 * warm (sun-dried olive) and cool (blue-green) patches ~45 m across, and darker clumps ~20 m across.
 */
/** 0 = cool blue-green patch … 0.5 neutral … 1 = warm sun-dried patch. */
export function turfWarm(x: number, z: number) {
  return vnoise(x * 0.022 + 41, z * 0.022 - 13) * 0.75 + vnoise(x * 0.006 - 5, z * 0.006 + 3) * 0.25;
}

/** 0..1 how damp this turf is (pond, creek, river, and stream banks). */
export function turfDamp(x: number, z: number) {
  const u = Math.max(pondU(x, z), waterU(x, z, 7.5), creekU(x, z), riverU(x, z));
  return Math.min(1, u * 1.15);
}

/** 0..1 how dry/high/sunny/rocky-edged this turf is (damp wins). */
export function turfDry(x: number, z: number, y?: number) {
  const yy = y ?? fieldHeight(x, z);
  const high = sat(6.2, 13.5, yy);
  const warm = sat(0.55, 0.88, turfWarm(x, z));
  groundPatch(x, z, 0.1, _patch);
  const rockEdge = sat(0.06, 0.4, _patch.rock);
  const dry = Math.min(1, high * 0.58 + warm * 0.32 + rockEdge * 0.42);
  return Math.max(0, dry - turfDamp(x, z) * 0.85);
}

export function turfTint(x: number, z: number, out: THREE.Color, y?: number) {
  const w = turfWarm(x, z);
  if (w > 0.5) out.lerp(WARM, Math.min(1, (w - 0.5) * 3) * 0.66);
  else out.lerp(COOL, Math.min(1, (0.5 - w) * 3) * 0.68);
  // Mid-scale blotches (~20 m) so a single field shows yellow-green next to deeper green.
  const mid = vnoise(x * 0.05 + 17, z * 0.05 - 23);
  if (mid > 0.55) out.lerp(PALE_YEL, Math.min(1, (mid - 0.55) * 2.5) * 0.4);
  else if (mid < 0.4) out.lerp(MID_GREEN, Math.min(1, (0.4 - mid) * 2.6) * 0.4);
  const damp = turfDamp(x, z);
  if (damp > 0.02) out.lerp(LUSH, Math.min(1, damp) * 0.62);
  const dry = turfDry(x, z, y);
  if (dry > 0.02) {
    out.lerp(PALE_YEL, Math.min(1, dry * 1.1) * 0.52);
    // Only the driest pockets pick up a warmer gold-tan, so they stay a few patches, not the whole hill.
    if (dry > 0.52) out.lerp(TAN, Math.min(1, (dry - 0.52) / 0.48) * 0.5);
  }
  const c = vnoise(x * 0.05 - 29, z * 0.05 + 7);
  if (c > 0.58) out.multiplyScalar(1 - Math.min(1, (c - 0.58) * 3.5) * 0.16);
  return out;
}

export function turfColor(v: number, out: THREE.Color) {
  out.copy(GROUND.dark).lerp(GROUND.base, Math.min(1, v * 1.7));
  if (v > 0.5) out.lerp(GROUND.light, Math.min(1, (v - 0.5) * 2.2));
  return out;
}

/**
 * Look pass 2: 0 by day … 1 at full night. Ground and grass shaders desaturate toward a cool moonlit grey-blue by
 * this amount (night vision loses colour), so a moonlit field reads blue-grey instead of neon green.
 */
export const NIGHT_DESAT = { value: 0 };
export const NIGHT_DESAT_GLSL = /* glsl */ `
  {
    float lumN = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lumN) * vec3(0.6, 0.7, 0.9), uNightDesat * 0.55);
  }
`;
