// Run 177 FIELD_HUB (Payton: Numeria Field as an OoT Hyrule Field–style hub).
// Ridge openings that used to dead-end in rockfall now fade to black and load a real area.
// Seamless see-through boundaries (Oakstead Field sign gates, etc.) stay banner-only — fades only here,
// wall-gap paths, the hollow log, interiors, and dungeons.
import { GLADES } from "./deepShape";
import { live } from "./live";
import { PASS } from "./rangeData";
import { beginRealm, onSurface, setRealmLeaveRedirect, CAVE_AT } from "./realms";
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
import { WAY_SPAWN } from "./waystoneShape";
import { MARKET } from "./marketShape";
import { HUSH, HAMLET } from "./hidden";
import { FAR_POND, DESERT_AT } from "./field";
import { ISLAND_ON } from "./island/islandShape";

export type HubExit = {
  id: string;
  name: string;
  /** Opening half-angle multiplier for the trigger lane (tighter than the walkable hole). */
  halfMul: number;
  /** How far past the ridge edge (m) before the fade takes over. */
  triggerOut: number;
  start: () => void;
  /**
   * Island Plan Phase 2 (flag only): the place is on the same ground just past the cut, so with the island on you
   * simply walk out to it — no fade, no hop. Remaining realm exits (oldroot, market) still fade.
   */
  walkOut?: boolean;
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

/**
 * Run 177 FIELD_HUB: when a non-surface hub cut loads a realm, its native way home lands at this field cut
 * instead of the old gate (sled tunnel, waystone gap, cave mouth, market lane, deepwood log).
 */
export const hubReturn = {
  on: false,
  id: "",
  x: 0,
  z: 0,
  yaw: 0,
};

/** @deprecated alias — deepwood still imports hubDeepReturn */
export const hubDeepReturn = hubReturn;

/** Field-side resume spot for Continue when place is missing/unsafe. */
export type LastExit = { id: string; x: number; z: number; yaw: number };

export function fieldHome(id: string): LastExit {
  const o = opening(id);
  const p = edge(o.a, -7.5);
  return { id, x: p.x, z: p.z, yaw: yawRad(o.a, false) };
}

export function armHubReturn(id: string) {
  const h = fieldHome(id);
  hubReturn.on = true;
  hubReturn.id = h.id;
  hubReturn.x = h.x;
  hubReturn.z = h.z;
  hubReturn.yaw = h.yaw;
  noteLastExit(h);
}

export function takeHubReturn(): LastExit | null {
  if (!hubReturn.on) return null;
  const r = { id: hubReturn.id, x: hubReturn.x, z: hubReturn.z, yaw: hubReturn.yaw };
  hubReturn.on = false;
  hubReturn.id = "";
  return r;
}

export function noteLastExit(h: LastExit) {
  live.lastExit = { id: h.id, x: h.x, z: h.z, yaw: h.yaw };
}

function opening(id: string) {
  return OPENINGS.find((o) => o.id === id)!;
}

const north = opening("north");
const west = opening("west");
const deer = opening("deer");
const secret = opening("secret");
const lake = opening("lake");
const dunes = opening("dunes");
const castle = opening("castle");

const northHome = edge(north.a, -7.5);
const westHome = edge(west.a, -7.5);
const deerHome = edge(deer.a, -7.5);
const secretHome = edge(secret.a, -7.5);
const lakeHome = edge(lake.a, -7.5);
const dunesHome = edge(dunes.a, -7.5);
const castleHome = edge(castle.a, -7.5);

export const HUB_EXIT_IDS = new Set(["north", "east", "south", "west", "ne", "nw", "se", "deer", "secret", "lake", "dunes", "castle"]);

export const HUB_EXITS: HubExit[] = [
  {
    id: "north",
    name: "The Mountain Pass",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "north";
      noteLastExit(fieldHome("north"));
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
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      armHubReturn("east");
      sfx.wind();
      beginRealm("sled", "Sled Hill", SLED.x, SLED_TOP + 1.5, Math.PI, true);
    },
  },
  {
    id: "south",
    name: "Mossy Hollow",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      const g = GLADES[0]!;
      armHubReturn("south");
      sfx.creak();
      beginRealm("deepwood", g.name, g.x, g.z - (g.r - 6), Math.PI, true);
    },
  },
  {
    id: "west",
    name: "The Veil Pool",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "west";
      noteLastExit(fieldHome("west"));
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
  {
    id: "ne",
    name: "Waystone Hollow",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      armHubReturn("ne");
      sfx.creak();
      beginRealm("waystone", "Waystone Hollow", WAY_SPAWN.x, WAY_SPAWN.z, Math.PI, true);
    },
  },
  {
    id: "nw",
    name: "Oldroot Cave",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      armHubReturn("nw");
      sfx.creak();
      beginRealm("oldroot", "Oldroot Cave", CAVE_AT.x, CAVE_AT.z + 4, 0, true);
    },
  },
  {
    id: "se",
    name: "The Market",
    // Run 425 OPEN_FIELD (Payton: outdoor travel never fades): the south-east cut is open ground now; the Market is
    // still reached through the castle gatehouse door.
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      armHubReturn("se");
      sfx.creak();
      beginRealm("market", "The Market", MARKET.x, MARKET.z - 28 + 4.5 /* south lane end (market.tsx) */, Math.PI, true);
    },
  },
  {
    id: "deer",
    name: "Hush Wood",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "deer";
      noteLastExit(fieldHome("deer"));
      sfx.wind();
      // On the deer trail east of the hush bowl (bowl rim blocks HUSH center). No walk-in —
      // walking west after the fade shoved him back through the ridge cut.
      beginRealm("surface", "Hush Wood", HUSH.x + 28, HUSH.z, Math.PI / 2, false);
    },
    ret: {
      x: HUSH.x + 32,
      z: HUSH.z,
      r: 3.6,
      name: "Numeria Field",
      xTo: deerHome.x,
      zTo: deerHome.z,
      yaw: yawRad(deer.a, false),
    },
  },
  {
    id: "secret",
    name: "Hidden Hamlet",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "secret";
      noteLastExit(fieldHome("secret"));
      sfx.creak();
      beginRealm("surface", "Hidden Hamlet", HAMLET.x + 6, HAMLET.z, Math.PI / 2, false);
    },
    ret: {
      x: HAMLET.x + 10,
      z: HAMLET.z,
      r: 3.6,
      name: "Numeria Field",
      xTo: secretHome.x,
      zTo: secretHome.z,
      yaw: yawRad(secret.a, false),
    },
  },
  {
    id: "lake",
    name: "Far Pond",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "lake";
      noteLastExit(fieldHome("lake"));
      sfx.wind();
      // South bank of Far Pond (inside hubLand north belt). Face the water.
      beginRealm("surface", "Far Pond", FAR_POND.x, FAR_POND.z - 45, 0, false);
    },
    ret: {
      x: FAR_POND.x,
      z: FAR_POND.z - 55,
      r: 3.8,
      name: "Numeria Field",
      xTo: lakeHome.x,
      zTo: lakeHome.z,
      yaw: yawRad(lake.a, false),
    },
  },
  {
    id: "dunes",
    name: "The Buried Dunes",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      hubSurfaceFrom.id = "dunes";
      noteLastExit(fieldHome("dunes"));
      sfx.wind();
      // Ring-side of the dunes pocket (inside hubLand SE belt). Face into the sand.
      beginRealm(
        "surface",
        "The Buried Dunes",
        DESERT_AT.x - 14,
        DESERT_AT.z + 10,
        yawRad(dunes.a, true),
        false,
      );
    },
    ret: {
      x: DESERT_AT.x - 22,
      z: DESERT_AT.z + 14,
      r: 3.8,
      name: "Numeria Field",
      xTo: dunesHome.x,
      zTo: dunesHome.z,
      yaw: yawRad(dunes.a, false),
    },
  },
  {
    id: "castle",
    name: "Castle Road",
    walkOut: true,
    halfMul: 0.88,
    triggerOut: 2.4,
    start: () => {
      // Flag off only: the fade landed back inside the Field at the Oakstead Field south gate.
      // With the island on, you just walk out the southwest cut (no hop).
      hubSurfaceFrom.id = "castle";
      noteLastExit(fieldHome("castle"));
      sfx.wind();
      // Just inside Oakstead Field south gate on the castle road; face the keep (+z).
      beginRealm("surface", "Castle Road", 0, 42, Math.PI, false);
    },
    ret: {
      // East of the road (not on the Oakstead↔keep lane) so normal early-game traffic
      // cannot re-trigger the hub return after a castle-road visit.
      x: 16,
      z: 40,
      r: 3.6,
      name: "Numeria Field",
      xTo: castleHome.x,
      zTo: castleHome.z,
      yaw: yawRad(castle.a, false),
    },
  },
];

