/**
 * NUM-162 ALDERHAVEN (Kal Dec 28):
 * Pure layout, collision, and NPC/activity data for the new Big Village on Eastreach:
 *  - One hotel that is the town's ONLY inn: The Amber Lantern Inn.
 *  - Three lively snack places: Honeybun Cart, Berry Skewer Stand, Pretzel & Nut Kiosk.
 *  - Boys playing catch on the village green (Toby & Kip).
 *  - Villagers playing two original Numeria games: Starpeg (ring-toss) and Pebble-Roll (lane bowling).
 *  - Zero Wingfeather names, zero "white hair" descriptions, zero Pip/tree/dragon.
 */
import { ALDERHAVEN_SITE } from "./island/islandShape";

export const ALDERHAVEN = {
  name: "Alderhaven",
  x: ALDERHAVEN_SITE.x,
  z: ALDERHAVEN_SITE.z,
  y: ALDERHAVEN_SITE.y,
  r: 86,
} as const;

export type VillageBuilding = {
  id: string;
  name: string;
  kind: "inn" | "cottage" | "snack";
  x: number;
  z: number;
  hx: number;
  hz: number;
  h: number;
  roof: string;
  wall: string;
  yaw?: number;
};

/** The town's single hotel/inn (the ONLY inn in Alderhaven). */
export const ALDERHAVEN_INN: VillageBuilding = {
  id: "amber-lantern-inn",
  name: "The Amber Lantern Inn",
  kind: "inn",
  x: ALDERHAVEN.x,
  z: ALDERHAVEN.z + 52,
  hx: 11.5,
  hz: 8.5,
  h: 9.2,
  roof: "#7c3228",
  wall: "#e8dac0",
};

/** Three snack places around the village square. */
export const ALDERHAVEN_SNACKS: readonly VillageBuilding[] = [
  { id: "snack-honeybun", name: "Honeybun Cart", kind: "snack", x: ALDERHAVEN.x - 34, z: ALDERHAVEN.z + 4, hx: 3.6, hz: 2.4, h: 3.2, roof: "#d4942a", wall: "#8c5c34" },
  { id: "snack-berry", name: "Berry Skewer Stand", kind: "snack", x: ALDERHAVEN.x + 34, z: ALDERHAVEN.z + 4, hx: 3.6, hz: 2.4, h: 3.2, roof: "#b83c48", wall: "#7c4e2e" },
  { id: "snack-pretzel", name: "Pretzel & Nut Kiosk", kind: "snack", x: ALDERHAVEN.x - 18, z: ALDERHAVEN.z - 36, hx: 3.6, hz: 2.4, h: 3.2, roof: "#3a7858", wall: "#8a623c" },
];

/** Six cozy cottages framing the big village. */
export const ALDERHAVEN_COTTAGES: readonly VillageBuilding[] = [
  { id: "alder-cot-1", name: "West Cottage", kind: "cottage", x: ALDERHAVEN.x - 52, z: ALDERHAVEN.z + 28, hx: 6.2, hz: 5.2, h: 5.4, roof: "#5a4636", wall: "#e2d4b8" },
  { id: "alder-cot-2", name: "North-West Cottage", kind: "cottage", x: ALDERHAVEN.x - 42, z: ALDERHAVEN.z + 52, hx: 5.8, hz: 5.0, h: 5.2, roof: "#48604c", wall: "#dcd0b4" },
  { id: "alder-cot-3", name: "North-East Cottage", kind: "cottage", x: ALDERHAVEN.x + 42, z: ALDERHAVEN.z + 52, hx: 5.8, hz: 5.0, h: 5.2, roof: "#5e4a3a", wall: "#e6d8bc" },
  { id: "alder-cot-4", name: "East Cottage", kind: "cottage", x: ALDERHAVEN.x + 54, z: ALDERHAVEN.z + 24, hx: 6.4, hz: 5.2, h: 5.4, roof: "#6a3c32", wall: "#e0d2b6" },
  { id: "alder-cot-5", name: "South-East Cottage", kind: "cottage", x: ALDERHAVEN.x + 46, z: ALDERHAVEN.z - 30, hx: 6.0, hz: 5.0, h: 5.2, roof: "#485c68", wall: "#e4d6ba" },
  { id: "alder-cot-6", name: "Harbor Cottage", kind: "cottage", x: ALDERHAVEN.x - 48, z: ALDERHAVEN.z - 28, hx: 6.0, hz: 5.0, h: 5.2, roof: "#6c4b34", wall: "#dfd1b4" },
];

export const ALDERHAVEN_BUILDINGS: readonly VillageBuilding[] = [
  ALDERHAVEN_INN,
  ...ALDERHAVEN_SNACKS,
  ...ALDERHAVEN_COTTAGES,
];

