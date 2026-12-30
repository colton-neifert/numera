import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { KEEP_Z, PATH_RUNS, TERRAIN_REV, TREES, VZ, housePads, pondU, pathU, inMainPondBasin, fieldHeight } from "../field";
import { hushBank } from "../hidden";
import { riverU } from "../lands";
import { live } from "../live";
import { waterU, creekU } from "./waterRuns";
import { CELL, gridH, keepRoadU, landMul } from "./grid";
import { oakStairSink } from "../oakHill";
import { GROUND, NIGHT_DESAT, NIGHT_DESAT_GLSL, groundShade, turfColor, turfTint } from "./palette";
import { applyDarkPatch } from "../grassFoliage105";
import { treeSolids } from "../field";
import { atmo } from "./atmo";
import { EDGE_SD_GLSL, edgeSdRect, edgeSdTexture } from "../worldEdgeArt";
import { ISLAND_ON, VOLCANO, duneSand, islandPaint, vnoise } from "../island/islandShape";
import { regionGround } from "../island/regionGround";
import { groundPatch, type Patch } from "../groundPatch";
import { keepBrookU } from "../keepBrook";
import { bank105, gentle105, keepBare105, rockKeep105 } from "../grassFill105";

/** How far non-rocky dirt patches are pulled back to green turf (NUM-105 follow-up). */
const DIRT_GREEN_K = 0.82;
/** How far gentle "rock"-tagged ground is pulled back to fresh green turf. */
const ROCK_GREEN_K = 0.9;
/** Share of the old rock tag that stays on this terrain vertex (1 = unchanged), set by patchTint. */
let _rockKeep = 1;
const _turf = new THREE.Color();
import { isleSledCover } from "../sledShape";
import { isleDeepCover } from "../deepShape";
import { dashGapCover } from "../dashRules";
import { bigLakeBank } from "../bigLakeData";

/**
 * Chunked terrain that actually follows `heightAt`.
 *
 * Near ring: 48 m chunks at 1.5 m cells. Far ring: 192 m chunks at 6 m cells, sunk under the near ring
 * by the vertex shader so the two never fight. Chunks build a few milliseconds per frame, nearest first,
 * and stay cached at module level so stepping out of a house is instant.
 */

const N = 32;
type Lod = { id: string; size: number; step: number; ring: number; drop: number };
const NEAR: Lod = { id: "n", size: N * CELL, step: 1, ring: 2, drop: 2.5 };
const FAR: Lod = { id: "f", size: N * CELL * 4, step: 4, ring: 3, drop: 14 };
const VAST: Lod = { id: "v", size: N * CELL * 16, step: 16, ring: 1, drop: 60 };
const LODS = [NEAR, FAR, VAST];

const _c = new THREE.Color();

// Run 51: grass by zone. Shade-dark turf under tree canopies, dry straw along the edges of paths, rich deep green
// near water. Trees are bucketed once into 8 m cells so the per-vertex lookup stays a few distance checks.
const ZONE_RICH = new THREE.Color("#2f7424");
const ZONE_SHADE = new THREE.Color("#2c5a1c");
const BANK_DAMP = new THREE.Color("#4b4430");
function smoothU(v: number, a: number, b: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
const TREE_CELL = 8;
let treeGrid: Map<string, { x: number; z: number; r: number }[]> | null = null;
function treeShade(x: number, z: number) {
  if (!treeGrid) {
    treeGrid = new Map();
    for (const t of TREES) {
      const k = `${Math.floor(t.x / TREE_CELL)},${Math.floor(t.z / TREE_CELL)}`;
      const list = treeGrid.get(k) ?? [];
      list.push({ x: t.x, z: t.z, r: Math.max(2.4, t.r * 1.6 + 1.2) });
      treeGrid.set(k, list);
    }
  }
  const cx = Math.floor(x / TREE_CELL);
  const cz = Math.floor(z / TREE_CELL);
  let best = 0;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const list = treeGrid.get(`${cx + i},${cz + j}`);
      if (!list) continue;
      for (const t of list) {
        const u = 1 - Math.hypot(x - t.x, z - t.z) / t.r;
        if (u > best) best = u;
      }
    }
  return best;
}
function pathFringe(x: number, z: number) {
  let best = 0;
  for (const run of PATH_RUNS) {
    const pts = run.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const vx = b[0] - a[0];
      const vz = b[1] - a[1];
      const l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
      const d = Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t)) - run.half;
      if (d < 0 || d > 3.2) continue;
      const u = 1 - d / 3.2;
      if (u > best) best = u;
    }
  }
  return best;
}
const _mul: [number, number, number] = [1, 1, 1];
let _lakeMud: THREE.Color | null = null;
let _lakeWet: THREE.Color | null = null;
let _lakeStain: THREE.Color | null = null;

/**
 * Run 331 GROUND_VARIETY: brown earth, grey-brown stony ground and forest-floor leaf litter laid over the turf where
 * groundPatch says so. The amounts are left in _patch for the chunk builder (the shader paints pebbles and flecks).
 */
const PATCH_COL = {
  dirt: new THREE.Color("#7a5a3a"),
  dirtDark: new THREE.Color("#563f2a"),
  rock: new THREE.Color("#8a8173"),
  rockDark: new THREE.Color("#6c645a"),
  litter: new THREE.Color("#7b5632"),
  litterDark: new THREE.Color("#55391f"),
  moss: new THREE.Color("#3d5a2b"),
};
const _patch: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };
const BANK_MUD = new THREE.Color("#7d5c3b");
const BANK_MUD_DARK = new THREE.Color("#5e432a");
const BANK_MUD_WET = new THREE.Color("#3f2e1f");
const _pc = new THREE.Color();
const _pitRock = new THREE.Color("#3a3832");
const _pitWet = new THREE.Color("#1c2830");
/** Share of the old "rock" tag kept at this point (0 = gentle grassy hill, 1 = real rock / banks / snow...). */
function _gentleRockKeep(x: number, z: number, slope: number) {
  if (gentle105(slope) <= 0) return 1;
  _keepBare = keepBare105(x, z, fieldHeight(x, z));
  return rockKeep105(slope, _keepBare);
}
let _keepBare = 0;

