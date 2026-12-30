/**
 * NUM-206 ROOF_EDGE (Kal: "you're climbing up where the door is, and then the spot where the roof is coming down is
 * in your way, you should grab onto it and pull yourself up").
 *
 * For every house, the drawn roof in the house's own frame (local +z = the door side, local +x along the ridge):
 *  - story:   Oakstead-style houses drawn by house.tsx Hut with roofGeo (bell-cast gable, scaled by houseTallOf).
 *  - townkit: TownHouse (market.tsx) used by the hill villages and the Market houses (prism roof).
 *  - city:    Ringhold houses drawn by cityArt.tsx houseInto (two shingled slabs).
 * Numbers come from the drawing code (roofDims / roofDeckY / roofEndOver, MKT_ROOFS, HILL_ROOFS, GROUND_H, FLOOR_H).
 */
import { HOUSES, houseSize } from "./house";
import { roofDims, roofDeckY, roofEndOver, roofStyleFor } from "./roofGeo";
import { HOUSE_LOOKS, houseTallOf } from "./houseLook";
import { heightAt } from "./field";
import { MKT_ROOFS } from "./market";
import { HILL_ROOFS, HILL_ON, MARKET_HILL_ON, type HillKind } from "./townHouseList";
import { cityHouses, GROUND_H, FLOOR_H } from "./cityShape";
import { customRoof, isCustomRoof, type CustomRoof } from "./customRoofs";

export type RoofHouse = (typeof HOUSES)[number];
export type RoofKind = "story" | "townkit" | "city" | "custom";
export type RoofSide = "door" | "back" | "left" | "right";

export type RoofShape = {
  kind: RoofKind;
  w: number;
  d: number;
  yaw: number;
  /** Outer edge of the roof on the door / back sides (|local z|), and on the gable ends (|local x|). */
  eaveZ: number;
  endX: number;
  /** Wall faces. */
  wallZ: number;
  wallX: number;
  /** Roof centre offset along local z (TownHouse two-storey jet). */
  zOff: number;
  /** World y of the house base the roof heights are measured from. */
  baseY: number;
  /** Roof surface height above baseY at local (lx, lz); null outside the roof footprint. */
  surf: (lx: number, lz: number) => number | null;
  custom?: CustomRoof;
};

const STORY_COLS = ["#b4583a", "#c8763e", "#6c7c92", "#7a8c48", "#a24a34", "#b89456"];
/** Tiles / thatch sit on the deck; feet stand on top of them. */
const TILE_TOP = 0.08;

let cityById: Map<string, { floors: number; seed: number }> | null = null;
function cityOf(id: string) {
  if (!cityById) cityById = new Map(cityHouses().map((c) => [c.id, { floors: c.floors, seed: c.seed }]));
  return cityById.get(id) ?? null;
}

function storyCol(id: string) {
  return HOUSE_LOOKS[id]?.roof ?? STORY_COLS[[...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7) % STORY_COLS.length]!;
}

/** TownHouse roof pitch, as greatRegions / market draw it. */
function townKitPitch(h: RoofHouse) {
  const m = /^mkt(\d+)$/.exec(h.id);
  if (m) return MARKET_HILL_ON ? (MKT_ROOFS[Number(m[1])]?.pitch ?? 1) : 1;
  const s = /^(village|magic|haunt)(\d+)$/.exec(h.id);
  if (s) {
    const k = s[1] as HillKind;
    return HILL_ON[k] ? (HILL_ROOFS[k][Number(s[2])]?.pitch ?? 1) : 1;
  }
  return 1;
}

export function roofKindOf(h: RoofHouse): RoofKind | null {
  if (h.world && h.world !== "meadow") return null;
  if (isCustomRoof(h.id)) return "custom";
  if (h.kit === "town") return cityOf(h.id) ? "city" : "townkit";
  if (h.kind === "mill" || h.kind === "tree" || h.kind === "keep" || h.kind === "shrine" || h.kind === "eatery") return null;
  return "story";
}

const shapes = new Map<string, RoofShape | null>();

