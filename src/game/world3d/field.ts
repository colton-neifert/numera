import { ISLE_SLED_PATH, ISLE_SLED_PATH_HALF, inSledZone, sledHeight } from "./sledShape";
import { WAYSTONES } from "./island/waystoneRules";
import { basaltBridgeDeck } from "./island/volcanoPolishRules";
import { ISLAND_ON, islandHeight, vnoise, coastQ, coreKeep, islandBiome, LOOKOUTS, WIND_CLIFF, VOLCANO, SEA_Y, LAKES , ALDERHAVEN_SITE, DUSKSPIRE_SITE } from "./island/islandShape";
import { inJailZone, JAIL_FLOOR } from "./jailShape";
import { DEEP_FLOOR, ISLE_DEEP_PATH, ISLE_DEEP_PATH_HALF, inDeepZone, isleGladeLift } from "./deepShape";
import { inMarketZone, MARKET_FLOOR } from "./marketShape";
import { cityFlatten, CITY, CITY_R, WALL_OUT, GATE_DEPTH } from "./cityShape";
import { ISLE_WAY_PATH, ISLE_WAY_PATH_HALF, inWayZone, wayHeight, WAY_FLOOR, WAY, WAY_FIRE } from "./waystoneShape";
import { CAMPS } from "./soldiers/soldierDefs";
import { onCampfire } from "./num95Rules";
import { ISLE_MOUTH, ISLE_MOUTH_FLOOR, ISLE_OLDROOT_PATH, ISLE_OLDROOT_PATH_HALF, mouthLocal } from "./oldrootShape";
import { CAVE_AT, CAVE_FLOOR } from "./realms";
import { remapIsleSave } from "./isleSave";
import type { WorldId } from "../types";
import { KNEEBALL_FIELD, TOWN_HOUSES, houseBounds } from "./newTownRules";
import { CORN_MAZE_CENTER, CORN_MAZE_HALF_W, CORN_MAZE_HALF_D } from "./cornMazeRules";
import { LEVELS } from "../phaser/levels";
import { live } from "./live";
import { gradeScatterTerrain } from "./oakScatterGrade";
import { CASTLE } from "./openWorld";
import { OAK_PATH, OAK_PATH_HALF, oakHillCalm, oakHillGround } from "./oakHill";
import { marketHillHeight } from "./marketHill";
import { MARKET } from "./marketShape";
import { HILL_KINDS, HILL_ON, HILL_ORIGINS, HILL_PATH_HALF, hillPath, siteHillCalm, siteHillGround } from "./siteHill";
import { BIG_LAKES } from "./bigLakeData";
import { clampResumeToRooms, dungeonRoomCount, roomZ } from "./dungeonLayout";
import { waterCarve, waterU, creekU, runNear } from "./lush/waterRuns";
import { hushDelta, hushShallow, hushSwimU, DEER_TRAIL, CLIFF_TRAIL, SOUTH_TRAIL, caveU, HUSH, FORGOT, VEIL } from "./hidden";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, angDiff, ellipseR, fieldBowl, ridgeLift } from "./ridgeData";
import { treeLift } from "./giantTreeData";
import { RANGE_HALF, RANGE_X0, RANGE_X1, RANGE_Z, rangeFoothillLift, rangeLift } from "./rangeData";
import { canyonBankLift, canyonLift, RIVER_Z } from "./canyonData";
import { GORGE_BANK_OUT, GORGE_SWIM_DEPTH, buildGorgeSurface, gorgeProfile, GORGE_JOIN_W, GORGE_JOIN_E, gorgeSurface, gorgeSurfaceReady, gorgeWaterDepth, onGorgeSlab, gorgeSlabDeckY as gorgeSlabTop } from "./canyonRiver";
import { enemiesOn } from "../foesSwitch";
import * as SELF from "./field";
import { keepBrookCarve, keepBrookU, keepBrookZ, KEEP_BROOK, KEEP_BRIDGE, onKeepBridge } from "./keepBrook";
import { bigLakeNear, bigLakeU, lakeWob, BANK_TOP_Q, BANK_OUT_Q, LAKE_DITCH_DEPTH, type BigLake } from "./bigLakeData";
import { featOfCell, reliefFeat, reliefRoll, reliefSwell, ramp as reliefRamp } from "./groundRelief";
import { dashGapCut, dashPlankDeckY, onDashPlank } from "./dashRules";
import { FOOT, SHELF_H, onSparkShelf, onSparkStairs, sparkStairY } from "./sparkRules";

/** Oakstead sits on a flat green in the middle. Castle hill is a short walk north. */
export const VX = 0;
export const VZ = -108;
export const VR = 64; // Run 157 VILLAGE_SHRINK: was 80 (town pulled in, the tree line and grass close in behind it)
export const VILLAGE_Y = 5.4;
/** Run 471: declared up here (not by the pond code) so the wild-land mask never reads them before they exist. */
export const POND = { x: -104, z: -176, r: 9.4 };
export const WILD_POND = { x: 268, z: -448, r: 16.4 };
const OLD_VZ = -82;
/**
 * Run 157 VILLAGE_SHRINK (Payton: "Oakstead is too big"). The town was laid out at TOWN_SPREAD 1.62 (OLD_SPREAD).
 * It now sits at 1.3: everything in Oakstead is pulled toward the green by one shared displacement field,
 * `vPull`, which every village position goes through (vWorld for the lots, vPull for world-space spots).
 *  - Each house lot, and each group whose parts are placed relative to one anchor (smith, farm, manor), moves
 *    rigidly (one shift for the whole lot), so doors, props and windows stay where they were on the house.
 *  - Groups that must not move (home wood, the brook, the west terraces, the inn by the wood) shift 0.
 *  - Between lots the field is a plain scale toward the centre that fades out from 80 m to 96 m, so the field
 *    and everything beyond stays exactly where it was.
 */
const OLD_SPREAD = 1.62;
const TOWN_SPREAD = 1.3;
const PULL_K = TOWN_SPREAD / OLD_SPREAD;
const PULL_IN = 80;
const PULL_OUT = 96;

/** The old (pre-shrink) world spot of a village-local lot coordinate. */
function oldWorld(x: number, z: number) {
  return { x: VX + x * OLD_SPREAD, z: VZ + (z - OLD_VZ) * OLD_SPREAD };
}
function scaleShift(x: number, z: number) {
  const dx = x - VX;
  const dz = z - VZ;
  const d = Math.hypot(dx, dz);
  if (d >= PULL_OUT || d < 1e-6) return { x: d < 1e-6 ? 0 : 0, z: 0 };
  const nd = d <= PULL_IN ? d * PULL_K : PULL_IN * PULL_K + ((d - PULL_IN) * (PULL_OUT - PULL_IN * PULL_K)) / (PULL_OUT - PULL_IN);
  const f = nd / d - 1;
  return { x: dx * f, z: dz * f };
}

/** Village lots (old local coords, pad size). Also the house pads (PAD_SPECS). */
export const VILLAGE_LOTS: { ox: number; oz: number; w: number; d: number }[] = [
  { ox: -24, oz: -66, w: 16.4, d: 15.2 },
  { ox: 0, oz: -50, w: 16.4, d: 15.2 },
  { ox: 16, oz: -52, w: 22.8, d: 20.4 },
  { ox: 24, oz: -66, w: 16.4, d: 15.2 },
  { ox: 18, oz: -42, w: 20.6, d: 18.8 },
  { ox: -14, oz: -74, w: 14.6, d: 13.4 },
  { ox: -4, oz: -64, w: 14.6, d: 13.4 },
  { ox: 14, oz: -74, w: 14.6, d: 13.4 },
  { ox: -24, oz: -88, w: 14.6, d: 13.4 },
  { ox: 8, oz: -96, w: 14.6, d: 13.4 },
  { ox: -6, oz: -92, w: 14.6, d: 13.4 },
  { ox: 22, oz: -90, w: 14.6, d: 13.4 },
  { ox: -36, oz: -78, w: 14.6, d: 13.4 },
  { ox: 34, oz: -98, w: 14.6, d: 13.4 },
  { ox: 2, oz: -116, w: 16.8, d: 15.4 },
  { ox: -34, oz: -126, w: 22.8, d: 20.2 },
  { ox: 32, oz: -112, w: 32.4, d: 28.4 }, // Pell’s table grew to 32 x 28: the pad follows, its uphill corner is a cut with a retaining wall
  { ox: 46, oz: -94, w: 16.8, d: 15.6 },
];
/** Extra shift for a few lots that would crowd a neighbour at the new spacing (by old local coords). */
const LOT_FIX: Record<string, [number, number]> = { "18,-42": [0, 2.6], "34,-98": [0, 2.6] };

type Rigid = { x: number; z: number; hx: number; hz: number; m: number; dx: number; dz: number };
let RIGID: Rigid[] | null = null;
function rigids(): Rigid[] {
  if (RIGID) return RIGID;
  const out: Rigid[] = [];
  for (const l of VILLAGE_LOTS) {
    const c = oldWorld(l.ox, l.oz);
    const sh = scaleShift(c.x, c.z);
    const fx = LOT_FIX[`${l.ox},${l.oz}`] ?? [0, 0];
    // The inn sits against the home wood, which stays put: the inn stays too.
    const pin = l.ox === -34 && l.oz === -126;
    out.push({ x: c.x, z: c.z, hx: l.w * 0.36, hz: l.d * 0.36, m: Math.max(3, l.w * 0.22), dx: pin ? 0 : sh.x + fx[0], dz: pin ? 0 : sh.z + fx[1] });
  }
  // Anchored groups that move as one piece (their parts are placed from the anchor): smith, farm, manor.
  for (const [x, z, hx, hz] of [[40, -52, 9, 8], [50, -98, 10, 9], [-48, -124, 9, 8]] as const) {
    const sh = scaleShift(x, z);
    out.push({ x, z, hx, hz, m: 4, dx: sh.x, dz: sh.z });
  }
  // Pinned: home wood, the brook between it and town, the west terraces and walled field.
  out.push({ x: -27.8, z: -156.5, hx: 21, hz: 21, m: 6, dx: 0, dz: 0 });
  out.push({ x: -16, z: -136.4, hx: 16, hz: 4.5, m: 5, dx: 0, dz: 0 });
  out.push({ x: -66, z: -77, hx: 25, hz: 43, m: 6, dx: 0, dz: 0 });
  RIGID = out;
  return out;
}

/** Ring hills round the town (pulled with it; the one by the home wood stays). */
let HILL_W = { x: 0, z: 0 };
let HILL_E = HILL_W;
let HILL_S = HILL_W;
let HILL_SE = HILL_W;
/** Run 157: where an old (pre-shrink) world-space village spot is now. Identity outside 96 m. */
export function vPull(x: number, z: number): { x: number; z: number } {
  if (Math.hypot(x - VX, z - VZ) >= PULL_OUT + 8) return { x, z };
  let sw = 0;
  let ax = 0;
  let az = 0;
  for (const r of rigids()) {
    const bx = Math.max(0, Math.abs(x - r.x) - r.hx);
    const bz = Math.max(0, Math.abs(z - r.z) - r.hz);
    const bd = Math.hypot(bx, bz);
    if (bd >= r.m) continue;
    const u = 1 - bd / r.m;
    const w = u * u * (3 - 2 * u);
    sw += w;
    ax += w * r.dx;
    az += w * r.dz;
  }
  if (sw >= 1) return { x: x + ax / sw, z: z + az / sw };
  const sh = scaleShift(x, z);
  return { x: x + ax + (1 - sw) * sh.x, z: z + az + (1 - sw) * sh.z };
}

export function vWorld(x: number, z: number) {
  const o = oldWorld(x, z);
  return vPull(o.x, o.z);
}
HILL_W = vPull(VX - 76, VZ + 2);
HILL_E = vPull(VX + 78, VZ - 8);
HILL_S = vPull(VX + 6, VZ - 82);
HILL_SE = vPull(VX + 56, VZ - 54);
/** vPull as an [x, z] pair. */
export function vPullT(x: number, z: number): [number, number] {
  const p = vPull(x, z);
  return [p.x, p.z];
}

/** Your home is inside the big oak, a little south of Oakstead. */
export const TREE_TRUNK = { ...vPull(VX - 38, VZ - 54) };
/** Half-width / half-depth of the hollow interior (not counting the deck). */
export const TREE_HW = 5.45;
export const TREE_HD = 4.55;
export const TREE_CEIL = 3.72;
export const TREE_DOOR = 1.08;
export const TREE_DECK_D = 3.45;
export const TREE_HOME = { x: TREE_TRUNK.x + 12.2, z: TREE_TRUNK.z + 0.5 };
export const TREE_LADDER = { x: TREE_HOME.x, z: TREE_HOME.z + TREE_HD + TREE_DECK_D + 0.28 };
export const TREE_LADDER_YAW = 0;
export const TREE_HOUSE_H = 6.35;
/** Zip line lands in the north meadow, past Oakstead. */
/** Run 149 FOREST_APART: the field-side way into the home wood, a hollow log in a rock outcrop at Oakstead's north-east
 * edge, well away from the wood itself. `a` is the way the mouth faces (toward the village). */
export const FOREST_GATE = { ...vPull(18, -168), a: Math.atan2(0 - 18, -108 - -168) };
export const ZIP_LAND = { ...vPull(VX + 12, VZ + 48) };
export const KEEP_Y = 4.6;
export const KEEP_Z = 96;
export const JAIL_Z = 74;
/**
 * Run 153 OAKSTEAD_FIELD (Payton): the castle stands alone in its own wide grassy field, ringed by a tall tree line and
 * reached only through two gates (village road south, Sun Meadow east). Same ground and coordinates as before, so the
 * castle, its moat, drawbridge, yard and every story hook and save spot keep working; the ring just walls it off.
 */
// Run 154 FIELD2 (Payton: "way bigger, it's the main horse-riding area"): an ellipse 344 x 120 m across the whole
// valley floor north of the castle hill (the valley's ridge wall caps it at z ~150). The castle keeps its exact spot
// near the middle; `r` is a nominal radius: castleFieldD()
// returns r + (metres past the ellipse edge along the ray from the centre), so every "d vs r + offset" test (ring
// rows, gate bands, arrivals) still reads in metres from the edge.
/** How far behind the keep's centre the cliff's edge runs (moat outer edge is 34 m; inner rock face 1.9 m past this). */
export const KEEP_BACK = 38;
export const CASTLE_FIELD = { x: 0, z: 88, r: 150, rx: 172, rz: 60 };
/** Ellipse radius from the centre toward (dx, dz). */
/**
 * Run 158 b26 FIELD_EAST (Payton: "much bigger"): the ridge walls the field in north, west and (mostly) east, and the
 * south edge borders the lake, the camp, the default spawn and the meadow puzzles, so the one open ground is east
 * toward the Stone Road. The field's east end swells out by up to `add` m there (a smooth cos² lobe of +-`half` rad
 * round angle `a`), clear of the windmill, the echo glade and the high road gate.
 */
export const FIELD_EAST = { a: 0.04, add: 30, half: 0.55 };
function eastLobe(c: number, s: number) {
  const d = Math.abs(Math.atan2(s, c) - FIELD_EAST.a);
  if (d >= FIELD_EAST.half) return 0;
  const k = Math.cos((d / FIELD_EAST.half) * (Math.PI / 2));
  return FIELD_EAST.add * k * k;
}
/** The field's outline before the castle cliff dent (ellipse + the east lobe). */
/**
 * Run 158 b31 SHRINE_BAY (Payton: an invisible wall a few metres short of the Sun Shrine door): the field's cliff ran
 * across the shrine's front, so its door stood behind the rock line. The edge bows out round the shrine (cos² bay
 * centred on it) so its front stands clear in the field and the rest of it is set back into the cliff.
 */
export const SHRINE_BAY = { a: -2.525, add: 17, half: 0.16 };
function shrineBay(c: number, s: number) {
  const a = Math.atan2(s, c);
  const d = Math.abs(Math.atan2(Math.sin(a - SHRINE_BAY.a), Math.cos(a - SHRINE_BAY.a)));
  if (d >= SHRINE_BAY.half) return 0;
  const k = Math.cos((d / SHRINE_BAY.half) * (Math.PI / 2));
  return SHRINE_BAY.add * k * k;
}
export function fieldBaseR(dx: number, dz: number) {
  const h = Math.hypot(dx, dz) || 1;
  const c = dx / h;
  const s = dz / h;
  return 1 / Math.sqrt((c / CASTLE_FIELD.rx) ** 2 + (s / CASTLE_FIELD.rz) ** 2) + eastLobe(c, s) + shrineBay(c, s);
}
export function fieldEdgeR(dx: number, dz: number) {
  const h = Math.hypot(dx, dz) || 1;
  const c = dx / h;
  const s = dz / h;
  const base = fieldBaseR(dx, dz);
  const w = castleDent(Math.atan2(s, c));
  if (w <= 0) return base;
  // Run 158 b19 CASTLE_CLIFF: behind the keep the cliff swings in and hugs the moat (KEEP_BACK m from the keep), so
  // the castle stands set into the rock like the reference: its back is against the cliff, not open field.
  const kz = KEEP_Z - CASTLE_FIELD.z;
  const hug = kz * s + Math.sqrt(kz * kz * s * s + KEEP_BACK * KEEP_BACK - kz * kz);
  return hug < base ? base - (base - hug) * w : base;
}
/** 0..1: how much the field edge at angle a (about the field centre) is pulled in to the castle cliff. */
export function castleDent(a: number) {
  const d = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));
  const W0 = 0.35;
  const W = 0.85;
  if (d >= W) return 0;
  if (d <= W0) return 1;
  const u = (W - d) / (W - W0);
  return u * u * (3 - 2 * u);
}
/** Point `off` metres past the edge at angle a (atan2 about the centre). */
export function fieldEdgePoint(a: number, off = 0) {
  const r = fieldEdgeR(Math.cos(a), Math.sin(a)) + off;
  return { x: CASTLE_FIELD.x + Math.cos(a) * r, z: CASTLE_FIELD.z + Math.sin(a) * r };
}
export function castleFieldD(x: number, z: number) {
  const dx = x - CASTLE_FIELD.x;
  const dz = z - CASTLE_FIELD.z;
  return CASTLE_FIELD.r + Math.hypot(dx, dz) - fieldEdgeR(dx, dz);
}
/** Field relief: one long slope up to a high flat plateau (west), and a few hollows. Zero near the castle. */
export const FIELD_PLATEAU = { x: -112, z: 90, top: 16, foot: 54, h: 12 };
export const FIELD_HOLLOWS = [
  { x: -40, z: 128, r: 13, d: 2.2 },
  { x: 120, z: 112, r: 16, d: 2.4 },
  { x: 60, z: 128, r: 14, d: 2.0 },
];
export function fieldShape(x: number, z: number) {
  return fieldShapeBase(x, z) + groundRelief(x, z) - keepBrookCarve(x, z);
}
function fieldShapeBase(x: number, z: number) {
  const fx = x - CASTLE_FIELD.x;
  const fz = z - CASTLE_FIELD.z;
  const n = (fx * fx + fz * fz) / fieldBaseR(fx, fz) ** 2;
  if (n > 1.05) return 0;
  let y = 0;
  const P = FIELD_PLATEAU;
  const d = Math.hypot(x - P.x, z - P.z);
  if (d < P.top) y += P.h;
  else if (d < P.foot) {
    const u = 1 - (d - P.top) / (P.foot - P.top);
    y += P.h * u * u * (3 - 2 * u);
  }
  for (const H of FIELD_HOLLOWS) {
    const e = Math.hypot(x - H.x, z - H.z);
    if (e < H.r) {
      const u = 1 - e / H.r;
      y -= H.d * u * u * (3 - 2 * u);
    }
  }
  // Fade out toward the tree ring so the trunks stand on the old ground.
  return n < 0.85 ? y : y * Math.max(0, (1.05 - n) / 0.2);
}
/**
 * Run 331 GROUND_RELIEF: small and medium scale shape on top of everything (see groundRelief.ts). The two masks are
 * worked out once per 3 m corner (cached, bilinear in between) so the ground is cheap to ask for:
 *   roll : 0 on house pads, paths, water, the village green, the keep and its moat, the coast and the volcano.
 *   feat : the same, wider, plus clear of every named point of interest (potholes and piles stay out of the way).
 */
const RM_CELL = 3;
const rmCache = new Map<number, [number, number]>();
let rmRev = -1;
let rmPoi: Map<number, { x: number; z: number }[]> | null = null;
let reliefLive = false;
function poiBuckets() {
  if (rmPoi) return rmPoi;
  const m = new Map<number, { x: number; z: number }[]>();
  const add = (x: number, z: number) => {
    const k = Math.floor(x / 16) * 4096 + Math.floor(z / 16);
    const l = m.get(k);
    if (l) l.push({ x, z });
    else m.set(k, [{ x, z }]);
  };
  const ns = SELF as unknown as Record<string, unknown>;
  for (const key of Object.keys(ns)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) continue;
    const v = ns[key] as { x?: unknown; z?: unknown } | undefined;
    if (v && typeof v === "object" && typeof v.x === "number" && typeof v.z === "number" && Number.isFinite(v.x) && Number.isFinite(v.z)) add(v.x, v.z);
  }
  for (const p of EXTRA_FLAT) add(p.x, p.z);
  rmPoi = m;
  return m;
}
/** Places outside field.ts that must stay level (islands' caves, towers, lookouts, the cave mouth...). */
const EXTRA_FLAT: { x: number; z: number }[] = [
  { x: CAVE_AT.x, z: CAVE_AT.z },
  { x: ISLE_MOUTH.x, z: ISLE_MOUTH.z },
  { x: WAY.x, z: WAY.z },
  ...WAYSTONES.map((w) => ({ x: w.x, z: w.z })),
];
function nearPoi(x: number, z: number, reach: number) {
  const B = poiBuckets();
  const cx = Math.floor(x / 16);
  const cz = Math.floor(z / 16);
  let best = Infinity;
  for (let i = cx - 1; i <= cx + 1; i++)
    for (let j = cz - 1; j <= cz + 1; j++) {
      const l = B.get(i * 4096 + j);
      if (!l) continue;
      for (const p of l) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < best) best = d;
      }
    }
  return best < reach ? best : Infinity;
}
function distToPolylines(x: number, z: number): number {
  let best = Infinity;
  const run = (pts: readonly (readonly [number, number])[], half: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]) - half;
      if (d < best) best = d;
    }
  };
  for (const r of PATH_RUNS) run(r.pts, r.half);
  if (ISLAND_ON) {
    run(ISLE_SLED_PATH, ISLE_SLED_PATH_HALF);
    run(ISLE_DEEP_PATH, ISLE_DEEP_PATH_HALF);
    run(ISLE_WAY_PATH, ISLE_WAY_PATH_HALF);
    run(ISLE_OLDROOT_PATH, ISLE_OLDROOT_PATH_HALF);
  }
  return best;
}
function reliefMaskAt(x: number, z: number): [number, number] {
  let roll = 1;
  let feat = 1;
  const both = (v: number) => {
    roll = Math.min(roll, v);
    feat = Math.min(feat, v);
  };
  // Paths stay flat and walkable (with a few metres of verge), likewise the packed-earth keep road.
  const pd = distToPolylines(x, z);
  if (pd < 6) {
    roll = Math.min(roll, reliefRamp(0.5, 6, pd) * 0.9 + 0.1 * (pd > 0 ? 1 : 0));
    feat = Math.min(feat, reliefRamp(1.5, 8, pd));
  }
  if (z > VZ + 10 && z < KEEP_Z - 8) {
    const kr = Math.abs(x + Math.sin(z * 0.045) * 1.6);
    if (kr < 9) both(reliefRamp(3, 9, kr));
  }
  // House pads (every town), with a skirt.
  for (const p of housePads()) {
    const dx = Math.abs(x - p.x) - p.hx;
    const dz = Math.abs(z - p.z) - p.hz;
    if (dx > 9 || dz > 9) continue;
    const d = Math.hypot(Math.max(0, dx), Math.max(0, dz));
    roll = Math.min(roll, reliefRamp(0.5, 7, d));
    feat = Math.min(feat, reliefRamp(3, 11, d));
  }
  // Oakstead's green and the keep crown.
  const vd = Math.hypot(x - VX, z - VZ);
  if (vd < VR + 14) {
    roll = Math.min(roll, reliefRamp(VR - 6, VR + 14, vd) * 0.5 + 0.12);
    feat = Math.min(feat, reliefRamp(VR - 4, VR + 14, vd));
  }
  const kd = Math.hypot(x, z - KEEP_Z);
  if (kd < 62) both(reliefRamp(40, 62, kd));
  // Water: rivers, creeks, ponds, the moat. Banks and beds keep their own carved shape.
  const wu = waterU(x, z, 3.4);
  if (wu > 0.02) both(1 - reliefRamp(0.04, 0.5, wu));
  const cu = creekU(x, z);
  if (cu > 0.02) both(1 - reliefRamp(0.02, 0.4, cu));
  const pu = pondU(x, z);
  if (pu > 0.01) both(1 - reliefRamp(0.01, 0.2, pu));
  const mu = moatRing(x, z);
  if (mu > 0) both(0);
  // The keep-road brook and its bridge keep their own shaped banks.
  if (x > KEEP_BROOK.x0 - 12 && x < KEEP_BROOK.x1 + 12) both(reliefRamp(KEEP_BROOK.bank + 0.6, KEEP_BROOK.bank + 7, Math.abs(z - keepBrookZ(x))));
  both(reliefRamp(4, 11, Math.hypot(x - WOW_BRIDGE.x, z - WOW_BRIDGE.z)));
  // Ringhold (Run 330): the walled city floor and its gate aprons stay level.
  both(reliefRamp(WALL_OUT + GATE_DEPTH, WALL_OUT + GATE_DEPTH + 14, Math.hypot(x - CITY.x, z - CITY.z)));
  // The island: nothing in the sea, on beaches, up the big mountains, in the canyon or on the volcano.
  if (ISLAND_ON) {
    const q = coastQ(x, z);
    if (q > 0.74) both(1 - reliefRamp(0.74, 0.86, q));
    if (coreKeep(x, z) < 1) {
      const b = islandBiome(x, z);
      both(1 - 0.6 * b.mount);
      both(1 - 0.9 * b.mesa);
      // Ember Peak (north-west corner, NUM-8): lava pools sit at fixed levels, so the volcano stays as authored.
      // Run 330: masked out to the cone's real edge (volcanoW reaches 0 at r*1.3; pools sit out to ~r*0.9).
      both(reliefRamp(VOLCANO.r * 1.3, VOLCANO.r * 1.7, Math.hypot(x - VOLCANO.x, z - VOLCANO.z)));
      for (const L of LOOKOUTS) both(reliefRamp(L.r * 1.2, L.r * 3, Math.hypot(x - L.x, z - L.z)));
      both(reliefRamp(WIND_CLIFF.rOut, WIND_CLIFF.rOut + 14, Math.hypot(x - WIND_CLIFF.x, z - WIND_CLIFF.z)));
    }
  }
  // Points of interest (named spots in this file): keep potholes and piles at least a few metres off them.
  const np = nearPoi(x, z, 9);
  if (np < 9) feat = Math.min(feat, reliefRamp(3, 9, np));
  return [Math.max(0, roll), Math.max(0, feat)];
}
function reliefMask(ix: number, iz: number): [number, number] {
  if (rmRev !== TERRAIN_REV) {
    rmCache.clear();
    rmRev = TERRAIN_REV;
  }
  const k = (ix + 32768) * 65536 + (iz + 32768);
  let v = rmCache.get(k);
  if (!v) {
    v = reliefMaskAt(ix * RM_CELL, iz * RM_CELL);
    if (rmCache.size > 700000) rmCache.clear();
    rmCache.set(k, v);
  }
  return v;
}
/** Relief height (metres) at a point: noise times the bilinear mask. */
export function groundRelief(x: number, z: number): number {
  if (!reliefLive) return 0;
  const fx = x / RM_CELL;
  const fz = z / RM_CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const ux = fx - ix;
  const uz = fz - iz;
  const a = reliefMask(ix, iz);
  const b = reliefMask(ix + 1, iz);
  const c = reliefMask(ix, iz + 1);
  const d = reliefMask(ix + 1, iz + 1);
  const m = (i: 0 | 1) => (a[i] * (1 - ux) + b[i] * ux) * (1 - uz) + (c[i] * (1 - ux) + d[i] * ux) * uz;
  const mr = m(0);
  const mf = m(1);
  if (mr <= 0.001 && mf <= 0.001) return 0;
  // Heartland a touch calmer than the open island.
  const core = ISLAND_ON ? 0.8 + 0.2 * (1 - coreKeepR(x, z)) : 0.8;
  return (reliefRoll(x, z) * mr + reliefFeat(x, z) * mf + reliefSwell(x, z) * mf * mf) * core;
}
function coreKeepR(x: number, z: number) {
  return ISLAND_ON ? coreKeep(x, z) : 1;
}
export function groundReliefMask(x: number, z: number) {
  const fx = x / RM_CELL;
  const fz = z / RM_CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const ux = fx - ix;
  const uz = fz - iz;
  const a = reliefMask(ix, iz);
  const b = reliefMask(ix + 1, iz);
  const c = reliefMask(ix, iz + 1);
  const d = reliefMask(ix + 1, iz + 1);
  const m = (i: 0 | 1) => (a[i] * (1 - ux) + b[i] * ux) * (1 - uz) + (c[i] * (1 - ux) + d[i] * ux) * uz;
  return { roll: m(0), feat: m(1) };
}
void featOfCell;