/** Two original made-up Numeria games + boys playing catch on the green. */
export const ALDERHAVEN_GAMES = {
  catchBoys: {
    name: "Playing Catch",
    a: { x: ALDERHAVEN.x - 24, z: ALDERHAVEN.z + 22 },
    b: { x: ALDERHAVEN.x - 12, z: ALDERHAVEN.z + 22 },
  },
  starpeg: {
    name: "Starpeg",
    courtX: ALDERHAVEN.x + 22,
    courtZ: ALDERHAVEN.z + 22,
    thrower: { x: ALDERHAVEN.x + 16, z: ALDERHAVEN.z + 22 },
    cheerer: { x: ALDERHAVEN.x + 28, z: ALDERHAVEN.z + 25 },
  },
  pebbleRoll: {
    name: "Pebble-Roll",
    laneX: ALDERHAVEN.x + 18,
    laneZ: ALDERHAVEN.z - 26,
    bowler: { x: ALDERHAVEN.x + 11, z: ALDERHAVEN.z - 26 },
    targetX: ALDERHAVEN.x + 25,
  },
} as const;

export type AlderNpc = {
  id: string;
  name: string;
  role: string;
  x: number;
  z: number;
  yaw: number;
  tunic: string;
  hair: string;
  skin: string;
  kid?: boolean;
  line: string;
};

export const ALDERHAVEN_NPCS: readonly AlderNpc[] = [
  {
    id: "alder-maren",
    name: "Innkeeper Maren",
    role: "innkeeper",
    x: ALDERHAVEN_INN.x,
    z: ALDERHAVEN_INN.z - 10.5,
    yaw: 0,
    tunic: "#8c3b32",
    hair: "#5a3822",
    skin: "#e0b892",
    line: "Welcome to The Amber Lantern — the only inn in all of Alderhaven! Soft beds and warm soup await.",
  },
  {
    id: "alder-tamsin",
    name: "Baker Tamsin",
    role: "snack",
    x: ALDERHAVEN_SNACKS[0]!.x,
    z: ALDERHAVEN_SNACKS[0]!.z - 3.6,
    yaw: 0,
    tunic: "#c88a32",
    hair: "#6e4426",
    skin: "#dca882",
    line: "Fresh honeybuns right off the griddle! Grab one before you head into Stonetooth Pass.",
  },
  {
    id: "alder-rowan",
    name: "Vendor Rowan",
    role: "snack",
    x: ALDERHAVEN_SNACKS[1]!.x,
    z: ALDERHAVEN_SNACKS[1]!.z - 3.6,
    yaw: 0,
    tunic: "#a23c4a",
    hair: "#2c1e16",
    skin: "#c89670",
    line: "Sweet roasted berry skewers! Picked fresh from Silverleaf Woods this morning.",
  },
  {
    id: "alder-bramwell",
    name: "Vendor Bramwell",
    role: "snack",
    x: ALDERHAVEN_SNACKS[2]!.x,
    z: ALDERHAVEN_SNACKS[2]!.z + 3.6,
    yaw: Math.PI,
    tunic: "#386e54",
    hair: "#7a4e28",
    skin: "#e4be9a",
    line: "Warm braided pretzels and spiced nuts — best trail snack on Eastreach!",
  },
  {
    id: "alder-toby",
    name: "Toby",
    role: "catch",
    x: ALDERHAVEN_GAMES.catchBoys.a.x,
    z: ALDERHAVEN_GAMES.catchBoys.a.z,
    yaw: -Math.PI / 2,
    tunic: "#3a6ea8",
    hair: "#8c5a2c",
    skin: "#e6c09a",
    kid: true,
    line: "Heads up! Kip and I are trying to reach fifty catches in a row!",
  },
  {
    id: "alder-kip",
    name: "Kip",
    role: "catch",
    x: ALDERHAVEN_GAMES.catchBoys.b.x,
    z: ALDERHAVEN_GAMES.catchBoys.b.z,
    yaw: Math.PI / 2,
    tunic: "#4c8848",
    hair: "#3c2618",
    skin: "#d6a47c",
    kid: true,
    line: "Throw it higher, Toby! Watch me snag this one!",
  },
  {
    id: "alder-lina",
    name: "Lina",
    role: "starpeg",
    x: ALDERHAVEN_GAMES.starpeg.thrower.x,
    z: ALDERHAVEN_GAMES.starpeg.thrower.z,
    yaw: -Math.PI / 2,
    tunic: "#7a4ea0",
    hair: "#5c3220",
    skin: "#e2b896",
    line: "We're playing Starpeg! Land a brass ring on the middle star peg for five points!",
  },
  {
    id: "alder-dorian",
    name: "Dorian",
    role: "starpeg",
    x: ALDERHAVEN_GAMES.starpeg.cheerer.x,
    z: ALDERHAVEN_GAMES.starpeg.cheerer.z,
    yaw: Math.PI / 2,
    tunic: "#c46830",
    hair: "#2a1c14",
    skin: "#c6926c",
    line: "Ooh, almost a ringer! Starpeg is everyone's favorite game in Alderhaven!",
  },
  {
    id: "alder-sera",
    name: "Sera",
    role: "pebbleRoll",
    x: ALDERHAVEN_GAMES.pebbleRoll.bowler.x,
    z: ALDERHAVEN_GAMES.pebbleRoll.bowler.z,
    yaw: -Math.PI / 2,
    tunic: "#2e7c8a",
    hair: "#6a3e24",
    skin: "#deb48e",
    line: "Pebble-Roll takes a steady wrist — roll your stone right onto the gold ring!",
  },
  {
    id: "alder-garrick",
    name: "Garrick",
    role: "pebbleRoll",
    x: ALDERHAVEN_GAMES.pebbleRoll.targetX + 2.5,
    z: ALDERHAVEN_GAMES.pebbleRoll.laneZ + 2.2,
    yaw: Math.PI / 2,
    tunic: "#6e5c38",
    hair: "#422a1c",
    skin: "#d29e78",
    line: "Nice roll, Sera! You're beating me three rounds to two!",
  },
];