export function roofShapeOf(h: RoofHouse): RoofShape | null {
  const hit = shapes.get(h.id);
  if (hit !== undefined) return hit;
  const kind = roofKindOf(h);
  let out: RoofShape | null = null;
  if (kind) {
    const { w, d } = houseSize(h);
    const yaw = h.yaw ?? 0;
    const gy = heightAt(h.x, h.z);
    if (kind === "custom") {
      const c = customRoof(h.id)!;
      out = {
        kind, w, d, yaw: c.yaw, eaveZ: c.eaveZ, endX: c.endX, wallZ: c.wallZ, wallX: c.wallX, zOff: 0,
        baseY: c.baseY, surf: c.surf, custom: c,
      };
    } else if (kind === "story") {
      const tall = houseTallOf(h.id);
      const { half } = roofDims(d);
      const endOver = roofEndOver(roofStyleFor(storyCol(h.id)));
      const eaveZ = half;
      const endX = w / 2 + endOver;
      out = {
        kind, w, d, yaw, eaveZ, endX, wallZ: d / 2, wallX: w / 2, zOff: 0, baseY: gy,
        surf: (lx, lz) => (Math.abs(lz) <= eaveZ + 1e-6 && Math.abs(lx) <= endX + 1e-6 ? (roofDeckY(d, lz) + TILE_TOP) * tall : null),
      };
    } else if (kind === "townkit") {
      const hh = h.h ?? 4.6;
      const two = hh > 5.5;
      const jet = two ? 0.42 : 0;
      const roofH = 2.7 * townKitPitch(h);
      const eaveZ = (d + jet + 1.6) / 2;
      const endX = (w + 1.2) / 2;
      const zOff = jet / 2;
      out = {
        kind, w, d, yaw, eaveZ, endX, wallZ: d / 2 + jet, wallX: w / 2, zOff, baseY: gy,
        surf: (lx, lz) => {
          const zz = lz - zOff;
          if (Math.abs(zz) > eaveZ + 1e-6 || Math.abs(lx) > endX + 1e-6) return null;
          return hh + roofH * (1 - Math.abs(zz) / eaveZ);
        },
      };
    } else {
      const c = cityOf(h.id)!;
      const floors = c.floors;
      const top = GROUND_H + (floors - 1) * FLOOR_H;
      const jd = floors > 1 ? 0.4 : 0;
      const span = d + jd;
      const rh = 2.1 + span * 0.16;
      const half = span / 2 + 0.5;
      const slope = Math.hypot(half, rh + 0.35);
      const ang = Math.atan2(rh + 0.35, half);
      // Slab centre plane runs from (z=half, y=top-0.2) up to (z=0, y=top+rh+0.15); the top face is 0.1 above it
      // along the slab normal.
      const lift = 0.1 / Math.max(0.2, Math.cos(ang));
      void slope;
      const endX = (w + 0.5) / 2;
      out = {
        kind, w, d, yaw, eaveZ: half, endX, wallZ: (d + jd) / 2, wallX: w / 2, zOff: 0, baseY: gy,
        surf: (lx, lz) => {
          const a = Math.abs(lz);
          if (a > half + 1e-6 || Math.abs(lx) > endX + 1e-6) return null;
          const t = a / half;
          return top - 0.2 + (rh + 0.35) * (1 - t) + lift;
        },
      };
    }
  }
  shapes.set(h.id, out);
  return out;
}

/** World -> house local. Local +z = (sin yaw, cos yaw), local +x = (cos yaw, -sin yaw). */
export function toLocal(s: { yaw: number }, h: { x: number; z: number }, x: number, z: number) {
  const c = Math.cos(s.yaw);
  const sn = Math.sin(s.yaw);
  return { lx: (x - h.x) * c - (z - h.z) * sn, lz: (x - h.x) * sn + (z - h.z) * c };
}
export function toWorld(s: { yaw: number }, h: { x: number; z: number }, lx: number, lz: number) {
  const c = Math.cos(s.yaw);
  const sn = Math.sin(s.yaw);
  return { x: h.x + lx * c + lz * sn, z: h.z - lx * sn + lz * c };
}

/** Drawn roof surface world y at (x, z) on this house, or 0 when (x, z) is not over its roof. */
export function roofSurfaceAt(h: RoofHouse, x: number, z: number): number {
  const s = roofShapeOf(h);
  if (!s) return 0;
  const { lx, lz } = toLocal(s, h, x, z);
  const y = s.surf(lx, lz);
  return y == null ? 0 : s.baseY + y;
}

export type RoofEdge = {
  side: RoofSide;
  /** Outward unit normal of the edge (world). */
  nx: number;
  nz: number;
  /** Point on the outer edge line nearest the climber (world), and its height. */
  x: number;
  z: number;
  y: number;
  /** How far the edge sticks out past the wall face (m). */
  over: number;
};

/**
 * The outer roof edge on the side of the house the climber is on, nearest to (x, z).
 * side is picked from the climber's local position (the face he is climbing).
 */