/**
 * Run 471 WILD_LAND (Payton t1383u: "land needs to be mountains, hills, always always bumpy, only not as bumpy near
 * villages ... the world should be huge and mostly rocky"). Island only (browser), so node tests keep the old Field.
 *  hills     : 4 octaves, 190 m down to 12 m, about -6..+15 m.
 *  mountains : ridged peaks up to ~45 m, only in patches of open country far from anything authored.
 * Masked (wide soft skirts, so nothing becomes a cliff) off paths, house pads, water and lakes, named spots, Ringhold,
 * the old green and home wood, the keep hill, the coast and the island's own big shapes; calm round the new Oakstead
 * hill and softer in Oakstead Field / Sun Meadow (horse land, foe camps). Cached on a 3 m grid, bilinear between.
 */
const WL_CELL = 3;
const wlCache = new Map<number, number>();
const wlW = new Map<number, number>();
const wlB = new Map<number, number>();
let wlRev = -1;
function wn(x: number, z: number, s: number, ox: number, oz: number) {
  return vnoise(x / s + ox, z / s + oz) * 2 - 1;
}
export function wildRaw(x: number, z: number) {
  const hills = 9 * vnoise(x / 190 + 3.1, z / 190 - 7.7) - 3 + 4.6 * wn(x, z, 78, 1.7, 9.2) + 2.1 * wn(x, z, 31, -4.4, 2.6) + 0.8 * wn(x, z, 12, 8.8, -1.9);
  const zone = vnoise(x / 640 + 11.3, z / 640 - 4.1);
  const m = zone < 0.5 ? 0 : Math.min(1, (zone - 0.5) / 0.26);
  let mount = 0;
  if (m > 0) {
    const r1 = 1 - Math.abs(wn(x, z, 230, -2.2, 6.1));
    const r2 = 1 - Math.abs(wn(x, z, 92, 5.5, -3.3));
    mount = m * m * (3 - 2 * m) * (34 * r1 * r1 + 10 * r2 * r2);
  }
  return { hills, mount };
}
function wildMaskAt(x: number, z: number): [number, number] {
  let w = 1;
  const pd = distToPolylines(x, z);
  if (pd < 30) w = Math.min(w, reliefRamp(3, 30, pd));
  if (z > VZ + 10 && z < KEEP_Z - 8) {
    const kr = Math.abs(x + Math.sin(z * 0.045) * 1.6);
    if (kr < 30) w = Math.min(w, reliefRamp(6, 30, kr));
  }
  for (const p of housePads()) {
    const dx = Math.abs(x - p.x) - p.hx;
    const dz = Math.abs(z - p.z) - p.hz;
    if (dx > 36 || dz > 36) continue;
    w = Math.min(w, reliefRamp(6, 36, Math.hypot(Math.max(0, dx), Math.max(0, dz))));
  }
  const vd = Math.hypot(x - VX, z - VZ);
  if (vd < VR + 50) w = Math.min(w, reliefRamp(VR + 4, VR + 50, vd));
  const td = Math.hypot(x - TREE_TRUNK.x, z - TREE_TRUNK.z);
  if (td < 70) w = Math.min(w, reliefRamp(30, 70, td));
  const kd = Math.hypot(x, z - KEEP_Z);
  if (kd < 100) w = Math.min(w, reliefRamp(58, 100, kd));
  const wu = waterU(x, z, 26);
  if (wu > 0) w = Math.min(w, 1 - wu);
  const cu = creekU(x, z);
  if (cu > 0.01) w = Math.min(w, 1 - Math.min(1, cu * 2));
  const pu = pondU(x, z);
  if (pu > 0.001) w = Math.min(w, 1 - Math.min(1, pu * 3));
  for (const L of BIG_LAKES) w = Math.min(w, reliefRamp(L.r + 10, L.r + 50, Math.hypot(x - L.x, z - L.z)));
  w = Math.min(w, reliefRamp(POND.r + 8, POND.r + 40, Math.hypot(x - POND.x, z - POND.z)));
  w = Math.min(w, reliefRamp(WILD_POND.r + 8, WILD_POND.r + 40, Math.hypot(x - WILD_POND.x, z - WILD_POND.z)));
  w = Math.min(w, reliefRamp(WALL_OUT + GATE_DEPTH + 10, WALL_OUT + GATE_DEPTH + 70, Math.hypot(x - CITY.x, z - CITY.z)));
  const np = nearPoi(x, z, 28);
  if (np < 28) w = Math.min(w, reliefRamp(7, 28, np));
  // The north range and its foothills have their own authored shape.
  if (x > RANGE_X0 - 80 && x < RANGE_X1 + 80) {
    const rz = Math.abs(z - RANGE_Z);
    if (rz < RANGE_HALF + 80) w = Math.min(w, reliefRamp(RANGE_HALF + 10, RANGE_HALF + 80, rz));
  }
  // Oakstead Field / Sun Meadow: softer rolling land (horses, foe camps).
  const fd = castleFieldD(x, z);
  if (fd < CASTLE_FIELD.r + 60) w *= 0.35 + 0.65 * reliefRamp(CASTLE_FIELD.r - 10, CASTLE_FIELD.r + 60, fd);
  // The rebuilt Oakstead hill: only a little roughness round it.
  const oc = oakHillCalm(x, z);
  if (oc > 0) w *= 1 - 0.9 * oc;
  let mw = w;
  if (ISLAND_ON) {
    const q = coastQ(x, z);
    if (q > 0.55) w = Math.min(w, 1 - reliefRamp(0.55, 0.85, q));
    const b = islandBiome(x, z);
    w = Math.min(w, 1 - 0.75 * b.mount, 1 - b.mesa);
    w = Math.min(w, reliefRamp(VOLCANO.r * 1.3, VOLCANO.r * 1.9, Math.hypot(x - VOLCANO.x, z - VOLCANO.z)));
    for (const L of LOOKOUTS) w = Math.min(w, reliefRamp(L.r * 1.5, L.r * 5, Math.hypot(x - L.x, z - L.z)));
    w = Math.min(w, reliefRamp(WIND_CLIFF.rOut + 4, WIND_CLIFF.rOut + 40, Math.hypot(x - WIND_CLIFF.x, z - WIND_CLIFF.z)));
    w = Math.min(w, reliefRamp(DUSKSPIRE_SITE.rIn + 4, DUSKSPIRE_SITE.rOut + 36, Math.hypot(x - DUSKSPIRE_SITE.x, z - DUSKSPIRE_SITE.z)));
    w = Math.min(w, reliefRamp(ALDERHAVEN_SITE.rIn + 6, ALDERHAVEN_SITE.rOut + 44, Math.hypot(x - ALDERHAVEN_SITE.x, z - ALDERHAVEN_SITE.z)));
    mw = Math.min(mw, w);
  }
  // Mountains only well clear of everything (the mask squared), and not in the heartland middle.
  const cd = Math.hypot(x - RIDGE_C.x, z - RIDGE_C.z);
  mw = mw * mw * reliefRamp(260, 420, cd);
  return [Math.max(0, w), Math.max(0, mw)];
}
/**
 * Run 472 WILD_BUMPS pass 2: where the fine bumps and rock decor are allowed. Much tighter than the hills mask:
 * they fade out only within a few metres of paths, house pads, water, the village, named spots and authored shapes.
 */
function wildBumpMask(x: number, z: number): number {
  let w = 1;
  const pd = distToPolylines(x, z);
  if (pd < 10) w = Math.min(w, reliefRamp(2, 10, pd));
  if (z > VZ + 10 && z < KEEP_Z - 8) {
    const kr = Math.abs(x + Math.sin(z * 0.045) * 1.6);
    if (kr < 12) w = Math.min(w, reliefRamp(4, 12, kr));
  }
  for (const p of housePads()) {
    const dx = Math.abs(x - p.x) - p.hx;
    const dz = Math.abs(z - p.z) - p.hz;
    if (dx > 12 || dz > 12) continue;
    w = Math.min(w, reliefRamp(3, 12, Math.hypot(Math.max(0, dx), Math.max(0, dz))));
  }
  const vd = Math.hypot(x - VX, z - VZ);
  if (vd < VR + 22) w = Math.min(w, reliefRamp(VR + 2, VR + 22, vd));
  const td = Math.hypot(x - TREE_TRUNK.x, z - TREE_TRUNK.z);
  if (td < 30) w = Math.min(w, reliefRamp(10, 30, td));
  const kd = Math.hypot(x, z - KEEP_Z);
  if (kd < 75) w = Math.min(w, reliefRamp(56, 75, kd));
  const wu = waterU(x, z, 8);
  if (wu > 0) w = Math.min(w, 1 - wu);
  const cu = creekU(x, z);
  if (cu > 0.01) w = Math.min(w, 1 - Math.min(1, cu * 4));
  const pu = pondU(x, z);
  if (pu > 0.001) w = Math.min(w, 1 - Math.min(1, pu * 6));
  // Run 531 LAKE_DITCH: no wild knobs on the muddy bank slope (it reaches out to about 1.45 r).
  for (const L of BIG_LAKES) w = Math.min(w, reliefRamp(L.r * 1.45, L.r * 1.45 + 14, Math.hypot(x - L.x, z - L.z)));
  w = Math.min(w, reliefRamp(POND.r + 3, POND.r + 14, Math.hypot(x - POND.x, z - POND.z)));
  w = Math.min(w, reliefRamp(WILD_POND.r + 3, WILD_POND.r + 14, Math.hypot(x - WILD_POND.x, z - WILD_POND.z)));
  w = Math.min(w, reliefRamp(WALL_OUT + GATE_DEPTH + 3, WALL_OUT + GATE_DEPTH + 22, Math.hypot(x - CITY.x, z - CITY.z)));
  const np = nearPoi(x, z, 10);
  if (np < 10) w = Math.min(w, reliefRamp(2.5, 10, np));
  if (x > RANGE_X0 - 30 && x < RANGE_X1 + 30) {
    const rz = Math.abs(z - RANGE_Z);
    if (rz < RANGE_HALF + 30) w = Math.min(w, reliefRamp(RANGE_HALF + 4, RANGE_HALF + 30, rz));
  }
  if (ISLAND_ON) {
    const q = coastQ(x, z);
    if (q > 0.55) w = Math.min(w, 1 - reliefRamp(0.55, 0.85, q));
    const b = islandBiome(x, z);
    w = Math.min(w, 1 - 0.75 * b.mount, 1 - b.mesa);
    w = Math.min(w, reliefRamp(VOLCANO.r * 1.2, VOLCANO.r * 1.6, Math.hypot(x - VOLCANO.x, z - VOLCANO.z)));
    for (const L of LOOKOUTS) w = Math.min(w, reliefRamp(L.r * 1.2, L.r * 2.5, Math.hypot(x - L.x, z - L.z)));
    w = Math.min(w, reliefRamp(WIND_CLIFF.rOut + 2, WIND_CLIFF.rOut + 16, Math.hypot(x - WIND_CLIFF.x, z - WIND_CLIFF.z)));
    w = Math.min(w, reliefRamp(DUSKSPIRE_SITE.rIn + 2, DUSKSPIRE_SITE.rOut + 20, Math.hypot(x - DUSKSPIRE_SITE.x, z - DUSKSPIRE_SITE.z)));
    w = Math.min(w, reliefRamp(ALDERHAVEN_SITE.rIn + 4, ALDERHAVEN_SITE.rOut + 24, Math.hypot(x - ALDERHAVEN_SITE.x, z - ALDERHAVEN_SITE.z)));
  }
  const fd = castleFieldD(x, z);
  if (fd < CASTLE_FIELD.r + 30) w *= 0.55 + 0.45 * reliefRamp(CASTLE_FIELD.r - 10, CASTLE_FIELD.r + 30, fd);
  const oc = Math.max(oakHillCalm(x, z), siteHillCalm(x, z));
  if (oc > 0) w *= 1 - 0.85 * oc;
  return Math.max(0, w);
}
function wildCell(ix: number, iz: number) {
  if (wlRev !== TERRAIN_REV) {
    wlCache.clear();
    wlW.clear();
    wlB.clear();
    wlRev = TERRAIN_REV;
  }
  const k = (ix + 32768) * 65536 + (iz + 32768);
  let v = wlCache.get(k);
  if (v === undefined) {
    const x = ix * WL_CELL;
    const z = iz * WL_CELL;
    const [w, mw] = wildMaskAt(x, z);
    wlW.set(k, w);
    if (w <= 0.001 && mw <= 0.001) v = 0;
    else {
      const r = wildRaw(x, z);
      v = r.hills * w + r.mount * mw;
    }
    if (wlCache.size > 900000) {
      wlCache.clear();
      wlW.clear();
      wlB.clear();
    }
    wlCache.set(k, v);
    wlW.set(k, w);
    wlB.set(k, wildBumpMask(x, z));
  }
  return v;
}
/**
 * Run 472 WILD_BUMPS (Payton: "bumpy everywhere, lots of small rock bumps and outcrops"): fine detail on top of the
 * 3 m wild grid, scaled by the cached wild mask (so it fades out near paths, houses, water, villages and camps).
 * Small knobs (about 7 and 14 m wide, up to ~1.4 m), plus rocky outcrops (about 20 m patches, up to ~3.5 m, steep sided).
 */
