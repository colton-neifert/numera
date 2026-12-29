// NUM-188: where each food window sits. Positions are read from the house lists (Oakstead lots in oakHill.ts,
// Alderhaven cottages in alderhavenRules.ts), so if another branch resizes or moves a house the window follows it.
// Pure math, no three.
import { OAK_HOUSE_AT, OAK_HOUSE_SIZE } from "./oakHill";
import { ALDERHAVEN, ALDERHAVEN_COTTAGES } from "./alderhavenRules";
import { FOOD_WINDOWS } from "../foodWindow188";

export type WindowSpot = {
  id: string;
  house: string;
  /** Middle of the house wall the window is on, and the house centre (for its floor height). */
  x: number;
  z: number;
  hx: number;
  hz: number;
  /** Fixed floor height, or null to use the ground at the house centre. */
  y: number | null;
  /** Outward direction of that wall (unit). */
  nx: number;
  nz: number;
  /** Yaw so the window's local +z points outward. */
  yaw: number;
  depth: number;
  top: number;
  roof: string;
};

/** A plain wall in the middle of either side of the door. */
function offsetFor(width: number) {
  return Math.max(1.3 + BAY_HALF_W, Math.min(width / 2 - BAY_HALF_W - 0.55, width * 0.29));
}
/** Outward projection of the counter top (m). The kitchen itself is inside the house. */
export const BAY_DEPTH = 0.42;
export const BAY_HALF_W = 1.85;
export const KITCHEN_DEPTH = 3.4;
export const COUNTER_TOP = 1.08;

export function windowSpots(): WindowSpot[] {
  const out: WindowSpot[] = [];
  for (const w of FOOD_WINDOWS) {
    if (w.town === "Oakstead") {
      const at = OAK_HOUSE_AT[w.house];
      const s = OAK_HOUSE_SIZE[w.house];
      if (!at || !s) continue;
      const side = offsetFor(s.w);
      // Oakstead doors face north (+z); use the right-hand half, away from the door.
      out.push({
        id: w.id, house: w.house, x: at.x + side, z: at.z + s.d / 2, hx: at.x, hz: at.z, y: null,
        nx: 0, nz: 1, yaw: 0,
        depth: Math.min(KITCHEN_DEPTH, s.d - 1),
        top: 2.88,
        roof: "#a4502e",
      });
    } else {
      const c = ALDERHAVEN_COTTAGES.find((b) => b.id === w.house);
      if (!c) continue;
      // Alderhaven cottage doors are on the -z side before the cottage's own turn.
      const turn = c.yaw ?? 0;
      const lx = -offsetFor(c.hx * 2);
      const lz = -c.hz;
      const cs = Math.cos(turn), sn = Math.sin(turn);
      const yaw = turn + Math.PI;
      out.push({
        id: w.id, house: w.house,
        x: c.x + cs * lx + sn * lz,
        z: c.z - sn * lx + cs * lz,
        hx: c.x, hz: c.z, y: ALDERHAVEN.y + 0.11,
        nx: Math.sin(yaw), nz: Math.cos(yaw), yaw,
        depth: Math.min(KITCHEN_DEPTH, c.hz * 2 - 1),
        top: Math.min(3.15, c.h - 0.35),
        roof: c.roof,
      });
    }
  }
  return out;
}

/** Window-local point -> world x/z. */
export function windowPoint(s: WindowSpot, lx: number, lz: number) {
  return { x: s.x + lx * s.nz + lz * s.nx, z: s.z - lx * s.nx + lz * s.nz };
}

/** Where the customer stands to talk (in front of the counter). */
export function customerSpot(s: WindowSpot) {
  return windowPoint(s, 0, BAY_DEPTH + 0.75);
}

/** Push the hero out of the counter and kitchen. Returns pushed point or null. */
export function collideWindows(px: number, pz: number, heroR = 0.45): { x: number; z: number } | null {
  let x = px;
  let z = pz;
  let hit = false;
  for (const s of windowSpots()) {
    const dx = x - s.x;
    const dz = z - s.z;
    const lx = dx * s.nz - dz * s.nx;
    const lz = dx * s.nx + dz * s.nz;
    const hw = BAY_HALF_W + 0.15 + heroR;
    const z0 = -s.depth - heroR;
    const z1 = BAY_DEPTH + heroR;
    if (Math.abs(lx) >= hw || lz <= z0 || lz >= z1) continue;
    const pushL = hw - Math.abs(lx);
    const pushOut = z1 - lz;
    const pushBack = lz - z0;
    if (pushOut <= pushL && pushOut <= pushBack) {
      x += s.nx * pushOut;
      z += s.nz * pushOut;
    } else if (pushL <= pushBack) {
      const sg = lx >= 0 ? 1 : -1;
      x += s.nz * sg * pushL;
      z += -s.nx * sg * pushL;
    } else {
      x -= s.nx * pushBack;
      z -= s.nz * pushBack;
    }
    hit = true;
  }
  return hit ? { x, z } : null;
}