/** Solid collision for Alderhaven buildings and central fountain. Returns pushed (x, z) or null. */
export function collideAlderhaven(px: number, pz: number, py: number = ALDERHAVEN.y, heroR = 0.65, people = true): { x: number; z: number } | null {
  if (Math.hypot(px - ALDERHAVEN.x, pz - ALDERHAVEN.z) > ALDERHAVEN.r + 14) return null;
  let x = px;
  let z = pz;
  let hit = false;
  for (const b of ALDERHAVEN_BUILDINGS) {
    if (py >= ALDERHAVEN.y + b.h + 2) continue;
    const dx = x - b.x;
    const dz = z - b.z;
    const ox = b.hx + heroR - Math.abs(dx);
    const oz = b.hz + heroR - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) x += dx >= 0 ? ox : -ox;
      else z += dz >= 0 ? oz : -oz;
      hit = true;
    }
  }
  // Inn front porch posts (derived from ALDERHAVEN_INN)
  if (py < ALDERHAVEN.y + 4.0) {
    const postZ = ALDERHAVEN_INN.z - ALDERHAVEN_INN.hz - 2.6;
    const postR = 0.24 + heroR * 0.55;
    for (const sx of [-4.8, 4.8]) {
      const cx = ALDERHAVEN_INN.x + sx;
      const dx = x - cx;
      const dz = z - postZ;
      const d = Math.hypot(dx, dz);
      if (d < postR) {
        const k = d > 1e-4 ? postR / d : 1;
        x = cx + (d > 1e-4 ? dx * k : postR);
        z = postZ + (d > 1e-4 ? dz * k : 0);
        hit = true;
      }
    }
  }
  // Central fountain
  if (py < ALDERHAVEN.y + 3.5) {
    const dx = x - ALDERHAVEN.x;
    const dz = z - ALDERHAVEN.z;
    const d = Math.hypot(dx, dz);
    const minD = 3.6 + heroR;
    if (d < minD) {
      const k = d > 1e-4 ? minD / d : 1;
      x = ALDERHAVEN.x + (d > 1e-4 ? dx * k : minD);
      z = ALDERHAVEN.z + (d > 1e-4 ? dz * k : 0);
      hit = true;
    }
  }
  // Static Alderhaven villagers (not registered in live.npcPos)
  if (people && py < ALDERHAVEN.y + 2.4) {
    const npcR = 0.46;
    for (const n of ALDERHAVEN_NPCS) {
      const dx = x - n.x;
      const dz = z - n.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < npcR * npcR) {
        const d = Math.sqrt(d2);
        x = n.x + (d > 1e-4 ? (dx / d) * npcR : npcR);
        z = n.z + (d > 1e-4 ? (dz / d) * npcR : 0);
        hit = true;
      }
    }
  }
  return hit ? { x, z } : null;
}

export type AlderActivity = { kind: "inn" | "starpeg" | "pebbleRoll"; text: string };

/** Interactive spots in Alderhaven: rest at The Amber Lantern Inn (only inn), or play a turn of Starpeg / Pebble-Roll. */
export function alderhavenInteract(px: number, pz: number): AlderActivity | null {
  if (Math.hypot(px - ALDERHAVEN_INN.x, pz - (ALDERHAVEN_INN.z - ALDERHAVEN_INN.hz - 1.5)) <= 4.2) {
    return { kind: "inn", text: "You rested at The Amber Lantern Inn — hearts full!" };
  }
  if (Math.hypot(px - ALDERHAVEN_GAMES.starpeg.courtX, pz - ALDERHAVEN_GAMES.starpeg.courtZ) <= 5.2) {
    return { kind: "starpeg", text: "You tossed a brass ring at Starpeg — Ringer on the star peg! +5 points!" };
  }
  if (Math.hypot(px - ALDERHAVEN_GAMES.pebbleRoll.laneX, pz - ALDERHAVEN_GAMES.pebbleRoll.laneZ) <= 5.5) {
    return { kind: "pebbleRoll", text: "You rolled a polished stone at Pebble-Roll — bullseye on the gold ring!" };
  }
  return null;
}