export function wildBumps(x: number, z: number) {
  // Positive knobs at several sizes (about 26, 13 and 6 m across), plus ridged cracks and 20 m rock outcrops.
  const knob = (s: number, ox: number, oz: number, lo: number) => {
    const n = Math.max(0, (vnoise(x / s + ox, z / s + oz) - lo) / (1 - lo));
    return n * n * (3 - 2 * n);
  };
  const ridge = 1 - Math.abs(wn(x, z, 9, 12.7, 1.9));
  const o = vnoise(x / 21 + 7.7, z / 21 - 2.9);
  const outcrop = Math.pow(Math.max(0, (o - 0.58) / 0.42), 1.3) * (0.6 + 0.4 * ridge) * 3.6;
  const raw = 3.4 * knob(26, 3.3, -8.1, 0.28) + 2.4 * knob(13, -6.2, 4.4, 0.28) + 1.3 * knob(6.5, 5.1, 8.8, 0.3) + 0.7 * (ridge * ridge - 0.5) + outcrop - WILD_BUMP_OFF;
  // Soft cap: knobs average ~2 m, the tallest peak out near 4 m (and stay walkable).
  return raw > 3.2 ? 3.2 + (raw - 3.2) * 0.35 : raw;
}
const WILD_BUMP_OFF = 2.4;
function wildWBilinear(x: number, z: number) {
  const fx = x / WL_CELL;
  const fz = z / WL_CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const ux = fx - ix;
  const uz = fz - iz;
  const g = (a: number, b: number) => {
    wildCell(a, b);
    return wlB.get((a + 32768) * 65536 + (b + 32768)) ?? 0;
  };
  return (g(ix, iz) * (1 - ux) + g(ix + 1, iz) * ux) * (1 - uz) + (g(ix, iz + 1) * (1 - ux) + g(ix + 1, iz + 1) * ux) * uz;
}
/** The wild hills' lift (m) at a point, bilinear over the 3 m cache, plus the fine bumps. */
export function wildLift(x: number, z: number): number {
  const w = wildWBilinear(x, z);
  return wildLiftBase(x, z) + (w > 0.02 ? w * wildBumps(x, z) : 0);
}
function wildLiftBase(x: number, z: number): number {
  const fx = x / WL_CELL;
  const fz = z / WL_CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const ux = fx - ix;
  const uz = fz - iz;
  const a = wildCell(ix, iz);
  const b = wildCell(ix + 1, iz);
  const c = wildCell(ix, iz + 1);
  const d = wildCell(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}
/** 0..1 how freely bumps and rock decor may sit here (tight mask: only near paths, houses, water, villages). */
export function wildBumpAt(x: number, z: number): number {
  return ISLAND_ON ? wildWBilinear(x, z) : 0;
}
function wildWAt(x: number, z: number): number {
  const ix = Math.round(x / WL_CELL);
  const iz = Math.round(z / WL_CELL);
  wildCell(ix, iz);
  return wlW.get((ix + 32768) * 65536 + (iz + 32768)) ?? 0;
}
/** 0..1 how rocky the open land is here (for the ground paint): high wild ground, steep wild slopes, rocky patches. */
export function wildRock(x: number, z: number, slope: number): number {
  if (!ISLAND_ON) return 0;
  const w = Math.max(wildWAt(x, z), wlB.get((Math.round(x / WL_CELL) + 32768) * 65536 + (Math.round(z / WL_CELL) + 32768)) ?? 0);
  const steepRock = Math.max(0, Math.min(1, (slope - 0.3) / 0.25));
  if (w < 0.05) return steepRock;
  const lift = wildLift(x, z);
  const patch = vnoise(x / 46 + 2.2, z / 46 - 5.1);
  let r = Math.max(0, Math.min(1, (lift - 4) / 10)) * 0.9;
  r = Math.max(r, Math.max(0, Math.min(1, (slope - 0.18) / 0.22)));
  r = Math.max(r, Math.max(0, Math.min(1, (patch - 0.3) * 3.0)) * 0.9);
  // Run 472: bumpy ground is rocky ground (rock knobs and outcrops); grass stays in flatter spots.
  r = Math.max(r, Math.max(0, Math.min(1, (wildBumps(x, z) - 0.2) / 1.0)) * 0.85);
  return r * Math.min(1, w * 1.6);
}

/** Inside Oakstead Field, `pad` metres past the ring counts as inside too. */
export function inCastleField(x: number, z: number, pad = 0) {
  return castleFieldD(x, z) < CASTLE_FIELD.r + pad;
}

const ORCHARD_TREE_OLD = { x: -24.2, z: -80.8 };
export const ORCHARD_TREE = vWorld(ORCHARD_TREE_OLD.x, ORCHARD_TREE_OLD.z);
/** Ladder stands clear of the canopy so Mira’s head never sits in the leaves. */
export const ORCHARD_LADDER = {
  x: ORCHARD_TREE.x + 0.58,
  z: ORCHARD_TREE.z,
};
export const ORCHARD_LADDER_YAW = Math.PI / 2;
/** Ground spot in front of the rails — never on the rungs. */
export const ORCHARD_STAND = {
  x: ORCHARD_TREE.x + 1.85,
  z: ORCHARD_TREE.z,
};

export const ECHO_GLADE = { x: 136, z: 12 }; // Run 51: was (380, 48), outside the ridge (unreachable)
export const COW_PAD = { x: -360, z: -36 };
export const FAIRY_RING = { x: 124, z: 72 }; // Run 51: was (430, 270), outside the ridge (unreachable)
export const PICNIC_AT = { x: 88, z: 360 };
export const FAR_POND = { x: -248, z: 310 };
export const LONELY_CHEST = { x: 640, z: -380 };
export const KEEP_OUT = { x: 48, z: 490 };
export const PIG_AT = { x: 168, z: -430 };
export const BALLOON_AT = { x: -430, z: 150 };
export const BOTTLE_AT = { x: FAR_POND.x + 10.4, z: FAR_POND.z + 3.2 };
export const GOAT_AT = { x: -560, z: -180 };
export const SHROOM_AT = { x: 330, z: 330 };
export const BEE_AT = vWorld(-22, -78);
export const CRATE_AT = vWorld(6, -110);
export const BELL_AT = vWorld(3.2, -72);
export const KITE_AT = { x: 210, z: -520 };
export const RABBIT_AT = { x: -168, z: 230 };
export const CAMP_AT = { x: -116, z: 24 }; // Run 51: was (-620, 170), outside the ridge (unreachable); the abandoned camp
export const SHEEP_AT = { x: 248, z: 168 };
export const SNOW_AT = { x: -70, z: 680 };
export const STAR_HILL = { x: 510, z: 390 };
export const GIANT_AT = { x: -290, z: 530 };
export const ICE_AT = { x: SNOW_AT.x + 22, z: SNOW_AT.z - 12 };
export const OWL_AT = { x: 40, z: 160 };
export const BUSH_AT = { x: 490, z: -70 };
export const TALK_TREE = { x: 355, z: 40 };
export const FLAG_AT = { x: 730, z: 210 };
export const DESERT_AT = { x: 258, z: -120 }; // Run 177 FIELD_HUB: was (710,-450) outside the ring (warp/void); SE dunes pocket past the cut
export const LOG_AT = { x: -280, z: -380 };
export const WIND_HILL = { x: -1080, z: 90 };
export const MOON_POND = { x: 1080, z: 720 };
export const LOST_CART = { x: -920, z: -860 };
export const HAT_ROCK = { x: 260, z: -1120 };
export const BALL_AT = { ...vPull(VX + 10.4, VZ + 9.2) };
export const SNEEZE_TREE = { ...vPull(VX + 48, VZ - 26) };
export const MOLE_AT = { ...vPull(VX + 22, VZ + 28) };
export const SHY_AT = { ...vPull(VX - 14, VZ + 20) };
export const TINY_HOLE = { x: GIANT_AT.x - 7.4, z: GIANT_AT.z + 5.2 };
export const BARREL_AT = { ...vPull(VX + 18.4, VZ + 7.6) };
export const PUMPKIN_AT = { ...vPull(VX - 24.2, VZ - 12.8) };
export const ECHO_ROCK = { x: -640, z: 480 };
export const SCARECROW_AT = { x: 188, z: -92 };
export const GEYSER_AT = { x: 1480, z: -220 };
export const LIGHT_AT = { x: 80, z: -1720 };
export const FACE_AT = { x: -1560, z: 380 };
export const FOX_AT = { x: 920, z: 1080 };
export const MAIL_NOWHERE = { x: -1520, z: -980 };
export const RED_SHROOM = { x: 640, z: -920 };
export const PLANE_AT = { x: -180, z: 1480 };
export const GHOST_BENCH = { x: -880, z: 980 };
export const PAINT_DOOR = { x: -420, z: -1480 };
export const CONCH_AT = { x: 1580, z: 180 };
export const BEAN_AT = { x: 1680, z: 520 };
export const POTATO_AT = { x: -340, z: 820 };
export const SEE_AT = { ...vPull(VX - 8.2, VZ + 14.4) };
export const WHOOP_AT = { ...vPull(VX + 6.2, VZ - 18.4) };
export const BANANA_AT = { ...vPull(4, -48) };
export const LEMON_AT = { ...vPull(VX + 28.4, VZ + 4.2) };
export const DANDELION_AT = { ...vPull(VX - 30.2, VZ + 16.4) };
export const SWING_AT = { ...vPull(VX - 40.2, VZ - 8.4) };
export const CLOVER_AT = { ...vPull(VX + 36.2, VZ + 22.4) };
export const SLEEP_GIANT = { x: -2200, z: -180 };
export const STONE_RING = { x: 420, z: 2480 };
export const MIRROR_LAKE = { x: -2100, z: 1320 };
export const CANNON_AT = { x: 18, z: 78 };
export const FOSSIL_AT = { x: 2100, z: -860 };
export const SWORD_STONE = { x: -780, z: 1680 };
export const HAMMOCK_AT = { ...vPull(VX + 22.4, VZ - 32.2) };
export const WET_PAINT = { ...vPull(VX + 14.2, VZ - 38.6) };
export const CRAB_AT = { x: 1640, z: 140 };
export const VANE_AT = { ...vPull(VX + 4.2, VZ + 38.4) };
/** Climbable lookout just north-west of Oakstead — the vale is huge from the deck. */
export const LOOK_AT = { ...vPull(VX - 32, VZ + 64) };
export const LOOK_LADDER = { x: LOOK_AT.x, z: LOOK_AT.z - 1.92 };
export const LOOK_LADDER_YAW = Math.PI;
/** Giant oak west of Oakstead — you see it from the deck. */
export const ELDER_OAK = { ...vPull(VX - 76, VZ + 2) };
/** Stone watch on the east hill. Door is shut. */
export const WATCH_SPIRE = { ...vPull(VX + 78, VZ - 8) };
/** Horned mountain behind the keep. You can walk it. */
export const HORN_PEAK = { x: 92, z: 214 };
/** Night-glow glade west of the lookout. */
export const GLOW_GLADE = { ...vPull(VX - 62, VZ + 62) };
/** Abandoned cart on the keep road. */
export const WOW_CART = { ...vPull(4.6, VZ + 24) };
/** Broken span on the keep road. */
export const WOW_BRIDGE = { x: 0.2, z: -10 };
/** Quiet sun-shaft clearing between home and town. */
export const WOW_CLEAR = { ...vPull(VX - 20, VZ - 36) };
/** Giant fork south of town — you see it from the first step. */
export const SPIRE_AT = { ...vPull(VX + 6, VZ - 78) };
export const SPIRE_LADDER = { x: SPIRE_AT.x, z: SPIRE_AT.z + 2.2 };
export const SPIRE_LADDER_YAW = 0;
export const LAUNDRY_AT = { ...vPull(VX + 20.4, VZ - 14.8) };
export const BOUNCE_AT = { x: 186, z: -72 };
export const WHALE_AT = { x: -3180, z: 880 };
export const NEEDLE_AT = { x: 2760, z: 2080 };
export const CLOUD_PIER = { x: -160, z: 3460 };
export const ICE_CROWN = { x: -60, z: -3360 };
export const SAND_SHIP = { x: 3380, z: -400 };
/** Gale's balloon. Run 100: moved from Oakstead (VX + 2.2, VZ - 12) out to the open meadow of the east field (by the old ruin), seen from Oakstead and the spawn. */
export const RIDE_AT = { x: 148, z: -40 };
export const BALLOON_TRIPS: { name: string; x: number; z: number; cost: number }[] = [
  { name: "the fork", x: SPIRE_AT.x, z: SPIRE_AT.z, cost: 10 },
  { name: "the lookout", x: LOOK_AT.x, z: LOOK_AT.z, cost: 8 },
  { name: "the giant", x: SLEEP_GIANT.x, z: SLEEP_GIANT.z, cost: 15 },
  { name: "the snow hill", x: SNOW_AT.x, z: SNOW_AT.z, cost: 15 },
  { name: "town", x: RIDE_AT.x, z: RIDE_AT.z, cost: 8 },
];
export const SOCK_PEAK = { x: -4100, z: -2360 };
export const CLOCK_WOOD = { x: 2720, z: -3180 };
export const FLOWER_SEA = { x: 4180, z: 1540 };
export const SNORE_HILL = { x: -2920, z: 3180 };
export const RAINBOW_ARCH = { x: 1540, z: 4180 };
export const ANT_TABLE = { x: -3520, z: -2680 };
export const BIRD_STACK = { x: 540, z: 4560 };
export const LOST_SHOE = { x: 4560, z: -720 };
export const FOOT_AT = { ...vPull(VX - 10.4, VZ + 6) };
export const PUSH_AT = { ...vPull(VX + 8.6, VZ - 10) };
export const MILL_AT = vWorld(2, -116);
export const BREAD_HILL = { x: -4800, z: 920 };
export const EDGE_MAIL = { x: 36, z: 6680 };
export const STAIR_NONE = { x: 5600, z: 2100 };
export const CHESS_AT = { x: -1680, z: 5380 };
export const EAST_LAKE = { x: 5080, z: -2580 };
export const DOOR_FIELD = { x: -5380, z: -1180 };
export const YOU_COMPASS = { x: 2780, z: 5180 };
export const CONE_AT = { ...vPull(VX + 5.2, VZ + 11) };
export const PIANO_AT = { x: -6200, z: 1800 };
export const SPOON_AT = { x: 7200, z: -1400 };
export const BOAT_AT = { x: 120, z: 7900 };
export const CAT_AT = { x: -7200, z: -2200 };
export const WISH_AT = { x: 6400, z: 4200 };
export const CART_AT = { ...vPull(VX + 7.6, VZ + 9.2) };
export const CUP_AT = { x: 8800, z: 800 };
export const UMBRELLA_AT = { x: -8800, z: 400 };
export const SLIDE_AT = { x: 280, z: -8800 };
export const HAT_FAR = { x: -280, z: 9200 };
export const WHOOP_AT_TOWN = { ...vPull(VX - 6.2, VZ + 12) };
export const CHEESE_AT = { ...vPull(VX + 11.2, VZ + 6) };
export const SANDWICH_AT = { x: 2400, z: -6400 };
export const BOUNCE_HOUSE = { x: -2400, z: 6400 };
export const CARD_AT = { x: 7600, z: 5200 };

export const HF_SIZE = 52000;
export const HF_SEGS = 220;
export const HF_OX = 0;
export const HF_OZ = -80;

/** Analytic terrain. Used to bake the playable heightfield and for far lands. */
function terrainY(x: number, z: number): number {
  const hill = (cx: number, cz: number, r: number, h: number) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d >= r) return 0;
    const u = 1 - d / r;
    return u * u * (3 - 2 * u) * h;
  };
  const plateau = (cx: number, cz: number, rIn: number, rOut: number, h: number) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d >= rOut) return 0;
    if (d <= rIn) return h;
    const u = 1 - (d - rIn) / Math.max(0.01, rOut - rIn);
    return u * u * (3 - 2 * u) * h;
  };
  let y =
    Math.sin(x * 0.016) * 1.15 +
    Math.cos(z * 0.013) * 1.25 +
    Math.sin(x * 0.038 + z * 0.029) * 0.55 +
    Math.cos(x * 0.007 + z * 0.009) * 0.85 +
    Math.sin(x * 0.055 - z * 0.041) * 0.28;
  // Castle sits far north of town on a long hill with a flat crown.
  // Road fills the gap up to the plateau — never stacks on top (that made a cliff).
  const keepPlat = plateau(0, KEEP_Z, 46, 68, 17.4);
  y += keepPlat;
  {
    const z0 = VZ + 52;
    const z1 = KEEP_Z - 46;
    if (z > z0 && z < z1) {
      const along = (z - z0) / Math.max(0.01, z1 - z0);
      const rise = along * along * (3 - 2 * along) * 17.4;
      const half = 16 + along * 20;
      const dx = Math.abs(x);
      if (dx < half) {
        const side = 1 - dx / half;
        const road = rise * side * side * (3 - 2 * side);
        y += Math.max(0, road - keepPlat);
      }
    }
  }
  // The east river comes out of a rocky seep, not out of the lawn.
  y += hill(86, 62, 20, 5.4);
  y -= hill(86, 46, 7.2, 1.05);
  // Ring of wooded hills around the village green (leave a gap toward the keep).
  const ring: [number, number, number, number][] = [
    [0.85, 78, 28, 10.4],
    [1.28, 88, 32, 12.6],
    [1.72, 74, 26, 9.2],
    [2.18, 86, 30, 11.4],
    [2.62, 80, 28, 10.0],
    [3.08, 92, 34, 13.2],
    [3.52, 76, 26, 9.0],
    [3.98, 88, 30, 11.8],
    [4.42, 82, 28, 10.6],
    [4.88, 90, 32, 12.2],
    [5.32, 78, 26, 9.4],
    [5.72, 84, 28, 10.8],
  ];
  for (const [a, dist, r, h] of ring) {
    const hx = VX + Math.sin(a) * dist;
    const hz = VZ + Math.cos(a) * dist;
    if (Math.hypot(hx, hz - KEEP_Z) < 52) continue;
    y += hill(hx, hz, r, h);
  }
  y += hill(HILL_W.x, HILL_W.z, 32, 11.8);
  y += hill(HILL_E.x, HILL_E.z, 34, 12.4);
  y += hill(HILL_S.x, HILL_S.z, 36, 13.0);
  y += hill(VX - 58, VZ - 58, 28, 10.2);
  y += hill(HILL_SE.x, HILL_SE.z, 28, 10.6);
  y += hill(-78, -345, 52, 10.5);
  y += hill(88, -360, 48, 9.6);
  y += hill(-8, -410, 64, 13.5);
  y += hill(120, 36, 36, 6.2);
  y += hill(-110, 28, 32, 5.2);
  {
    const d = Math.hypot(x - 72, z + 40);
    const wobble = 1 + 0.18 * Math.sin(x * 0.48) + 0.14 * Math.cos(z * 0.4);
    if (d < 9.4 * wobble) {
      const u = 1 - d / (9.4 * wobble);
      y -= u * u * 4.2;
    }
  }
  y += hill(ECHO_GLADE.x, ECHO_GLADE.z, 32, 2.5);
  y += hill(COW_PAD.x, COW_PAD.z, 36, 1.8);
  y += hill(FAIRY_RING.x, FAIRY_RING.z, 28, 2.2);
  y += hill(PICNIC_AT.x, PICNIC_AT.z, 26, 2.4);
  y += hill(FAR_POND.x, FAR_POND.z, 34, 1.6);
  y += hill(LONELY_CHEST.x, LONELY_CHEST.z, 30, 2.8);
  y += hill(KEEP_OUT.x, KEEP_OUT.z, 22, 1.9);
  y += hill(PIG_AT.x, PIG_AT.z, 24, 1.7);
  y += hill(BALLOON_AT.x, BALLOON_AT.z, 26, 2.4);
  y += hill(GOAT_AT.x, GOAT_AT.z, 26, 2.0);
  y += hill(SHROOM_AT.x, SHROOM_AT.z, 22, 1.6);
  y += hill(KITE_AT.x, KITE_AT.z, 28, 2.6);
  y += hill(RABBIT_AT.x, RABBIT_AT.z, 22, 1.5);
  y += hill(CAMP_AT.x, CAMP_AT.z, 26, 2.1);
  y += hill(SHEEP_AT.x, SHEEP_AT.z, 24, 1.8);
  y += hill(SNOW_AT.x, SNOW_AT.z, 36, 3.4);
  y += hill(STAR_HILL.x, STAR_HILL.z, 30, 3.0);
  y += hill(GIANT_AT.x, GIANT_AT.z, 24, 1.7);
  y += hill(ICE_AT.x, ICE_AT.z, 20, 0.6);
  y += hill(OWL_AT.x, OWL_AT.z, 22, 2.2);
  y += hill(BUSH_AT.x, BUSH_AT.z, 20, 1.6);
  y += hill(FLAG_AT.x, FLAG_AT.z, 26, 3.6);
  y += hill(DESERT_AT.x, DESERT_AT.z, 40, 1.2);
  y += hill(BELL_AT.x, BELL_AT.z, 18, 1.4);
  y += hill(LOG_AT.x, LOG_AT.z, 22, 1.6);
  y += hill(WIND_HILL.x, WIND_HILL.z, 54, 16.8);
  y -= hill(MOON_POND.x, MOON_POND.z, 36, 4.6);
  y += hill(LOST_CART.x, LOST_CART.z, 28, 2.2);
  y += hill(HAT_ROCK.x, HAT_ROCK.z, 36, 8.4);
  y += hill(GEYSER_AT.x, GEYSER_AT.z, 32, 4.8);
  y += hill(LIGHT_AT.x, LIGHT_AT.z, 48, 18.4);
  y += hill(FACE_AT.x, FACE_AT.z, 70, 22.0);
  y += hill(FOX_AT.x, FOX_AT.z, 34, 3.6);
  y += hill(MAIL_NOWHERE.x, MAIL_NOWHERE.z, 28, 2.4);
  y += hill(RED_SHROOM.x, RED_SHROOM.z, 26, 2.2);
  y += hill(PLANE_AT.x, PLANE_AT.z, 40, 9.6);
  y += hill(GHOST_BENCH.x, GHOST_BENCH.z, 30, 2.8);
  y += hill(PAINT_DOOR.x, PAINT_DOOR.z, 44, 10.4);
  y += hill(CONCH_AT.x, CONCH_AT.z, 36, 3.2);
  y += hill(BEAN_AT.x, BEAN_AT.z, 28, 2.0);
  y += hill(POTATO_AT.x, POTATO_AT.z, 22, 1.8);
  y += hill(SLEEP_GIANT.x, SLEEP_GIANT.z, 90, 16.4);
  y += hill(STONE_RING.x, STONE_RING.z, 48, 3.2);
  y -= hill(MIRROR_LAKE.x, MIRROR_LAKE.z, 40, 5.2);
  y += hill(FOSSIL_AT.x, FOSSIL_AT.z, 36, 4.4);
  y += hill(SWORD_STONE.x, SWORD_STONE.z, 34, 6.2);
  y += hill(LOOK_AT.x, LOOK_AT.z, 16, 5.6);
  y += hill(HORN_PEAK.x, HORN_PEAK.z, 52, 28.4);
  y += hill(SPIRE_AT.x, SPIRE_AT.z, 22, 8.4);
  y += hill(WHALE_AT.x, WHALE_AT.z, 110, 22.0);
  y += hill(NEEDLE_AT.x, NEEDLE_AT.z, 42, 8.4);
  y += hill(CLOUD_PIER.x, CLOUD_PIER.z, 64, 24.0);
  y += hill(ICE_CROWN.x, ICE_CROWN.z, 70, 20.4);
  y += hill(SAND_SHIP.x, SAND_SHIP.z, 52, 6.8);
  y += hill(VX + 2.2, VZ - 12, 7, 0.55); // the old balloon green in Oakstead (kept, the town sits on it)
  y += hill(SOCK_PEAK.x, SOCK_PEAK.z, 88, 26.0);
  y += hill(CLOCK_WOOD.x, CLOCK_WOOD.z, 58, 14.4);
  y += hill(FLOWER_SEA.x, FLOWER_SEA.z, 90, 8.2);
  y += hill(SNORE_HILL.x, SNORE_HILL.z, 96, 22.0);
  y -= hill(RAINBOW_ARCH.x, RAINBOW_ARCH.z, 48, 3.6);
  y += hill(ANT_TABLE.x, ANT_TABLE.z, 40, 4.2);
  y += hill(BIRD_STACK.x, BIRD_STACK.z, 52, 16.8);
  y += hill(LOST_SHOE.x, LOST_SHOE.z, 44, 7.2);
  y += hill(BREAD_HILL.x, BREAD_HILL.z, 80, 18.4);
  y += hill(EDGE_MAIL.x, EDGE_MAIL.z, 36, 4.2);
  y += hill(STAIR_NONE.x, STAIR_NONE.z, 40, 12.6);
  y += hill(CHESS_AT.x, CHESS_AT.z, 48, 16.0);
  y -= hill(EAST_LAKE.x, EAST_LAKE.z, 42, 4.8);
  y += hill(DOOR_FIELD.x, DOOR_FIELD.z, 38, 6.4);
  y += hill(YOU_COMPASS.x, YOU_COMPASS.z, 44, 5.2);
  y += hill(PIANO_AT.x, PIANO_AT.z, 56, 10.4);
  y += hill(SPOON_AT.x, SPOON_AT.z, 48, 8.6);
  y -= hill(BOAT_AT.x, BOAT_AT.z, 40, 3.8);
  y += hill(CAT_AT.x, CAT_AT.z, 70, 14.2);
  y += hill(WISH_AT.x, WISH_AT.z, 42, 7.4);
  y += hill(CUP_AT.x, CUP_AT.z, 48, 11.2);
  y += hill(UMBRELLA_AT.x, UMBRELLA_AT.z, 52, 16.4);
  y += hill(SLIDE_AT.x, SLIDE_AT.z, 70, 22.0);
  y += hill(HAT_FAR.x, HAT_FAR.z, 56, 12.8);
  y += hill(SANDWICH_AT.x, SANDWICH_AT.z, 40, 6.4);
  y += hill(BOUNCE_HOUSE.x, BOUNCE_HOUSE.z, 36, 4.2);
  y += hill(BOUNCE_AT.x, BOUNCE_AT.z, 18, 1.6);
  y += hill(1100, -80, 70, 14.2);
  y += hill(-1180, -200, 64, 13.4);
  y += hill(80, 1180, 72, 16.2);
  y += hill(-60, -1200, 68, 14.8);
  y += hill(1320, 420, 58, 12.6);
  y += hill(-1280, 480, 56, 12.0);
  y += hill(980, -980, 62, 13.0);
  y += hill(-1040, -640, 50, 11.4);
  y += hill(640, 1100, 48, 11.8);
  y += hill(-720, 1040, 52, 12.4);
  // Wide rolling country so the vale is a field, not a pocket green.
  {
    const valeR = Math.hypot(x - HF_OX, z - HF_OZ);
    if (valeR > 155 && valeR < 10000) {
      const u = Math.min(1, (valeR - 155) / 4200);
      y += u * u * (5.2 + 3.0 * Math.sin(x * 0.0055) * Math.cos(z * 0.0048));
    }
  }
  const wildHills: [number, number, number, number][] = [
    [268, 18, 48, 9.8],
    [-248, 52, 44, 8.6],
    [148, 252, 52, 11.4],
    [-172, 236, 46, 9.6],
    [348, -58, 40, 8.0],
    [-336, -22, 42, 8.4],
    [92, 352, 50, 10.8],
    [-48, -328, 46, 9.0],
    [318, 178, 42, 8.8],
    [-292, 192, 44, 9.2],
    [228, -328, 38, 7.4],
    [-196, -348, 42, 8.2],
    [402, -140, 36, 7.6],
    [-368, -168, 38, 7.8],
    [210, 300, 40, 8.4],
    [-220, 280, 38, 8.0],
    [520, 80, 54, 11.2],
    [-510, 60, 50, 10.4],
    [80, 460, 58, 12.6],
    [-90, -520, 52, 10.8],
    [580, -220, 46, 9.4],
    [-540, -260, 48, 9.8],
    [420, 380, 44, 10.2],
    [-380, 420, 46, 10.6],
    [680, 140, 50, 11.0],
    [-660, 180, 48, 10.4],
    [250, -560, 52, 10.2],
    [-240, -540, 46, 9.4],
    [720, -360, 42, 8.6],
    [-700, -300, 44, 8.8],
    [40, 640, 62, 14.8],
    [-620, 360, 40, 8.2],
    [560, 480, 38, 9.0],
    [900, 180, 58, 12.4],
    [-880, 220, 54, 11.6],
    [160, 920, 64, 13.8],
    [-140, -940, 60, 12.8],
    [1180, -280, 52, 11.2],
    [-1120, -360, 50, 10.8],
    [760, 820, 48, 11.4],
    [-800, 860, 46, 10.6],
    [1280, 120, 56, 12.0],
    [-1240, 60, 54, 11.8],
    [420, -1080, 58, 12.2],
    [-480, -1020, 52, 11.0],
    [1040, 540, 44, 10.4],
    [-980, 620, 46, 10.8],
    [1480, -220, 40, 8.6],
    [80, -1720, 54, 16.4],
    [-1560, 380, 62, 18.8],
    [920, 1080, 42, 9.2],
    [-1520, -980, 46, 9.6],
    [640, -920, 38, 8.2],
    [-180, 1480, 50, 11.4],
    [-880, 980, 40, 8.8],
    [-420, -1480, 48, 10.6],
    [1580, 180, 44, 9.0],
    [1680, 520, 40, 8.4],
    [1800, -640, 58, 12.2],
    [-1760, -400, 56, 11.8],
    [200, 1880, 64, 14.2],
    [-240, -1880, 60, 13.6],
    [-2200, -180, 80, 14.8],
    [420, 2480, 52, 8.6],
    [-2100, 1320, 56, 6.4],
    [2100, -860, 48, 9.4],
    [-780, 1680, 44, 8.8],
    [2400, 200, 62, 13.2],
    [-2400, 80, 60, 12.8],
    [200, 2600, 70, 15.4],
    [-160, -2500, 66, 14.6],
    [-3180, 880, 96, 18.4],
    [2760, 2080, 48, 9.2],
    [-160, 3460, 70, 20.8],
    [-60, -3360, 74, 18.6],
    [3380, -400, 56, 8.4],
    [3100, 1400, 60, 13.6],
    [-3000, -1600, 64, 14.2],
    [1200, 3200, 68, 15.0],
    [-1400, -3100, 62, 13.8],
    [-4100, -2360, 90, 22.4],
    [2720, -3180, 56, 13.6],
    [4180, 1540, 80, 10.2],
    [-2920, 3180, 88, 20.4],
    [1540, 4180, 54, 8.8],
    [-3520, -2680, 48, 9.4],
    [540, 4560, 58, 15.6],
    [4560, -720, 50, 9.8],
    [3800, 2800, 64, 14.4],
    [-3800, 1400, 60, 13.8],
    [800, -4200, 70, 15.2],
    [-800, 4200, 66, 14.6],
    [-4800, 920, 76, 16.8],
    [36, 6680, 40, 6.4],
    [5600, 2100, 48, 12.2],
    [-1680, 5380, 52, 14.6],
    [5080, -2580, 50, 8.4],
    [-5380, -1180, 46, 10.2],
    [2780, 5180, 48, 9.6],
    [6200, -800, 60, 13.4],
    [-6200, 400, 58, 12.8],
    [200, -6200, 66, 14.0],
    [-6200, 1800, 58, 11.6],
    [7200, -1400, 52, 10.4],
    [120, 7900, 46, 8.2],
    [-7200, -2200, 64, 13.4],
    [6400, 4200, 50, 9.8],
    [8000, 600, 56, 12.2],
    [-8000, -400, 54, 11.8],
    [-200, -8000, 62, 13.0],
    [8800, 800, 52, 11.4],
    [-8800, 400, 56, 14.2],
    [280, -8800, 68, 18.6],
    [-280, 9200, 54, 12.2],
    [14000, 400, 90, 20],
    [-14000, -280, 86, 18],
    [500, -14000, 96, 22],
    [-400, 14000, 88, 19],
    [16000, 1800, 80, 16],
    [-16000, 1200, 78, 15],
    [1800, 16000, 84, 17],
    [-1600, -16000, 82, 16],
    [12000, 12000, 76, 16],
    [-12000, -12000, 74, 15],
    [18000, -800, 70, 14],
    [-18000, 600, 70, 14],
    [22000, 800, 96, 22],
    [-22000, -600, 92, 20],
    [600, -22000, 110, 26],
    [-500, 22000, 100, 24],
  ];
  for (const [hx, hz, r, h] of wildHills) y += hill(hx, hz, r, h);
  {
    const keepD = Math.hypot(x, z - KEEP_Z);
    const dv = Math.hypot(x - VX, z - VZ);
    const rIn = 18;
    const rOut = 34;
    const towardKeep = z > VZ + 8 && Math.abs(x) < 24;
    const towardSouth = z < VZ - 6;
    const inPond = pondU(x, z) > 0.06;
    const pondWest = x < POND.x - 2 && Math.hypot(x - (POND.x - 20), z - POND.z) < 30;
    if (keepD > 40 && dv < rOut && !towardKeep && !towardSouth && !pondWest && !inPond) {
      const u = dv <= rIn ? 1 : 1 - (dv - rIn) / Math.max(0.01, rOut - rIn);
      const s = u * u * (3 - 2 * u);
      y = y * (1 - s) + VILLAGE_Y * s;
    }
  }
  // Rise west of the village pond so the pines sit on a grassy bank.
  y += hill(POND.x - 20, POND.z - 5, 20, 5.4);
  const pu = pondU(x, z);
  if (pu > 0) {
    const villagePond = Math.hypot((x - POND.x) / 1.1, (z - POND.z) / 0.82) < POND.r * 1.85;
    y -= pu * pu * (villagePond ? 1.18 : 1.45);
  }
  y = flattenHousePads(x, z, y);
  const pth = pathU(x, z);
  if (pth > 0) y -= pth * 0.08;
  return y;
}