/**
 * Field-side arrow signpost (Payton): one post beside the lane, flat plank whose pointy tip aims sideways at the
 * cut and a little out through it (~26°), readable face toward the field. `flip` = tip on local -X so the
 * lettered front (+Z) always faces the player walking up from the field on either side of the opening.
 */
export const SIGN_TIP_TILT = 0.45;
export function hubSignSpot(id: string) {
  const o = opening(id);
  // Alternate side by id so neighboring exits don't all stack on the same hand.
  const side = (id.charCodeAt(0) + id.length) % 2 === 0 ? 1 : -1;
  const a = o.a + side * o.half * 0.55;
  // Outside the pier, a few metres into the field.
  const p = edge(a, -12.5);
  // Outward radial and the lateral direction toward the lane centre at the post.
  const rad = { x: Math.cos(a), z: Math.sin(a) };
  const lat = { x: side * Math.sin(a), z: -side * Math.cos(a) };
  const tip = {
    x: Math.cos(SIGN_TIP_TILT) * lat.x + Math.sin(SIGN_TIP_TILT) * rad.x,
    z: Math.cos(SIGN_TIP_TILT) * lat.z + Math.sin(SIGN_TIP_TILT) * rad.z,
  };
  // three: rotation.y=θ maps +X→(cosθ,-sinθ), +Z→(sinθ,cosθ) = +X rotated (x,z)→(-z,x).
  const faceIfRight = { x: -tip.z, z: tip.x };
  const flip = faceIfRight.x * rad.x + faceIfRight.z * rad.z > 0; // +Z would face the wall → tip on -X instead
  const yaw = flip ? Math.atan2(tip.z, -tip.x) : Math.atan2(-tip.z, tip.x);
  return { ...p, yaw, flip, tip, name: HUB_EXITS.find((e) => e.id === id)?.name ?? o.name };
}

