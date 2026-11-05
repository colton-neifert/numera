// Run 177 FIELD_HUB (Payton: Numeria Field as an OoT Hyrule Field–style hub).
// Ridge openings that used to dead-end in rockfall now fade to black and load a real area.
// Seamless see-through boundaries (Oakstead Field sign gates, etc.) stay banner-only — fades only here,
// wall-gap paths, the hollow log, interiors, and dungeons.
import { GLADES } from "./deepShape";
import { live } from "./live";
import { PASS } from "./rangeData";
import { beginRealm, onSurface } from "./realms";
import {
  OPENINGS,
  RIDGE_C,
  RIDGE_RX,
  RIDGE_RZ,
  RIDGE_THICK,
  angDiff,
  ellipseR,
} from "./ridgeData";
import { SLED, SLED_TOP } from "./sledShape";
import { sfx } from "../audio";

export type HubExit = {
  id: string;
  name: string;
  /** Opening half-angle multiplier for the trigger lane (tighter than the walkable hole). */
  halfMul: number;
  /** How far past the ridge edge (m) before the fade takes over. */
  triggerOut: number;
  start: () => void;
  /** Optional surface return disk (realm exits handle their own way home). */
  ret?: { x: number; z: number; r: number; name: string; xTo: number; zTo: number; yaw: number };
};

function edge(a: number, out: number) {
  const r = ellipseR(a, RIDGE_RX, RIDGE_RZ) + out;
  return { x: RIDGE_C.x + Math.cos(a) * r, z: RIDGE_C.z + Math.sin(a) * r };
}

/** Facing along the opening radial. `outward` faces out of the Heartland. */
function yawRad(a: number, outward: boolean) {
  const out = Math.atan2(-Math.cos(a), -Math.sin(a));
  return outward ? out : out + Math.PI;
}

/** Which surface hub exit landed us outside the ring (so its return disk only arms then). */
export const hubSurfaceFrom = { id: "" };

/** When Mossy Hollow was entered from the Field south gap, the home-wood log returns here instead. */
export const hubDeepReturn = {
  on: false,
  x: 0,
  z: 0,
  yaw: 0,
};

function opening(id: string) {
  return OPENINGS.find((o) => o.id === id)!;
}

const north = opening("north");
const south = opening("south");
const west = opening("west");

const northHome = edge(north.a, -7.5);
const southHome = edge(south.a, -7.5);
const westHome = edge(west.a, -7.5);

export const HUB_EXIT_IDS = new Set(["north", "east", "south", "west"]);

export const HUB_EXITS: HubExit[] = [
  {
    id: "north",
    name: "The Mountain Pass",
    halfMul: 0.72,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "north";
      sfx.wind();
      beginRealm("surface", "The Mountain Pass", PASS[0]!.x, PASS[0]!.z + 5, Math.PI, true);
    },
    ret: {
      x: PASS[0]!.x,
      z: PASS[0]!.z - 1.5,
      r: 3.4,
      name: "Numeria Field",
      xTo: northHome.x,
      zTo: northHome.z,
      yaw: yawRad(north.a, false),
    },
  },
  {
    id: "east",
    name: "Sled Hill",
    halfMul: 0.72,
    triggerOut: 2.4,
    start: () => {
      sfx.wind();
      beginRealm("sled", "Sled Hill", SLED.x, SLED_TOP + 1.5, Math.PI, true);
    },
  },
  {
    id: "south",
    name: "Mossy Hollow",
    halfMul: 0.72,
    triggerOut: 2.4,
    start: () => {
      const g = GLADES[0]!;
      hubDeepReturn.on = true;
      hubDeepReturn.x = southHome.x;
      hubDeepReturn.z = southHome.z;
      hubDeepReturn.yaw = yawRad(south.a, false);
      sfx.creak();
      beginRealm("deepwood", g.name, g.x, g.z - (g.r - 6), Math.PI, true);
    },
  },
  {
    id: "west",
    name: "The Veil Pool",
    halfMul: 0.72,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "west";
      sfx.wind();
      // Veil pool (-332,-148). Land on the east bank (west-of-ring landings past ~-330 can fail the surface warp).
      beginRealm("surface", "The Veil Pool", -320, -148, Math.PI / 2, true);
    },
    ret: {
      // Keep inside VEIL.r+10 so collideRidge/hiddenWest still allows the bank walk to the disk.
      x: -308,
      z: -148,
      r: 3.6,
      name: "Numeria Field",
      xTo: westHome.x,
      zTo: westHome.z,
      yaw: yawRad(west.a, false),
    },
  },
];


let coolUntil = 0;
const armed = new Map<string, boolean>();

function busy() {
  return (
    Boolean(live.realmWarp) ||
    Boolean(live.roomWarp) ||
    Boolean(live.wallPath) ||
    Boolean(live.gateCross) ||
    Boolean(live.tunnel) ||
    Boolean(live.house) ||
    Boolean(live.cine) ||
    live.swim ||
    live.sled ||
    live.balloonRide ||
    live.mounted
  );
}

/**
 * Call each meadow frame on the surface when free. Walk into a hub opening → fade + load.
 * Standing on a return disk in a loaded surface area → fade back to Numeria Field.
 */
export function watchFieldHub() {
  if (!onSurface() || busy()) return;
  if (live.playT < coolUntil) return;

  for (const e of HUB_EXITS) {
    const r = e.ret;
    if (!r || hubSurfaceFrom.id !== e.id) continue;
    if (Math.hypot(live.x - r.x, live.z - r.z) < r.r) {
      hubSurfaceFrom.id = "";
      coolUntil = live.playT + 1.4;
      sfx.wind();
      beginRealm("surface", r.name, r.xTo, r.zTo, r.yaw, true);
      return;
    }
  }

  const dx = live.x - RIDGE_C.x;
  const dz = live.z - RIDGE_C.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const a = Math.atan2(dz, dx);

  for (const e of HUB_EXITS) {
    const o = opening(e.id);
    if (Math.abs(angDiff(a, o.a)) > o.half * e.halfMul) {
      armed.set(e.id, true);
      continue;
    }
    const rad = ellipseR(o.a, RIDGE_RX, RIDGE_RZ);
    // Field side of the wall: re-arm. Past the edge into the gap: fire once.
    if (dist < rad - 1.2) {
      armed.set(e.id, true);
      continue;
    }
    if (dist < rad + e.triggerOut) continue;
    if (dist > rad + RIDGE_THICK + 6) {
      armed.set(e.id, true);
      continue;
    }
    if (!armed.get(e.id)) continue;
    armed.set(e.id, false);
    coolUntil = live.playT + 1.6;
    e.start();
    return;
  }
}