const HF_N = HF_SEGS + 1;
/** Island Plan Phase 1: the island prototype (flag, off by default) bakes its own chunks, so it never mixes caches. */
export const TERRAIN_REV = 76 + (ISLAND_ON ? 1011 : 0);
let hfGrid: Float32Array | null = null;
let hfRev = -1;

function ensureHF() {
  if (hfGrid && hfRev === TERRAIN_REV) return hfGrid;
  const g = new Float32Array(HF_N * HF_N);
  hfGrid = g;
  hfRev = TERRAIN_REV;
  const step = HF_SIZE / HF_SEGS;
  const x0 = HF_OX - HF_SIZE / 2;
  const z0 = HF_OZ - HF_SIZE / 2;
  for (let j = 0; j < HF_N; j++) {
    for (let i = 0; i < HF_N; i++) {
      g[j * HF_N + i] = terrainY(x0 + i * step, z0 + j * step);
    }
  }
  return g;
}

/** Stay on the grass mesh — no walking off into the sky. */
export function clampPlayable(x: number, z: number) {
  const maxR = HF_SIZE * 0.47;
  const dx = x - HF_OX;
  const dz = z - HF_OZ;
  const d = Math.hypot(dx, dz);
  if (d <= maxR) return { x, z };
  const s = maxR / d;
  return { x: HF_OX + dx * s, z: HF_OZ + dz * s };
}

/** Brief 20 phase 9a: a temple floor that isn't flat everywhere (the Reed Crypt's pools); null = flat. */
let dungeonFloor: ((x: number, z: number) => number) | null = null;
export function setDungeonFloor(f: ((x: number, z: number) => number) | null) {
  dungeonFloor = f;
}

export function heightAt(x: number, z: number): number {
  if (live.dungeon) return dungeonFloor ? dungeonFloor(x, z) : 0;
  if (live.flat) return 0;
  if (live.house) return live.houseY || 0;
  // Brief 20 phase 5: Waystone Hollow's shaft opens mid-game, so it is not part of the cached height grid.
  if (inWayZone(x, z)) return wayHeight(x, z, live.wayHoleOpen);
  const ground = fieldHeight(x, z);
  if (onDrawbridge(x, z)) {
    const deck = drawbridgeDeckY();
    if (!live.swim || live.y > deck - 0.35) return Math.max(ground, deck);
  }
  if (onStreamBridge(x, z)) {
    const deck = streamBridgeDeck(x);
    if (!live.swim || live.y > deck - 0.35) return Math.max(ground, deck);
  }
  if (onKeepBridge(x, z)) {
    const deck = keepBridgeDeck(z);
    if (!live.swim || live.y > deck - 0.35) return Math.max(ground, deck);
  }
  // Run 391c: after the first Dash, the stone plank is solid ground over the cut.
  if (live.dashPlank && onDashPlank(x, z)) {
    const deck = dashPlankDeckY(fieldHeight);
    if (!live.swim || live.y > deck - 0.35) return Math.max(ground, deck);
  }
  // Run 393: after the first Spark jump, the shelf top and the vine stair are solid ground.
  if (live.sparkClimb && (onSparkShelf(x, z) || onSparkStairs(x, z))) {
    const bank = fieldHeight(FOOT.x, FOOT.z);
    const deck = onSparkShelf(x, z) ? bank + SHELF_H + 0.08 : sparkStairY(bank, z);
    if (!live.swim || live.y > deck - 0.35) return Math.max(ground, deck);
  }
  // NUM-8 VOLCANO_CORNER (Run 537): basalt stepping bridges over Ember Peak's lava rivers are solid deck.
  if (ISLAND_ON) {
    const bd = basaltBridgeDeck(x, z);
    if (bd != null && bd > ground && (!live.swim || live.y > bd - 0.35)) return bd;
  }
  const deck = live.deck;
  if (live.chainY != null) return Math.max(ground, live.chainY);
  if (deck && Math.hypot(x - deck.x, z - deck.z) < deck.r) return Math.max(ground, deck.y);
  return ground;
}

/**
 * Rolling hills around Oakstead. The baked height grid is far too coarse to hold them, so they ride on
 * top of it as smooth cosine swells — solid ground for walking, planting and drawing alike.
 */
export const MOUNDS: { x: number; z: number; r: number; h: number }[] = [
  { x: -62, z: VZ + 78, r: 40, h: 9.5 },
  { ...vPull(8, VZ + 92), r: 46, h: 11 },
  { x: 54, z: VZ + 82, r: 30, h: 7.5 },
  { x: -18, z: VZ + 108, r: 42, h: 10 },
  { x: 42, z: VZ + 118, r: 36, h: 8 },
  { x: ELDER_OAK.x, z: ELDER_OAK.z, r: 36, h: 8.4 },
  { x: WATCH_SPIRE.x, z: WATCH_SPIRE.z, r: 34, h: 9.2 },
  { x: 268, z: 18, r: 52, h: 11 },
  { x: -248, z: 52, r: 48, h: 10 },
  { x: 148, z: 252, r: 54, h: 12 },
  { x: -172, z: 236, r: 50, h: 10 },
  { x: -48, z: -328, r: 50, h: 10 },
  { x: 92, z: 214, r: 56, h: 14 },
];

export function moundLift(x: number, z: number) {
  let y = 0;
  for (const m of MOUNDS) {
    const dx = x - m.x;
    const dz = z - m.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= m.r * m.r) continue;
    const u = Math.cos((Math.sqrt(d2) / m.r) * Math.PI) * 0.5 + 0.5;
    const v = m.h * u;
    // Overlapping swells merge softly instead of stacking into a spike.
    y = y + v - (y * v) / 14;
  }
  if (y <= 0) return 0;
  // Building pads stay level: the swell dies away before it reaches a doorstep.
  for (const p of housePads()) {
    const dx = Math.abs(x - p.x) - p.hx;
    const dz = Math.abs(z - p.z) - p.hz;
    const d = Math.hypot(Math.max(0, dx), Math.max(0, dz));
    // Run 154 (Payton's "brown wall"): a fixed 9 m ease cut a 7-11 m swell into a near-vertical bank along the
    // village's north edge. The ease now widens with the swell's height, so it rolls down as a grassy hill (<~35°).
    const ease = Math.max(9, y * 3.2);
    if (d < ease) {
      const u = d / ease;
      y *= u * u * (3 - 2 * u);
    }
  }
  return y;
}

/** Water ring on the keep crown. The castle sits on dry land inside it. No wall. */
export const MOAT_IN = 18;
export const MOAT_OUT = 34;
/** 1 = bridge down (day), 0 = bridge up (night). */
export const moatGate = { down: 1 };

export function moatRing(x: number, z: number) {
  if (!CASTLE) return 0; // Run 471 NO_CASTLE: no moat without the castle
  const d = Math.hypot(x, z - KEEP_Z);
  const mid = (MOAT_IN + MOAT_OUT) * 0.5;
  const half = (MOAT_OUT - MOAT_IN) * 0.5;
  return Math.max(0, Math.min(1, 1 - Math.abs(d - mid) / (half + 0.15)));
}

/**
 * Run 116: water you can hear that is not the pond or the creek: the river, the east stream, the town drain, the
 * west brook and the castle moat. `amt` is a ready ambience level (squared falloff like the pond), `x/z` the
 * nearest water point for stereo pan.
 */
export function waterSoundAt(x: number, z: number): { amt: number; x: number; z: number } {
  const r = runNear(x, z, 16);
  let amt = r.u * r.u * r.level;
  let sx = r.px;
  let sz = r.pz;
  const d = Math.hypot(x, z - KEEP_Z);
  const off = d < MOAT_IN ? MOAT_IN - d : d > MOAT_OUT ? d - MOAT_OUT : 0;
  const mu = Math.max(0, 1 - off / 16);
  if (mu * mu * 0.3 > amt) {
    amt = mu * mu * 0.3;
    const k = d > 0.01 ? ((MOAT_IN + MOAT_OUT) * 0.5) / d : 0;
    sx = x * k;
    sz = KEEP_Z + (z - KEEP_Z) * k;
  }
  return { amt, x: sx, z: sz };
}

/** Run 33: arched stone bridge over the east stream (drawn in landmarks.tsx). */
/** Run 72: the east stream runs in two channels here (x~79-81 and ~87-91). The bridge used to end at 86.4 on the
 * strip between them, 1.4 m above it: crossing east dropped you into the second channel and nobody could ride back
 * up onto the deck. It now spans both and slopes from bank to bank (the banks differ by ~0.7 m). */
export const STREAM_BRIDGE = { z: -44, x0: 73.6, x1: 94, half: 1.45, arch: 0.7 };
export function onStreamBridge(x: number, z: number) {
  const B = STREAM_BRIDGE;
  return Math.abs(z - B.z) < B.half && x > B.x0 && x < B.x1;
}
export function streamBridgeDeck(x: number) {
  const B = STREAM_BRIDGE;
  const t = Math.max(0, Math.min(1, (x - B.x0) / (B.x1 - B.x0)));
  const ends = fieldHeight(B.x0, B.z) + (fieldHeight(B.x1, B.z) - fieldHeight(B.x0, B.z)) * t;
  return ends + 0.25 + Math.sin(Math.PI * t) * B.arch;
}

/** Run 331 KEEP_BROOK: top of the plank bridge over the keep-road brook (z along the road), a gentle arch bank to bank. */
let kbDeckRev = -1;
let kbEnds: [number, number] = [0, 0];
export function keepBridgeDeck(z: number) {
  if (kbDeckRev !== TERRAIN_REV) {
    const zc = keepBrookZ(KEEP_BRIDGE.x);
    kbEnds = [fieldHeight(KEEP_BRIDGE.x, zc - KEEP_BRIDGE.span), fieldHeight(KEEP_BRIDGE.x, zc + KEEP_BRIDGE.span)];
    kbDeckRev = TERRAIN_REV;
  }
  const zc = keepBrookZ(KEEP_BRIDGE.x);
  const t = Math.max(0, Math.min(1, (z - (zc - KEEP_BRIDGE.span)) / (KEEP_BRIDGE.span * 2)));
  return kbEnds[0] + (kbEnds[1] - kbEnds[0]) * t + 0.2 + Math.sin(Math.PI * t) * 0.3;
}
export { onKeepBridge };

/** Top of the lowered drawbridge planks (matches the rendered deck in moat.tsx). */
export function drawbridgeDeckY() {
  return fieldHeight(0, KEEP_Z) + 0.3;
}

export function onDrawbridge(x: number, z: number) {
  if (!CASTLE) return false;
  if (moatGate.down < 0.62) return false;
  // Matches the 7.2 m span through the gate arch (BRIDGE_W in moat.tsx, plus a little grace for the rails).
  if (Math.abs(x) > 4.0) return false;
  return z <= KEEP_Z - MOAT_IN + 0.55 && z >= KEEP_Z - MOAT_OUT - 0.45;
}

/** Small walkable dirt lips, plus one broader hill. Smooth, not a ramp. */
function lipLift(x: number, z: number) {
  const bumps = [
    { x: 48, z: -36, r: 7, h: 0.8 },
    { x: 96, z: 8, r: 6, h: 0.65 },
    { x: 18, z: 28, r: 5.5, h: 0.55 },
    { x: 128, z: -24, r: 16, h: 2.6 },
  ];
  let y = 0;
  for (const p of bumps) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r;
    if (d >= 1) continue;
    const u = 1 - d;
    const s = u * u * (3 - 2 * u);
    if (s * p.h > y) y = s * p.h;
  }
  return y;
}

/** Terrain height ignoring dungeon/interior flags — for baking ground, grass, trees. */
/**
 * House pads are flat in the baked grid, but the grid is coarse (bilinear across cells that straddle a pad
 * edge) and the swells added on top of it (mounds, lips, ridges...) ignore pads. So house corners sat up to
 * 0.2 m off the floor and Lila's inn had a 1.9 m drop at its door. Settle each house pad on its centre height.
 */
const padCentreY: number[] = [];
let padClusterDone = false;
/** Pads that touch share one height (the mean of their centres), so neighbouring houses never meet at a seam. */
function padHeight(i: number) {
  if (!padClusterDone) {
    padClusterDone = true;
    const pads = housePads();
    const n = PAD_SPECS.length;
    const ids: number[] = [];
    for (let k = 0; k < n + 4; k++) if (k !== n && pads[k]) ids.push(k);
    const root = new Map<number, number>(ids.map((k) => [k, k]));
    const find = (k: number): number => (root.get(k) === k ? k : find(root.get(k)!));
    for (const a of ids)
      for (const b of ids) {
        if (a >= b) continue;
        const A = pads[a]!;
        const B = pads[b]!;
        if (Math.abs(A.x - B.x) < A.hx + B.hx + 3 && Math.abs(A.z - B.z) < A.hz + B.hz + 3) root.set(find(a), find(b));
      }
    const sum = new Map<number, [number, number]>();
    for (const k of ids) {
      const r = find(k);
      const v = sum.get(r) ?? [0, 0];
      v[0] += fieldHeightRaw(pads[k]!.x, pads[k]!.z);
      v[1] += 1;
      sum.set(r, v);
    }
    for (const k of ids) {
      const v = sum.get(find(k))!;
      padCentreY[k] = v[0] / v[1];
    }
  }
  return padCentreY[i] ?? 0;
}
function settleHousePads(x: number, z: number, y: number) {
  const pads = housePads();
  // House pads from PAD_SPECS plus the smith, farm and manor pads (indices +1..+3 of the extras).
  const n = PAD_SPECS.length;
  let best = -1;
  let bestD = Infinity;
  let bestC = 0;
  for (let i = 0; i < n + 4; i++) {
    if (i === n) continue;
    const p = pads[i];
    if (!p) continue;
    const dx = Math.abs(x - p.x) - p.hx;
    const dz = Math.abs(z - p.z) - p.hz;
    if (dx > 3 || dz > 3) continue;
    const d = Math.hypot(Math.max(0, dx), Math.max(0, dz));
    // Inside several pads: the one we are deepest inside (metres from its nearest edge) wins (Ash's hall vs the stall).
    const key = d > 0 ? 1000 + d : Math.max(dx, dz);
    if (key < bestD) {
      bestD = key;
      best = i;
      bestC = padHeight(i);
    }
  }
  if (best < 0) return y;
  if (bestD < 1000) return bestC;
  const u = 1 - (bestD - 1000) / 3;
  const s = u * u * (3 - 2 * u);
  return y * (1 - s) + bestC * s;
}

/**
 * Where a settled pad cuts into a hillside (raw ground > 3 m above the pad just outside its edge): retaining
 * wall segments along that edge, 2 m apart. Computed once; drawn in Village and solid in collideVillage.
 */
let retainCache: { x: number; z: number; y0: number; y1: number; alongX: boolean }[] | null = null;
export function padRetainWalls() {
  if (retainCache) return retainCache;
  const out: { x: number; z: number; y0: number; y1: number; alongX: boolean }[] = [];
  const pads = housePads();
  const n = PAD_SPECS.length;
  for (let i = 0; i < n + 4; i++) {
    if (i === n) continue;
    const p = pads[i];
    if (!p) continue;
    const y0 = padHeight(i);
    for (const side of [0, 1, 2, 3]) {
      const alongX = side < 2;
      const half = alongX ? p.hx : p.hz;
      for (let t = -half + 1; t <= half - 1 + 1e-6; t += 2) {
        const x = alongX ? p.x + t : p.x + (side === 2 ? -1 : 1) * (p.hx - 0.45);
        const z = alongX ? p.z + (side === 0 ? -1 : 1) * (p.hz - 0.45) : p.z + t;
        if (fieldHeight(x, z) !== y0) continue; // another pad owns this spot
        const raw = fieldHeightRaw(alongX ? x : p.x + (side === 2 ? -1 : 1) * (p.hx + 3.2), alongX ? p.z + (side === 0 ? -1 : 1) * (p.hz + 3.2) : z);
        if (raw - y0 > 3) out.push({ x, z, y0, y1: Math.min(raw, y0 + 7), alongX });
      }
    }
  }
  retainCache = out;
  return out;
}

// NUM-186: the knee ball field is real level ground, cut and filled to the middle of the hillside.
// 4 m flat margin holds the goals, benches and flag man. Nearby houses and the waystone share the level,
// and the surrounding hillside eases back to the natural ground over a wide, gentle slope.
const KNEE_MARGIN = 4;
const KNEE_BLEND = 100;
let kneePads: { x0: number; x1: number; z0: number; z1: number }[] | null = null;
let kneeGroundY = 0;
let kneeGroundRev = -1;


// NUM-217: level ground under the bush maze east of New Town, eased back into the hillside with a soft edge.
// The pad covers the 41.6 m bush plus the entrance yard, and stays clear of the wide stone house.
const MAZE_FLAT_PAD = 3.2;
const MAZE_FLAT_BLEND = 16;
function mazeFlatRect() {
  return {
    // Entrance yard is on the west side, facing New Town.
    x0: CORN_MAZE_CENTER.x - CORN_MAZE_HALF_W - 6.2,
    x1: CORN_MAZE_CENTER.x + CORN_MAZE_HALF_W + MAZE_FLAT_PAD,
    z0: CORN_MAZE_CENTER.z - CORN_MAZE_HALF_D - MAZE_FLAT_PAD,
    z1: CORN_MAZE_CENTER.z + CORN_MAZE_HALF_D + MAZE_FLAT_PAD,
  };
}
function mazeLevelY(): number {
  if (kneeGroundRev !== TERRAIN_REV) {
    const f = KNEEBALL_FIELD;
    const samples: number[] = [];
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 8; j++) {
        samples.push(fieldHeightUnpadded(f.x - f.w / 2 + (f.w * i) / 10, f.z - f.d / 2 + (f.d * j) / 8));
      }
    }
    samples.sort((a, b) => a - b);
    kneeGroundY = samples[samples.length >> 1]!;
    kneeGroundRev = TERRAIN_REV;
  }
  return kneeGroundY;
}
function mazeFlatten(x: number, z: number, y: number): number {
  const level = mazeLevelY();
  const b = mazeFlatRect();
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dz = Math.max(b.z0 - z, 0, z - b.z1);
  const d = Math.hypot(dx, dz);
  if (d >= MAZE_FLAT_BLEND) return y;
  if (d === 0) return level;
  const t = d / MAZE_FLAT_BLEND;
  const w = t * t * t * (t * (t * 6 - 15) + 10);
  return level + (y - level) * w;
}

export function fieldHeight(x: number, z: number): number {
  const y = fieldHeightOpen(x, z);
  // NUM-172: the gorge river south of Oakstead gets a real carved bed with gentle banks.
  if (z > RIVER_Z - GORGE_BANK_OUT && z < RIVER_Z + GORGE_BANK_OUT && x > -250 && x < 175) {
    if (!gorgeSurfaceReady()) buildGorgeSurface(fieldHeightOpen);
    const g = gorgeProfile(x, z, y, gorgeSurface(x));
    // NUM-172: the gorge's raised bank rim (surface + 0.10) crossed the vale river's channel on both sides of
    // the junction, a dry ridge that blocked the vale water. Inside the vale channel, cut that rim back down
    // below the shared water level, easing out toward the vale's own banks.
    if (x > GORGE_JOIN_W - 4 && x < GORGE_JOIN_E + 4) {
      const u = waterU(x, z, 1.6);
      if (u > 0.02) {
        const t = Math.min(1, u / 0.6);
        const k = t * t * (3 - 2 * t);
        const bed = gorgeSurface(x) - 0.6;
        if (g > bed) return g + (bed - g) * k;
      }
    }
    return g;
  }
  return y;
}
function fieldHeightOpen(x: number, z: number): number {
  if (x > 135 && x < 510 && z > 260 && z < 655) {
    if (!kneePads) {
      const f = KNEEBALL_FIELD;
      kneePads = [
        { x0: f.x - f.w / 2 - KNEE_MARGIN, x1: f.x + f.w / 2 + KNEE_MARGIN, z0: f.z - f.d / 2 - KNEE_MARGIN, z1: f.z + f.d / 2 + KNEE_MARGIN },
        // Level strip joining the field to the tall house, the long low house and the waystone.
        { x0: 278, x1: 390, z0: 373, z1: 442 },
        { x0: 247, x1: 300, z0: 365, z1: 442 },
        // The other town houses and the paths between them also stand on level ground.
        { x0: 284, x1: 350, z0: 442, z1: 456 },
        ...TOWN_HOUSES.map((h) => {
          const b = houseBounds(h);
          return { x0: b.x0 - 4, x1: b.x1 + 4, z0: b.z0 - 4, z1: b.z1 + 4 };
        }),
      ];
    }
    let d = Infinity;
    for (const b of kneePads) {
      const dx = Math.max(b.x0 - x, 0, x - b.x1);
      const dz = Math.max(b.z0 - z, 0, z - b.z1);
      d = Math.min(d, Math.hypot(dx, dz));
    }
    if (d < KNEE_BLEND) {
      if (kneeGroundRev !== TERRAIN_REV) {
        const f = KNEEBALL_FIELD;
        const samples: number[] = [];
        for (let i = 0; i <= 10; i++) {
          for (let j = 0; j <= 8; j++) {
            samples.push(fieldHeightUnpadded(f.x - f.w / 2 + (f.w * i) / 10, f.z - f.d / 2 + (f.d * j) / 8));
          }
        }
        samples.sort((a, b) => a - b);
        kneeGroundY = samples[samples.length >> 1]!;
        kneeGroundRev = TERRAIN_REV;
      }
      if (d === 0) return mazeFlatten(x, z, kneeGroundY);
      const y = fieldHeightTownPad(x, z);
      const t = d / KNEE_BLEND;
      let w = t * t * t * (t * (t * 6 - 15) + 10);
      // Leave Wind Cliff as it was.
      if (ISLAND_ON) {
        const c = Math.max(0, Math.min(1, (Math.hypot(x - WIND_CLIFF.x, z - WIND_CLIFF.z) - WIND_CLIFF.rOut - 9) / 45));
        const keep = c * c * (3 - 2 * c);
        w = 1 - (1 - w) * keep;
      }
      return mazeFlatten(x, z, kneeGroundY + (y - kneeGroundY) * w);
    }
  }
  const town = fieldHeightTownPad(x, z);
  if (x > 45 && x < 260 && z > -470 && z < -360) return mazeFlatten(x, z, gradeScatterTerrain(x, z, town, fieldHeightTownPad, TERRAIN_REV));
  return mazeFlatten(x, z, town);
}

// NUM-185: level landing pad under the new town's waystone (300, 430) and its arrival spot.
// Fully flat out to 6.5 m, easing back into the meadow by 13 m; nowhere near the knee ball field.
let townPadY = 0;
let townPadRev = -1;