function patchTint(x: number, z: number, slope: number, out: THREE.Color) {
  groundPatch(x, z, slope, _patch);
  _rockKeep = 1;
  if (_patch.rock > 0.02 || _patch.dirt > 0.02) {
    const bank = bank105(keepBrookU(x, z), bigLakeBank(x, z).u, pondU(x, z), riverU(x, z), waterU(x, z, 4.2), creekU(x, z));
    _keepBare = 0;
    if (bank <= 0.01) {
      _rockKeep = _gentleRockKeep(x, z, slope);
      _rockKeep = 1 - (1 - _rockKeep) * (1 - _keepBare);
    }
  }
  const n = vnoise(x * 0.23 + 4.4, z * 0.23 - 9.1);
  if (_patch.litter > 0.02) {
    _pc.copy(PATCH_COL.litterDark).lerp(PATCH_COL.litter, n);
    out.lerp(_pc, Math.min(1, _patch.litter) * 0.8);
    if (_patch.moss > 0.02) out.lerp(PATCH_COL.moss, Math.min(1, _patch.moss) * 0.55 * (1 - _patch.litter * 0.35));
  }
  if (_patch.dirt > 0.02) {
    _pc.copy(PATCH_COL.dirtDark).lerp(PATCH_COL.dirt, 0.25 + n * 0.75);
    out.lerp(_pc, Math.min(1, _patch.dirt) * 0.95);
    // NUM-105 follow-up (Kal t1785u "brighter to"): non-rocky earth patches now grow grass, so their ground turns
    // back to the green turf (leaving a faint warm trace). Rocky ground and brook / lake banks stay as authored.
    const bank = bank105(keepBrookU(x, z), bigLakeBank(x, z).u, pondU(x, z), riverU(x, z), waterU(x, z, 4.2), creekU(x, z));
    if (bank <= 0.01) {
      const green = DIRT_GREEN_K * (1 - Math.min(1, _patch.rock) * _gentleRockKeep(x, z, slope)) * (1 - _keepBare);
      turfTint(x, z, turfColor(groundShade(x, z), _turf));
      out.lerp(_turf, Math.min(1, _patch.dirt) * 0.95 * green);
    }
  }
  if (_patch.rock > 0.02) {
    _pc.copy(PATCH_COL.rockDark).lerp(PATCH_COL.rock, 0.2 + n * 0.8);
    out.lerp(_pc, Math.min(1, _patch.rock) * 0.95);
    // NUM-105 follow-up (gentle brown hills): gentle slopes (slope < 0.8) that the old noise layer tagged "rock"
    // now grow lush grass, so their ground turns back to fresh green turf. Steep slopes / cliffs, snow, desert,
    // mountains, high rock, beaches and water banks keep their rock colour.
    const bank = bank105(keepBrookU(x, z), bigLakeBank(x, z).u, pondU(x, z), riverU(x, z), waterU(x, z, 4.2), creekU(x, z));
    if (bank <= 0.01) {
      const g = 1 - _gentleRockKeep(x, z, slope);
      if (g > 0.01) {
        turfTint(x, z, turfColor(groundShade(x, z), _turf));
        out.lerp(_turf, Math.min(1, _patch.rock) * 0.95 * ROCK_GREEN_K * g * (1 - _keepBare));
      }
    }
  }
}

function groundColor(x: number, z: number, y: number, slope: number, out: THREE.Color) {
  turfTint(x, z, turfColor(groundShade(x, z), out), y);
  // NUM-105: richer, slightly darker green patches round trees and meadow/woodland spots, matching the blade roots.
  applyDarkPatch(x, z, out, treeSolids);
  // Run 391e: the Dash ravine is wet stone, not a green turf patch in the hole.
  const pit = dashGapCover(x, z);
  if (pit > 0.02) {
    out.lerp(_pitRock, Math.min(1, pit) * 0.96);
    if (pit > 0.5) out.lerp(_pitWet, ((pit - 0.5) / 0.5) * 0.75);
  }
  // Hill tops catch the low sun.
  const top = Math.max(0, Math.min(1, (y - 6) / 18));
  out.lerp(GROUND.sun, top * 0.32); // Run 177 MEADOW_GREEN: less washed hilltop
  if (slope > 0.75) out.lerp(GROUND.rock, Math.min(1, (slope - 0.75) / 0.7) * 0.8);
  const pu = pondU(x, z);
  const wu = waterU(x, z, 0.9);
  const cu = creekU(x, z);
  const onPad = housePads().some((p) => Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz);
  if (!onPad && inMainPondBasin(x, z)) {
    // Run 226: the woods lake bed is wet dark mud, not a grassy clearing, with a stain ring at the old water line.
    const lakeMud = _lakeMud ?? (_lakeMud = new THREE.Color("#3a3222"));
    const lakeWet = _lakeWet ?? (_lakeWet = new THREE.Color("#2a241c"));
    const lakeStain = _lakeStain ?? (_lakeStain = new THREE.Color("#4a3c2c"));
    const u = Math.max(0, Math.min(1, pu));
    if (u > 0.04 && u < 0.28) out.lerp(lakeStain, (1 - Math.abs(u - 0.14) / 0.14) * 0.85);
    if (u > 0.16) out.lerp(lakeMud, Math.min(1, (u - 0.16) / 0.3) * 0.95);
    if (u > 0.45) out.lerp(lakeWet, Math.min(1, (u - 0.45) / 0.35) * 0.7);
  } else if (!onPad && pu > 0.86) {
    const shore = Math.min(1, (pu - 0.86) / 0.08);
    out.lerp(GROUND.sand, shore * 0.35);
    if (pu > 0.94) out.lerp(GROUND.mud, Math.min(1, (pu - 0.94) / 0.06) * 0.65);
  }
  const ru = riverU(x, z);
  // Run 290: river and creek banks fade through damp dark soil into the water instead of a pale sand band with a
  // hard brown edge (Payton's night shot by the east river). Wide smoothstep, no sand.
  if (!onPad) {
    const bank = Math.max(smoothU(ru, 0.75, 1.0), smoothU(waterU(x, z, 4.2), 0.35, 0.92), smoothU(cu, 0.65, 1.0));
    if (bank > 0) out.lerp(BANK_DAMP, bank * 0.62);
  }
  const hb = hushBank(x, z);
  if (hb > 0.15) out.lerp(GROUND.sand, Math.min(1, (hb - 0.15) * 1.4) * 0.7);
  if (!onPad) {
    const wet = Math.max(pu, ru, wu, cu);
    if (!inMainPondBasin(x, z) && wet > 0.5 && wet <= 0.88) out.lerp(ZONE_RICH, Math.min(1, (wet - 0.5) / 0.25) * 0.5);
    const sh = treeShade(x, z);
    if (sh > 0) out.lerp(ZONE_SHADE, Math.min(1, sh * 1.6) * 0.55);
    const fr = pathFringe(x, z);
    if (fr > 0) out.lerp(GROUND.dry, fr * fr * 0.45);
  }
  if (onPad) {
    _patch.rock = _patch.dirt = _patch.litter = _patch.moss = 0;
    _rockKeep = 1;
    _patch.grass = 1;
  } else {
    patchTint(x, z, slope, out);
  }
  const pth = Math.max(pathU(x, z), keepRoadU(x, z));
  if (pth > 0.08) out.lerp(GROUND.dirt, Math.min(1, (pth - 0.08) / 0.45) * 0.94);
  landMul(x, z, _mul);
  out.r = Math.min(1, out.r * _mul[0]);
  out.g = Math.min(1, out.g * _mul[1]);
  out.b = Math.min(1, out.b * _mul[2]);
  // Re-tint after land mul so the woods green multiplier cannot turn the empty bed back into grass.
  if (!onPad && inMainPondBasin(x, z)) {
    const lakeMud = _lakeMud ?? (_lakeMud = new THREE.Color("#3a3222"));
    const lakeWet = _lakeWet ?? (_lakeWet = new THREE.Color("#2a241c"));
    const lakeStain = _lakeStain ?? (_lakeStain = new THREE.Color("#4a3c2c"));
    const u = Math.max(0, Math.min(1, pu));
    if (u > 0.02 && u < 0.34) out.lerp(lakeStain, (1 - Math.abs(u - 0.16) / 0.16) * 0.92);
    if (u > 0.10) out.lerp(lakeMud, Math.min(1, (u - 0.10) / 0.28));
    if (u > 0.36) out.lerp(lakeWet, Math.min(1, (u - 0.36) / 0.32));
  }
  if (ISLAND_ON) islandColor(x, z, y, slope, out);
  // Run 531 LAKE_DITCH: big-lake banks read as muddy brown slopes (darker and wetter at the water line), painted last
  // so no land or island tint turns them back into grass.
  if (!onPad) {
    const lb = bigLakeBank(x, z);
    if (lb.u > 0.01) {
      const n = vnoise(x * 0.31 - 2.7, z * 0.31 + 6.3);
      _pc.copy(BANK_MUD_DARK).lerp(BANK_MUD, 0.3 + n * 0.7);
      out.lerp(_pc, Math.min(1, lb.u) * 0.93);
      if (lb.wet > 0.01) out.lerp(BANK_MUD_WET, lb.wet * 0.7);
    }
  }
  return out;
}

