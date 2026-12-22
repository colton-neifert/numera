/**
 * Run 229: the secret map, the rune door on the drained lake bed, and the giant treasure room deep under the lake
 * (Payton's design). Pure data and helpers — unit tests import this file alone.
 * New quest keys only (missing keys read as 0), so old saves keep loading. Far Tower / hero mesh not touched.
 */
import { TREASURE_DOOR, DOOR_LOOK } from "./lakeLever";

/** The sunken-library stones already record the map as `pay:woods-tower-map` (darkWoodsData MAP_ID). */
export const MAP_KEY = "pay:woods-tower-map";
export function hasSecretMap(openedChests: readonly string[] | undefined | null) {
  return (openedChests ?? []).includes(MAP_KEY);
}

export const DOOR_OPEN_QUEST = "lakeDoorOpen";
export const DOOR_CINE_QUEST = "lakeDoorCine";
export const TREASURE_REALM = "treasure";
export const TREASURE_NAME = "The Treasure Room";
/** Far off the map, clear of the other pocket realms (crystal 3900,3800; grotto 3600,3600; sled 4400,4400). */
export const TREASURE_AT = { x: 4100, z: 3800 };

export const MAP_HINT = "Tap to fit the secret map in the door.";
export const OPEN_DOOR_HINT = "The door is open. Walk in!";
export const DOOR_LINES = ["The map fits!", "The door is opening!"];
export const DOOR_TIMING = { skipAfter: 0.4, line2: 1.9, sinkFrom: 1.7, sinkTo: 3.7, end: 4.4 };

/** 0 closed .. 1 fully sunk, during the cine. */
export function doorSink(t: number) {
  const u = Math.max(0, Math.min(1, (t - DOOR_TIMING.sinkFrom) / (DOOR_TIMING.sinkTo - DOOR_TIMING.sinkFrom)));
  return u * u * (3 - 2 * u);
}
export function canSkipDoor(t: number) {
  return t > DOOR_TIMING.skipAfter;
}

/** Point `ahead` metres out in front of the door face (local +Z, turned by the door's yaw). */
export function doorFront(ahead: number) {
  const s = Math.sin(TREASURE_DOOR.yaw);
  const c = Math.cos(TREASURE_DOOR.yaw);
  return { x: TREASURE_DOOR.x + s * ahead, z: TREASURE_DOOR.z + c * ahead };
}
/** Hero yaw that faces the door from the front (forward is (-sin yaw, -cos yaw)). */
export function doorFacingYaw() {
  return TREASURE_DOOR.yaw;
}
export function doorCam(t: number, ground: number) {
  const u = Math.max(0, Math.min(1, t / 1.4));
  const ease = u * u * (3 - 2 * u);
  const far = doorFront(5.6 - 1.2 * ease);
  const sx = Math.cos(TREASURE_DOOR.yaw);
  const sz = -Math.sin(TREASURE_DOOR.yaw);
  return {
    x: far.x + sx * 1.6,
    y: ground + 1.9 + 0.3 * (1 - ease),
    z: far.z + sz * 1.6,
    lx: TREASURE_DOOR.x,
    ly: ground + DOOR_LOOK.height * 0.48,
    lz: TREASURE_DOOR.z,
  };
}

// ---- The treasure room (local coords around TREASURE_AT; entry stairs at +Z, treasure at -Z) ----
export const ROOM_R = 7.6;
export const ENTRY_LOCAL = { x: 0, z: 5.6 };
export const EXIT_LOCAL = { x: 0, z: 7.0 };
export const EXIT_HINT = "Stairs up to the lake bed.";