export function fieldHeightTownPad(x: number, z: number): number {
  const y = fieldHeightUnpadded(x, z);
  if (x > 287 && x < 313 && z > 417 && z < 443) {
    const d = Math.hypot(x - 300, z - 430);
    if (d < 13) {
      if (townPadRev !== TERRAIN_REV) {
        let sum = fieldHeightUnpadded(300, 430);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          sum += fieldHeightUnpadded(300 + Math.cos(a) * 8, 430 + Math.sin(a) * 8);
        }
        townPadY = sum / 9;
        townPadRev = TERRAIN_REV;
      }
      if (d <= 6.5) return townPadY;
      const t = (d - 6.5) / 6.5;
      return townPadY + (y - townPadY) * t * t * (3 - 2 * t);
    }
  }
  return y;
}
function fieldHeightUnpadded(x: number, z: number): number {
  // Run 471 OAK_HILL: the rebuilt Oakstead's hill, path, terraces and stairs ride on the natural ground.
  // Run 475 SITE_HILLS: the three-cottage far towns ride on their own small hills the same way.
  return siteHillGround(x, z, oakHillGround(x, z, fieldHeightBase(x, z), fieldHeightBase, TERRAIN_REV), fieldHeightBase, TERRAIN_REV);
}
function fieldHeightBase(x: number, z: number): number {
  if (inSledZone(x, z)) return sledHeight(x, z);
  if (inJailZone(x, z)) return JAIL_FLOOR;
  // Island Plan Phase 3: the glades sit on the natural ground; only the far realm is a flat floor.
  if (!ISLAND_ON && inDeepZone(x, z)) return DEEP_FLOOR;
  if (inMarketZone(x, z)) return marketHillHeight(x - MARKET.x, z - MARKET.z, MARKET_FLOOR);
  // Run 290: keep the far cave interior on a flat floor when the island sea would otherwise swallow it.
  if (ISLAND_ON && Math.abs(x - CAVE_AT.x) < 16 && Math.abs(z - CAVE_AT.z) < 20) return CAVE_FLOOR;
  if (!ISLAND_ON && inWayZone(x, z)) return WAY_FLOOR; // the open shaft is in heightAt (this one is cached on a grid)
  // Run 376: oakHillFallShelf steepens the Oakstead hill-fall lip (no-op elsewhere).
  const y = bigLakeBasin(x, z, fieldHeightPre(x, z));
  // Run 329 ROUND_CITY: Ringhold and its apron sit on one flat floor.
  const flat = cityFlatten(x, z, y);
  // Run 390d LIGHT: stand on the moss disc in the island glades so the hero, the
  // root arch, and the Light veil all share one floor.
  const lifted = ISLAND_ON ? isleGladeLift(x, z, flat, fieldHeightNatural) : flat;
  // Run 391c DASH: cut a real ravine in front of the blue arch.
  return dashGapCut(x, z, lifted);
}

function fieldHeightPre(x: number, z: number) {
  return oakHillFallShelf(x, z, eastBankEase(x, z, northRoadEase(x, z, settleHousePads(x, z, fieldHeightRaw(x, z)))) + fieldShape(x, z));
}

/**
 * Run 426 BIG_LAKES: each big lake's still surface sits a little under the lowest point of the natural ground round
 * its stone rim, so the bank is above water all the way round (no spill, no floating water).
 */
const lakeSurf = new Map<string, number>();
let lakeSurfRev = -1;
export function bigLakeY(L: BigLake) {
  if (lakeSurfRev !== TERRAIN_REV) {
    lakeSurf.clear();
    lakeSurfRev = TERRAIN_REV;
  }
  const c = lakeSurf.get(L.id);
  if (c != null) return c;
  let lo = Infinity;
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const r = L.r * lakeWob(L, a) * 1.15;
    lo = Math.min(lo, fieldHeightPre(L.x + Math.cos(a) * r, L.z + Math.sin(a) * r));
  }
  // Run 531 LAKE_DITCH: a touch lower (was lo - 0.35); the bank round it is raised to S + LAKE_DITCH_DEPTH.
  const y = lo - 0.55;
  lakeSurf.set(L.id, y);
  return y;
}
const lsm = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
};
/**
 * Big-lake ground profile: deep bed, a wading shelf, then (Run 531 LAKE_DITCH) a smooth muddy bank sloping up from
 * the water line to the bank top at q BANK_TOP_Q, at least LAKE_DITCH_DEPTH m above the water; the ground round the
 * lake is lifted to that height and eases back to the natural meadow by q BANK_OUT_Q. No ledge, so he walks out.
 */
export const BIG_LAKE_DEPTH = 2.5;
function bigLakeBasin(x: number, z: number, y: number) {
  const n = bigLakeNear(x, z, BANK_OUT_Q);
  if (!n) return y;
  const S = bigLakeY(n.L);
  const q = n.q;
  if (q < 1) {
    // shore edge (S+0.12) -> wading shelf (S-0.3) by q 0.92 -> deep bed by q 0.6
    if (q > 0.92) return S - 0.3 + 0.42 * lsm((q - 0.92) / 0.08);
    // never under the island sea plane (SEA_Y -2.2), which would show through the bed
    const deep = Math.min(BIG_LAKE_DEPTH, S + 1.7);
    return S - 0.3 - (deep - 0.3) * lsm((0.92 - q) / 0.32);
  }
  const top = S + LAKE_DITCH_DEPTH;
  const lift = Math.max(0, top - y) * (q < BANK_TOP_Q ? 1 : 1 - lsm((q - BANK_TOP_Q) / (BANK_OUT_Q - BANK_TOP_Q)));
  const g = y + lift;
  if (q < BANK_TOP_Q) return S + 0.12 + (g - S - 0.12) * lsm((q - 1) / (BANK_TOP_Q - 1));
  return g;
}
/** Surface height when (x, z) is in big-lake water deep enough to swim (else null). */
export function bigLakeSwimY(x: number, z: number): number | null {
  const n = bigLakeNear(x, z, 1.02);
  if (!n) return null;
  const S = bigLakeY(n.L);
  return S - fieldHeight(x, z) > MAIN_SWIM_DEPTH ? S : null;
}
/** Inside a big lake's water line (a hair past it). */
/**
 * NUM-8 COAST (Run 535): the island sea (and anything else whose bed dips under the sea plane, like Mirrormere's bowl)
 * is real water. Before, the hero's floor never went under 0 outside a big lake, so out past the beach he walked on an
 * invisible floor about 2 m over the sea and could never swim. inIslandSea: out of the heartland with the ground under
 * (or just over) the sea plane, so the bed is his floor. seaSwimY: the sea surface when it is deep enough to swim.
 */
function seaZone(x: number, z: number) {
  if (!ISLAND_ON || coreKeep(x, z) >= 0.5) return false;
  if (coastQ(x, z) > 0.93) return true;
  for (const L of LAKES) if (Math.hypot(x - L.x, z - L.z) < L.r * 1.25) return true;
  return false;
}
export function inIslandSea(x: number, z: number) {
  return seaZone(x, z) && fieldHeight(x, z) < SEA_Y + 0.3;
}
export function seaSwimY(x: number, z: number): number | null {
  if (!seaZone(x, z)) return null;
  return SEA_Y - fieldHeight(x, z) > MAIN_SWIM_DEPTH ? SEA_Y : null;
}
export function inBigLake(x: number, z: number) {
  return bigLakeNear(x, z, 1.03) != null;
}
/** Still surface of the big lake round (x, z), if any. */
export function bigLakeSurfAt(x: number, z: number): number | null {
  const n = bigLakeNear(x, z, 1.6);
  return n ? bigLakeY(n.L) : null;
}

function fieldHeightNatural(x: number, z: number): number {
  if (inSledZone(x, z)) return sledHeight(x, z);
  if (inJailZone(x, z)) return JAIL_FLOOR;
  if (!ISLAND_ON && inDeepZone(x, z)) return DEEP_FLOOR;
  if (inMarketZone(x, z)) return marketHillHeight(x - MARKET.x, z - MARKET.z, MARKET_FLOOR);
  if (ISLAND_ON && Math.abs(x - CAVE_AT.x) < 16 && Math.abs(z - CAVE_AT.z) < 20) return CAVE_FLOOR;
  if (!ISLAND_ON && inWayZone(x, z)) return WAY_FLOOR;
  const y = oakHillFallShelf(x, z, eastBankEase(x, z, northRoadEase(x, z, settleHousePads(x, z, fieldHeightRaw(x, z)))) + fieldShape(x, z));
  return cityFlatten(x, z, y);
}

/**
 * Run 376: a narrow, nearly vertical lip on the hill NE of Oakstead, only as
 * wide as the fall plus a little rock on each side. No soft z-fade and no 16 m
 * cut, so the grassy hill keeps its normal slope around both sides (not a
 * U-bite). Does not fill the stream. Visual rock (371d cliffMesh) stands in
 * front of the 76.5→78 grass cell; collision is oakHillFallCliffLift.
 */
export const OAK_FALL_CLIFF = { x: 77.4, z: -25, rx: 1.7, rz: 5.5, lipX: 76.5 };

/** Raise low ground to the visible rock top inside the cliff footprint so the player cannot walk through the face. */
export function oakHillFallCliffLift(x: number, z: number): number {
  const C = OAK_FALL_CLIFF;
  // 371d flank rock on both sides of the spur (waterArt MeadowFalls): stand on its top, don't walk through it.
  for (const sgn of [-1, 1]) {
    const fz = C.z + sgn * 5.6;
    const uf = Math.hypot((x - 71.2) / 5.2, (z - fz) / 1.5);
    if (uf < 1.12) {
      const top = fieldHeight(71.2, C.z + sgn * 4.4) - 0.05;
      const g = fieldHeight(x, z);
      if (g < top - 0.15) return top - g;
    }
  }
  const u = Math.hypot((x - C.x) / C.rx, (z - C.z) / C.rz);
  // cliffMesh rim wobble + batter extend past the base ellipse.
  if (u > 1.22) return 0;
  const ground = fieldHeight(x, z);
  const top = fieldHeight(C.lipX - 1, z);
  if (ground >= top - 0.15) return 0;
  return Math.max(0, top - ground);
}

function oakHillFallShelf(x: number, z: number, y: number) {
  return oakPoolBasin(x, z, oakHillFallCut(x, z, y));
}

/** A small natural basin on the hill top for the source pond: a shallow dip in a level shoulder, blended out into the hill. */
function oakPoolBasin(x: number, z: number, y: number) {
  const d = Math.hypot((x - 58.4) / 4.6, (z + 24.8) / 3.8);
  if (d >= 1.45) return y;
  const sm = (a: number, b: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const target = 11.5 - 0.5 * (1 - sm(0.35, 0.62, d));
  const w = 1 - sm(0.95, 1.45, d);
  return y + (target - y) * w;
}

function oakHillFallCut(x: number, z: number, y: number) {
  // A grassy spur off the hill. The core (|dz| < 4.5) ends in a near-vertical lip at
  // x=76.5 (CELL=1.5 grid line) that the 371d rock covers. Along the spur, grass
  // shoulders slope down to the natural hill (no flat vertical side wall); the
  // shoulders pinch in to nothing just before the lip, inside the rock's footprint,
  // so nothing spills east into the stream.
  const cz = -25;
  const startX = 56;
  const lipX = 76.5;
  const footX = 76.95;
  const core = 4.5;
  const pinch = Math.max(0, Math.min(1, (lipX - 1.2 - x) / 6));
  const side = 5.5 * pinch * pinch * (3 - 2 * pinch);
  const az = Math.abs(z - cz);
  if (x < startX || x >= footX || az >= core + side) return y;
  const ac = Math.min(az, core);
  const crest = 11.55 - 0.028 * ac * ac;
  const zt = az <= core ? 1 : 1 - (az - core) / Math.max(1e-3, side);
  const zFade = zt * zt * (3 - 2 * zt);
  const t = Math.max(0, Math.min(1, (x - startX) / 6));
  let w = t * t * (3 - 2 * t) * zFade;
  if (x > lipX) {
    const u = (x - lipX) / (footX - lipX);
    w *= 1 - u * u * (3 - 2 * u);
  }
  return y + Math.max(0, crest - y) * w;
}

/**
 * Run 148 EAST_BANK (playtest): north-east of Oakstead the village floor met the field in a grassy bank up to 1.5 m
 * per m (x 12-30, z -32..-23), too steep to walk, so the hero stuck at (16.5,-27.6). Same idea as NORTH_ROAD: a
 * straight ramp between the ground at z -33 and -16 (~0.6 m per m), full across x 12-44, blending out by x 6 and 50.
 */
const EAST_BANK = { z0: -33, z1: -16, x0: 12, x1: 44, edge: 6 };
function eastBankEase(x: number, z: number, y: number) {
  const r = EAST_BANK;
  if (x <= r.x0 - r.edge || x >= r.x1 + r.edge || z <= r.z0 || z >= r.z1) return y;
  const y0 = northRoadEase(x, r.z0, settleHousePads(x, r.z0, fieldHeightRaw(x, r.z0)));
  const y1 = northRoadEase(x, r.z1, settleHousePads(x, r.z1, fieldHeightRaw(x, r.z1)));
  const ramp = y0 + ((y1 - y0) * (z - r.z0)) / (r.z1 - r.z0);
  const u = x < r.x0 ? (x - (r.x0 - r.edge)) / r.edge : x > r.x1 ? (r.x1 + r.edge - x) / r.edge : 1;
  const w = u * u * (3 - 2 * u);
  return y + (ramp - y) * w;
}

/**
 * Run 68: the north road out of Oakstead (x~0) climbed ~5 m between z -46 and -38 with a rise of up to 1.0 m per
 * 1.15 m, over the horse's 0.8 limit, so she halted on the main road. Inside this corridor the ground is a straight
 * ramp between the settled heights at its two ends (~0.56 m per 1.15 m), full across |x| < 3.5 and blending back to
 * the natural slope by |x| = 7. The ends match the ground there, so nothing outside moves. Applied after the house-pad
 * settle (pad centres still come from the raw ground).
 */
const NORTH_ROAD = { z0: -48, z1: -35, half: 3.5, edge: 7 };
function northRoadEase(x: number, z: number, y: number) {
  const r = NORTH_ROAD;
  const ax = Math.abs(x);
  if (ax >= r.edge || z <= r.z0 || z >= r.z1) return y;
  const y0 = settleHousePads(x, r.z0, fieldHeightRaw(x, r.z0));
  const y1 = settleHousePads(x, r.z1, fieldHeightRaw(x, r.z1));
  const ramp = y0 + ((y1 - y0) * (z - r.z0)) / (r.z1 - r.z0);
  const u = ax <= r.half ? 1 : 1 - (ax - r.half) / (r.edge - r.half);
  const w = u * u * (3 - 2 * u);
  return y + (ramp - y) * w;
}

/**
 * Run 75: a shallow ford across the east brook (both its channels, the stream at x~80-84 and the river at ~88-94),
 * so the bridge at z=-44 isn't the only way over on horseback. The bed is carved to under a quarter of its usual
 * depth across a 4.8 m band, easing back to the full bed by 5.5 m either side; stepping stones mark it (landmarks.tsx).
 */
export const EAST_FORD = { z: -6, x0: 76, x1: 97, half: 2.4, edge: 5.5 };
function fordShallow(x: number, z: number) {
  const F = EAST_FORD;
  if (x < F.x0 || x > F.x1) return 1;
  const d = Math.abs(z - F.z);
  if (d >= F.edge) return 1;
  const u = d <= F.half ? 1 : 1 - (d - F.half) / (F.edge - F.half);
  return 1 - 0.78 * u * u * (3 - 2 * u);
}

/**
 * Run 78: how much Oakstead's ring step may be eased here (see fieldBowl). A house's height comes from the raw ground
 * at its pad centre (padHeight), so the ease is held off within 2 m of every pad centre (one, -55.1,-179.3, sits in the
 * band) and no house moves; likewise round OAK_RING_KEEP; the rest of a pad is flattened to that height anyway.
 */
/** Run 78: things in the band set on ground sampled once: the "woods" vine wall (walls.tsx) and a tree; leave their feet as they were. */
const OAK_RING_KEEP = [
  { x: -70, z: -166 },
  { x: -72.2, z: -160.4 },
];
function oakRingEase(x: number, z: number) {
  const dO = Math.hypot(x, z + 108);
  if (dO < 88 || dO >= 106) return 0;
  let w = 1;
  for (const p of [...housePads(), ...OAK_RING_KEEP]) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d >= 4) continue;
    const t = Math.max(0, Math.min(1, (d - 2) / 2));
    w = Math.min(w, t * t * (3 - 2 * t));
  }
  return w;
}

function fieldHeightRaw(x: number, z: number, noWild = false): number {
  let carve = waterCarve(x, z) * fordShallow(x, z);
  if (carve > 0) {
    for (const p of housePads()) {
      if (Math.abs(x - p.x) < p.hx + 1.4 && Math.abs(z - p.z) < p.hz + 1.4) {
        carve = 0;
        break;
      }
    }
  }
  let y = baseHeight(x, z) + moundLift(x, z) + lipLift(x, z) + hushDelta(x, z) + ridgeLift(x, z) + fieldBowl(x, z, oakRingEase(x, z)) + treeLift(x, z) + rangeLift(x, z) + rangeFoothillLift(x, z) + canyonLift(x, z) + canyonBankLift(x, z);
  y = pondBasin(x, z, y) - carve;
  if (!noWild) y = brookChannel(x, z, wildPondBasin(x, z, y));
  const mu = moatRing(x, z);
  if (mu > 0) y -= mu * mu * 1.65;
  // Island Plan Phase 1 (on by default since Run 290; still off in node / tests): outside the heartland the ground becomes the island.
  // The vale river keeps its channel all the way to the sea.
  if (ISLAND_ON) y = islandHeight(x, z, y + carve) - carve;
  if (ISLAND_ON) y = isleWayMouth(x, z, y);
  if (ISLAND_ON) y = isleOldrootPad(x, z, y);
  if (ISLAND_ON) y += rangeFoothills(x, z);
  // Run 471 WILD_LAND (Payton t1383u): hills and rocky mountains everywhere, calmer near towns, paths and water.
  if (ISLAND_ON) y += wildLift(x, z);
  if (!noWild) y = farPondBasin(x, z, y);
  return y;
}

/**
 * Look pass 6 (island only): rolling foothills on the island side of the northern range. From the north the range
 * stood on a flat plain with hard bases and see-through passes; now the ground swells up to meet it (rising from
 * inside the rock band, peaking just past its north foot, rolling away over ~100 m), so the range grows out of hills
 * and the pass mouths sit in a saddle. Walkable everywhere (max slope ~0.45); the rock rides the ground, collision
 * is unchanged (collideRange is planar).
 */
function rangeFoothills(x: number, z: number) {
  const zz = z - (RANGE_Z + RANGE_HALF);
  if (zz < -34 || zz > 180) return 0;
  if (x < RANGE_X0 - 90 || x > RANGE_X1 + 90) return 0;
  const sm = (a: number, b: number, v: number) => {
    const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const ends = sm(RANGE_X0 - 90, RANGE_X0 + 10, x) * (1 - sm(RANGE_X1 - 10, RANGE_X1 + 90, x));
  const n1 = vnoise(x * 0.011 + 3.3, z * 0.011 - 8.1);
  const n2 = vnoise(x * 0.037 - 5.2, z * 0.037 + 1.9);
  const reach = 110 + n1 * 60;
  const up = sm(-34, 8, zz);
  const down = 1 - sm(8, reach, zz);
  const h = 22 * (0.5 + 0.5 * n1) + 7 * n2;
  return h * up * down * ends;
}

/** Run 289 (flag): a level terrace under the island cave mouth so the crag sits on even ground. */
function isleOldrootPad(x: number, z: number, y: number): number {
  const loc = mouthLocal(ISLE_MOUTH, x, z);
  const ax = Math.max(0, Math.abs(loc.x) - 7.5);
  const az = loc.z > 3.5 ? loc.z - 3.5 : loc.z < -13.5 ? -13.5 - loc.z : 0;
  const d = Math.hypot(ax, az);
  const blend = 5.5;
  if (d >= blend) return y;
  const t = 1 - d / blend;
  const u = t * t * (3 - 2 * t);
  return y + (ISLE_MOUTH_FLOOR - y) * u;
}

/** Run 288 (flag): a gentle ramp through the NE cut so the Field floor (~3 m) meets the island hollow (~5.4 m). */
function isleWayMouth(x: number, z: number, y: number): number {
  const dx = x - RIDGE_C.x, dz = z - RIDGE_C.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const a = Math.atan2(dz, dx);
  const half = 0.07 * 1.2;
  const da = Math.abs(angDiff(a, 0.95));
  if (da > half + 0.07) return y;
  const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
  const along = d - rad;
  const a0 = -18, a1 = 16;
  if (along < a0 || along > a1) return y;
  const y0 = 2.85; // Field floor just inside the cut
  const y1 = 5.35; // island hollow floor
  const t = (along - a0) / (a1 - a0);
  const u = t * t * (3 - 2 * t);
  const sideT = Math.max(0, Math.min(1, (da - half * 0.5) / (half * 0.5 + 0.07)));
  const side = 1 - sideT * sideT * (3 - 2 * sideT);
  return y + (y0 + (y1 - y0) * u - y) * side;
}

function baseHeight(x: number, z: number): number {
  const x0 = HF_OX - HF_SIZE / 2;
  const z0 = HF_OZ - HF_SIZE / 2;
  const u = (x - x0) / HF_SIZE;
  const v = (z - z0) / HF_SIZE;
  if (u <= 0 || v <= 0 || u >= 1 || v >= 1) return terrainY(x, z);
  const grid = ensureHF();
  const fx = u * HF_SEGS;
  const fz = v * HF_SEGS;
  const i = Math.min(HF_SEGS - 1, Math.max(0, Math.floor(fx)));
  const j = Math.min(HF_SEGS - 1, Math.max(0, Math.floor(fz)));
  const tx = fx - i;
  const tz = fz - j;
  const i0 = j * HF_N + i;
  const a = grid[i0]!;
  const b = grid[i0 + 1]!;
  const c = grid[i0 + HF_N]!;
  const d = grid[i0 + HF_N + 1]!;
  return a * (1 - tx) * (1 - tz) + b * tx * (1 - tz) + c * (1 - tx) * tz + d * tx * tz;
}

export const WATER_Y = 0.1;
export const DOCK = { x: POND.x + POND.r * 1.18, z: POND.z + 2.4 };
/** Foot of the waterfall on the pond's north-west bank (valeFeel draws it; the basin scoops its plunge pool). */
export const POND_FALL = { x: POND.x - 7.4, z: POND.z - POND.r * 0.78 };
/** Plunge pool under the fall: a lobe of the pond basin so the curtain lands in water, not on the bank. */
export const POND_PLUNGE = { x: POND_FALL.x, z: POND_FALL.z + 1.45, rx: 2.2, rz: 1.85 };
export const POLE_CHEST = { x: DOCK.x + 1.35, z: DOCK.z + 0.95 };

const pipWell = vWorld(-24, -66);
const nanaWell = vWorld(24, -66);
export const WELL_AT = { x: pipWell.x - 7.6, z: pipWell.z + 0.6 };
export const WELL_TWO = { x: nanaWell.x + 7.6, z: nanaWell.z + 0.6 };

export function pondU(x: number, z: number) {
  const wobble = 1 + 0.16 * Math.sin(x * 0.38) + 0.12 * Math.cos(z * 0.34);
  const dx = (x - POND.x) / (POND.r * 1.1 * wobble);
  const dz = (z - POND.z) / (POND.r * 0.8 * wobble);
  const a = Math.max(0, 1 - Math.hypot(dx, dz));
  const d2 = Math.hypot(x - FAR_POND.x, z - FAR_POND.z);
  const b = Math.max(0, 1 - d2 / 11);
  const d3 = Math.hypot(x - WILD_POND.x, z - WILD_POND.z);
  const c = Math.max(0, 1 - d3 / (WILD_POND.r * 1.05));
  const d4 = Math.hypot(x - MIRROR_LAKE.x, z - MIRROR_LAKE.z);
  const d = Math.max(0, 1 - d4 / 11.4);
  return Math.max(a, b, c, d, hushSwimU(x, z), bigLakeU(x, z));
}

/** Still-full water height. Pond-basin carving always uses this, never the drained surface. */
export const POND_FULL_Y = VILLAGE_Y - 0.92;
/** Deep middle of the woods lake, metres below the full surface. Keep in sync with lakeLever.ts. */
export const POND_BED_DEPTH = 3.6;
/** Keep in sync with lakeLever.ts DRAIN_MAX. A hair past the bed so the floor goes dry. */
export const POND_DRAIN_MAX = 3.72;
let pondDrain = 0;
export function setPondDrain(n: number) {
  pondDrain = Math.max(0, Math.min(POND_DRAIN_MAX, n));
}
export function pondDrainAmt() {
  return pondDrain;
}
export function pondSurfaceY() {
  return POND_FULL_Y - pondDrain;
}
export function mainPondDrained() {
  return pondDrain > POND_DRAIN_MAX * 0.8;
}
export function inMainPondBasin(x: number, z: number) {
  const wobble = 1 + 0.16 * Math.sin(x * 0.38) + 0.12 * Math.cos(z * 0.34);
  const dx = (x - POND.x) / (POND.r * 1.1 * wobble);
  const dz = (z - POND.z) / (POND.r * 0.8 * wobble);
  return Math.hypot(dx, dz) < 1.05;
}
/** Like pondU, but the main woods lake reads dry once the water has dropped off the bed. */
export function pondWetU(x: number, z: number) {
  const u = pondU(x, z);
  if (!inMainPondBasin(x, z)) return u;
  if (pondDrain <= 0.04) return u;
  const a = Math.atan2(z - POND.z, x - POND.x);
  const wob = 1 + 0.12 * Math.sin(a * 2.5) + 0.08 * Math.cos(a * 4.1);
  const q = Math.hypot((x - POND.x) / (POND.r * 1.1 * wob), (z - POND.z) / (POND.r * 0.98 * wob));
  const bed = pondBedY(x, z);
  if (q < 1 && pondSurfaceY() <= bed + 0.08) return 0;
  if (pondDrain > POND_DRAIN_MAX * 0.55 && u < 0.7) return 0;
  return u;
}

/**
 * The village pond sat on a hillside with no bowl, so its water was buried under the grass. Shape a real
 * basin: the rim settles a hand above the water all the way round (lowering the uphill side, building a
 * low berm on the downhill side), and the bed dips under the surface. Streams carved afterwards still
 * cut through the rim, so the outlet stays open.
 */
/**
 * Run 136: the Wild Pond had no basin. Its dip lived only in the baked height grid (236 m cells), which averages a
 * 16 m pond away, so the ground stayed flat and the water disc (drawn 1.65 m over the centre for the old dip) floated:
 * invisible from eye height, a dark oval from above, and you "swam" on dry grass. Now a real basin: the surface sits
 * just under the lowest natural rim point, a wavy shore, a wading shelf and a deep middle where you swim (pondU > 0.62).
 */
const WILD_R = 15.5;
let wildY: number | null = null;
let wildRev = -1;
export function wildPondY() {
  if (wildY != null && wildRev === TERRAIN_REV) return wildY;
  let lo = Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    lo = Math.min(lo, fieldHeightRaw(WILD_POND.x + Math.cos(a) * WILD_R * 1.08, WILD_POND.z + Math.sin(a) * WILD_R * 1.08, true));
  }
  wildY = lo - 0.06;
  wildRev = TERRAIN_REV;
  return wildY;
}
/** 0 at the wild pond's centre, 1 on its (wavy) shore line. */
export function wildPondQ(x: number, z: number) {
  const dx = x - WILD_POND.x;
  const dz = z - WILD_POND.z;
  const a = Math.atan2(dz, dx);
  const wob = 1 + 0.1 * Math.sin(a * 2.7 + 0.6) + 0.07 * Math.cos(a * 4.3);
  return Math.hypot(dx, dz) / (WILD_R * wob);
}
/**
 * Run 480 FAR_POND_BASIN: Far Pond sits on the slope up the north range (south rim about 1.6 m, north rim about 13 m), so it
 * never had a bowl and its water disc sat under the hillside: easy to miss. Carve a real basin like the Wild Pond's: the
 * water sits just under the lowest natural rim point, a wading shelf and a deeper middle, and a soft bank that cuts the
 * uphill side and raises a low berm where the ground falls away below the water line.
 */