export function roofEdgeNear(h: RoofHouse, x: number, z: number): RoofEdge | null {
  const s = roofShapeOf(h);
  if (!s) return null;
  const { lx, lz } = toLocal(s, h, x, z);
  if (s.custom) {
    const c = s.custom.edge(lx, lz);
    const y = s.surf(c.ex - c.nlx * 0.001, c.ez - c.nlz * 0.001) ?? s.surf(0, 0) ?? 0;
    const p = toWorld(s, h, c.ex, c.ez);
    const n = toWorld(s, { x: 0, z: 0 }, c.nlx, c.nlz);
    const side: RoofSide = Math.abs(c.nlz) >= Math.abs(c.nlx) ? (c.nlz >= 0 ? "door" : "back") : c.nlx >= 0 ? "right" : "left";
    return { side, nx: n.x, nz: n.z, x: p.x, z: p.z, y: s.baseY + y, over: c.over };
  }
  // Which face: compare how far outside each wall he is, relative to the wall size.
  const fz = (Math.abs(lz) - s.wallZ) / Math.max(0.5, s.wallZ) ;
  const fx = (Math.abs(lx) - s.wallX) / Math.max(0.5, s.wallX);
  let side: RoofSide;
  let ex: number, ez: number, nlx = 0, nlz = 0;
  if (fz >= fx) {
    side = lz >= s.zOff ? "door" : "back";
    nlz = lz >= s.zOff ? 1 : -1;
    ez = s.zOff + nlz * s.eaveZ;
    ex = Math.max(-s.endX + 0.3, Math.min(s.endX - 0.3, lx));
  } else {
    side = lx >= 0 ? "right" : "left";
    nlx = lx >= 0 ? 1 : -1;
    ex = nlx * s.endX;
    const lo = s.zOff - s.eaveZ + 0.3;
    const hi = s.zOff + s.eaveZ - 0.3;
    ez = Math.max(lo, Math.min(hi, lz));
  }
  const y = s.surf(ex - nlx * 0.001, ez - nlz * 0.001) ?? s.surf(0, s.zOff) ?? 0;
  const p = toWorld(s, h, ex, ez);
  const n = toWorld(s, { x: 0, z: 0 }, nlx, nlz);
  const over = fz >= fx ? s.eaveZ - s.wallZ : s.endX - s.wallX;
  return { side, nx: n.x, nz: n.z, x: p.x, z: p.z, y: s.baseY + y, over };
}

/**
 * NUM-206: how far (m, vertical) the drawn roof reaches below its top surface at world (x, z).
 * Story roofs (roofGeo): deck soffit 0.18 under the deck, tiles 0.08 on it (0.26); eave fascia down to 0.26 under
 * the deck (0.34); barge boards on the gable ends down to 0.34 (0.42) or 0.42 for thatch (0.50). Scaled by houseTallOf.
 * Town-kit and Ringhold roofs are thinner slabs; 0.2 is a safe bound.
 */
export function roofUnderDepth(h: RoofHouse, x: number, z: number): number {
  const s = roofShapeOf(h);
  if (!s) return 0.1;
  if (s.custom) {
    const { lx, lz } = toLocal(s, h, x, z);
    const top = s.custom.surf(lx, lz), un = s.custom.under(lx, lz);
    return top !== null && un !== null ? Math.max(0.1, top - un) : 0.28;
  }
  if (s.kind !== "story") return 0.2;
  const tall = houseTallOf(h.id);
  const { lx, lz } = toLocal(s, h, x, z);
  const style = roofStyleFor(storyCol(h.id));
  let below = 0.18; // soffit under the deck
  if (Math.abs(lz) > s.eaveZ - 0.14) below = 0.26; // eave fascia board
  if (Math.abs(lx) > s.endX - 0.14) below = Math.max(below, style === "thatch" ? 0.42 : 0.34); // barge boards
  // Lift is along the slope normal; vertical drop is that times the normal's y.
  const { half } = roofDims(s.d);
  const sp = Math.max(0, Math.min(1, 1 - Math.abs(lz) / half));
  const { yE, yR } = roofDims(s.d);
  const dyds = (yR - yE) * (0.8 + 0.4 * sp);
  const ny = half / Math.hypot(half, dyds);
  return (below + TILE_TOP) * ny * tall;
}

/** World y of the lowest drawn part of the roof at (x, z), or 0 when not under this roof. */
export function roofUnderAt(h: RoofHouse, x: number, z: number): number {
  const top = roofSurfaceAt(h, x, z);
  return top > 0 ? top - roofUnderDepth(h, x, z) : 0;
}