export function roomLocal(x: number, z: number) {
  return { x: TREASURE_AT.x + x, z: TREASURE_AT.z + z };
}
export function worldToRoom(wx: number, wz: number) {
  return { x: wx - TREASURE_AT.x, z: wz - TREASURE_AT.z };
}
export function inRoom(lx: number, lz: number) {
  if (Math.hypot(lx, lz) < ROOM_R - 0.35) return true;
  // the stair slot up to the exit
  return Math.abs(lx) < 1.1 && lz >= 0 && lz <= EXIT_LOCAL.z + 0.4;
}
export function collideRoom(nx: number, nz: number) {
  const p = worldToRoom(nx, nz);
  if (inRoom(p.x, p.z)) return null;
  const L = Math.hypot(p.x, p.z) || 1;
  const k = (ROOM_R - 0.4) / L;
  const w = roomLocal(p.x * k, p.z * k);
  return { x: w.x, z: w.z };
}

export type TreasureId = "rupees" | "shiny" | "nightfall" | "staff" | "crown";
export const TREASURES: { id: TreasureId; quest: string; x: number; z: number; name: string; hint: string; line: string }[] = [
  { id: "rupees", quest: "treasureRupees", x: 0, z: -4.9, name: "A mountain of glimmers", hint: "Tons of glimmers! Tap to scoop them up.", line: "Tons of glimmers! Your purse is bigger now, and it's full!" },
  { id: "shiny", quest: "treasureShiny", x: -3.6, z: -2.2, name: "Shiny Magic Sword", hint: "A shiny magic sword. Tap to take it.", line: "It freezes enemies for a moment when you hit them." },
  { id: "nightfall", quest: "treasureNightfall", x: 3.6, z: -2.2, name: "Nightfall", hint: "A big black two-handed sword. Tap to take it.", line: "Nightfall hits twice as hard, but it is heavy and slow, like an axe." },
  { id: "staff", quest: "treasureStaff", x: -4.3, z: 1.4, name: "First Wizard's Staff", hint: "An old wizard's staff. Tap to take it.", line: "While you carry it, it slowly heals you." },
  { id: "crown", quest: "treasureCrown", x: 4.3, z: 1.4, name: "Golden Crown", hint: "A golden crown. Tap to take it.", line: "It just looks fancy. Wear it from your backpack." },
];
export const PICK_R = 1.45;
export function treasureNear(lx: number, lz: number) {
  let best: (typeof TREASURES)[number] | null = null;
  let bd = PICK_R;
  for (const t of TREASURES) {
    const d = Math.hypot(lx - t.x, lz - t.z);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

/** Tons of rupees: the purse grows to hold them, then fills. Never shrinks a bigger purse. */
export const TREASURE_PURSE = 300;
export function treasurePurse(coinsMax: number | undefined) {
  return Math.max(coinsMax ?? 100, TREASURE_PURSE);
}

// ---- What the treasures do ----
/** Shiny Magic Sword: a hit freezes the foe for this long. */
export const FREEZE_S = 1.8;
/** Nightfall: 2x damage, slower swing (like the axe), a little slower on foot. */
export const NIGHTFALL_DMG = 2;
export const NIGHTFALL_SWING = 0.62;
export const NIGHTFALL_RUN = 0.9;
/** First Wizard's Staff: carried in the pack, heals 1 (half a heart) every few seconds. */
export const STAFF_EVERY_S = 6;
export const STAFF_HEAL = 1;
export const CROWN_ON_QUEST = "crownOn";

export type Blade = "steel" | "fire" | "ice" | "knife" | "shiny" | "nightfall";
export function swingRate(blade: string) {
  return blade === "nightfall" ? NIGHTFALL_SWING : 1;
}
export function bladeMult(blade: string) {
  return blade === "nightfall" ? NIGHTFALL_DMG : 1;
}
export function runScale(blade: string, holding: string | null | undefined) {
  return blade === "nightfall" && holding === "sword" ? NIGHTFALL_RUN : 1;
}
export function staffTick(acc: number, dt: number) {
  const next = acc + dt;
  if (next >= STAFF_EVERY_S) return { acc: next - STAFF_EVERY_S, heal: STAFF_HEAL };
  return { acc: next, heal: 0 };
}