// Island Plan Phase 1 (flag): beach sand, dry badlands, rock faces, snow tops, pine floor, gold tall grass.
const ISLE_COL = {
  sand: new THREE.Color("#e8d4a2"),
  dune: new THREE.Color("#c9a85a"),
  wet: new THREE.Color("#b49c70"),
  dry: new THREE.Color("#b8955c"),
  rock: new THREE.Color("#a0968a"), // pass 6: lighter (shadowed canyon / Windcliff faces went near-black)
  rockDark: new THREE.Color("#847a70"),
  bandWarm: new THREE.Color("#7d7264"), // NUM-228: gray-brown beds, not tan
  bandCool: new THREE.Color("#7a6c5e"),
  snow: new THREE.Color("#eef1f4"),
  moss: new THREE.Color("#3a5a32"),
  pine: new THREE.Color("#2e4a24"),
  tall: new THREE.Color("#a0a848"),
  clay: new THREE.Color("#a65e3c"),
  caliche: new THREE.Color("#d8c49a"),
  sage: new THREE.Color("#7c7e50"),
  wash: new THREE.Color("#8a6a48"),
};
const _dc = new THREE.Color();
/** Pass 4: badlands earth is a painted mix (red clay drifts, pale caliche crusts, sage scrub, dark washes), not one flat ochre. */
function dryEarth(x: number, z: number, y: number, slope: number, out: THREE.Color) {
  out.copy(ISLE_COL.dry);
  const big = vnoise(x * 0.021 + 3.1, z * 0.021 - 7.7);
  const mid = vnoise(x * 0.07 - 11, z * 0.07 + 4);
  const fine = vnoise(x * 0.31 + 5, z * 0.31 - 2);
  out.lerp(ISLE_COL.clay, Math.max(0, Math.min(1, (big - 0.45) * 2.4)) * 0.75);
  out.lerp(ISLE_COL.caliche, Math.max(0, Math.min(1, (mid - 0.62) * 3.2)) * 0.6);
  const scrub = vnoise(x * 0.12 + 21, z * 0.12 + 9);
  out.lerp(ISLE_COL.sage, Math.max(0, Math.min(1, (scrub - 0.6) * 3)) * 0.55);
  // Washes: low ground runs darker and damper; slopes pick up clay streaks by height.
  const wash = Math.max(0, Math.min(1, (0.35 - mid) * 3)) * (1 - Math.min(1, slope * 2));
  out.lerp(ISLE_COL.wash, wash * 0.45);
  if (slope > 0.25) out.lerp(Math.sin(y * 0.9 + x * 0.02) > 0.3 ? ISLE_COL.clay : ISLE_COL.bandCool, Math.min(1, (slope - 0.25) * 1.5) * 0.35);
  out.multiplyScalar(0.88 + fine * 0.22);
  return out;
}
/** Run 313: rock faces are faceted coloured stone (warm sandstone, rust, cool slate, mossy ledges), not one flat grey. */
// NUM-228: gray / brown natural stone (was warm sandstone, rust and ochre, which read as orange paper).
const STONE = ["#7d7870", "#6a5c4e", "#8a8590", "#8c847a", "#6d665c", "#75685a", "#6a7262"].map((c) => new THREE.Color(c));
function stoneFacet(x: number, z: number, y: number, out: THREE.Color) {
  // Blocky plates: noise snapped to steps so neighbouring facets differ in hue, with soft seams between.
  const n = vnoise(x * 0.045 + 9.1, z * 0.045 - 3.3) * 3 + vnoise(x * 0.15 + y * 0.2, z * 0.15 - y * 0.2) * 1.2;
  const k = Math.floor(n * 1.7);
  const i = ((k % STONE.length) + STONE.length) % STONE.length;
  const j = (i + 1) % STONE.length;
  const f = n * 1.7 - Math.floor(n * 1.7);
  out.copy(STONE[i]!).lerp(STONE[j]!, Math.max(0, f - 0.7) * 3.3 * 0.5);
  // Bedding lines + fine grain, darker in cracks.
  const bed = vnoise(x * 0.12 + y * 0.09, z * 0.12 - y * 0.07) * 2 - 1;
  out.multiplyScalar(0.84 + 0.16 * bed + (vnoise(x * 0.6, z * 0.6 + y) - 0.5) * 0.22);
  return out;
}
function islandColor(x: number, z: number, y: number, slope: number, out: THREE.Color) {
  const p = islandPaint(x, z, y, slope);
  if (p) {
    if (p.tall > 0.02) out.lerp(ISLE_COL.tall, p.tall * 0.55);
    if (p.pine > 0.02) out.lerp(ISLE_COL.pine, p.pine * 0.6);
    if (p.dry > 0.02) out.lerp(dryEarth(x, z, y, slope, _dc), p.dry * 0.85);
    if (p.rock > 0.02) out.lerp(stoneFacet(x, z, y, _dc), p.rock * 0.95);
    // Run 287 (flag): canyon walls read as layered beds, not one flat brown.
    if (p.wall > 0.08) {
      // Pass 5: beds warped by noise and blended softly (the hard sin threshold read as ruled cardboard stripes).
      const warp = vnoise(x * 0.018 + 4.2, z * 0.018 - 1.3) * 5 + vnoise(x * 0.06, z * 0.06) * 1.2;
      const band = vnoise(x * 0.04 + warp * 0.12, z * 0.04 + y * 0.035);
      _dc.copy(ISLE_COL.bandCool).lerp(ISLE_COL.bandWarm, band);
      _dc.lerp(ISLE_COL.rockDark, Math.max(0, vnoise(x * 0.035 - 7, z * 0.035 + 2) - 0.55) * 1.6);
      out.lerp(_dc, p.wall * 0.42);
    }
    if (p.snow > 0.02) out.lerp(ISLE_COL.snow, p.snow * 0.95);
    regionGround(p, x, z, y, slope, out); // Run 330: volcano ash and other island-place grounds
    if (p.sand > 0.02) out.lerp(ISLE_COL.sand, p.sand);
    if (p.wet > 0.02) out.lerp(ISLE_COL.wet, p.wet * 0.8);
  }
  // Buried Dunes pocket sits inside the kept core, so islandPaint does not reach it.
  const dune = duneSand(x, z);
  if (dune > 0.02) out.lerp(ISLE_COL.dune, dune);
  // Run 284 (flag): paint the ground under Sled Hill snow so green does not show through.
  const sled = isleSledCover(x, z);
  if (sled > 0.02) out.lerp(ISLE_COL.snow, sled);
  const moss = isleDeepCover(x, z);
  if (moss > 0.02) out.lerp(ISLE_COL.moss, moss * 0.7);
}