/** True when this hub cut is a plain walk-through (island flag on and the place is on the same ground). */
export function isleWalkOut(e: HubExit, on = ISLAND_ON) {
  return on && e.walkOut === true;
}

let coolUntil = 0;
const armed = new Map<string, boolean>();

function busy() {
  return (
    Boolean(live.realmWarp) ||
    Boolean(live.roomWarp) ||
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
      noteLastExit(fieldHome(e.id));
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
    // Island Plan Phase 2 (flag): walk-out cuts never fade; crossing one still remembers it for Continue.
    if (isleWalkOut(e)) {
      const rad = ellipseR(o.a, RIDGE_RX, RIDGE_RZ);
      if (Math.abs(angDiff(a, o.a)) < o.half * e.halfMul && Math.abs(dist - rad) < 2.5) noteLastExit(fieldHome(e.id));
      continue;
    }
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

// Round-trip: when a hub-armed realm takes its native surface gate, land at that field cut.
setRealmLeaveRedirect((x, z) => {
  if (!hubReturn.on) return null;
  const id = hubReturn.id;
  const realm = live.realm;
  const ok =
    (id === "nw" && realm === "oldroot") ||
    (id === "east" && realm === "sled") ||
    (id === "se" && realm === "market") ||
    (id === "south" && realm === "deepwood") ||
    (id === "ne" && realm === "waystone"); // hub cut is the way home (incl. GAP_OUT / FAR_OUT)
  if (!ok) return null;
  const r = takeHubReturn();
  if (!r) return null;
  return { x: r.x, z: r.z, yaw: r.yaw, name: "Numeria Field" };
});

if (typeof window !== "undefined") (window as unknown as { __hubSignSpot?: typeof hubSignSpot }).__hubSignSpot = hubSignSpot;

/** NUM-185: signpost where the new town path leaves the long east road (drawn by NewTown.tsx). */
export const NEW_TOWN_SIGNPOST = { x: 232, z: 448, yaw: Math.PI / 2, name: "New Town" };
