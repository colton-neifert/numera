/**
 * NUM-211: extra Oakstead houses scattered around the hill village, so it no longer looks like seven houses
 * lined up along the switchback paths. Kal: "add more houses to Oakstead and not make it be so perfect and
 * orderly ... I want it to be more like houses all around."
 *
 * Pure data + maths (no three.js / React), so the node tests can load it.
 *
 * Local axes: local +z is the front door side, faceDir(yaw) = (sin yaw, cos yaw); local +x = (cos yaw, -sin yaw).
 * Sizes are in the village range (about 8-14 m), smaller than the big new town's houses.
 */
import type { HouseShape } from "./newTownRules";
import { heightAt } from "./field";
import { GABLE_THICKNESS, townBarn } from "./newTownGables";

export type ScatterHouse = {
  id: string;
  name: string;
  shape: HouseShape;
  /** Where it sits, for the report. */
  place: string;
  x: number;
  z: number;
  /** Main block: w along local x, d along local z (door on +d/2). */
  w: number;
  d: number;
  /** Wall height to the eaves. */
  h: number;
  yaw: number;
  wall: string;
  roof: string;
  knock: string;
};

const D = Math.PI / 180;

export const OAK_SCATTER: ScatterHouse[] = [
  // Beside the way in, west of the river, south of the path's first corner.
  { id: "os-gate", name: "Gate cottage", shape: "porch", place: "beside the way in", x: 20, z: -318, w: 9.5, d: 7.5, h: 4.0, yaw: 20 * D, wall: "#efe3c8", roof: "#9a4a34", knock: "You knock, but nobody answers. A cat naps on the porch bench." },
  // Pair close together, west side between the river and the west bends.
  { id: "os-pair-a", name: "Riverside cottage", shape: "wide", place: "west pair, west of the bends", x: 67, z: -381, w: 10, d: 7.5, h: 4.2, yaw: 15 * D, wall: "#c4bcaa", roof: "#6e5a48", knock: "You knock. A voice inside says, \"Come back after supper!\"" },
  { id: "os-pair-b", name: "Riverside hut", shape: "twostorey", place: "west pair, west of the bends", x: 68, z: -395, w: 8, d: 7.5, h: 6.6, yaw: -25 * D, wall: "#e6dcc6", roof: "#5d6b78", knock: "You knock. Someone upstairs calls, \"Who is it?\" but the door stays shut." },
  // North edge, between the hen pen and the maze.
  { id: "os-north", name: "North longhouse", shape: "longlow", place: "north edge, below the maze", x: 108, z: -287, w: 12, d: 6.5, h: 3.6, yaw: -12 * D, wall: "#efe3c8", roof: "#8a5a36", knock: "You knock. It smells like fresh bread, but the door is shut." },
  // East side, past the fire pit.
  { id: "os-east", name: "East barn house", shape: "barn", place: "east edge, past the fire pit", x: 240, z: -318, w: 8.5, d: 11, h: 4.6, yaw: -65 * D, wall: "#9c4a34", roof: "#5a4636", knock: "You knock. You hear hens clucking inside, but nobody opens the door." },
  // Group of three round a small yard, on the high ground behind the top path.
  { id: "os-yard-a", name: "Yard house", shape: "lshape", place: "group of three round a yard, high up", x: 181, z: -424, w: 10, d: 7.5, h: 4.2, yaw: 160 * D, wall: "#efe3c8", roof: "#9a4a34", knock: "You knock. A dog barks inside, then it goes quiet." },
  { id: "os-yard-b", name: "Yard cottage", shape: "cross", place: "group of three round a yard, high up", x: 203, z: -425, w: 9.5, d: 8.5, h: 4.2, yaw: 200 * D, wall: "#eadfc4", roof: "#8c4a3a", knock: "You knock. A little note on the door says, \"Gone fishing.\"" },
  { id: "os-yard-c", name: "Yard tall house", shape: "twostorey", place: "group of three round a yard, high up", x: 192, z: -443, w: 8.5, d: 8, h: 6.8, yaw: 5 * D, wall: "#f1e6cc", roof: "#4f6a5a", knock: "You knock. Someone hums inside but does not come to the door." },
  // Higher up, behind Cole's house.
  { id: "os-high", name: "Hilltop tower house", shape: "tower", place: "higher up, behind the top row", x: 112, z: -438, w: 7.5, d: 7.5, h: 9.5, yaw: 30 * D, wall: "#b9b3a6", roof: "#4f5f6e", knock: "You knock. The sound echoes up the tower, but the door stays shut." },
  // Near the wild pond, on its west bank.
  { id: "os-pond", name: "Pond cottage", shape: "porch", place: "near the wild pond", x: 236, z: -446, w: 9, d: 7.5, h: 4.0, yaw: 100 * D, wall: "#f1e6cc", roof: "#7a4a32", knock: "You knock. You hear frogs by the pond, but nobody answers." },
];