function buildChunk(cx: number, cz: number, lod: Lod) {
  const step = lod.step;
  const ix0 = cx * N * step;
  const iz0 = cz * N * step;
  const side = N + 1;
  const skirt = 4 * side;
  const count = side * side + skirt;
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const clf = new Float32Array(count * 2);
  const gnd = new Float32Array(count * 3);
  const d = CELL * step;
  let minY = Infinity;
  let maxY = -Infinity;
  // Look pass 7 (Windcliff): a padded height patch so each vertex also knows its neighbourhood. On a heightfield
  // a cliff that runs across the grid becomes a staircase of long thin triangles: per-vertex steepness and normals
  // jump from cell to cell, so the rock/grass edge zig-zagged, the face showed chevrons, and a few stretched panels
  // shaded darker. Steep vertices take a box-averaged normal, and the shader gets a smoothed steepness plus the
  // local foot height (lowest ground nearby), so the cliff foot is a soft, level line.
  const PR = 3;
  const pw = side + PR * 2;
  const H = new Float32Array(pw * pw);
  for (let j = 0; j < pw; j++)
    for (let i = 0; i < pw; i++) H[j * pw + i] = gridH(ix0 + (i - PR) * step, iz0 + (j - PR) * step);
  const hp = (i: number, j: number) => H[(j + PR) * pw + i + PR]!;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const ix = ix0 + i * step;
      const iz = iz0 + j * step;
      const x = ix * CELL;
      const z = iz * CELL;
      const y = hp(i, j);
      const hx = hp(i + 1, j) - hp(i - 1, j);
      const hz = hp(i, j + 1) - hp(i, j - 1);
      const k = (j * side + i) * 3;
      pos[k] = x;
      // Run 551 SOLID_STAIRS: sink the coarse ground under Oakstead's solid stair flights so the steps show.
      pos[k + 1] = oakStairSink(x, z) ? y - 2.2 : y;
      pos[k + 2] = z;
      let nx = -hx / (2 * d);
      let nz = -hz / (2 * d);
      let len = Math.hypot(nx, 1, nz);
      const steep = 1 - 1 / len;
      let ax = 0;
      let az = 0;
      let sAvg = 0;
      let foot = y;
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          const gx = (hp(i + a + 1, j + b) - hp(i + a - 1, j + b)) / (2 * d);
          const gz = (hp(i + a, j + b + 1) - hp(i + a, j + b - 1)) / (2 * d);
          ax += gx;
          az += gz;
          sAvg += 1 - 1 / Math.hypot(gx, 1, gz);
        }
      for (let b = -PR; b <= PR; b++) for (let a = -PR; a <= PR; a++) foot = Math.min(foot, hp(i + a, j + b));
      sAvg /= 25;
      // Steep ground: lean the normal toward the neighbourhood's, so a staircase face shades as one face.
      const w = Math.min(1, Math.max(0, (Math.max(steep, sAvg) - 0.25) / 0.3)) * 0.85;
      if (w > 0) {
        nx = nx * (1 - w) - (ax / 25) * w;
        nz = nz * (1 - w) - (az / 25) * w;
        len = Math.hypot(nx, 1, nz);
      }
      nrm[k] = nx / len;
      nrm[k + 1] = 1 / len;
      nrm[k + 2] = nz / len;
      const c2 = (j * side + i) * 2;
      clf[c2] = Math.max(sAvg, steep * 0.6 + sAvg * 0.4);
      clf[c2 + 1] = foot;
      groundColor(x, z, y, Math.hypot(hx, hz) / (2 * d), _c);
      // NUM-105 follow-up: gentle grassy hills drop the stony pebble / dirt-clod detail too.
      gnd[(j * side + i) * 3] = _patch.rock * _rockKeep;
      gnd[(j * side + i) * 3 + 1] = _patch.dirt * _rockKeep;
      gnd[(j * side + i) * 3 + 2] = _patch.litter;
      col[k] = _c.r;
      col[k + 1] = _c.g;
      col[k + 2] = _c.b;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  // Skirt: a dropped copy of the border, so LOD steps never show sky.
  const drop = lod.drop;
  const border: number[] = [];
  for (let i = 0; i < side; i++) border.push(i);
  for (let j = 0; j < side; j++) border.push(j * side + (side - 1));
  for (let i = side - 1; i >= 0; i--) border.push((side - 1) * side + i);
  for (let j = side - 1; j >= 0; j--) border.push(j * side);
  const idx: number[] = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * side + i;
      const b = a + 1;
      const c = a + side;
      const e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
  }
  const base = side * side;
  for (let s = 0; s < border.length; s++) {
    const src = border[s]! * 3;
    const dst = (base + s) * 3;
    pos[dst] = pos[src]!;
    pos[dst + 1] = pos[src + 1]! - drop;
    pos[dst + 2] = pos[src + 2]!;
    nrm[dst] = nrm[src]!;
    nrm[dst + 1] = nrm[src + 1]!;
    nrm[dst + 2] = nrm[src + 2]!;
    col[dst] = col[src]!;
    col[dst + 1] = col[src + 1]!;
    col[dst + 2] = col[src + 2]!;
    clf[(base + s) * 2] = clf[border[s]! * 2]!;
    clf[(base + s) * 2 + 1] = clf[border[s]! * 2 + 1]! - drop;
    gnd[(base + s) * 3] = gnd[border[s]! * 3]!;
    gnd[(base + s) * 3 + 1] = gnd[border[s]! * 3 + 1]!;
    gnd[(base + s) * 3 + 2] = gnd[border[s]! * 3 + 2]!;
  }
  for (let s = 0; s < border.length - 1; s++) {
    const a = border[s]!;
    const b = border[s + 1]!;
    if (a === b) continue;
    const sa = base + s;
    const sb = base + s + 1;
    idx.push(a, b, sa, b, sb, sa);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("lushCliff", new THREE.BufferAttribute(clf, 2));
  g.setAttribute("lushGround", new THREE.BufferAttribute(gnd, 3));
  g.setIndex(idx);
  const half = lod.size / 2;
  g.boundingSphere = new THREE.Sphere(
    new THREE.Vector3((cx + 0.5) * lod.size, (minY + maxY) / 2, (cz + 0.5) * lod.size),
    Math.hypot(half, half, (maxY - minY) / 2 + drop),
  );
  return g;
}