const FAR_R = 10.2;
let farY: number | null = null;
let farRev = -1;
export function farPondY() {
  if (farY != null && farRev === TERRAIN_REV) return farY;
  let lo = Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    lo = Math.min(lo, fieldHeightRaw(FAR_POND.x + Math.cos(a) * FAR_R * 1.08, FAR_POND.z + Math.sin(a) * FAR_R * 1.08, true));
  }
  farY = lo - 0.06;
  farRev = TERRAIN_REV;
  return farY;
}
export function farPondQ(x: number, z: number) {
  const dx = x - FAR_POND.x;
  const dz = z - FAR_POND.z;
  const a = Math.atan2(dz, dx);
  const wob = 1 + 0.08 * Math.sin(a * 2.3 + 1.1) + 0.06 * Math.cos(a * 3.7);
  return Math.hypot(dx, dz) / (FAR_R * wob);
}
function farPondBasin(x: number, z: number, y: number) {
  const dx = x - FAR_POND.x;
  const dz = z - FAR_POND.z;
  if (Math.abs(dx) > FAR_R * 1.9 || Math.abs(dz) > FAR_R * 1.9) return y;
  const q = farPondQ(x, z);
  if (q >= 1.55) return y;
  const S = farPondY();
  const rim = S + 0.18;
  if (q < 1) {
    const d = Math.hypot(dx, dz);
    const u0 = Math.max(0, Math.min(1, (7.5 - d) / 3.0));
    const bed = S - 0.25 - 1.0 * u0 * u0 * (3 - 2 * u0);
    const t = Math.max(0, Math.min(1, (1 - q) / 0.16));
    return Math.min(y, rim + (bed - rim) * t);
  }
  const k = (q - 1) / 0.55;
  const sm = k * k * (3 - 2 * k);
  return rim + (y - rim) * sm;
}

/**
 * Run 140: the giant tree's brook (giantTree.tsx) was one flat plane laid on a hillside: 2 m in the air at one end, buried at
 * the other, and a flat-per-point version either hung over the low bank or sank under the high one. Give it a channel: along
 * its line the ground takes a profile (bed 0.22 m under the natural centre line, bank rising 0.42 m by 1.9 m out, so the high
 * side is cut and the low side gets a little berm), blending back to the natural ground by 3.2 m out and at the ends.
 */
export const BROOK = { x: 270, z: 50, a: 0.12, half: 23 };
const BROOK_AX = Math.cos(BROOK.a);
const BROOK_AZ = -Math.sin(BROOK.a);
/** Bed of the brook t metres along it from its centre (water sits 0.2 m over this). */
export function brookBedY(t: number) {
  const c = Math.max(-BROOK.half, Math.min(BROOK.half, t));
  return fieldHeightRaw(BROOK.x + c * BROOK_AX, BROOK.z + c * BROOK_AZ, true) - 0.22;
}
function inBrook(x: number, z: number) {
  const dx = x - BROOK.x;
  const dz = z - BROOK.z;
  return Math.abs(dx * BROOK_AX + dz * BROOK_AZ) < BROOK.half && Math.abs(-dx * BROOK_AZ + dz * BROOK_AX) < 1.3;
}
function brookChannel(x: number, z: number, y: number) {
  const dx = x - BROOK.x;
  const dz = z - BROOK.z;
  if (Math.abs(dx) > BROOK.half + 6 || Math.abs(dz) > 10) return y;
  const t = dx * BROOK_AX + dz * BROOK_AZ;
  const d = Math.abs(-dx * BROOK_AZ + dz * BROOK_AX);
  if (d > 3.2 || Math.abs(t) > BROOK.half + 1.5) return y;
  const sm = (v: number) => {
    const k = Math.max(0, Math.min(1, v));
    return k * k * (3 - 2 * k);
  };
  const target = brookBedY(t) + 0.42 * sm((d - 1.0) / 0.9);
  const w = (1 - sm((d - 2.1) / 1.1)) * (1 - sm((Math.abs(t) - BROOK.half) / 1.5));
  return y + (target - y) * w;
}

function wildPondBasin(x: number, z: number, y: number) {
  const dx = x - WILD_POND.x;
  const dz = z - WILD_POND.z;
  if (Math.abs(dx) > WILD_R * 1.9 || Math.abs(dz) > WILD_R * 1.9) return y;
  const q = wildPondQ(x, z);
  if (q >= 1.55) return y;
  const S = wildPondY();
  const rim = S + 0.18;
  if (q < 1) {
    const d = Math.hypot(dx, dz);
    const u0 = Math.max(0, Math.min(1, (9.5 - d) / 3.2)); // full depth by 6.3 m, where pondU passes 0.62 (swim)
    const bed = S - 0.22 - 1.05 * u0 * u0 * (3 - 2 * u0);
    const t = Math.max(0, Math.min(1, (1 - q) / 0.16));
    return Math.min(y, rim + (bed - rim) * t);
  }
  // A soft bank easing from the rim back to natural ground: lowers the uphill side and, where the meadow
  // falls away below the water line (east), raises a low grassy berm so the water never spills past its shore.
  const k = (q - 1) / 0.55;
  const s = k * k * (3 - 2 * k);
  return rim + (y - rim) * s;
}

function pondBasin(x: number, z: number, y: number) {
  const dx = x - POND.x;
  const dz = z - POND.z;
  if (Math.abs(dx) > POND.r * 2.1 || Math.abs(dz) > POND.r * 1.9) return y;
  const a = Math.atan2(dz, dx);
  const wob = 1 + 0.12 * Math.sin(a * 2.5) + 0.08 * Math.cos(a * 4.1);
  const qMain = Math.hypot(dx / (POND.r * 1.1 * wob), dz / (POND.r * 0.98 * wob));
  const qFall = Math.hypot((x - POND_PLUNGE.x) / POND_PLUNGE.rx, (z - POND_PLUNGE.z) / POND_PLUNGE.rz);
  const q = Math.min(qMain, qFall);
  const S = POND_FULL_Y;
  if (q < 1) {
    // Run 226: a real lake bed — several metres down, with a gentle walkable slope
    // from the shore to a flatter deep middle (the treasure door sits there).
    const u = Math.max(0, Math.min(1, (0.98 - q) / 0.70));
    const s = u * u * (3 - 2 * u);
    const bed = S - 0.18 - POND_BED_DEPTH * s;
    const rim = S + 0.2;
    const t = Math.max(0, Math.min(1, (1 - q) / 0.16));
    return Math.min(rim, rim + (bed - rim) * t);
  }
  if (q < 1.6) {
    const t = (q - 1) / 0.6;
    const k = t * t * (3 - 2 * t);
    return S + 0.2 + (y - S - 0.2) * k;
  }
  return y;
}

/** Floor height of the woods lake at (x, z), even outside the water. */
export function pondBedY(x: number, z: number) {
  return pondBasin(x, z, POND_FULL_Y + 8);
}

/**
 * Run 249: since Run 226 dug the woods lake 3.6 m deep, the swimmer used to sit on its bed under the water
 * (the swim floor was the old 0.22 m water line). Where the water here is deeper than this, he swims at the
 * surface instead. Returns the surface height, or null when he is not in deep woods-lake water.
 */
export const MAIN_SWIM_DEPTH = 1.1;
/** The swimmer's feet sit this far under the surface (the swim pose lifts him 0.55-0.85 m): waist-deep at the water line. */
export const MAIN_SWIM_SINK = 1.0;
export function mainPondSwimY(x: number, z: number): number | null {
  if (!inMainPondBasin(x, z)) return null;
  const s = pondSurfaceY();
  return s - pondBedY(x, z) > MAIN_SWIM_DEPTH ? s : null;
}

/** The pond's short outlet ditch (TOWN_DRAIN in lush/waterRuns). */
export function nearTownDrain(x: number, z: number) {
  // Segments: (-94,-174) -> (-86,-168) -> (-80,-164). Keep in sync with waterRuns.
  const segs: [number, number, number, number][] = [
    [-94, -174, -86, -168],
    [-86, -168, -80, -164],
  ];
  for (const [ax, az, bx, bz] of segs) {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let u = ((x - ax) * dx + (z - az) * dz) / len2;
    u = Math.max(0, Math.min(1, u));
    if (Math.hypot(x - (ax + dx * u), z - (az + dz * u)) < 2.2) return true;
  }
  return false;
}

let pondFrozen = false;
export function setPondFrozen(on: boolean) {
  pondFrozen = on;
}

function onMainPond(x: number, z: number) {
  return Math.hypot(x - POND.x, z - POND.z) < POND.r * 0.92;
}

/** True only where there is actually a pond, river, or creek — never the surrounding grass. */
export function standingInWater(x: number, z: number) {
  if (pondFrozen && onMainPond(x, z)) return false;
  // Run 136: the wild pond's shallow shelf is wading too (splash steps, wet feet), not just its deep middle.
  // Run 225: a drained woods lake is dry floor, not a swim. Other ponds still use pondU via pondWetU.
  const stream = waterU(x, z, 0.15) > 0.78 && !(mainPondDrained() && nearTownDrain(x, z));
  if (pondWetU(x, z) > 0.48 || stream || creekU(x, z) > 0.58 || hushShallow(x, z) || wildPondQ(x, z) < 0.96 || inBrook(x, z) || (keepBrookU(x, z) > 0.55 && !onKeepBridge(x, z))) return true;
  // NUM-172: the gorge river south of Oakstead is real water now (wade the shallows, swim the middle).
  return gorgeWet(x, z);
}

function gorgeWet(x: number, z: number) {
  if (z <= RIVER_Z - GORGE_BANK_OUT || z >= RIVER_Z + GORGE_BANK_OUT || x <= -250 || x >= 175) return false;
  if (!gorgeSurfaceReady()) buildGorgeSurface(fieldHeightOpen);
  return gorgeWaterDepth(x, z, fieldHeight(x, z)) > 0.04;
}

/** NUM-172: the gorge river surface where its water is deep enough to swim (else null). */
export function gorgeSwimY(x: number, z: number): number | null {
  if (!gorgeWet(x, z)) return null;
  return gorgeWaterDepth(x, z, fieldHeight(x, z)) > GORGE_SWIM_DEPTH ? gorgeSurface(x) : null;
}

export { onGorgeSlab };
/** NUM-172: top of the raised slab in the gorge river. */
export function gorgeSlabDeckY() {
  if (!gorgeSurfaceReady()) buildGorgeSurface(fieldHeightOpen);
  return gorgeSlabTop();
}
/** NUM-172: the gorge river's water level at x. */
export function gorgeRiverY(x: number) {
  if (!gorgeSurfaceReady()) buildGorgeSurface(fieldHeightOpen);
  return gorgeSurface(x);
}

/** NUM-172: inside the gorge river's water, deep or shallow. */
export function inGorgeRiver(x: number, z: number) {
  return gorgeWet(x, z);
}

export function footKind(x: number, z: number, indoor?: boolean, dungeon?: boolean): "grass" | "stone" | "dirt" | "wood" | "water" {
  if (indoor) return "wood";
  if (dungeon) return "stone";
  if (standingInWater(x, z)) return "water";
  if (pathU(x, z) > 0.18) return "dirt";
  if (Math.hypot(x, z - KEEP_Z) < 18) return "stone";
  return "grass";
}

/**
 * Run 112: the surface a footstep plays, by world. footKind() alone read meadow ground everywhere outside temples:
 * the castle hall (keep world, laid out round the origin) played the meadow road and grass under the stone floor,
 * the drawbridge planks played dirt/grass and the arched stone stream bridge grass.
 */
export function footCall(x: number, z: number, world: WorldId, indoor?: boolean): "grass" | "stone" | "dirt" | "wood" | "water" {
  if (indoor) return "wood";
  if (world === "keep") return "stone";
  // Run 114: the arena floor is a 38 m packed-sand disc (biome.tsx ArenaBits, #c9a85a): soft dirt crunch on it.
  if (world === "arena") return Math.hypot(x, z) < 38 ? "dirt" : footKind(x, z, false, false);
  if (world === "meadow") {
    if (onDrawbridge(x, z)) return "wood";
    if (onStreamBridge(x, z)) return "wood"; // Look pass 3: the timber footbridge (footBridge.tsx)
  }
  return footKind(x, z, false, isDungeon(world));
}

function distSeg(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((x - ax) * dx + (z - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

/** One village spine, short door spurs, and highways that leave town instead of crossing the green. */
export const PATH_RUNS: { pts: [number, number][]; half: number }[] = (() => {
  const fire: [number, number] = vPullT(VX, VZ + 8);
  const spawn: [number, number] = vPullT(VX + 3, VZ + 16);
  const spine: [number, number][] = [
    vPullT(0, -46),
    vPullT(4, -68),
    spawn,
    fire,
    vPullT(0, -108),
    vPullT(-2, -124),
    vPullT(-10, -142),
    [TREE_LADDER.x, TREE_LADDER.z + 1.4],
  ];
  const door = (half: number, pts: [number, number][]) => ({ half, pts });
  return [
    { half: 2.15, pts: spine },
    // Run 471 OAK_HILL: the old green's door paths are gone with the town; the village hill has its own switchbacks.
    { half: OAK_PATH_HALF + 0.3, pts: OAK_PATH },
    // Run 475 SITE_HILLS: each built town hill's switchback path.
    ...HILL_KINDS.filter((k) => HILL_ON[k]).map((k) => ({ half: HILL_PATH_HALF + 0.2, pts: hillPath(k).map(([x, z]) => [HILL_ORIGINS[k].x + x, HILL_ORIGINS[k].z + z] as [number, number]) })),
    door(1.35, [[TREE_LADDER.x, TREE_LADDER.z + 1.4], [-62, -166], [POND.x + 8, POND.z + 6]]),
    { half: 1.7, pts: [vPullT(0, -46), [0, -20], [0, 8]] },
    { half: 2.2, pts: [vPullT(28, -58), vPullT(VX + 70, VZ + 10), [220, -90], [DESERT_AT.x, DESERT_AT.z]] },
    { half: 2.15, pts: [vPullT(-36, -88), [-90, VZ + 4], [COW_PAD.x, COW_PAD.z]] },
    { half: 2.05, pts: [[TREE_LADDER.x, TREE_LADDER.z - 2], [8, -360]] },
    { half: 3.4, pts: [[8, -240], [8, -360], [40, -1400], [80, -3200], [120, -5600], [120, -7900], [80, -12000], [40, -16000]] },
    { half: 3.2, pts: [[100, -90], [220, -90], [800, -200], [1800, -320], [3380, -400]] },
    { half: 3.2, pts: [vPullT(0, -30), [0, 40], [0, 280], [-40, 900], [-100, 2000], [-160, 3460]] },
    { half: 3.0, pts: [[-110, VZ], [-400, -40], [-1200, 200], [-2200, -180]] },
    { half: 2.9, pts: [vPullT(10, -58), [4, 18], [0, 40], [40, 80], [200, 400], [540, 1200], [540, 4560]] },
    // Run 154 FIELD2: Oakstead Field riding paths (castle, plateau, hollows, the east gate, the jump course).
    { half: 2.4, pts: [[-30, 92], [-70, 96], [-100, 92], [-112, 90]] },
    { half: 2.2, pts: [[34, 96], [100, 92], [140, 90], [172, 88], [202, 88]] },
    { half: 2.0, pts: [[-30, 92], [-38, 112], [-40, 120]] },
    { half: 2.0, pts: [[100, 92], [116, 104]] },
    { half: 2.0, pts: [[20, 125], [52, 126]] },
    // Run 329 ROUND_CITY: roads to Ringhold's gates (north gate off the long east road; west gate from the Stone Road cut).
    { half: 3.0, pts: [[CITY.x, -146], [CITY.x, -100], [CITY.x, CITY.z - WALL_OUT - GATE_DEPTH / 2 - 14]] },
    { half: 2.8, pts: [[266, 5], [312, 14], [370, 24], [CITY.x - CITY_R - GATE_DEPTH / 2 - 14, CITY.z]] },
    { half: 0.72, pts: DEER_TRAIL },
    { half: 0.52, pts: CLIFF_TRAIL },
    { half: 0.62, pts: SOUTH_TRAIL },
  ];
})();

export function pathU(x: number, z: number) {
  let best = 0;
  for (const run of PATH_RUNS) {
    const pts = run.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - d / run.half;
      if (u > best) best = u;
    }
  }
  if (ISLAND_ON) {
    // Run 282 (flag): packed dirt through the Castle Road southwest cut (was grass under the opening).
    const castle = [
      [-197.6, -96.8],
      [-212.3, -103.2],
      [-237.8, -114.8],
    ] as const;
    for (let i = 0; i < castle.length - 1; i++) {
      const a = castle[i]!;
      const b = castle[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - d / 2.6;
      if (u > best) best = u;
    }
    // Run 284 (flag): trail from the Stone Road cut north to Sled Hill.
    for (let i = 0; i < ISLE_SLED_PATH.length - 1; i++) {
      const a = ISLE_SLED_PATH[i]!;
      const b = ISLE_SLED_PATH[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - d / ISLE_SLED_PATH_HALF;
      if (u > best) best = u;
    }
    // Run 285 (flag): trail from The Hollow cut south to Mossy Hollow.
    for (let i = 0; i < ISLE_DEEP_PATH.length - 1; i++) {
      const a = ISLE_DEEP_PATH[i]!;
      const b = ISLE_DEEP_PATH[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - d / ISLE_DEEP_PATH_HALF;
      if (u > best) best = u;
    }
    // Run 288 (flag): trail from the NE cut into Waystone Hollow.
    for (let i = 0; i < ISLE_WAY_PATH.length - 1; i++) {
      const a = ISLE_WAY_PATH[i]!;
      const b = ISLE_WAY_PATH[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - d / ISLE_WAY_PATH_HALF;
      if (u > best) best = u;
    }
    // Run 289 (flag): trail from the NW cut to the island cave mouth.
    for (let i = 0; i < ISLE_OLDROOT_PATH.length - 1; i++) {
      const a = ISLE_OLDROOT_PATH[i]!;
      const b = ISLE_OLDROOT_PATH[i + 1]!;
      const d = distSeg(x, z, a[0], a[1], b[0], b[1]);
      const u = 1 - d / ISLE_OLDROOT_PATH_HALF;
      if (u > best) best = u;
    }
  }
  if (best <= 0) return 0;
  return best * best * (3 - 2 * best);
}

type Pad = { x: number; z: number; hx: number; hz: number; y: number; blend: number };
const PAD_SPECS: { ox: number; oz: number; w: number; d: number }[] = VILLAGE_LOTS;

let HOUSE_PADS: Pad[] | null = null;
let skipPads = false;
export function housePads(): Pad[] {
  if (HOUSE_PADS) return HOUSE_PADS;
  HOUSE_PADS = PAD_SPECS.map((s) => {
    const p = vWorld(s.ox, s.oz);
    return {
      x: p.x,
      z: p.z,
      hx: s.w * 0.5 + 1.6,
      hz: s.d * 0.5 + 1.6,
      y: 0,
      blend: 5.2,
    };
  });
  skipPads = true;
  for (const p of HOUSE_PADS) p.y = VILLAGE_Y;
  HOUSE_PADS.push(
    { x: 0, z: KEEP_Z - 56, hx: 5.2, hz: 6.4, y: KEEP_Y + 8.8, blend: 8 },
    { ...vPull(40, -52), hx: 8.2, hz: 7.4, y: VILLAGE_Y, blend: 5.2 },
    { ...vPull(50, -98), hx: 8.4, hz: 7.6, y: VILLAGE_Y, blend: 5.2 },
    { ...vPull(-48, -124), hx: 8.6, hz: 7.8, y: VILLAGE_Y, blend: 5.2 },
    { ...vPull(-66, -110), hx: 14, hz: 10, y: VILLAGE_Y, blend: 6 },
    { ...vPull(-66, -86), hx: 12, hz: 8, y: VILLAGE_Y, blend: 6 },
    { x: -70, z: -56, hx: 26, hz: 22, y: VILLAGE_Y, blend: 8 },
    { x: -124, z: -56, hx: 14, hz: 5, y: VILLAGE_Y, blend: 5 },
  );
  skipPads = false;
  return HOUSE_PADS;
}

export function flattenHousePads(x: number, z: number, y: number) {
  if (skipPads) return y;
  let out = y;
  for (const p of housePads()) {
    const dx = Math.abs(x - p.x) - p.hx;
    const dz = Math.abs(z - p.z) - p.hz;
    if (dx <= 0 && dz <= 0) {
      out = p.y;
      continue;
    }
    const d = Math.hypot(Math.max(0, dx), Math.max(0, dz));
    if (d < p.blend) {
      const u = 1 - d / p.blend;
      const s = u * u * (3 - 2 * u);
      out = out * (1 - s) + p.y * s;
    }
  }
  return out;
}

/** Thin fence AABBs. Gaps are the path gates — do not close them. */
export const FENCE_HITS: { cx: number; cz: number; hx: number; hz: number }[] = [
  { cx: vWorld(-24, -66).x - 7.4, cz: vWorld(-24, -66).z - 0.7, hx: 0.16, hz: 5.9 },
  { cx: vWorld(-24, -66).x, cz: vWorld(-24, -66).z - 6.6, hx: 7.4, hz: 0.16 },
  { cx: 0, cz: vWorld(0, -50).z - 6.4, hx: 7.1, hz: 0.16 },
  { cx: vWorld(0, -50).x - 7.1, cz: vWorld(0, -50).z - 0.9, hx: 0.16, hz: 5.5 },
  { cx: vWorld(0, -50).x + 7.1, cz: vWorld(0, -50).z - 0.9, hx: 0.16, hz: 5.5 },
  { cx: POND.x - 12, cz: POND.z + 8.5, hx: 6, hz: 0.16 },
];

export type TreeSpot = { x: number; z: number; s: number; r: number; h: number };

function seeded(start = 1) {
  let n = start;
  return () => {
    n = (n * 16807) % 2147483647;
    return (n - 1) / 2147483646;
  };
}

function quietGround(x: number, z: number) {
  if (Math.hypot(x - HUSH.x, z - HUSH.z) < 40) return true;
  if (Math.hypot(x - FORGOT.x, z - FORGOT.z) < 22) return true;
  if (Math.hypot(x - VEIL.x, z - VEIL.z) < VEIL.r + 3) return true;
  if (caveU(x, z) > 0.22) return true;
  return false;
}

export function treeSpots(): TreeSpot[] {
  const list: TreeSpot[] = [];
  const rnd = seeded();
  for (let i = 0; i < 520 && list.length < 240; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 40 + rnd() * 1680;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad - 10;
    if (Math.hypot(x, z - KEEP_Z) < 48) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 14) continue;
    if (pondU(x, z) > 0.08) continue;
    if (quietGround(x, z)) continue;
    if (z < VZ - 40 && Math.abs(x) < 12) continue;
    if (z > VZ && z < -16 && Math.abs(x) < 16) continue;
    list.push({
      x,
      z,
      s: 1.35 + rnd() * 1.15,
      r: rnd() * Math.PI,
      h: 0.92 + rnd() * 0.55,
    });
  }
  list.push(
    { x: 92, z: -380, s: 3.4, r: 0.4, h: 1.35 },
    { x: -98, z: -360, s: 3.1, r: 1.1, h: 1.28 },
    { x: 28, z: -430, s: 3.6, r: 2.2, h: 1.4 },
    { x: 120, z: -40, s: 2.8, r: 0.8, h: 1.22 },
    { x: -118, z: -18, s: 2.9, r: 1.6, h: 1.18 },
  );
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + 0.11;
    const dist = VR + 12 + (i % 5) * 7.5;
    const x = VX + Math.sin(a) * dist;
    const z = VZ + Math.cos(a) * dist;
    if (Math.hypot(x, z - KEEP_Z) < 34) continue;
    if (pondU(x, z) > 0.08) continue;
    list.push({
      x,
      z,
      s: 1.5 + (i % 4) * 0.24,
      r: a,
      h: 0.95 + (i % 3) * 0.14,
    });
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + 0.37;
    const dist = 92 + (i % 7) * 42;
    const x = VX + Math.sin(a) * dist;
    const z = VZ + Math.cos(a) * dist;
    if (Math.hypot(x, z - KEEP_Z) < 40) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 18) continue;
    if (pondU(x, z) > 0.08) continue;
    list.push({
      x,
      z,
      s: 1.6 + (i % 5) * 0.28,
      r: a * 0.7,
      h: 1.0 + (i % 4) * 0.12,
    });
  }
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2 + 0.61;
    const dist = 340 + (i % 8) * 55;
    const x = VX + Math.sin(a) * dist;
    const z = VZ + Math.cos(a) * dist;
    if (Math.hypot(x, z - KEEP_Z) < 40) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 18) continue;
    if (pondU(x, z) > 0.08) continue;
    list.push({
      x,
      z,
      s: 1.8 + (i % 5) * 0.32,
      r: a * 0.5,
      h: 1.05 + (i % 4) * 0.14,
    });
  }
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + 0.88;
    const dist = 720 + (i % 9) * 72;
    const x = VX + Math.sin(a) * dist;
    const z = VZ + Math.cos(a) * dist;
    if (Math.hypot(x, z - KEEP_Z) < 40) continue;
    if (pondU(x, z) > 0.08) continue;
    list.push({
      x,
      z,
      s: 1.9 + (i % 5) * 0.34,
      r: a * 0.4,
      h: 1.08 + (i % 4) * 0.16,
    });
  }
  // Run 153: Oakstead Field holds nothing but the castle (filtered last, so every other tree keeps its seed).
  return list.filter((t) => !inCastleField(t.x, t.z, 7));
}

