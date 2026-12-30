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
import { heightAt } from "./field";
import { sampleH } from "./lush/grid";
import { isGradedScatter, scatterGrade } from "./oakScatterGrade";
import { fieldHeight, fieldHeightTownPad, TERRAIN_REV } from "./field";
import { GABLE_THICKNESS, townBarn } from "./newTownGables";

import { OAK_SCATTER, OAK_SCATTER_IDS, scatterById, localToWorld, worldToLocal, wingOf, scatterLocalBoxes, scatterLocalBounds, scatterCorners, scatterRoofRise, scatterWallTop, scatterDoor } from "./oakScatterLayout";
import type { ScatterHouse, LocalBox } from "./oakScatterLayout";
export * from "./oakScatterLayout";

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
/** Floor sits on the highest ground, or is dug into steep hillsides so the entrance is at most 0.9 m up. */
export function scatterGround(h: ScatterHouse) {
  const hit = floorCache.get(h.id);
  if (hit) return hit;
  if (isGradedScatter(h)) {
    const gr = scatterGrade(h, fieldHeightTownPad, TERRAIN_REV);
    const bb = scatterLocalBounds(h);
    let low = gr.lo;
    for (let lx = bb.lx0 - 0.4; lx <= bb.lx1 + 0.4; lx += 0.5)
      for (let lz = bb.lz0 - 0.4; lz <= bb.lz1 + 0.4; lz += 0.5) {
        const p = localToWorld(h, lx, lz);
        low = Math.min(low, fieldHeight(p.x, p.z));
      }
    const result = { floor: gr.floor, low };
    floorCache.set(h.id, result);
    return result;
  }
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
  let floor = hi + 0.04;
  const porch = h.shape === "porch";
  const entry = scatterDoor(h, porch ? wingOf(h)!.pd! : 0);
  const ground = sampleH(entry.x, entry.z);
  if (floor - ground > 0.9) {
    // Keep a good height of wall above the uphill ground; windows there sit higher on the wall.
    const lowest = hi - (h.h - 2.4);
    floor = Math.min(floor, Math.max(lowest, ground + 0.75));
  }
  const r = { floor, low: lo };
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
    // The lower panels end where the upper roof begins; extending them across the ridge would float above the tiles.
    return g.floor + h.h + (Math.abs(L.lx) <= barn.upperSpan / 2 ? upper : lower);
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