/** Road + trail mask, rasterised once. R = packed dirt, sampled by world XZ in the ground shader. */
const MASK = { x0: -192, z0: VZ - 176, size: 384 };
let maskTex: THREE.Texture | null = null;
function pathMask() {
  if (maskTex) return maskTex;
  const px = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, px, px);
  const s = px / MASK.size;
  const tx = (x: number) => (x - MASK.x0) * s;
  const tz = (z: number) => (z - MASK.z0) * s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.filter = `blur(${(0.55 * s).toFixed(1)}px)`;
  ctx.strokeStyle = "#fff";
  for (const run of PATH_RUNS) {
    ctx.lineWidth = run.half * 1.5 * s;
    ctx.beginPath();
    run.pts.forEach((p, i) => (i ? ctx.lineTo(tx(p[0]), tz(p[1])) : ctx.moveTo(tx(p[0]), tz(p[1]))));
    ctx.stroke();
  }
  // Keep road: a gentle S from the village green up to the gate.
  ctx.lineWidth = 3.6 * s;
  ctx.beginPath();
  for (let z = VZ + 10; z <= KEEP_Z - 8; z += 2) {
    const x = -Math.sin(z * 0.045) * 1.6;
    if (z === VZ + 10) ctx.moveTo(tx(x), tz(z));
    else ctx.lineTo(tx(x), tz(z));
  }
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  maskTex = t;
  return t;
}


const NOISE_GLSL = /* glsl */ `
float lushHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lushNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(lushHash(i), lushHash(i+vec2(1,0)), u.x), mix(lushHash(i+vec2(0,1)), lushHash(i+vec2(1,1)), u.x), u.y);
}`;

type Shared = { uSink: { value: number }[]; uFine: { value: THREE.Vector4 }[] };

/** Vertex snippet: a coarse ring ducks under the finer ring in front of it (world-space distance to camera). */
function sinkGlsl(level: number, inner: number[]) {
  // Look pass 7: on a tall cliff a coarse cell lerps from the rim to the foot across 6-24 m, so its face leans out
  // in front of the fine wall by more than the flat sink (the big pale wedges at Windcliff's foot). Steep coarse
  // vertices inside the covered zone also drop to below the lowest ground nearby (lushCliff.y).
  return `float lushD = distance((modelMatrix * vec4(transformed, 1.0)).xz, cameraPosition.xz);
    float lushSk = uSink * (1.0 - smoothstep(${inner[0]!.toFixed(1)}, ${inner[1]!.toFixed(1)}, lushD));
    transformed.y -= ${(0.3 * level).toFixed(2)} + lushSk * ${inner[2]!.toFixed(1)};
    vec2 lushW = (modelMatrix * vec4(transformed, 1.0)).xz;
    float lushIn = step(uFine.x + 0.5, lushW.x) * step(lushW.x, uFine.z - 0.5) * step(uFine.y + 0.5, lushW.y) * step(lushW.y, uFine.w - 0.5);
    transformed.y = mix(transformed.y, min(transformed.y, lushCliff.y - ${inner[2]!.toFixed(1)}), uSink * lushIn * smoothstep(0.08, 0.3, lushCliff.x));`;
}