export const TREES = treeSpots();

/**
 * Trunks that are actually drawn, registered by the renderers (N64Grove, BroadTrees). Collision uses only these:
 * TREES has 445 spots but the grove draws 28, so 417 invisible 1-2 m posts used to stop the hero in open grass.
 * r is the trunk's base radius (not the canopy), so only trunks are solid; saplings and bushes (r < 0.3) aren't.
 */
export type SolidTree = { x: number; z: number; r: number; k?: string; h?: number; pine?: boolean };
/**
 * NUM-89 Run 552 TREE_CLIMB (Kal): a tree's walkable branch ring. A climbed trunk ends at its real height (h, the drawn
 * tree's top above its foot; set by LushForest / LushTree / N64Grove), not a fixed 4.2 m: he mantles onto the branches
 * at BRANCH_K of that height and can stand on a ring BRANCH_IN..BRANCH_OUT metres out from the trunk.
 */
export const BRANCH_K = 0.52;
export const BRANCH_IN = 0.18;
export const BRANCH_OUT = 1.25;
/** Fallback trunk top (m above its foot) for solids with no drawn height (signposts, old registrations). */
export const TRUNK_TOP_FALLBACK = 4.2;
/** Where the climb on this trunk tops out (world y): the branch ring of a drawn tree, or the old fallback. */
export function treeBranchTop(t: SolidTree) {
  const h = t.h;
  return heightAt(t.x, t.z) + (h == null ? TRUNK_TOP_FALLBACK : Math.max(0, h * BRANCH_K));
}
/**
 * NUM-135 PINE_CLIMB (Kal t1888u): on a pine he climbs the trunk in the middle all the way to the top (not just to the
 * branch ring at BRANCH_K), and at the top holds on and leans out. Feet height at the top: his hands reach the tip.
 */
export const PINE_TOP_K = 0.8;
export function pineClimbTop(t: SolidTree) {
  const h = t.h;
  return heightAt(t.x, t.z) + (h == null ? TRUNK_TOP_FALLBACK : Math.max(0, h * PINE_TOP_K));
}
/** Branch-ring floor height at (x, z), or 0 when not over a drawn tree's branches (felled trees have h 0). */
export function treeBranchPerch(x: number, z: number) {
  let best = 0;
  for (const list of treeSolids.values()) {
    for (const t of list) {
      if (!t.h || t.h <= 0) continue;
      const dx = x - t.x;
      const dz = z - t.z;
      const out = t.r + BRANCH_OUT;
      if (Math.abs(dx) > out || Math.abs(dz) > out) continue;
      const d = Math.hypot(dx, dz);
      if (d < t.r + BRANCH_IN || d > out) continue;
      const y = heightAt(t.x, t.z) + t.h * BRANCH_K;
      if (y > best) best = y;
    }
  }
  return best;
}
export const treeSolids = new Map<string, SolidTree[]>();
if (typeof window !== "undefined") (window as unknown as { __treeSolids?: typeof treeSolids }).__treeSolids ??= treeSolids; // QA probes


/** Canopy stand height, or 0 if not over a tree. */
export function treePerch(x: number, z: number) {
  let best = 0;
  for (const t of TREES) {
    const canopy = 2.05 * t.s;
    if (Math.hypot(x - t.x, z - t.z) >= canopy) continue;
    const y = heightAt(t.x, t.z) + 4.15 * t.s;
    if (y > best) best = y;
  }
  return best;
}

export type RockSpot = { x: number; z: number; s: number; r: number; k: number };

export function rockSpots(): RockSpot[] {
  const list: RockSpot[] = [];
  const rnd = seeded(3);
  for (let i = 0; i < 160; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 22 + rnd() * 8500;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad - 8;
    if (Math.hypot(x, z - KEEP_Z) < 18) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 14) continue;
    if (quietGround(x, z)) continue;
    if (z > VZ && z < -16 && Math.abs(x) < 16) continue;
    list.push({
      x,
      z,
      s: 0.38 + rnd() * 0.22,
      r: rnd() * Math.PI,
      k: rnd(),
    });
  }
  const nearTown: { x: number; z: number; s: number; r: number }[] = [
    { x: 14.2, z: VZ + VR + 10, s: 0.5, r: 0.4 },
    { x: -18.6, z: VZ + VR + 14, s: 0.48, r: 1.15 },
    { x: 28.4, z: VZ + VR + 6, s: 0.52, r: 0.7 },
    { x: VX + VR + 12, z: VZ + 8, s: 0.5, r: 0.55 },
    { x: VX + VR + 8, z: VZ - 10, s: 0.46, r: 1.4 },
    { x: VX - VR - 10, z: VZ + 6, s: 0.5, r: 0.2 },
    { x: VX - VR - 14, z: VZ - 12, s: 0.48, r: 1.8 },
    { x: 8.2, z: -22.4, s: 0.5, r: 0.9 },
    { x: -12.6, z: -16.8, s: 0.47, r: 0.35 },
    { x: 22.8, z: -8.4, s: 0.49, r: 1.25 },
  ];
  for (const t of nearTown) list.push({ x: t.x, z: t.z, s: t.s, r: t.r, k: 0.4 });
  const meadowRocks: { x: number; z: number; s: number; r: number }[] = [
    { ...vPull(-36, -46), s: 1.15, r: 0.4 },
    { ...vPull(42, -78), s: 0.62, r: 1.1 },
    { x: -96, z: -84, s: 1.25, r: 0.2 },
    { ...vPull(-22, -156), s: 0.7, r: 0.8 },
    { x: -88, z: -150, s: 1.05, r: 1.4 },
    { ...vPull(18, -28), s: 0.58, r: 0.3 },
    { x: 54, z: -40, s: 1.35, r: 0.9 },
    { ...vPull(-48, -70), s: 0.66, r: 1.7 },
    { ...vPull(6, -168), s: 1.1, r: 0.5 },
    { x: -112, z: -90, s: 0.72, r: 0.6 },
    { ...vPull(28, -150), s: 1.2, r: 1.2 },
    { ...vPull(-6, -40), s: 0.55, r: 0.15 },
    { ...vPull(70, -108), s: 1.4, r: 0.77 },
    { x: -120, z: -30, s: 0.64, r: 1.0 },
    { x: -100, z: -40, s: 1.05, r: 0.33 },
    { ...vPull(36, -170), s: 0.6, r: 0.4 },
  ];
  for (const t of meadowRocks) list.push({ x: t.x, z: t.z, s: t.s, r: t.r, k: 0.51 });
  const boulders: { x: number; z: number; s: number; r: number }[] = [
    { x: 62.4, z: -8.6, s: 2.15, r: 0.4 },
    { x: -64.2, z: 8.4, s: 1.92, r: 1.35 },
    { x: 142.2, z: 36.4, s: 2.05, r: 0.6 },
    { x: -154.6, z: 48.2, s: 2.22, r: 1.1 },
    { x: 310, z: -40, s: 2.35, r: 0.9 },
    { x: -320, z: 70, s: 2.18, r: 1.4 },
    { x: 248.6, z: -128.4, s: 2.32, r: 1.6 },
    { x: 418.2, z: 74.6, s: 2.22, r: 1.25 },
    { x: 88.4, z: 214.2, s: 2.05, r: 0.5 },
    { x: 94.6, z: 220.8, s: 1.95, r: 1.1 },
    { x: 82.2, z: 226.4, s: 2.12, r: 0.8 },
    { x: -92.4, z: 348.2, s: 2.28, r: 1.3 },
    { x: -605, z: -22, s: 2.08, r: 0.7 },
    { x: 648, z: 158, s: 1.95, r: 1.2 },
    { x: 74, z: 538, s: 2.12, r: 0.4 },
    { x: 776, z: -304, s: 2.25, r: 1.5 },
    { x: -206, z: 498, s: 1.88, r: 0.9 },
  ];
  for (const b of boulders) {
    if (Math.hypot(b.x, b.z - KEEP_Z) < 16) continue;
    if (Math.hypot(b.x - VX, b.z - VZ) < VR + 6) continue;
    list.push({ x: b.x, z: b.z, s: b.s, r: b.r, k: 0.82 });
  }
  // Run 554A (Kal t1610u): never a boulder or rock on a campfire or its log seats.
  const fires = campfireCenters();
  return list.filter((r) => !onCampfire(r.x, r.z, fires, rockRadius(r.s)));
}

/** Run 554A: every campfire centre (soldier camps, the village fire pit, the abandoned camp, the Waystone fire). */
export function campfireCenters(): { x: number; z: number }[] {
  return [...CAMPS.map((c) => ({ x: c.x, z: c.z })), vPull(VX, VZ + 8), CAMP_AT, WAY_FIRE];
}

export const ROCKS = rockSpots();
export const blownRocks = new Set<string>();

/** Some rocks hide a grotto. The hole is the rock's own footprint. */
export const GROTTO_ROCKS: { x: number; z: number }[] = [];
{
  const used: { x: number; z: number }[] = [];
  for (const r of ROCKS) {
    if (r.s < 0.95) continue;
    const n = Math.abs(Math.floor(r.x * 3.1 + r.z * 7.7));
    if (n % 5 !== 0) continue;
    if (used.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < 18)) continue;
    used.push(r);
    GROTTO_ROCKS.push({ x: r.x, z: r.z });
  }
}

export function grottoDrop(x: number, z: number) {
  let best = 0;
  for (const r of GROTTO_ROCKS) {
    if (!blownRocks.has(rockKey(r.x, r.z))) continue;
    const d = Math.hypot(x - r.x, z - r.z);
    if (d > 1.15) continue;
    const u = 1 - d / 1.15;
    if (u * 2.8 > best) best = u * 2.8;
  }
  return best;
}

export function rockKey(x: number, z: number) {
  return `${x.toFixed(1)},${z.toFixed(1)}`;
}

export function rockGone(x: number, z: number) {
  return blownRocks.has(rockKey(x, z));
}

export function rockRadius(s: number) {
  return 0.62 * s;
}

export function rockHeight(s: number) {
  return Math.max(0.22, 0.58 * s);
}

export function climbOnRocks(x: number, z: number) {
  let h = 0;
  for (const r of ROCKS) {
    if (r.s < 1.1 || rockGone(r.x, r.z)) continue;
    const rad = rockRadius(r.s);
    if (Math.hypot(x - r.x, z - r.z) < rad * 0.78) h = Math.max(h, rockHeight(r.s));
  }
  return h;
}

export const LOGS: { x: number; z: number; s: number; r: number }[] = [
  { x: 28.4, z: 18.2, s: 1, r: 0.4 },
  { x: -34.2, z: 12.6, s: 0.92, r: 1.1 },
  { x: 48.6, z: -22.4, s: 1.08, r: -0.5 },
  { x: -56.2, z: -18.8, s: 0.86, r: 0.8 },
  { x: 102.4, z: 28.2, s: 1.12, r: 0.2 },
];

export const SHROOMS: { x: number; z: number; s: number }[] = [
  { x: 26.4, z: 16.2, s: 1 },
  { x: -30.8, z: 10.4, s: 0.9 },
  { x: 44.2, z: -18.6, s: 1.1 },
];

export type GrassTuft = { id: string; x: number; z: number };

export function fieldPebbles(world: WorldId): { id: string; x: number; z: number }[] {
  const list: { id: string; x: number; z: number }[] = [];
  const rnd = seeded(world.length * 19 + 3);
  const count = world === "meadow" ? 10 : 6;
  for (let i = 0; i < count * 2 && list.length < count; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 6 + rnd() * (world === "meadow" ? 34 : 16);
    const x = Math.cos(a) * rad + (world === "meadow" ? -6 : 2);
    const z = Math.sin(a) * rad + (world === "meadow" ? 10 : 10);
    if (pondU(x, z) > 0.12) continue;
    if (Math.hypot(x, z - KEEP_Z) < 16) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 8) continue;
    list.push({ id: `pb-${world}-${list.length}`, x, z });
  }
  return list;
}

export function pickShrooms(world: WorldId): { id: string; x: number; z: number; s: number }[] {
  if (world !== "meadow") {
    return [
      { id: `sh-${world}-0`, x: 6.4, z: 10.2, s: 1 },
      { id: `sh-${world}-1`, x: -7.8, z: -3.4, s: 0.9 },
    ];
  }
  const list: { id: string; x: number; z: number; s: number }[] = [];
  TREES.forEach((t, i) => {
    if (i % 7 !== 0) return;
    if (Math.hypot(t.x, t.z - KEEP_Z) < 20) return;
    if (Math.hypot(t.x - VX, t.z - VZ) < VR + 4) return;
    list.push({
      id: `sh-t${i}`,
      x: t.x + 0.7 * t.s,
      z: t.z + 0.55 * t.s,
      s: 0.85 + (i % 3) * 0.1,
    });
  });
  const extras = [
    { id: "sh-r0", x: 62.4 + 1.2, z: -8.6, s: 0.9 },
    { id: "sh-h0", x: vWorld(-24, -66).x + 2.2, z: vWorld(-24, -66).z + 2.4, s: 0.8 },
  ];
  return [...list.slice(0, 18), ...extras];
}

export const pickedShrooms = new Set<string>();

export function grassWhisps(world: WorldId): { x: number; z: number }[] {
  if (world === "grave" || world === "cavern" || world === "echo" || world === "keep") return [];
  const list: { x: number; z: number }[] = [];
  const rnd = seeded(17 + world.length * 11);
  const count = world === "meadow" ? 110 : 32;
  for (let i = 0; i < count * 2 && list.length < count; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 10 + rnd() * (world === "meadow" ? 1800 : 56);
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad - 8;
    if (pondU(x, z) > 0.12) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 14) continue;
    if (Math.hypot(x, z - KEEP_Z) < 16) continue;
    if (z > VZ && z < -16 && Math.abs(x) < 16) continue;
    list.push({ x, z });
  }
  return list;
}

export function grassTufts(world: WorldId): GrassTuft[] {
  if (world === "grave") return [];
  const list: GrassTuft[] = [];
  const rnd = seeded(11 + world.length * 13);
  const count = world === "meadow" ? 110 : 28;
  for (let i = 0; i < count * 3 && list.length < count; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 8 + rnd() * (world === "meadow" ? 2000 : 48);
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad - 6;
    if (pondU(x, z) > 0.12) continue;
    if (Math.hypot(x - VX, z - VZ) < VR + 14) continue;
    if (Math.hypot(x, z - KEEP_Z) < 16) continue;
    if (z > VZ && z < -16 && Math.abs(x) < 16) continue;
    list.push({ id: `g-${world}-${list.length}`, x, z });
  }
  return list;
}

export function isDungeon(world: WorldId) {
  return world !== "meadow" && world !== "keep" && world !== "arena";
}

export function isDeepDungeon(world: WorldId) {
  return isDungeon(world) && world !== "cavern" && world !== "marsh";
}

export function isBossKind(kind: string) {
  return kind === "remainder" || kind === "leftover" || kind === "nag" || kind === "rook" || kind === "warden";
}

export function spawnOnField(
  world: WorldId,
  resume: { x: number; y: number } | null,
): { x: number; z: number } {
  if (world === "meadow") {
    if (resume && Number.isFinite(resume.x) && Number.isFinite(resume.y)) {
      const fix = remapIsleSave(resume.x, resume.y);
      if (fix) return { x: fix.x, z: fix.z };
      if (Math.abs(resume.x) < 250 && resume.y < 4 && resume.y > -400) {
        return { x: resume.x, z: resume.y };
      }
    }
    // Run 148 FOREST_POCKET: new games (and unreadable resumes) start in the home wood, below the tree-house ladder.
    return { x: TREE_LADDER.x, z: TREE_LADDER.z + 2.2 };
  }
  if (resume && Number.isFinite(resume.x) && Number.isFinite(resume.y) && Math.abs(resume.x) < 15000 && Math.abs(resume.y) < 16000) {
    if (isDungeon(world)) return clampResumeToRooms(world, resume.x, resume.y);
    return { x: resume.x, z: resume.y };
  }
  if (world === "arena") return { x: 0, z: 12 };
  if (world === "keep") return { x: 0, z: 8.4 };
  if (isDungeon(world)) return { x: 0, z: 16.2 };
  return { x: 0, z: 12.4 };
}

export type FieldSpot = { id: string; kind: string; x: number; z: number };
/** y (optional): the floor height for a crystal up on a landmark deck; ground crystals sit on heightAt. */
export type CrystalSpot = { id: string; x: number; z: number; y?: number };

/**
 * Run 54: a sensible handful of the out-of-reach meadow foes and crystals, brought inside the ridge.
 * Overrides by id, so save flags (defeated/collected) stay stable; kinds are kept; the rest stay where they are.
 * Foes: four small groups of three on forest edges and by the ruin, well clear of the spawn and the village.
 * Run 56: each group is one species so you can tell them apart at a glance (coat + fighting style come with the kind):
 * stone glyphites lurk in the ruin (half-buried, guard, tough), green timesprouts hold the wood edge (circle and
 * shoot), teal bog lizards hop round the pond, rust emberlings roam the east wood (fast lunges, spit).
 * Crystals: hidden corners (behind the knight plinth, the tent, the oak roots, the spire, the pond reeds...) and
 * up on the lookout and the tree-house deck. Each is 25 m+ from every other reachable crystal.
 */
const MEADOW_MOVE: Record<string, { x: number; z: number; y?: number; kind?: string }> = {
  // the broken watchtower on the hill: glyphites
  "meadow-e9": { x: 64, z: 6, kind: "glyphite" },
  "meadow-e4": { x: 33, z: 25.2, kind: "glyphite" },
  "meadow-e5": { x: 33, z: 14.8, kind: "glyphite" },
  // north-west wood edge: timesprouts
  "meadow-e6": { x: -55, z: 55.2, kind: "timesprout" },
  "meadow-e10": { x: -84, z: 32, kind: "timesprout" },
  "meadow-e11": { x: -46.6, z: 58.4, kind: "timesprout" },
  // the reedy pond corner, south-west: bog lizards
  "meadow-e12": { x: -120, z: -160, kind: "driplet" },
  "meadow-e13": { x: -90, z: -184, kind: "driplet" },
  "meadow-e14": { x: -127, z: -155, kind: "driplet" },
  // the east wood edge: emberlings
  "meadow-e18": { x: 122, z: -74, kind: "emberling" },
  "meadow-e19": { x: 140, z: -40, kind: "emberling" },
  "meadow-e20": { x: 113, z: -79.2, kind: "emberling" },
  // Run 205: spread apart so no three foes stand within 40 m, and no two species share a 40 m patch
  "meadow-e8": { x: -150, z: -104, kind: "forestfang" },
  // crystals: hidden corners
  "meadow-c8": { x: 52, z: 46.2 },
  "meadow-c9": { x: 80, z: -44 },
  "meadow-c10": { x: -113, z: 22 },
  "meadow-c11": { ...vPull(-79.2, -106.5) },
  "meadow-c12": { ...vPull(80.4, -116.4) },
  "meadow-c13": { x: 144, z: 18 },
  "meadow-c14": { x: -64, z: -49 },
  "meadow-c15": { x: -115.6, z: -178 },
  "meadow-c18": { x: -120, z: 110 },
  "meadow-c19": { x: 150, z: -110 },
  // crystals: up on the lookout deck and the tree-house porch (floor heights read by climbing each ladder in a probe)
  "meadow-c16": { ...vPull(-32.5, -43.9), y: 14.74 },
  "meadow-c17": { ...vPull(-23.7, -155.3), y: 9.11 },
};
/**
 * Run 158 (Payton: foes stuck in the Oakstead tree line, "a Fang in town"): five field foes rolled spots inside or
 * on the town's ring of trees (e0 e1 e17 e48 inside VR, e57 in the square). Any foe within VR + 8 of the town centre
 * is carried straight outward to VR + 16, clear of the tree belt; ids (and so save flags) are unchanged.
 */
function outOfTown<T extends { id: string; x: number; z: number }>(list: T[]): T[] {
  return list.map((s) => {
    const dx = s.x - VX, dz = s.z - VZ;
    const d = Math.hypot(dx, dz);
    if (d >= VR + 8) return s;
    const a = d > 0.5 ? Math.atan2(dz, dx) : 0.7;
    return { ...s, x: VX + Math.cos(a) * (VR + 16), z: VZ + Math.sin(a) * (VR + 16) };
  });
}
/**
 * Run 205 FOE_HABITAT (Payton: fewer foes, spread out, not clumped or mixed): meadow foes retired from the spawn list
 * (ids stay free, so saves keep their flags): the third of each wood/ruin/pond trio, a glyphite that spawned standing
 * in the river, the umbral that stood among the village-edge timesprouts, and the third village-edge timesprout. scripts/foe-habitat.test.mjs guards it.
 */
const MEADOW_RETIRED = new Set(["meadow-e5", "meadow-e11", "meadow-e14", "meadow-e20", "meadow-e7", "meadow-e48", "meadow-e17"]);
function moveIn<T extends { id: string; x: number; z: number }>(list: T[]): T[] {
  return list.filter((s) => !MEADOW_RETIRED.has(s.id)).map((s) => (MEADOW_MOVE[s.id] ? { ...s, ...MEADOW_MOVE[s.id] } : s));
}

/**
 * Run 291 NO_ENEMIES: what the game spawns. With enemies off (foesSwitch.ts) no spot holds a foe; crystals and the
 * gate are unchanged. fieldActorsAll keeps the full list (the peaceful clear in puzzleLayer reads the guardians).
 */
export function fieldActors(world: WorldId): ReturnType<typeof fieldActorsAll> {
  const all = fieldActorsAll(world);
  return enemiesOn() ? all : { ...all, enemies: [] };
}