export const OAK_SCATTER_IDS = new Set(OAK_SCATTER.map((h) => h.id));

export function scatterById(id: string) {
  return OAK_SCATTER.find((h) => h.id === id);
}

export function localToWorld(h: { x: number; z: number; yaw: number }, lx: number, lz: number) {
  const c = Math.cos(h.yaw);
  const s = Math.sin(h.yaw);
  return { x: h.x + lx * c + lz * s, z: h.z - lx * s + lz * c };
}
export function worldToLocal(h: { x: number; z: number; yaw: number }, x: number, z: number) {
  const c = Math.cos(h.yaw);
  const s = Math.sin(h.yaw);
  const rx = x - h.x;
  const rz = z - h.z;
  return { lx: rx * c - rz * s, lz: rx * s + rz * c };
}

/** Wing sizes scale with the house so village-sized houses keep the new town's shapes. */
export function wingOf(h: ScatterHouse) {
  if (h.shape === "lshape") return { ww: h.w * 0.42, wd: h.d * 0.75 };
  if (h.shape === "cross") return { cw: h.w * 0.46, ext: h.d * 0.34 };
  if (h.shape === "porch") return { pw: h.w - 1, pd: 3.0 };
  return null;
}

export type LocalBox = { lx0: number; lx1: number; lz0: number; lz1: number };

/** Solid wall boxes in local space (the porch is open, so it is not solid). */
export function scatterLocalBoxes(h: ScatterHouse): LocalBox[] {
  const hw = h.w / 2;
  const hd = h.d / 2;
  const main = { lx0: -hw, lx1: hw, lz0: -hd, lz1: hd };
  const wg = wingOf(h);
  if (h.shape === "lshape" && wg) return [main, { lx0: hw - wg.ww!, lx1: hw, lz0: -hd - wg.wd!, lz1: -hd }];
  // Cross arms run along local x, so the front (+z) door stays clear.
  if (h.shape === "cross" && wg) return [main, { lx0: -hw - wg.ext!, lx1: hw + wg.ext!, lz0: -wg.cw! / 2, lz1: wg.cw! / 2 }];
  return [main];
}

/** Whole footprint including wings and porch, local. */
export function scatterLocalBounds(h: ScatterHouse): LocalBox {
  const bs = scatterLocalBoxes(h);
  const b = { lx0: Math.min(...bs.map((q) => q.lx0)), lx1: Math.max(...bs.map((q) => q.lx1)), lz0: Math.min(...bs.map((q) => q.lz0)), lz1: Math.max(...bs.map((q) => q.lz1)) };
  const wg = wingOf(h);
  if (h.shape === "porch" && wg) b.lz1 = h.d / 2 + wg.pd!;
  return b;
}

export function scatterCorners(h: ScatterHouse) {
  const b = scatterLocalBounds(h);
  return [[b.lx0, b.lz0], [b.lx1, b.lz0], [b.lx1, b.lz1], [b.lx0, b.lz1]].map(([lx, lz]) => localToWorld(h, lx!, lz!));
}

/** Roof rise above the eaves, matching the drawing. */
export function scatterRoofRise(h: ScatterHouse) {
  if (h.shape === "tower") return 5.2 * (h.w / 16) * 1.6;
  if (h.shape === "longlow") return 2.2;
  if (h.shape === "twostorey") return 3.0;
  return 2.8;
}

/** Wall top above the floor (climb top / roof edge). */
export function scatterWallTop(h: ScatterHouse) {
  return h.h;
}

export function scatterDoor(h: ScatterHouse, extra = 0) {
  return localToWorld(h, 0, h.d / 2 + extra);
}

