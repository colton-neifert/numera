// NUM-188: where each food window sits. Positions are read from the house lists (Oakstead lots in oakHill.ts,
// Alderhaven cottages in alderhavenRules.ts), so if another branch resizes or moves a house the window follows it.
// Pure math, no three.
import { OAK_HOUSE_AT, OAK_HOUSE_SIZE } from "./oakHill";
import { ALDERHAVEN_COTTAGES } from "./alderhavenRules";
import { FOOD_WINDOWS } from "../foodWindow188";

export type WindowSpot = {
  id: string;
  /** Middle of the house wall the window is on. */
  x: number;
  z: number;
  /** Outward direction of that wall (unit). */
  nx: number;
  nz: number;
  /** Yaw so the window's local +z points outward. */
  yaw: number;
};

/** How far along the wall from the door (m), so the door stays free. */
const SIDE = 3.1;
/** Serving bay depth out from the wall (m). */
export const BAY_DEPTH = 2.5;
export const BAY_HALF_W = 2.3;

export function windowSpots(): WindowSpot[] {
  const out: WindowSpot[] = [];
  for (const w of FOOD_WINDOWS) {
    if (w.town === "Oakstead") {
      const at = OAK_HOUSE_AT[w.house];
      const s = OAK_HOUSE_SIZE[w.house];
      if (!at || !s) continue;
      // Oakstead doors face north (+z).
      out.push({ id: w.id, x: at.x - SIDE, z: at.z + s.d / 2, nx: 0, nz: 1, yaw: 0 });
    } else {
      const c = ALDERHAVEN_COTTAGES.find((b) => b.id === w.house);
      if (!c) continue;
      // Alderhaven cottage doors are on the -z side.
      out.push({ id: w.id, x: c.x + SIDE, z: c.z - c.hz, nx: 0, nz: -1, yaw: Math.PI });
    }
  }
  return out;
}

/** Where the customer stands to talk (in front of the counter). */
export function customerSpot(s: WindowSpot) {
  return { x: s.x + s.nx * (BAY_DEPTH + 1.1), z: s.z + s.nz * (BAY_DEPTH + 1.1) };
}

/** Push the hero out of a serving bay (solid counter + kitchen). Returns pushed point or null. */
export function collideWindows(px: number, pz: number, heroR = 0.45): { x: number; z: number } | null {
  let x = px;
  let z = pz;
  let hit = false;
  for (const s of windowSpots()) {
    // local coords: lx along the wall, lz outward
    const dx = x - s.x;
    const dz = z - s.z;
    const lx = dx * s.nz - dz * s.nx; // perpendicular
    const lz = dx * s.nx + dz * s.nz;
    const hw = BAY_HALF_W + heroR;
    const z0 = -0.2;
    const z1 = BAY_DEPTH + 0.25 + heroR;
    if (Math.abs(lx) >= hw || lz <= z0 - heroR || lz >= z1) continue;
    const pushL = hw - Math.abs(lx);
    const pushOut = z1 - lz;
    const pushBack = lz - (z0 - heroR);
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