export function fieldActorsAll(world: WorldId): {
  enemies: FieldSpot[];
  crystals: CrystalSpot[];
  gate: { x: number; z: number };
} {
  if (world === "arena") {
    const n = 12;
    return {
      enemies: Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return { id: `arena-e${i}`, kind: "plusling", x: Math.cos(a) * 18.2, z: Math.sin(a) * 18.2 };
      }),
      crystals: [],
      gate: { x: 0, z: -16 },
    };
  }
  if (world === "keep") {
    return {
      enemies: [{ id: "keep-malverak", kind: "warden", x: 0, z: -9.2 }],
      crystals: [
        { id: "keep-c0", x: -6.4, z: 8.6 },
        { id: "keep-c1", x: 6.4, z: 8.6 },
        { id: "keep-c2", x: 0, z: 10.2 },
      ],
      gate: { x: 0, z: 14 },
    };
  }
  if (world === "meadow") {
    return {
      enemies: outOfTown(moveIn([
        { id: "meadow-e0", kind: "timesprout", ...vPull(18, -40) },
        { id: "meadow-e1", kind: "plusling", ...vPull(-16, -38) },
        { id: "meadow-e2", kind: "firefang", x: 88, z: -96 },
        { id: "meadow-e3", kind: "glyphite", ...vPull(-82, -92) },
        { id: "meadow-e4", kind: "plusling", x: 220, z: -280 },
        { id: "meadow-e5", kind: "plusling", x: -210, z: -260 },
        { id: "meadow-e6", kind: "timesprout", x: 180, z: 160 },
        { id: "meadow-e7", kind: "glyphite", x: 96, z: -134 },
        { id: "meadow-e8", kind: "forestfang", x: -92, z: -130 },
        { id: "meadow-e9", kind: "firefang", x: -160, z: 180 },
        { id: "meadow-e10", kind: "minifang", x: 24, z: -198 },
        { id: "meadow-e11", kind: "wingedfang", x: -30, z: -202 },
        { id: "meadow-e12", kind: "plusling", x: 140, z: -240 },
        { id: "meadow-e13", kind: "aquafang", x: 90, z: 280 },
        { id: "meadow-e14", kind: "goldenfang", x: 340, z: -230 },
        { id: "meadow-e15", kind: "camouflagefang", x: -110, z: -42 },
        { id: "meadow-e16", kind: "poisonfang", x: 78, z: 52 },
        { id: "meadow-e17", kind: "plusling", ...vPull(48, -46) },
        { id: "meadow-e18", kind: "lightningfang", x: 420, z: 40 },
        { id: "meadow-e19", kind: "plusling", x: -380, z: -20 },
        { id: "meadow-e20", kind: "armoredfang", x: 250, z: -460 },
        { id: "meadow-e21", kind: "spikedfang", x: -240, z: 300 },
        { id: "meadow-e22", kind: "hornedfang", x: 620, z: -250 },
        { id: "meadow-e23", kind: "berserkerfang", x: -560, z: 160 },
        { id: "meadow-e24", kind: "plusling", x: 980, z: 80 },
        { id: "meadow-e25", kind: "windfang", x: -1020, z: 40 },
        { id: "meadow-e26", kind: "plusling", x: 220, z: 980 },
        { id: "meadow-e27", kind: "plusling", x: -180, z: -1020 },
        { id: "meadow-e28", kind: "plusling", x: 1080, z: -420 },
        { id: "meadow-e29", kind: "plusling", x: -980, z: -560 },
        { id: "meadow-e30", kind: "plusling", x: 760, z: 720 },
        { id: "meadow-e31", kind: "plusling", x: -840, z: 780 },
        { id: "meadow-e32", kind: "plusling", x: LOST_CART.x + 18, z: LOST_CART.z + 10 },
        { id: "meadow-e33", kind: "shadowfang", x: HAT_ROCK.x - 16, z: HAT_ROCK.z + 12 },
        { id: "meadow-e34", kind: "plusling", x: GEYSER_AT.x - 20, z: GEYSER_AT.z + 14 },
        { id: "meadow-e35", kind: "plusling", x: LIGHT_AT.x + 22, z: LIGHT_AT.z + 18 },
        { id: "meadow-e36", kind: "cursedfang", x: FACE_AT.x + 28, z: FACE_AT.z - 16 },
        { id: "meadow-e37", kind: "plusling", x: FOX_AT.x - 24, z: FOX_AT.z - 12 },
        { id: "meadow-e38", kind: "spectralfang", x: MAIL_NOWHERE.x + 16, z: MAIL_NOWHERE.z + 20 },
        { id: "meadow-e39", kind: "giantfang", x: SLEEP_GIANT.x + 40, z: SLEEP_GIANT.z + 20 },
        { id: "meadow-e40", kind: "stonefang", x: STONE_RING.x - 30, z: STONE_RING.z - 18 },
        { id: "meadow-e41", kind: "stealthfang", x: FOSSIL_AT.x - 22, z: FOSSIL_AT.z + 16 },
        { id: "meadow-e42", kind: "plusling", x: SWORD_STONE.x + 20, z: SWORD_STONE.z - 14 },
        { id: "meadow-e43", kind: "plusling", x: WHALE_AT.x + 36, z: WHALE_AT.z - 18 },
        { id: "meadow-e44", kind: "plusling", x: CLOUD_PIER.x + 22, z: CLOUD_PIER.z - 16 },
        { id: "meadow-e45", kind: "desertfang", x: SAND_SHIP.x - 24, z: SAND_SHIP.z + 14 },
        { id: "meadow-e46", kind: "icefang", x: ICE_CROWN.x + 18, z: ICE_CROWN.z + 20 },
        { id: "meadow-e47", kind: "crystalfang", x: NEEDLE_AT.x - 16, z: NEEDLE_AT.z + 12 },
        { id: "meadow-e48", kind: "umbral", x: LOOK_AT.x + 10, z: LOOK_AT.z + 8 },
        { id: "meadow-e49", kind: "plusling", x: SOCK_PEAK.x + 28, z: SOCK_PEAK.z - 16 },
        { id: "meadow-e50", kind: "forestfang", x: CLOCK_WOOD.x - 18, z: CLOCK_WOOD.z + 14 },
        { id: "meadow-e51", kind: "plusling", x: FLOWER_SEA.x + 22, z: FLOWER_SEA.z - 12 },
        { id: "meadow-e52", kind: "plusling", x: SNORE_HILL.x + 30, z: SNORE_HILL.z + 18 },
        { id: "meadow-e53", kind: "plusling", x: RAINBOW_ARCH.x - 16, z: RAINBOW_ARCH.z - 10 },
        { id: "meadow-e54", kind: "plusling", x: ANT_TABLE.x + 14, z: ANT_TABLE.z + 10 },
        { id: "meadow-e55", kind: "plusling", x: BIRD_STACK.x - 20, z: BIRD_STACK.z + 12 },
        { id: "meadow-e56", kind: "plusling", x: LOST_SHOE.x + 16, z: LOST_SHOE.z - 8 },
        { id: "meadow-e57", kind: "timesprout", ...vPull(VX + 10.2, VZ - 18) },
        { id: "meadow-e58", kind: "plusling", x: BREAD_HILL.x + 24, z: BREAD_HILL.z - 14 },
        { id: "meadow-e59", kind: "plusling", x: EDGE_MAIL.x + 12, z: EDGE_MAIL.z - 10 },
        { id: "meadow-e60", kind: "plusling", x: STAIR_NONE.x - 16, z: STAIR_NONE.z + 12 },
        { id: "meadow-e61", kind: "plusling", x: CHESS_AT.x + 18, z: CHESS_AT.z - 10 },
        { id: "meadow-e62", kind: "waterfang", x: EAST_LAKE.x - 14, z: EAST_LAKE.z + 10 },
        { id: "meadow-e63", kind: "plusling", x: DOOR_FIELD.x + 12, z: DOOR_FIELD.z + 8 },
        { id: "meadow-e64", kind: "plusling", x: YOU_COMPASS.x - 10, z: YOU_COMPASS.z + 8 },
        { id: "meadow-e65", kind: "plusling", x: PIANO_AT.x + 16, z: PIANO_AT.z - 10 },
        { id: "meadow-e66", kind: "plusling", x: SPOON_AT.x - 12, z: SPOON_AT.z + 8 },
        { id: "meadow-e67", kind: "plusling", x: BOAT_AT.x + 10, z: BOAT_AT.z - 8 },
        { id: "meadow-e68", kind: "plusling", x: CAT_AT.x + 20, z: CAT_AT.z + 12 },
        { id: "meadow-e69", kind: "plusling", x: WISH_AT.x - 8, z: WISH_AT.z + 6 },
        { id: "meadow-e70", kind: "plusling", x: CUP_AT.x + 14, z: CUP_AT.z - 8 },
        { id: "meadow-e71", kind: "plusling", x: UMBRELLA_AT.x - 12, z: UMBRELLA_AT.z + 10 },
        { id: "meadow-e72", kind: "plusling", x: SLIDE_AT.x + 16, z: SLIDE_AT.z + 12 },
        { id: "meadow-e73", kind: "plusling", x: HAT_FAR.x - 10, z: HAT_FAR.z - 8 },
      ])),
      crystals: moveIn([
        { id: "meadow-c0", x: 16.4, z: 24.2 },
        { id: "meadow-c1", x: -18.6, z: 20.4 },
        { id: "meadow-c2", x: 32.2, z: -8.6 },
        { id: "meadow-c3", x: -28.4, z: -22.2 },
        { id: "meadow-c4", x: 8.2, z: 36.4 },
        { id: "meadow-c5", x: -48.2, z: 6.4 },
        { id: "meadow-c6", x: 54.6, z: 12.8 },
        { id: "meadow-c7", x: -8.4, z: 44.2 },
        { id: "meadow-c8", x: 280, z: 90 },
        { id: "meadow-c9", x: -310, z: 140 },
        { id: "meadow-c10", x: 540, z: -180 },
        { id: "meadow-c11", x: -520, z: 220 },
        { id: "meadow-c12", x: 620, z: 380 },
        { id: "meadow-c13", x: -580, z: -280 },
        { id: "meadow-c14", x: 700, z: -360 },
        { id: "meadow-c15", x: -640, z: 400 },
        { id: "meadow-c16", x: 480, z: 520 },
        { id: "meadow-c17", x: -420, z: 560 },
        { id: "meadow-c18", x: 200, z: -580 },
        { id: "meadow-c19", x: -180, z: -560 },
        { id: "meadow-c20", x: 740, z: 80 },
        { id: "meadow-c21", x: -720, z: 40 },
        { id: "meadow-c22", x: 360, z: -500 },
        { id: "meadow-c23", x: -340, z: 640 },
        { id: "meadow-c24", x: 1020, z: 200 },
        { id: "meadow-c25", x: -1080, z: 160 },
        { id: "meadow-c26", x: 180, z: 1040 },
        { id: "meadow-c27", x: -160, z: -1100 },
        { id: "meadow-c28", x: 1180, z: -480 },
        { id: "meadow-c29", x: -1140, z: -620 },
        { id: "meadow-c30", x: WIND_HILL.x + 8, z: WIND_HILL.z - 6 },
        { id: "meadow-c31", x: MOON_POND.x - 6, z: MOON_POND.z + 8 },
        { id: "meadow-c32", x: LOST_CART.x + 5, z: LOST_CART.z - 4 },
        { id: "meadow-c33", x: HAT_ROCK.x - 6, z: HAT_ROCK.z + 5 },
        { id: "meadow-c34", x: GEYSER_AT.x + 6, z: GEYSER_AT.z - 4 },
        { id: "meadow-c35", x: LIGHT_AT.x - 8, z: LIGHT_AT.z + 6 },
        { id: "meadow-c36", x: FACE_AT.x + 10, z: FACE_AT.z - 8 },
        { id: "meadow-c37", x: FOX_AT.x - 6, z: FOX_AT.z + 8 },
        { id: "meadow-c38", x: BEAN_AT.x - 4, z: BEAN_AT.z + 6 },
        { id: "meadow-c39", x: CONCH_AT.x + 5, z: CONCH_AT.z - 5 },
        { id: "meadow-c40", x: SLEEP_GIANT.x + 12, z: SLEEP_GIANT.z - 8 },
        { id: "meadow-c41", x: STONE_RING.x + 6, z: STONE_RING.z },
        { id: "meadow-c42", x: MIRROR_LAKE.x - 8, z: MIRROR_LAKE.z + 6 },
        { id: "meadow-c43", x: FOSSIL_AT.x - 5, z: FOSSIL_AT.z + 4 },
        { id: "meadow-c44", x: SWORD_STONE.x + 4, z: SWORD_STONE.z - 6 },
        { id: "meadow-c45", x: LOOK_AT.x - 3, z: LOOK_AT.z + 4 },
        { id: "meadow-c46", x: WHALE_AT.x + 10, z: WHALE_AT.z - 6 },
        { id: "meadow-c47", x: CLOUD_PIER.x - 6, z: CLOUD_PIER.z + 4 },
        { id: "meadow-c48", x: SAND_SHIP.x + 8, z: SAND_SHIP.z - 4 },
        { id: "meadow-c49", x: ICE_CROWN.x - 5, z: ICE_CROWN.z + 6 },
        { id: "meadow-c50", x: NEEDLE_AT.x + 4, z: NEEDLE_AT.z - 5 },
        { id: "meadow-c51", x: SOCK_PEAK.x + 8, z: SOCK_PEAK.z - 6 },
        { id: "meadow-c52", x: CLOCK_WOOD.x - 5, z: CLOCK_WOOD.z + 4 },
        { id: "meadow-c53", x: FLOWER_SEA.x + 6, z: FLOWER_SEA.z - 4 },
        { id: "meadow-c54", x: SNORE_HILL.x - 8, z: SNORE_HILL.z + 6 },
        { id: "meadow-c55", x: RAINBOW_ARCH.x + 4, z: RAINBOW_ARCH.z },
        { id: "meadow-c56", x: ANT_TABLE.x - 3, z: ANT_TABLE.z + 3 },
        { id: "meadow-c57", x: BIRD_STACK.x + 5, z: BIRD_STACK.z - 4 },
        { id: "meadow-c58", x: LOST_SHOE.x - 4, z: LOST_SHOE.z + 5 },
        { id: "meadow-c59", ...vPull(VX + 0.2, VZ - 9) },
        { id: "meadow-c60", x: BREAD_HILL.x + 6, z: BREAD_HILL.z - 4 },
        { id: "meadow-c61", x: EDGE_MAIL.x - 3, z: EDGE_MAIL.z + 2 },
        { id: "meadow-c62", x: STAIR_NONE.x + 4, z: STAIR_NONE.z - 3 },
        { id: "meadow-c63", x: CHESS_AT.x - 5, z: CHESS_AT.z + 4 },
        { id: "meadow-c64", x: EAST_LAKE.x + 5, z: EAST_LAKE.z - 3 },
        { id: "meadow-c65", x: DOOR_FIELD.x - 4, z: DOOR_FIELD.z + 3 },
        { id: "meadow-c66", x: YOU_COMPASS.x + 3, z: YOU_COMPASS.z - 4 },
        { id: "meadow-c67", x: PIANO_AT.x + 4, z: PIANO_AT.z - 3 },
        { id: "meadow-c68", x: SPOON_AT.x - 4, z: SPOON_AT.z + 3 },
        { id: "meadow-c69", x: BOAT_AT.x + 3, z: BOAT_AT.z - 2 },
        { id: "meadow-c70", x: CAT_AT.x - 6, z: CAT_AT.z + 4 },
        { id: "meadow-c71", x: WISH_AT.x + 4, z: WISH_AT.z - 3 },
        { id: "meadow-c72", x: CUP_AT.x - 4, z: CUP_AT.z + 3 },
        { id: "meadow-c73", x: UMBRELLA_AT.x + 5, z: UMBRELLA_AT.z - 3 },
        { id: "meadow-c74", x: SLIDE_AT.x + 6, z: SLIDE_AT.z - 4 },
        { id: "meadow-c75", x: HAT_FAR.x - 3, z: HAT_FAR.z + 4 },
      ]),
      gate: { x: 0, z: -70 },
    };
  }
  if (isDungeon(world)) {
    if (world === "crater") {
      return {
        enemies: [
          { id: "crater-e0", kind: "firefang", x: -12, z: roomZ(5) },
          { id: "crater-e1", kind: "firefang", x: 12, z: roomZ(6) + 4 },
          { id: "crater-e2", kind: "berserkerfang", x: -10, z: roomZ(8) },
          { id: "crater-warden", kind: "warden", x: 0, z: roomZ(dungeonRoomCount(world) - 2) },
        ],
        crystals: Array.from({ length: dungeonRoomCount(world) }, (_, i) => ({
          id: `crater-c${i}`,
          x: i % 2 ? 18 : -18,
          z: roomZ(i) + 10,
        })),
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "marsh") {
      return {
        enemies: [
          { id: "marsh-e0", kind: "poisonfang", x: -12, z: roomZ(5) },
          { id: "marsh-e1", kind: "aquafang", x: 12, z: roomZ(6) + 4 },
          { id: "marsh-e2", kind: "waterfang", x: -8, z: roomZ(8) },
          { id: "marsh-warden", kind: "warden", x: 0, z: roomZ(dungeonRoomCount(world) - 2) },
        ],
        crystals: Array.from({ length: dungeonRoomCount(world) }, (_, i) => ({
          id: `marsh-c${i}`,
          x: i % 2 ? 18 : -18,
          z: roomZ(i) + 10,
        })),
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "grove") {
      return {
        enemies: [
          { id: "grove-e0", kind: "forestfang", x: -12, z: roomZ(5) },
          { id: "grove-e1", kind: "camouflagefang", x: 12, z: roomZ(6) + 4 },
          { id: "grove-e2", kind: "hornedfang", x: -8, z: roomZ(8) },
          { id: "grove-warden", kind: "warden", x: 0, z: roomZ(dungeonRoomCount(world) - 2) },
        ],
        crystals: Array.from({ length: dungeonRoomCount(world) }, (_, i) => ({
          id: `grove-c${i}`,
          x: i % 2 ? 18 : -18,
          z: roomZ(i) + 10,
        })),
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "grave") {
      return {
        enemies: [
          { id: "grave-e0", kind: "icefang", x: -12, z: roomZ(5) },
          { id: "grave-e1", kind: "shadowfang", x: 12, z: roomZ(6) + 4 },
          { id: "grave-e2", kind: "spectralfang", x: -8, z: roomZ(8) },
          { id: "grave-warden", kind: "warden", x: 0, z: roomZ(dungeonRoomCount(world) - 2) },
        ],
        crystals: Array.from({ length: dungeonRoomCount(world) }, (_, i) => ({
          id: `grave-c${i}`,
          x: i % 2 ? 18 : -18,
          z: roomZ(i) + 10,
        })),
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "waste") {
      return {
        enemies: [
          { id: "waste-e0", kind: "desertfang", x: -12, z: roomZ(5) },
          { id: "waste-e1", kind: "spikedfang", x: 12, z: roomZ(6) + 4 },
          { id: "waste-e2", kind: "armoredfang", x: -8, z: roomZ(8) },
          { id: "waste-warden", kind: "warden", x: 0, z: roomZ(dungeonRoomCount(world) - 2) },
        ],
        crystals: Array.from({ length: dungeonRoomCount(world) }, (_, i) => ({
          id: `waste-c${i}`,
          x: i % 2 ? 18 : -18,
          z: roomZ(i) + 10,
        })),
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "lake") {
      return {
        enemies: [
          { id: "lake-e0", kind: "waterfang", x: -12, z: roomZ(5) },
          { id: "lake-e1", kind: "aquafang", x: 12, z: roomZ(6) + 4 },
          { id: "lake-e2", kind: "wingedfang", x: -8, z: roomZ(8) },
          { id: "lake-warden", kind: "warden", x: 0, z: roomZ(dungeonRoomCount(world) - 2) },
        ],
        crystals: Array.from({ length: dungeonRoomCount(world) }, (_, i) => ({
          id: `lake-c${i}`,
          x: i % 2 ? 18 : -18,
          z: roomZ(i) + 10,
        })),
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "cavern") {
      return {
        enemies: [
          // Brief 20 §7.3: Grove Lizards in the jungle rooms (Thorn Pod / Vine Creeper are ForestFoes).
          { id: "cavern-e0", kind: "timesprout", x: -10, z: roomZ(3) },
          { id: "cavern-e1", kind: "timesprout", x: 10, z: roomZ(3) + 6 },
          { id: "cavern-e2", kind: "timesprout", x: 8, z: roomZ(5) + 8 },
          { id: "cavern-e3", kind: "timesprout", x: -8, z: roomZ(8) + 4 },
          // Boss room is Thornmantis (not a FieldFoe warden).
        ],
        crystals: [
          { id: "cavern-c0", x: -10, z: roomZ(0) - 4 },
          { id: "cavern-c1", x: 16, z: roomZ(3) - 8 },
          { id: "cavern-c2", x: -12, z: roomZ(6) },
          { id: "cavern-c3", x: 10, z: roomZ(9) },
        ],
        gate: { x: 0, z: 22.2 },
      };
    }
    if (world === "tower") {
      // Run 252: Far Tower shadow monsters (bloodless; they puff into smoke). Floor 5: shadow wolves.
      // Floor 6: shadow knights (armored) and one more wolf. Shadow bats swoop on both (emberBat.tsx TOWER lanes).
      return {
        enemies: [
          { id: "tower-e0", kind: "shadowfang", x: -10, z: roomZ(4) + 8 },
          { id: "tower-e1", kind: "shadowfang", x: 10, z: roomZ(4) + 2 },
          { id: "tower-e2", kind: "armoredfang", x: -9, z: roomZ(5) + 6 },
          { id: "tower-e3", kind: "armoredfang", x: 9, z: roomZ(5) + 2 },
          { id: "tower-e4", kind: "shadowfang", x: 0, z: roomZ(5) + 14 },
          // Run 253: Onyx, the final boss, on floor 7 (templeBoss.tsx draws him; warden fight rules).
          { id: "tower-warden", kind: "warden", x: 0, z: roomZ(6) + 22 },
        ],
        crystals: [],
        gate: { x: 0, z: 22.2 },
      };
    }
    const n = dungeonRoomCount(world);
    const kind = LEVELS[world].enemies[0]?.kind ?? "glyphite";
    const enemies: FieldSpot[] = [];
    for (let i = 5; i < n - 1; i++) {
      enemies.push({
        id: `${world}-e${i}`,
        kind,
        x: i % 2 ? 14 : -14,
        z: roomZ(i) + (i % 2 ? 6 : -4),
      });
    }
    if (isDeepDungeon(world)) {
      const boss = world === "echo" || world === "vault" ? "leftover" : "warden";
      enemies.push({ id: `${world}-warden`, kind: boss, x: 0, z: roomZ(n - 2) });
    }
    const crystals: CrystalSpot[] = Array.from({ length: n }, (_, i) => ({
      id: `${world}-c${i}`,
      x: i % 2 ? 18 : -18,
      z: roomZ(i) + 10,
    }));
    return { enemies, crystals, gate: { x: 0, z: 22.2 } };
  }
  return { enemies: [], crystals: [], gate: { x: 0, z: 12 } };
}

export function postgameEchoes(world: WorldId): FieldSpot[] {
  if (world === "arena" || world === "keep") return [];
  const kind = world === "meadow" ? "plusling" : world === "grove" ? "timesprout" : "glyphite";
  return [
    { id: `${world}-echo0`, kind, x: 14.2, z: 10.4 },
    { id: `${world}-echo1`, kind, x: -16.8, z: -8.2 },
  ];
}

export const WORLD_TINT: Record<
  WorldId,
  { grass: string; leaf: string; fog: string; sky: [number, number, number] }
> = {
  meadow: { grass: "#6a8a40", leaf: "#4a6a30", fog: "#d6d2c4", sky: [210, 204, 186] },
  cavern: { grass: "#7a6a52", leaf: "#6a5a42", fog: "#c8b89a", sky: [96, 78, 52] },
  marsh: { grass: "#3a6a48", leaf: "#2a5a38", fog: "#7ab0a0", sky: [22, 42, 28] },
  grove: { grass: "#2a5a28", leaf: "#1a4a1c", fog: "#4a6a48", sky: [16, 32, 8] },
  crater: { grass: "#5a2a18", leaf: "#3a1a10", fog: "#c06030", sky: [90, 22, 4] },
  lake: { grass: "#4a7a58", leaf: "#2a5a38", fog: "#88c4e0", sky: [18, 32, 70] },
  grave: { grass: "#e6eef4", leaf: "#c8d4dc", fog: "#c4d2de", sky: [78, 62, 18] },
  waste: { grass: "#d4b06a", leaf: "#8a6a30", fog: "#f0d8a0", sky: [95, 58, 10] },
  keep: { grass: "#6a7a58", leaf: "#3a5a38", fog: "#90a8c0", sky: [30, 28, 55] },
  echo: { grass: "#5a4a70", leaf: "#3a2a58", fog: "#8878b0", sky: [40, 16, 70] },
  ridge: { grass: "#3a6a30", leaf: "#2a4a20", fog: "#6a8a58", sky: [22, 40, 12] },
  spire: { grass: "#5a5c58", leaf: "#3a3c40", fog: "#90a0b0", sky: [28, 26, 48] },
  fen: { grass: "#3a6a58", leaf: "#2a4a48", fog: "#80c0c8", sky: [16, 48, 52] },
  hollow: { grass: "#4a2818", leaf: "#3a1810", fog: "#c07040", sky: [80, 28, 8] },
  vault: { grass: "#3a2a48", leaf: "#2a1a38", fog: "#6a5088", sky: [36, 12, 58] },
  // Run 116: sand ground (was meadow green), so low graphics, which skip the 38 m sand disc, still show sand.
  arena: { grass: "#9c7634", leaf: "#4a6a30", fog: "#a8c090", sky: [40, 50, 18] },
  // Run 252: Far Tower inside - dark slate stone with a purple hush (Onyx's colours).
  tower: { grass: "#4a4458", leaf: "#2e2840", fog: "#5a4a78", sky: [22, 14, 40] },
};

// Run 331: everything above (paths, pads, POIs) exists now, so the ground relief may start answering.
reliefLive = true;
