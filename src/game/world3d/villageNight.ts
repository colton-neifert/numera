/**
 * Run 551 NIGHT_HOMES (NUM-92, Kal t1520u: "when it's night time most of them should go into their houses... you should
 * see people opening their doors and going to houses"). PURE (no three.js / React), so node tests can load it.
 *
 *  - inVillage: the night walk-home covers Oakstead's hill (140, -352) since Run 471 moved the town there, the old green
 *    (a few folk still live round it) and the other meadow villages (Hearth town, Oddwick). The old rule only looked
 *    within 70 m of the old green, so nobody on the hill ever went home.
 *  - homeStep: the way home on the hill is path -> stair foot -> stair top -> doorstep (never straight through a terrace
 *    wall); in the morning it is the same way back down.
 *  - npc doors: a villager at the doorstep asks its house door to swing open (house.tsx Hut reads npcDoorOpen).
 */
import { OAK_HILL, OAK_STAIRS, OAK_TERRACES } from "./oakHill";
import { VILLAGE_SPOTS } from "../musicMix";

export type VillageCenter = { x: number; z: number; r: number };
/** The old green (Run 436's centre): a few folk still live round it. */
export const OLD_GREEN_NIGHT: VillageCenter = { x: 0, z: -108, r: 70 };
export const VILLAGE_CENTERS: VillageCenter[] = [
  { x: OAK_HILL.x, z: OAK_HILL.z, r: OAK_HILL.r + 8 },
  OLD_GREEN_NIGHT,
  ...VILLAGE_SPOTS.filter((v) => v.id !== "oakstead").map((v) => ({ x: v.x, z: v.z, r: Math.max(40, v.full + 12) })),
];

/** True when a villager whose home spot is (x, z) belongs to a village that empties at night. */
export function inVillage(x: number, z: number) {
  for (const c of VILLAGE_CENTERS) if (Math.hypot(x - c.x, z - c.z) < c.r) return true;
  return false;
}

type P = { x: number; z: number };
export type HomeRoute = {
  id: string;
  /** Doorstep, outside the door. */
  door: P;
  /** Just inside the doorway (where the villager disappears). */
  inside: P;
  /** The Oakstead terrace flight up to this house, if it has one. */
  stair?: { x: number; foot: number; top: number; half: number };
  terrace?: { x0: number; x1: number; z0: number; z1: number };
};

/** Build a house's way home: Oakstead terrace houses get their stair flight and terrace. */
export function homeRoute(id: string, door: P, inside: P): HomeRoute {
  const i = OAK_TERRACES.findIndex((t) => t.id === id);
  if (i < 0) return { id, door, inside };
  const t = OAK_TERRACES[i]!;
  const s = OAK_STAIRS[i]!;
  return { id, door, inside, stair: { x: s.x, foot: s.zPath, top: s.zTop, half: s.half }, terrace: { x0: t.x0, x1: t.x1, z0: t.z0, z1: t.z1 } };
}

/** Points along a flight: just below its foot on the path, and just above its top on the terrace. */
export function stairEnds(r: HomeRoute) {
  const s = r.stair!;
  return { foot: { x: s.x, z: s.foot + 1.0 }, top: { x: s.x, z: s.top - 0.6 } };
}

function onTerrace(r: HomeRoute, x: number, z: number) {
  const t = r.terrace;
  return Boolean(t && x > t.x0 - 0.2 && x < t.x1 + 0.2 && z > t.z0 - 0.2 && z <= t.z1 + 0.3);
}
function onStairs(r: HomeRoute, x: number, z: number) {
  const s = r.stair;
  return Boolean(s && Math.abs(x - s.x) <= s.half + 0.35 && z > s.top - 0.7 && z < s.foot + 0.6);
}

/**
 * Next spot to walk to. "in": toward the doorstep (foot -> top -> door on the hill). "out": from the terrace back down to
 * the path; null once they are off their terrace and stairs (the day's errands take over).
 */
export function homeStep(x: number, z: number, r: HomeRoute, dir: "in" | "out"): P | null {
  if (!r.stair) return dir === "in" ? r.door : null;
  const e = stairEnds(r);
  if (dir === "in") {
    if (onTerrace(r, x, z) && !onStairs(r, x, z)) return r.door;
    if (Math.hypot(x - e.top.x, z - e.top.z) < 0.5) return r.door;
    if (onStairs(r, x, z) || Math.hypot(x - e.foot.x, z - e.foot.z) < 0.6) return e.top;
    return e.foot;
  }
  if (onStairs(r, x, z)) return Math.hypot(x - e.foot.x, z - e.foot.z) < 0.4 ? null : e.foot;
  if (onTerrace(r, x, z)) return e.top;
  return null;
}

/** House door hold-open timers (clock seconds), keyed by house id. */
const doorUntil = new Map<string, number>();
/** A villager at the doorstep holds its house door open until now + hold. */
export function openNpcDoor(id: string, now: number, hold = 0.9) {
  doorUntil.set(id, Math.max(doorUntil.get(id) ?? 0, now + hold));
}
/** True while a villager is holding this house's door open. */
export function npcDoorOpen(id: string, now: number) {
  return (doorUntil.get(id) ?? -1) > now;
}