/** HOUSES entries: kit "town" with a truthy yaw, always live, shut doors with a knock line. */
export function oakScatterHouses() {
  return OAK_SCATTER.map((h) => ({
    id: h.id,
    world: "meadow" as const,
    kind: "cottage" as const,
    always: true as const,
    kit: "town" as const,
    yaw: h.yaw === 0 ? Math.PI * 2 : h.yaw,
    w: h.w,
    d: h.d,
    h: h.h,
    x: h.x,
    z: h.z,
    name: h.name + ", Oakstead",
    locked: true as const,
    lockSay: h.knock,
  }));
}

// ---- Ground, collision and roofs (NUM-211) ----

const floorCache = new Map<string, { floor: number; low: number }>();
/** Floor sits on the highest ground under the footprint; low is the lowest ground under it (and just outside). */
export function scatterGround(h: ScatterHouse) {
  const hit = floorCache.get(h.id);
  if (hit) return hit;
  const b = scatterLocalBounds(h);
  let hi = -1e9;
  let lo = 1e9;
  for (let lx = b.lx0 - 0.4; lx <= b.lx1 + 0.4; lx += 0.5)
    for (let lz = b.lz0 - 0.4; lz <= b.lz1 + 0.4; lz += 0.5) {
      const p = localToWorld(h, lx, lz);
      const y = heightAt(p.x, p.z);
      hi = Math.max(hi, y);
      lo = Math.min(lo, y);
    }
  const r = { floor: hi + 0.04, low: lo };
  floorCache.set(h.id, r);
  return r;
}

const BODY = 0.42;

/** Push out of the union of the (turned) wall boxes, never from one wing into another. */
function pushUnion(x: number, z: number, h: ScatterHouse, pad: number) {
  const L = worldToLocal(h, x, z);
  const rs = scatterLocalBoxes(h).map((b) => ({ lx0: b.lx0 - pad, lx1: b.lx1 + pad, lz0: b.lz0 - pad, lz1: b.lz1 + pad }));
  const inside = (lx: number, lz: number) => rs.some((b) => lx > b.lx0 && lx < b.lx1 && lz > b.lz0 && lz < b.lz1);
  if (!inside(L.lx, L.lz)) return null;
  let best = { lx: L.lx, lz: L.lz };
  let bestD = Infinity;
  const consider = (lx: number, lz: number) => {
    const d = Math.hypot(lx - L.lx, lz - L.lz);
    if (d < bestD && !inside(lx, lz)) {
      bestD = d;
      best = { lx, lz };
    }
  };
  for (const b of rs) {
    consider(b.lx0, L.lz);
    consider(b.lx1, L.lz);
    consider(L.lx, b.lz0);
    consider(L.lx, b.lz1);
  }
  // Inner corners of the L and cross shapes.
  for (const a of rs)
    for (const b of rs)
      for (const lx of [a.lx0, a.lx1])
        for (const lz of [b.lz0, b.lz1]) consider(lx, lz);
  return localToWorld(h, best.lx, best.lz);
}

function pushCircle(x: number, z: number, cx: number, cz: number, r: number) {
  const dx = x - cx;
  const dz = z - cz;
  const dd = Math.hypot(dx, dz);
  if (dd >= r) return null;
  if (dd < 1e-6) return { x: cx + r, z: cz };
  return { x: cx + (dx * r) / dd, z: cz + (dz * r) / dd };
}