function groundMaterial(level: number, shared: Shared) {
  // Run 148 LOW_GROUND (iPad look): Low drew the ground as flat vertex colour, with no mottling and no dirt paths, so
  // the valley read as one flat green sheet. Low now shares the High ground shader (a few noise taps and one mask
  // read per pixel, at Low's half resolution); only the far-ring sink distances differ.
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (level > 0) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = 2 * level;
    m.polygonOffsetUnits = 2 * level;
  }
  // Coarser rings duck under the finer ring in front of them so the two never fight.
  const cheapG = live.quality !== "high";
  // Cheap mode keeps only a 3x3 near ring (>= 48 m out), so its sink must fade out before that edge.
  const inner = level === 1 ? (cheapG ? [34, 46, 9] : [70, 92, 9]) : [470, 560, 40];
  // Each ring compiles different vertex code; without its own key three would reuse ring 0's program.
  m.customProgramCacheKey = () => `lush-ground-${cheapG ? "c" : ""}${level}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMask = { value: pathMask() };
    sh.uniforms.uMaskRect = { value: new THREE.Vector3(MASK.x0, MASK.z0, MASK.size) };
    sh.uniforms.uDirt = { value: GROUND.dirt };
    sh.uniforms.uDirtDark = { value: GROUND.dirtDark };
    sh.uniforms.uSink = shared.uSink[level]!;
    sh.uniforms.uFine = shared.uFine[level]!;
    sh.uniforms.uNightDesat = NIGHT_DESAT;
    // Run 334 VOLCANO_LOOK: Ember Peak's cliff bands are dark brown / charcoal rock, not the pale sandstone blocks.
    sh.uniforms.uVolc = { value: new THREE.Vector3(VOLCANO.x, VOLCANO.z, ISLAND_ON ? VOLCANO.r * 1.05 : 0) };
    sh.uniforms.uEdgeSd = { value: ISLAND_ON ? edgeSdTexture() : null };
    sh.uniforms.uEdgeRect = { value: edgeSdRect() };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLushPos;\nvarying float vLushSteep;\nvarying vec3 vLushCliff;\nvarying vec3 vLushGround;\nattribute vec2 lushCliff;\nattribute vec3 lushGround;\nuniform float uSink;\nuniform vec4 uFine;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${level > 0 ? sinkGlsl(level, inner) : ""}
        vLushPos = transformed;
        vLushGround = lushGround;
        vLushSteep = 1.0 - clamp(normal.y, 0.0, 1.0);
        vLushCliff = vec3(lushCliff.x, lushCliff.y - (position.y - transformed.y), abs(normal.x) / (abs(normal.x) + abs(normal.z) + 1e-4));`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        ${ISLAND_ON ? EDGE_SD_GLSL : ""}
        varying vec3 vLushPos;
        varying float vLushSteep;
        varying vec3 vLushCliff;
        varying vec3 vLushGround;
        uniform sampler2D uMask; uniform vec3 uMaskRect; uniform vec3 uDirt; uniform vec3 uDirtDark; uniform float uNightDesat; uniform vec3 uVolc;
        ${NOISE_GLSL}
        float lushFine(vec2 p){ return lushNoise(p * 2.3) * 0.6 + lushNoise(p * 7.1) * 0.4; }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        ${ISLAND_ON ? "if (edgeSD(vLushPos.xz) > 0.0) discard;" : ""}
        {
          vec2 wp = vLushPos.xz;
          // Look pass 7 (Windcliff): smoothed steepness (vLushCliff.x) and triplanar noise on faces. Pass 6 mixed the
          // noise *coordinates* by steepness, which warped into chevrons wherever the staircase normals jumped; now
          // the face samples two upright projections (blended by the smoothed normal) and blends the *values*.
          float stS = vLushCliff.x;
          float face = smoothstep(0.42, 0.78, stS);
          float wx = smoothstep(0.25, 0.75, vLushCliff.z);
          vec2 pA = vec2(vLushPos.z, vLushPos.y * 1.4);
          vec2 pB = vec2(vLushPos.x, vLushPos.y * 1.4);
          float fineF = 0.5;
          float broadF = 0.5;
          if (face > 0.001) {
            fineF = wx > 0.98 ? lushFine(pA) : (wx < 0.02 ? lushFine(pB) : mix(lushFine(pB), lushFine(pA), wx));
            broadF = mix(lushNoise(pB * 0.23), lushNoise(pA * 0.23), wx);
          }
          float fine = face < 0.999 ? mix(lushFine(wp), fineF, face) : fineF;
          float broad = face < 0.999 ? mix(lushNoise(wp * 0.23), broadF, face) : broadF;
          fine = mix(fine, 0.5, face * 0.55); // calmer grain on cliffs
          // Stronger grain stays on flat meadow only. Applying it to steep faces darkened the underside
          // of far cliff lips into a blurry halo.
          float flatK = 1.0 - face;
          diffuseColor.rgb *= mix(0.86 + fine * 0.2 + broad * 0.1, 0.82 + fine * 0.28 + broad * 0.16, flatK);
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          // Meadow floor under the blades: soil pockets, darker roots, dry flecks, mixed greens — not flat olive paint.
          // Run 334: Ember Peak is ash and rock — no lawn tint, dry flecks or far-grass streaks on it.
          float volcK = uVolc.z > 0.0 ? 1.0 - smoothstep(uVolc.z * 0.8, uVolc.z, distance(wp, uVolc.xy)) : 0.0;
          float lawn = flatK * (1.0 - smoothstep(0.12, 0.28, stS)) * (1.0 - smoothstep(0.72, 0.86, lum)) * (1.0 - volcK);
          if (lawn > 0.05) {
            float soil = smoothstep(0.6, 0.84, lushNoise(wp * 1.05) * 0.55 + lushNoise(wp * 3.2 + 5.0) * 0.45);
            float roots = smoothstep(0.72, 0.92, lushNoise(wp * 6.4 + 9.0));
            float dry = smoothstep(0.8, 0.95, lushNoise(wp * 9.1 - 4.0));
            float mixG = lushNoise(wp * 0.6 + 2.0);
            vec3 soilC = mix(uDirtDark, uDirt, fine);
            vec3 dryC = vec3(0.55, 0.49, 0.26);
            vec3 coolG = vec3(0.30, 0.42, 0.22);
            vec3 warmG = vec3(0.44, 0.50, 0.20);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(coolG, warmG, mixG), 0.2 * lawn);
            diffuseColor.rgb = mix(diffuseColor.rgb, soilC, soil * 0.42 * lawn);
            diffuseColor.rgb *= 1.0 - roots * 0.2 * lawn;
            diffuseColor.rgb = mix(diffuseColor.rgb, dryC, dry * 0.3 * lawn);
          }
          // Run 373 ROCKY_FLAT (Payton: rocky places should mostly be rock color, with a few pebbles sometimes,
          // not a bunch of lumps). Stony ground keeps its flat grey-brown tint; only sparse pebbles are painted on.
          // Cliff/ridge faces (stS / cr below) are unchanged. Dirt clods and forest leaves stay as they were.
          vec3 gk = vLushGround;
          if (gk.x > 0.04 || gk.y > 0.04 || gk.z > 0.04) {
            float pebAmt = gk.x;
            if (pebAmt > 0.08) {
              // one sparse layer, ~1 in 10 cells, no dark-rim lump carpet
              vec2 q = vec2(wp.x * 0.9 - wp.y * 0.44, wp.x * 0.44 + wp.y * 0.9) * 1.25 + 3.0;
              vec2 id = floor(q);
              vec2 fq = fract(q) - 0.5;
              float hh = lushHash(id + 3.7);
              float on = step(0.90, hh) * smoothstep(0.15, 0.55, pebAmt);
              vec2 off = (vec2(lushHash(id + 7.1), lushHash(id + 1.3)) - 0.5) * 0.45;
              float dd = length((fq - off) * vec2(1.0, 0.75 + 0.45 * lushHash(id + 4.4)));
              float rr = 0.09 + 0.07 * lushHash(id + 2.2);
              float k = (1.0 - smoothstep(rr - 0.05, rr, dd)) * on;
              vec3 pcol = mix(vec3(0.54, 0.50, 0.45), vec3(0.40, 0.37, 0.33), lushHash(id + 9.2));
              pcol *= 0.94 + 0.10 * (1.0 - smoothstep(0.0, rr, dd));
              diffuseColor.rgb = mix(diffuseColor.rgb, pcol, k * 0.8);
              // very fine grit, not a second stone layer
              vec2 q2 = wp * 7.0; vec2 id2 = floor(q2); vec2 f2 = fract(q2) - 0.5;
              float g2 = (1.0 - smoothstep(0.05, 0.12, length(f2 - (vec2(lushHash(id2 + 2.2), lushHash(id2 + 5.5)) - 0.5) * 0.5))) * step(0.84, lushHash(id2 + 8.8));
              diffuseColor.rgb *= 1.0 - g2 * 0.07 * pebAmt;
            }
            if (gk.y > 0.04) {
              // dirt: darker clods and a few rain-packed streaks
              float clod = smoothstep(0.55, 0.85, lushNoise(wp * 4.4 + 2.0));
              diffuseColor.rgb *= 1.0 - clod * 0.2 * gk.y;
            }
            if (gk.z > 0.04) {
              // forest floor: scattered leaves in two autumn tones, fine root lines
              vec2 ql = wp * 5.2;
              vec2 il = floor(ql);
              vec2 fl = fract(ql) - 0.5;
              float lh = lushHash(il + 4.1);
              float leaf = (1.0 - smoothstep(0.08, 0.2, length((fl - (vec2(lushHash(il + 6.3), lushHash(il + 2.9)) - 0.5) * 0.4) * vec2(1.0, 1.9)))) * step(0.5, lh);
              vec3 lc = mix(vec3(0.66, 0.42, 0.16), vec3(0.45, 0.27, 0.12), lushHash(il + 1.7));
              diffuseColor.rgb = mix(diffuseColor.rgb, lc, leaf * 0.7 * gk.z);
            }
          }
          // Run 331 FAR_GRASS: past the blades the lawn still reads as grass: soft fine streaks and darker tufts that
          // build up with distance (where the 3D blades have thinned out) and relax again far out.
          {
            float dcam = distance(wp, cameraPosition.xz);
            float farK = smoothstep(14.0, 55.0, dcam) * (1.0 - smoothstep(320.0, 700.0, dcam));
            float grassOpen = lawn * (1.0 - clamp(gk.x + gk.y + gk.z * 0.6, 0.0, 1.0));
            if (farK > 0.01 && grassOpen > 0.05) {
              float streak = lushNoise(vec2(wp.x * 3.3 + wp.y * 0.7, wp.y * 8.5 - wp.x * 0.9));
              float tuft = smoothstep(0.58, 0.86, lushNoise(wp * 0.95 + 31.0));
              float blades = lushNoise(wp * 13.0);
              vec3 tc = diffuseColor.rgb;
              tc *= 0.9 + (streak - 0.5) * 0.34 + (blades - 0.5) * 0.18;
              tc = mix(tc, tc * vec3(0.72, 0.86, 0.66), tuft * 0.5);
              diffuseColor.rgb = mix(diffuseColor.rgb, tc, farK * grassOpen);
            }
          }
          float snowK = 1.0 - smoothstep(0.72, 0.86, lum); // leave snow alone
          // NUM-228: smoothed vertex steepness misses much of a narrow mesa or cliff face.
          // Paint the actual steep faces as rock, without changing geometry or collision.
          vec3 natCross228 = cross(dFdx(vLushPos), dFdy(vLushPos));
          float natUp228 = abs(natCross228.y) / max(length(natCross228), 0.0000001);
          float natFace228 = 1.0 - natUp228;
          float natSlope228 = max(vLushSteep * 0.85, natFace228 * 0.8 + vLushSteep * 0.2);
          float natRock228 = smoothstep(0.14, 0.32, natSlope228);
          // Keep gentle green hillside transitions; dry tan slopes expose rock sooner.
          float natDry228 = smoothstep(0.015, 0.09, diffuseColor.r - diffuseColor.g);
          float natGray228 = 1.0 - smoothstep(0.015, 0.06, diffuseColor.g - diffuseColor.r);
          stS = max(stS, natRock228 * max(natDry228, natGray228 * 0.85));
          if (stS > 0.12) {
            // Height above the lowest ground nearby: the foot line is level and soft, not the grid's saw-tooth.
            float above = vLushPos.y - vLushCliff.y;
            float wob = lushNoise(vec2((wp.x - wp.y) * 0.21, (wp.x + wp.y) * 0.21)) - 0.5;
            float fray = wob * 0.22 + (fine - 0.5) * 0.12;
            float cr = smoothstep(0.38, 0.6, stS + fray) * smoothstep(0.25, 1.6, above + wob * 1.6);
            cr *= snowK;
            // Rock: broad wavy beds by height (warped slowly along the wall), soft grit across the face.
            float bw = lushNoise(wp * 0.021 + 3.1) * 4.0 + lushNoise(wp * 0.006) * 3.0;
            float bandR = lushNoise(vec2(bw * 0.7, vLushPos.y * 0.09 + bw * 0.35)); // NUM-228: irregular tone drift, no ruled beds
            float bed = lushNoise(wp * 0.18 + vec2(vLushPos.y * 0.13, -vLushPos.y * 0.11));
            vec3 rockC = mix(vec3(0.30, 0.30, 0.295), vec3(0.34, 0.315, 0.285), bandR);
            // Run 313: faceted coloured stone. Layered beds (rows by height) split by irregular vertical joints into
            // chunky blocks; each block picks warm sandstone, rust, cool slate or ochre, with a soft darker joint.
            {
              float along = mix(pB.x, pA.x, wx);
              // NUM-228 (Kal: "why like BRICK?"): no rows of blocks / horizontal courses. Irregular chunky patches of
              // gray and brown stone from warped 3-D noise, with soft uneven tone changes instead of a block grid.
              vec3 cp = vec3(along * 0.045, vLushPos.y * 0.06, 0.0);
              float w1 = lushNoise(vec2(along * 0.05 + vLushPos.y * 0.03, vLushPos.y * 0.07 - along * 0.02));
              float w2 = lushNoise(vec2(along * 0.11 - 3.0, vLushPos.y * 0.13 + along * 0.04));
              float natPatch228 = clamp(w1 * 0.65 + w2 * 0.35 + (lushNoise(cp.xy * 2.3 + 7.0) - 0.5) * 0.25, 0.0, 1.0);
              vec3 blk = mix(vec3(0.21, 0.205, 0.195), vec3(0.39, 0.38, 0.36), smoothstep(0.18, 0.82, natPatch228));
              blk = mix(blk, vec3(0.27, 0.235, 0.20), smoothstep(0.5, 0.8, w2) * 0.45);
              float natCrackLine228 = abs(w1 - 0.5 + (w2 - 0.5) * 0.18);
              float patchEdge = (1.0 - smoothstep(0.008, 0.035, natCrackLine228)) * smoothstep(0.38, 0.68, w2);
              rockC = mix(rockC, blk, 0.72) * (1.0 - 0.27 * patchEdge);
            }
            float grit = mix(lushNoise(vec2(pB.x * 0.9, vLushPos.y * 2.2)), lushNoise(vec2(pA.x * 0.9, vLushPos.y * 2.2)), wx);
            rockC *= (0.84 + grit * 0.2 + broad * 0.12) * (1.04 - bed * 0.16);
            // Damp streaks under the lip and lichen patches, both soft and broad.
            float lichen = smoothstep(0.62, 0.8, broad + (fine - 0.5) * 0.4);
            rockC = mix(rockC, vec3(0.36, 0.40, 0.27), lichen * 0.35 * (1.0 - volcK));
            rockC *= mix(vec3(1.0), vec3(0.56, 0.45, 0.39), volcK);
            float natMossN228 = lushNoise(wp * 0.13 + vec2(vLushPos.y * 0.07, -vLushPos.y * 0.05));
            float natLow228 = 1.0 - smoothstep(2.0, 13.0, above + (natMossN228 - 0.5) * 8.0);
            float natLedge228 = 1.0 - smoothstep(0.22, 0.48, natFace228);
            float natMoss228 = smoothstep(0.46, 0.68, natMossN228) * max(natLow228 * 0.85, natLedge228 * 0.7) * (1.0 - volcK) * snowK;
            rockC = mix(rockC, mix(vec3(0.10, 0.18, 0.055), vec3(0.18, 0.27, 0.075), broad), natMoss228 * 0.8);
            diffuseColor.rgb = mix(diffuseColor.rgb, rockC, cr);
            // Scree and moss apron at the foot (and on the lowest metre of the face), broken up by noise.
            float apron = smoothstep(0.14, 0.4, stS + fray) * (1.0 - cr) * (1.0 - smoothstep(0.8, 2.6, above));
            float pick = mix(lushNoise(wp * 0.9 + 17.0), lushNoise(vec2(mix(pB.x, pA.x, wx), vLushPos.y * 1.6) * 0.9 + 17.0), face);
            vec3 scree = mix(vec3(0.44, 0.41, 0.37), vec3(0.23, 0.32, 0.16), smoothstep(0.35, 0.65, pick) * (1.0 - volcK));
            scree *= mix(vec3(1.0), vec3(0.55, 0.46, 0.4), volcK);
            scree *= 0.85 + lushNoise(wp * 5.3 + vLushPos.y) * 0.3;
            diffuseColor.rgb = mix(diffuseColor.rgb, scree, apron * 0.55 * snowK);
          }
          vec2 muv = (wp - uMaskRect.xy) / uMaskRect.z;
          if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) {
            float pm = texture2D(uMask, muv).r;
            float edge = pm + (fine - 0.5) * 0.35;
            float ef = smoothstep(0.0, 0.05, min(min(muv.x, 1.0 - muv.x), min(muv.y, 1.0 - muv.y)));
            float k = smoothstep(0.34, 0.52, edge) * ef;
            vec3 dirt = mix(uDirtDark, uDirt, smoothstep(0.45, 0.9, pm) * 0.7 + fine * 0.3);
            dirt *= 0.9 + lushNoise(wp * 13.0) * 0.18;
            diffuseColor.rgb = mix(diffuseColor.rgb, dirt, k);
          }
          // Look pass 6: tall cliff faces (canyon, Windcliff) turned away from the sun went near-black under Lambert;
          // give steep ground a little sky-bounce of its own colour (fades out at night).
          totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.35, 0.75, vLushCliff.x) * 0.32 * (1.0 - uNightDesat);
        }
        ${NIGHT_DESAT_GLSL}`,
      );
  };
  return m;
}

type Chunk = { mesh: THREE.Mesh; cx: number; cz: number; lod: Lod };
const geoCache = new Map<string, THREE.BufferGeometry>();

export function LushTerrain() {
  const group = useRef<THREE.Group>(null);
  const chunks = useRef(new Map<string, Chunk>());
  const shared = useMemo<Shared>(
    () => ({ uSink: [{ value: 0 }, { value: 0 }, { value: 0 }], uFine: LODS.map(() => ({ value: new THREE.Vector4(1, 1, -1, -1) })) }),
    [],
  );
  const mats = useMemo(() => LODS.map((_, i) => groundMaterial(i, shared)), [shared]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  if (import.meta.env.DEV) (window as unknown as { __lushSink?: unknown }).__lushSink = { shared, chunks };

  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    {
      const u = Math.max(0, Math.min(1, (atmo.dusk - 0.45) / 0.4));
      NIGHT_DESAT.value = u * u * (3 - 2 * u);
    }
    const cheap = live.quality !== "high";
    // Cheap (iPad): 3x3 near chunks plus a 3x3 coarse far ring, so the valley never ends in a void at ~100 m.
    // Island Plan Phase 1 (flag only): the island needs its far silhouette on iPad too, so cheap keeps a 5x5 far
    // ring (covers ~480 m, where the vast ring's sink fades) and one cheap vast ring (9 chunks at 24 m cells).
    const ringOf = (lod: Lod) =>
      cheap ? (lod.id === "n" ? 1 : lod.id === "f" ? (ISLAND_ON ? 2 : 1) : ISLAND_ON ? 1 : 0) : lod.ring;
    const t0 = performance.now();
    // Is the ring that must cover a coarser ring's hole fully there?
    const ringHas = (lod: Lod, r: number) => {
      if (r < 0) return true;
      const ccx = Math.floor(camera.position.x / lod.size);
      const ccz = Math.floor(camera.position.z / lod.size);
      for (let dz = -r; dz <= r; dz++) {
        // Same key the chunks are stored under; without the rev this never matched, so no ring ever sank.
        for (let dx = -r; dx <= r; dx++) if (!chunks.current.has(`${lod.id}${ccx + dx},${ccz + dz}:${TERRAIN_REV}`)) return false;
      }
      return true;
    };
    const covered = LODS.map((lod) => ringHas(lod, ringOf(lod)));
    const core = LODS.map((lod) => ringHas(lod, ringOf(lod) - 1));
    // A QA shot camera is a teleport: fill in at once rather than over a second of frames.
    const budget = live.shotCam ? 600 : live.house ? 3 : covered[0] ? 4 : cheap ? 8 : 12;
    LODS.forEach((lod, li) => {
      if (cheap && lod.id === "v" && !ISLAND_ON) return;
      const ring = ringOf(lod);
      const ccx = Math.floor(camera.position.x / lod.size);
      const ccz = Math.floor(camera.position.z / lod.size);
      const want: { cx: number; cz: number; d: number }[] = [];
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          const cx = ccx + dx;
          const cz = ccz + dz;
          if (!chunks.current.has(`${lod.id}${cx},${cz}:${TERRAIN_REV}`)) want.push({ cx, cz, d: dx * dx + dz * dz });
        }
      }
      want.sort((a, b) => a.d - b.d);
      for (const w of want) {
        // Always make progress on every ring, even on a slow frame.
        if (performance.now() - t0 > budget && w !== want[0]) break;
        const k = `${lod.id}${w.cx},${w.cz}:${TERRAIN_REV}`;
        let geo = geoCache.get(k);
        if (!geo) {
          geo = buildChunk(w.cx, w.cz, lod);
          geoCache.set(k, geo);
        }
        const mesh = new THREE.Mesh(geo, mats[li]);
        mesh.receiveShadow = !cheap || lod.id === "n"; // NUM-87: low/iPad near ground takes the sun shadows too
        mesh.matrixAutoUpdate = false;
        g.add(mesh);
        chunks.current.set(k, { mesh, cx: w.cx, cz: w.cz, lod });
      }
      for (const [k, c] of chunks.current) {
        if (c.lod !== lod) continue;
        // Out of range, or built for an older terrain revision (it would z-fight the fresh one).
        if (Math.abs(c.cx - ccx) > ring + 1 || Math.abs(c.cz - ccz) > ring + 1 || !k.endsWith(`:${TERRAIN_REV}`)) {
          g.remove(c.mesh);
          chunks.current.delete(k);
        }
      }
    });
    if (geoCache.size > 320) {
      for (const [k, geo] of geoCache) {
        if (chunks.current.has(k)) continue;
        geo.dispose();
        geoCache.delete(k);
        if (geoCache.size <= 240) break;
      }
    }
    for (let i = 1; i < LODS.length; i++) {
      const u = shared.uSink[i]!;
      if (covered[i - 1]) u.value = 1;
      else if (!core[i - 1]) u.value = 0;
      // Square the finer ring really covers (steep coarse vertices inside it drop out of the way).
      const fl = LODS[i - 1]!;
      const fr = ringOf(fl);
      const f = shared.uFine[i]!.value;
      if (covered[i - 1]) {
        const fcx = Math.floor(camera.position.x / fl.size);
        const fcz = Math.floor(camera.position.z / fl.size);
        f.set((fcx - fr) * fl.size, (fcz - fr) * fl.size, (fcx + fr + 1) * fl.size, (fcz + fr + 1) * fl.size);
      } else f.set(1, 1, -1, -1);
    }
  });

  return <group ref={group} />;
}