/** Distance from a point to the scattered house's walls (0 inside). */
export function scatterWallDistance(h: ScatterHouse, x: number, z: number) {
  const L = worldToLocal(h, x, z);
  if (h.shape === "tower") return Math.max(0, Math.hypot(L.lx, L.lz) - (h.w / 2 + 0.25));
  let best = Infinity;
  for (const b of scatterLocalBoxes(h)) {
    const dx = Math.max(b.lx0 - L.lx, 0, L.lx - b.lx1);
    const dz = Math.max(b.lz0 - L.lz, 0, L.lz - b.lz1);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** Distance along a ray to the first wall, for climbing. */
export function scatterFace(h: ScatterHouse, hx: number, hz: number, ux: number, uz: number): number | null {
  const L = worldToLocal(h, hx, hz);
  const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
  const dx = ux * c - uz * s, dz = ux * s + uz * c;
  if (h.shape === "tower") {
    const r = h.w / 2 + 0.25;
    const a = dx * dx + dz * dz;
    const b = L.lx * dx + L.lz * dz;
    const cc = L.lx * L.lx + L.lz * L.lz - r * r;
    if (cc <= 0) return 0;
    const disc = b * b - a * cc;
    if (a < 1e-9 || disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / a;
    return t >= 0 ? t : null;
  }
  let best: number | null = null;
  for (const b of scatterLocalBoxes(h)) {
    let t0 = -1e9, t1 = 1e9;
    let miss = false;
    for (const [p0, dd, lo, hi] of [[L.lx, dx, b.lx0, b.lx1], [L.lz, dz, b.lz0, b.lz1]] as const) {
      if (Math.abs(dd) < 1e-6) {
        if (p0 < lo || p0 > hi) miss = true;
        continue;
      }
      let a = (lo - p0) / dd, e = (hi - p0) / dd;
      if (a > e) [a, e] = [e, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, e);
    }
    if (miss || t0 > t1 || t1 < 0) continue;
    const t = Math.max(0, t0);
    if (best === null || t < best) best = t;
  }
  return best;
}

/** Turned, shape-aware walls of the scattered Oakstead houses. Null when nothing is hit. */
export function collideOakScatter(nx: number, nz: number, y?: number, pad = BODY, cameraY?: number) {
  if (Math.hypot(nx - 140, nz + 352) > 190) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  for (const h of OAK_SCATTER) {
    if (Math.hypot(x - h.x, z - h.z) > Math.max(h.w, h.d) + 8) continue;
    const g = scatterGround(h);
    if (y !== undefined && y >= g.floor + h.h - 0.3) continue; // up on the roof
    if (cameraY !== undefined && cameraY > g.floor + h.h + scatterRoofRise(h) + 0.85) continue;
    const p = h.shape === "tower"
      ? pushCircle(x, z, h.x, h.z, h.w / 2 + 0.25 + pad)
      : pushUnion(x, z, h, pad);
    if (p) { x = p.x; z = p.z; hit = true; }
  }
  return hit ? { x, z } : null;
}

/** Inside a scattered house's footprint (local, any wing), with an optional margin. */
export function inScatterFootprint(h: ScatterHouse, x: number, z: number, margin = 0) {
  const L = worldToLocal(h, x, z);
  if (h.shape === "tower") return Math.hypot(L.lx, L.lz) < h.w / 2 + margin;
  return scatterLocalBoxes(h).some((b) => L.lx > b.lx0 - margin && L.lx < b.lx1 + margin && L.lz > b.lz0 - margin && L.lz < b.lz1 + margin);
}

/** World Y of the drawn tiles, so the hero stands on the roof he sees. */
export function scatterRoofY(h: ScatterHouse, x: number, z: number) {
  const g = scatterGround(h);
  const L = worldToLocal(h, x, z);
  const rise = scatterRoofRise(h);
  if (h.shape === "tower") {
    const u = Math.min(1, Math.hypot(L.lx, L.lz) / (h.w / 2 + 0.8));
    return g.floor + h.h + rise * (1 - u);
  }
  const top = (span: number, r: number, along: number) => {
    const half = span / 2 + 0.6;
    const drop = GABLE_THICKNESS / (2 * Math.cos(Math.atan2(r, half)));
    return r * (1 - Math.abs(along) / half) + drop;
  };
  let y = top(h.d, rise, L.lz);
  if (h.shape === "barn") {
    const barn = townBarn(h.w);
    const upper = barn.lift + top(barn.upperSpan, 2.0, L.lx);
    const lower = barn.lowerUnderside(L.lx) + (2 * GABLE_THICKNESS) / (2 * Math.cos(barn.ang));
    return g.floor + h.h + (Math.abs(L.lx) <= barn.upperSpan / 2 ? Math.max(upper, lower) : lower);
  }
  const wg = wingOf(h);
  if (h.shape === "lshape" && wg && L.lx >= h.w / 2 - wg.ww!) {
    const wing = top(wg.ww!, rise * 0.85, L.lx - (h.w / 2 - wg.ww! / 2));
    y = L.lz < -h.d / 2 ? wing : y;
  }
  if (h.shape === "cross" && wg && Math.abs(L.lz) <= wg.cw! / 2) {
    const arm = 0.4 + top(wg.cw!, rise * 0.9, L.lz);
    y = Math.abs(L.lx) > h.w / 2 ? arm : Math.max(y, arm);
  }
  return g.floor + h.h + y;
}

export function scatterRoofAt(x: number, z: number) {
  let best = 0;
  for (const h of OAK_SCATTER) {
    if (inScatterFootprint(h, x, z, -0.3)) best = Math.max(best, scatterRoofY(h, x, z));
  }
  return best;
}
