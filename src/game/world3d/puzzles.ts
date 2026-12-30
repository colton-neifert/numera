import { vPull } from "./field";
import type { WorldId } from "../types";
import { useGame } from "../store";
import { lastRoomZ, roomZ, splitZ } from "./dungeonLayout";
import { trialsFor, trialById, trialDone, stepTrial, type SealTrial } from "./dungeonTrials";
import { wingsFor, wingTrialsFor, wingOpen } from "./sealWings";

/** faces: which sides can be pushed from (n = hero north of it pushing south, etc.); omitted = any face. */
export type Block = { id: string; x: number; z: number; color?: string; faces?: ("n" | "s" | "e" | "w")[] };
export type Plate = { id: string; x: number; z: number; color?: string; /** Run 176: climb-room plate; ignored by the temple door. */ climb?: boolean };
export type SwitchSpot = {
  id: string;
  x: number;
  z: number;
  ranged?: boolean;
  /** Run 252 (Far Tower timed switch): the lever's door stays open this many seconds unless you get through it. */
  timed?: number;
};
export type DoorNeed = "wing" | "trial" | "plates" | "switch" | "key" | "switch2" | "key2" | "boss" | "shortcut" | "pads" | "eyes" | "far" | "foes" | "trap";
export type Door = { id: string; x: number; z: number; w: number; need: DoorNeed; axis?: "x" | "z" };
export type KeySpot = {
  id: string;
  x: number;
  z: number;
  need: "plates" | "switch" | "none" | "pads" | "eyes" | "far";
  kind?: "small" | "key2" | "boss";
};
export type ChestSpot = {
  id: string;
  x: number;
  z: number;
  need: "key" | "plates" | "none" | "lock" | "climb";
  coins: number;
  item?: "sword" | "axe" | "ocarina" | "bow" | "sling" | "boom" | "bombs" | "heart" | "compass" | "hook" | "flippers" | "goggles" | "freeze";
  /** Brief 20 phase 9e: a temple chest standing on a raised ledge (its floor height; default 0). */
  y?: number;
};
export type EyeSpot = { id: string; x: number; z: number; color: string; size?: number };
export type MuralSpot = { x: number; z: number; yaw: number; colors: string[]; caption: string; dots?: number[] };
export type PadSpot = { id: string; x: number; z: number; n: number; color?: string };
export type TorchSpot = { id: string; x: number; z: number; color?: string };

const BIG_LOOT = new Set(["sword", "axe", "ocarina", "bow", "sling", "boom", "bombs", "compass", "hook", "hammer", "windcutter", "flippers", "goggles", "freeze"]); // Run 154: weapons come from big chests

export function chestTier(ch: { item?: string; coins?: number }): "big" | "small" {
  return ch.item && BIG_LOOT.has(ch.item) ? "big" : "small";
}

export type PuzzleSpec = {
  hint: string;
  blocks: Block[];
  plates: Plate[];
  switches: SwitchSpot[];
  doors: Door[];
  keys: KeySpot[];
  chests: ChestSpot[];
  eyes?: EyeSpot[];
  eyeOrder?: number[];
  murals?: MuralSpot[];
  pads?: PadSpot[];
  padOrder?: number[];
  torches?: TorchSpot[];
  torchOrder?: number[];
  memory?: boolean;
  /** NUM-146: Seal Trials (dungeonTrials.ts) in the three jewel temples. */
  trials?: SealTrial[];
};

function doorsFor(p: string, first: "plates" | "switch"): Door[] {
  return [
    { id: `${p}d`, x: 0, z: splitZ(0), w: DOOR_W, need: first },
    { id: `${p}d2`, x: 0, z: splitZ(1), w: DOOR_W, need: first === "plates" ? "switch" : "plates" },
    { id: `${p}d3`, x: 0, z: splitZ(2), w: DOOR_W, need: "key" },
    { id: `${p}d4`, x: 0, z: splitZ(3), w: DOOR_W, need: "switch2" },
    // Run 175 SLAM_DOORS: the way into the first monster room (room 5) stands open and slams shut behind him
    // (puzzleLayer) until its monster is beaten.
    { id: `${p}dT`, x: 0, z: splitZ(4), w: DOOR_W, need: "trap" },
  ];
}

const DOOR_W = 8.8;

function blockSet(
  p: string,
  colors: [string, string] | null,
  switchFirst: boolean,
): { blocks: Block[]; plates: Plate[] } {
  const bx = switchFirst ? -12.4 : 10.2;
  const px = switchFirst ? 12.4 : 10.2;
  const bz = roomZ(0) + (switchFirst ? -6 : 4);
  const pz = roomZ(0) + (switchFirst ? 4 : -4);
  return {
    blocks: [
      { id: `${p}b1`, x: bx, z: bz, color: colors?.[0] },
      { id: `${p}b2`, x: bx + 5.2, z: bz, color: colors?.[1] },
    ],
    plates: [
      { id: `${p}p1`, x: px, z: pz, color: colors?.[0] },
      { id: `${p}p2`, x: px + 5.2, z: pz, color: colors?.[1] },
    ],
  };
}

/**
 * Run 176 CLIMB_BLOCKS: a 1.7 m stone + plate in temple room 2's climb corner (east of the balcony), sized for the
 * big carved blocks. Pressing the plate unlocks a small chest on the mid step. Door plates stay separate (climb: true).
 */
export function climbBlockPuzzle(world: WorldId): { blocks: Block[]; plates: Plate[]; chests: ChestSpot[] } {
  const z = roomZ(2);
  const p = `${world}-`;
  return {
    blocks: [{ id: `${p}cb`, x: -16.4, z: z - 2.2, color: "#c9a227" }],
    plates: [{ id: `${p}cp`, x: -16.4, z: z + 6.2, color: "#c9a227", climb: true }],
    // y: mid-step rise (climbRoom MID.rise) so the chest sits on the step, not under it
    chests: [{ id: `${p}cc`, x: -29.2, z: z + 9.2, need: "climb", coins: 15, y: 1.4 }],
  };
}

/** Temples that get the room-2 climb balcony (climbRoom.tsx skips cavern). */
export function hasClimbRoom(world: WorldId) {
  return world !== "meadow" && world !== "keep" && world !== "arena" && world !== "cavern" && world !== "tower";
}

/** Merge the climb stone/plate/chest into a temple's puzzle list (idempotent by id). */
export function withClimbBlocks(world: WorldId, spec: PuzzleSpec): PuzzleSpec {
  if (!hasClimbRoom(world)) return spec;
  if (spec.blocks.some((b) => b.id.endsWith("-cb") || b.id.includes("-cb"))) return spec;
  const c = climbBlockPuzzle(world);
  return {
    ...spec,
    blocks: [...spec.blocks, ...c.blocks],
    plates: [...spec.plates, ...c.plates],
    chests: [...spec.chests, ...c.chests],
  };
}

function prizeChests(p: string, coins: number, item?: ChestSpot["item"]): ChestSpot[] {
  return [
    { id: `${p}c`, x: 14.4, z: roomZ(4) + 4, need: "none", coins, item },
    { id: `${p}c2`, x: -16.4, z: roomZ(4) - 6, need: "none", coins: Math.max(8, Math.floor(coins * 0.45)), item: "heart" },
    { id: `${p}c3`, x: 18.2, z: roomZ(6), need: "none", coins: 12 },
  ];
}

/** Run 252: Far Tower floor puzzles (room i spans z splitZ(i)..splitZ(i-1); its far door is at splitZ(i)). */
export const TOWER_TIMED_SECONDS = 12;
export const TOWER_PUZZLES: PuzzleSpec = {
  hint: "Push the stones onto the plates. Bounce the light. Do the sum. Then beat the clock (the Time Freezer can stop it).",
  // Floor 1: push-block. Purple stone on the purple plate, gold on gold.
  blocks: [
    { id: "twb1", x: -11, z: roomZ(0) + 5, color: "#8a5ad0" },
    { id: "twb2", x: 11, z: roomZ(0) + 5, color: "#e0b040" },
  ],
  plates: [
    { id: "twp1", x: -11, z: roomZ(0) - 3.5, color: "#8a5ad0" },
    { id: "twp2", x: 11, z: roomZ(0) - 3.5, color: "#e0b040" },
  ],
  // Floor 4: the timed lever, far from its door (about 34 m to run).
  switches: [{ id: "tws", x: 15, z: roomZ(3) + 28, timed: TOWER_TIMED_SECONDS }],
  doors: [
    { id: "twd", x: 0, z: splitZ(0), w: 8.8, need: "plates" },
    { id: "twd2", x: 0, z: splitZ(1), w: 8.8, need: "eyes" },
    { id: "twd3", x: 0, z: splitZ(2), w: 8.8, need: "pads" },
    { id: "twd4", x: 0, z: splitZ(3), w: 8.8, need: "switch" },
    { id: "twd5", x: 0, z: splitZ(4), w: 8.8, need: "trap" },
    // Run 253: into Onyx's floor (slams shut behind you until Onyx is beaten), then up to the top (opens when he is).
    { id: "twd6", x: 0, z: splitZ(5), w: 8.8, need: "trap" },
    { id: "twd7", x: 0, z: splitZ(6), w: 8.8, need: "boss" },
  ],
  keys: [],
  chests: [
    { id: "twc1", x: -20, z: roomZ(2) + 30, need: "none", coins: 40 },
    { id: "twc2", x: 20, z: roomZ(3) + 40, need: "none", coins: 15, item: "heart" },
    { id: "twc3", x: -18, z: roomZ(5) + 30, need: "none", coins: 60 },
  ],
  // Floor 2: light mirrors. Hit them so the light bounces moon -> star -> sun -> crystal (the order on the wall).
  eyes: [
    { id: "twe0", x: -12.2, z: roomZ(1) + 4, color: "#e0b040", size: 0.95 },
    { id: "twe1", x: -4.2, z: roomZ(1) + 4, color: "#a8c8ff", size: 0.95 },
    { id: "twe2", x: 4.2, z: roomZ(1) + 4, color: "#a070e0", size: 0.95 },
    { id: "twe3", x: 12.2, z: roomZ(1) + 4, color: "#f4f0e0", size: 0.95 },
  ],
  eyeOrder: [3, 1, 0, 2],
  // Floor 3: math lock. Three rows of four: step 3, then 4, then how many in all.
  pads: [
    { id: "twn0", x: -12.2, z: roomZ(2) + 2, n: 7, color: "#4a3a62" },
    { id: "twn1", x: -4.2, z: roomZ(2) + 2, n: 3, color: "#8a5ad0" },
    { id: "twn2", x: 4.2, z: roomZ(2) + 2, n: 12, color: "#e0b040" },
    { id: "twn3", x: 12.2, z: roomZ(2) + 2, n: 4, color: "#8a5ad0" },
    { id: "twn4", x: -8.2, z: roomZ(2) - 3, n: 9, color: "#4a3a62" },
    { id: "twn5", x: 8.2, z: roomZ(2) - 3, n: 6, color: "#4a3a62" },
  ],
  padOrder: [3, 4, 12],
  murals: [
    {
      x: 0,
      z: roomZ(1) + 12.4,
      yaw: 0,
      colors: ["#f4f0e0", "#a8c8ff", "#e0b040", "#a070e0"],
      caption: "Light mirrors! Hit them so the light goes moon, star, sun, then crystal.",
    },
    {
      x: 0,
      z: roomZ(2) + 12.4,
      yaw: 0,
      colors: ["#8a5ad0", "#8a5ad0", "#e0b040"],
      caption: "Three rows of four stars. Step on 3, then 4, then how many in all.",
      dots: [3, 4, 12],
    },
    {
      x: -14,
      z: roomZ(3) + 36,
      yaw: 0,
      colors: ["#e0b040", "#e0b040"],
      caption: "Hit the lever, then RUN! The door only stays open for a little while.",
    },
    {
      x: -14,
      z: roomZ(5) - 1,
      yaw: 0,
      colors: ["#6a30c0", "#2a2238"],
      caption: "A huge door. Something big breathes on the other side... Be brave!",
    },
  ],
};

export const PUZZLES: Record<WorldId, PuzzleSpec> = {
  meadow: {
    hint: "A note on a tree. Then Mira’s song. Play it at the Sun Shrine — or push both stones onto the gold plates — and go in for the orange jewel.",
    // Run 30: the stones and plates sat inside the Sun Shrine's footprint (x -93.2..-70.8, z -9..33), so the
    // hero could never reach them. They now sit on the forecourt and are pushed south (-z) onto the plates; the
    // plates open the shrine (WorldCanvas sets live.shrineOpen). The old "md" door was inside the walls: gone.
    blocks: [
      { id: "mb", x: -87.4, z: 41.6 },
      { id: "mb2", x: -76.6, z: 41.6 },
    ],
    plates: [
      { id: "mp", x: -87.4, z: 35.6 },
      { id: "mp2", x: -76.6, z: 35.6 },
    ],
    switches: [],
    doors: [],
    keys: [],
    chests: [
      { id: "msword", ...vPull(18.6, -26.4), need: "none", coins: 0, item: "sword" },
      { id: "mocarina", x: 4.4, z: 10.2, need: "none", coins: 0, item: "ocarina" },
      { id: "maxe", x: -19.4, z: 8.2, need: "none", coins: 0, item: "axe" },
      { id: "hushheart", x: -246, z: -250, need: "none", coins: 7, item: "heart" },
      // Run 33: behind the cracked face of the outcrop under the lone tree (landmarks.tsx); a bomb opens it.
      { id: "crackchest", x: 54, z: -17.2, need: "none", coins: 50 },
    ],
  },
  keep: {
    hint: "Set the three jewels in the holes behind the old stone door, {name}. Then the Lizard King.",
    blocks: [],
    plates: [],
    switches: [{ id: "ks", x: 9.4, z: -5.2 }],
    doors: [{ id: "kd", x: 9.4, z: -10.4, w: 2.8, need: "key" }],
    keys: [{ id: "kk", x: 9.4, z: -7.4, need: "switch" }],
    chests: [{ id: "kc", x: 9.4, z: -12.6, need: "key", coins: 28 }],
  },
  cavern: {
    hint: "Sun Hollow. Match the two stones. Four mouths — east first. Then the root weave: zigzag the moss path.",
    blocks: [
      { id: "cb1", x: 10.2, z: 20, color: "#c9a227" },
      { id: "cb2", x: 4.8, z: 20, color: "#e07a28" },
    ],
    plates: [
      { id: "cp1", x: 10.2, z: 12, color: "#c9a227" },
      { id: "cp2", x: 4.8, z: 12, color: "#e07a28" },
    ],
    switches: [
      { id: "cs", x: 48, z: roomZ(2) },
      { id: "csfar", x: 0, z: roomZ(7) - 16, ranged: true },
    ],
    doors: [
      { id: "cd0", x: 0, z: splitZ(0), w: DOOR_W, need: "plates" },
      { id: "cdHubN", x: 0, z: splitZ(2), w: DOOR_W, need: "key" },
      { id: "cdShort", x: -30, z: roomZ(2), w: 8.2, need: "shortcut", axis: "x" },
      { id: "cdPads", x: 0, z: splitZ(4), w: DOOR_W, need: "pads" },
      { id: "cdEyes", x: 0, z: splitZ(5), w: DOOR_W, need: "eyes" },
      { id: "cdFar", x: 0, z: splitZ(7), w: DOOR_W, need: "far" },
      { id: "cdMix", x: 0, z: splitZ(8), w: DOOR_W, need: "switch2" },
      { id: "cdKey2", x: 0, z: splitZ(9), w: DOOR_W, need: "key2" },
      { id: "cdBoss", x: 0, z: splitZ(10), w: DOOR_W, need: "boss" },
    ],
    keys: [
      { id: "ck", x: 54, z: roomZ(2) + 6, need: "switch", kind: "small" },
      { id: "ck2", x: 8, z: roomZ(7) + 8, need: "far", kind: "key2" },
      { id: "ckb", x: 0, z: roomZ(10) + 8, need: "none", kind: "boss" },
    ],
    chests: [
      { id: "csling", x: 0, z: roomZ(6) + 6, need: "none", coins: 0, item: "bow" }, // Brief 20 phase 11: BOW (was sling)
      { id: "cheart", x: 14.2, z: roomZ(3) + 8, need: "none", coins: 0, item: "heart", y: 3.25 }, // Vine Climb ledge (brief §7.3 item 4)
      { id: "ccompass", x: 60, z: roomZ(2), need: "none", coins: 18, item: "compass" },
      { id: "ccoin", x: -8, z: roomZ(9) + 4, need: "none", coins: 24 },
      // Brief 20 phase 9d: the hookshot moved to the Reed Crypt (whook); this chest now holds rupees. Old saves that
      // already took the hookshot from it keep it (quests.hook).
      { id: "chook", x: 8, z: roomZ(8) + 4, need: "none", coins: 24 },
    ],
    eyes: [
      { id: "ce0", x: -10.2, z: roomZ(5) - 2, color: "#c42838", size: 1.35 },
      { id: "ce1", x: 0, z: roomZ(5) - 2, color: "#e8c040", size: 0.72 },
      { id: "ce2", x: 10.2, z: roomZ(5) - 2, color: "#e07a28", size: 1.0 },
    ],
    eyeOrder: [1, 2, 0],
    pads: [
      { id: "cpd0", x: -10.2, z: roomZ(4), n: 5, color: "#c9a227" },
      { id: "cpd1", x: 0, z: roomZ(4), n: 2, color: "#6a8a4a" },
      { id: "cpd2", x: 10.2, z: roomZ(4), n: 3, color: "#6a8a4a" },
    ],
    padOrder: [2, 3, 5],
    murals: [
      {
        x: 0,
        z: roomZ(0) + 10.4,
        yaw: Math.PI,
        colors: ["#c9a227", "#e07a28"],
        caption: "Gold stone on gold. Fire stone on fire.",
      },
      {
        x: 0,
        z: roomZ(2) + 18,
        yaw: Math.PI,
        colors: ["#c9a227", "#e8c040", "#e07a28", "#c42838"],
        caption: "Four mouths. East first. The west mouth waits.",
      },
      {
        x: 0,
        z: roomZ(3) + 14,
        yaw: 0,
        colors: ["#5a9048", "#3a6a28", "#c9a227"],
        caption: "Zigzag the moss path around the trunk. Heart on the east fork.",
      },
      {
        x: 0,
        z: roomZ(4) + 14,
        yaw: 0,
        colors: ["#6a8a4a", "#6a8a4a", "#c9a227"],
        caption: "Two, then three, then what they make together.",
        dots: [2, 3, 5],
      },
      {
        x: 0,
        z: roomZ(5) + 14,
        yaw: 0,
        colors: ["#e8c040", "#e07a28", "#c42838"],
        caption: "Little sun, then bigger, then biggest.",
      },
      {
        x: 0,
        z: roomZ(7) + 12,
        yaw: 0,
        colors: ["#e8c040"],
        caption: "Too far for a sword. An arrow from the bow.",
      },
      {
        x: 0,
        z: roomZ(8) + 14,
        yaw: 0,
        colors: ["#c9a227", "#e07a28", "#e8c040"],
        caption: "Stone. Seed. Step. All three.",
      },
    ],
  },
  marsh: {
    hint: "Match the water colors. East dock holds gold. Hit the eye. Swim a reed lane, climb the middle deck.",
    ...blockSet("w", ["#2a6ad8", "#6ec8e8"], false),
    switches: [{ id: "ws", x: 18.4, z: roomZ(1) }],
    // Brief 20 phase 9c: the Current Room (room 4) keeps its south door shut until its Snapjaws are beaten.
    doors: [...doorsFor("w", "plates").filter((d) => d.need !== "trap"), { id: "wdFoes", x: 0, z: splitZ(4), w: DOOR_W, need: "foes" }],
    // Brief 20 phase 9b: the small key sits on the Floating Path islet in room 1 (swirlPool.ts RAFT_ISLE): the switch
    // floats rafts into a line out to it. (It was on the deck in room 2; the id is the same, so old saves keep it.)
    keys: [{ id: "wk", x: -19.6, z: roomZ(1) + 4, need: "switch" }],
    // 9c: a gold chest (20) in the middle of the Current Room's island.
    // 9d: the HOOKSHOT's big chest, behind the waterfall in the Hookshot Room (room 6; swirlPool.ts HOOK_CHEST).
    chests: [
      ...prizeChests("w", 20, "heart"),
      { id: "wg1", x: 0, z: roomZ(4) + 27, need: "none", coins: 20 },
      { id: "whook", x: 22.2, z: splitZ(5) - 11, need: "none", coins: 0, item: "hook" },
      // 9e: the heart chest on the Hook Crossing's ledge behind the waterfall (swirlPool.ts HEART_CHEST; hook only).
      { id: "whp", x: 23.4, z: roomZ(8) + 18, need: "none", coins: 0, item: "heart", y: 0.3 },
      // 9f: a gold chest (50) on the Water Gates' far bank (reached over the drained channel's causeway).
      { id: "wg2", x: -16, z: roomZ(10) + 11, need: "none", coins: 50 },
      // Run 177 DUNGEON_GRAPH b: gold on the east dock alcove (room 1) so the side wing pays off.
      { id: "wdock", x: 45, z: roomZ(1), need: "none", coins: 35 },
    ],
    eyes: [
      { id: "we0", x: -10.2, z: roomZ(3) - 2, color: "#6ec8e8", size: 0.9 },
      { id: "we1", x: 0, z: roomZ(3) - 2, color: "#2a6ad8", size: 1.0 },
      { id: "we2", x: 10.2, z: roomZ(3) - 2, color: "#1a3a88", size: 1.15 },
    ],
    eyeOrder: [2, 0, 1],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#1a3a88", "#6ec8e8", "#2a6ad8"],
        caption: "Deep water, then pale water, then the middle blue.",
      },
      {
        x: 34,
        z: roomZ(1) + 6,
        yaw: -Math.PI / 2,
        colors: ["#6ec8e8"],
        caption: "East to the dock. Gold sits by the canoe.",
      },
      {
        x: 0,
        z: roomZ(5) + 14,
        yaw: 0,
        colors: ["#1e6a5e", "#8a6238"],
        caption: "Swim a reed lane. Climb the middle deck.",
      },
      // 9f: the Water Gates' wall: open the gates that add up to 9 (swirlPool.ts SLUICE_TARGET).
      {
        x: 0,
        z: roomZ(10) + 40,
        yaw: 0,
        colors: ["#3a7ad0"],
        caption: "Open the gates that add up to 9.",
        dots: [9],
      },
    ],
  },
  grove: {
    hint: "Two stones on gold. Hit the eye. Take the key. The wall is adding: two, then three, then the sum.",
    ...blockSet("g", ["#5a8a38", "#c9a227"], false),
    switches: [{ id: "gs", x: -18.4, z: roomZ(1) }],
    doors: doorsFor("g", "plates"),
    keys: [{ id: "gk", x: 22.4, z: roomZ(2), need: "switch" }],
    chests: prizeChests("g", 50), // NUM-126: the slingshot is gone; the big chest pays 50 coins (was the sling)
    pads: [
      { id: "gpd0", x: -10.2, z: roomZ(3), n: 5, color: "#c9a227" },
      { id: "gpd1", x: 0, z: roomZ(3), n: 2, color: "#6a8a4a" },
      { id: "gpd2", x: 10.2, z: roomZ(3), n: 3, color: "#6a8a4a" },
    ],
    padOrder: [2, 3, 5],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#6a8a4a", "#6a8a4a", "#c9a227"],
        caption: "Two, then three, then what they make together.",
        dots: [2, 3, 5],
      },
    ],
  },
  crater: {
    hint: "The fire eye first. Stone Crossing: push each coloured stone onto its plate to fill the lava gaps. Then forge, magma pads, bowls.",
    // Run 177 DUNGEON_GRAPH h: Stone Crossing (room 1) — stones on plates fill lava gaps; small key on the far side.
    blocks: [
      { id: "fb1", x: -5.2, z: roomZ(1) + 18, color: "#e07030" },
      { id: "fb2", x: 5.2, z: roomZ(1) + 18, color: "#c42838" },
    ],
    plates: [
      { id: "fp1", x: -5.2, z: roomZ(1) + 6, color: "#e07030" },
      { id: "fp2", x: 5.2, z: roomZ(1) - 4, color: "#c42838" },
    ],
    switches: [{ id: "fs", x: 22.4, z: roomZ(0) + 2 }],
    // Run 176 BOSS_BARS: big-key door into Ashmaw's round arena (room 9); bars slam behind you until he falls.
    doors: [...doorsFor("f", "switch"), { id: "fdBoss", x: 0, z: splitZ(8), w: DOOR_W, need: "boss" }],
    keys: [
      { id: "fk", x: 0, z: roomZ(1) - 6, need: "plates" }, // far side of Stone Crossing (north of red gap, before fd2)
      { id: "fbk", x: 14.4, z: roomZ(7) + 4, need: "none", kind: "boss" },
    ],
    // Brief 20 phase 6: the Fire Temple's item is the BOMB BAG (a save that already has bombs gets rupees from it),
    // plus two gold chests (20 and 50).
    chests: [
      ...prizeChests("f", 0, "bombs"),
      { id: "fg1", x: -14.2, z: roomZ(3) + 6, need: "none", coins: 20 },
      { id: "fg2", x: 16.4, z: roomZ(7) - 4, need: "none", coins: 50 },
      // Run 177 DUNGEON_GRAPH b: gold in the west forge alcove (room 3) so the side wing pays off.
      { id: "fforge", x: -48, z: roomZ(3), need: "none", coins: 40 },
      // the number-lock chest behind the Cracked Walls (crackedWalls.tsx LOCK_CHEST): 3 dots, then 5
      { id: "flk", x: -14.5, z: roomZ(6) + 6, need: "lock", coins: 30, item: "heart" },
    ],
    torches: [
      { id: "ft0", x: 10.2, z: roomZ(3), color: "#e8c040" },
      { id: "ft1", x: -10.2, z: roomZ(3), color: "#c42838" },
      // Run 83: was roomZ(3) - 8, inside the closed south door it opens (hidden, reachable only by swinging at the door).
      { id: "ft2", x: 0, z: roomZ(3) - 3, color: "#e07030" },
    ],
    torchOrder: [0, 2, 1],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#e8c040", "#e07030", "#c42838"],
        caption: "One little fire, then a bigger fire, then the biggest.",
        dots: [1, 2, 3],
      },
      {
        x: -34,
        z: roomZ(3) + 8,
        yaw: Math.PI / 2,
        colors: ["#e07030"],
        caption: "West into the forge. Gold waits by the anvil.",
      },
      {
        x: 0,
        z: roomZ(1) + 18,
        yaw: 0,
        colors: ["#e07030", "#c42838"],
        caption: "Orange stone on orange. Red on red. They fill the lava gaps.",
      },
      {
        x: 0,
        z: roomZ(4) + 14,
        yaw: 0,
        colors: ["#ff7a20", "#c42838"],
        caption: "Zigzag the stone pads. Lava fills the middle.",
      },
      {
        x: -9,
        z: roomZ(6) + 15,
        yaw: 0,
        colors: ["#e07030", "#c42838"],
        caption: "Bomb the wall with 3 dots first, then the one with 5.",
        dots: [3, 5],
      },
    ],
  },
  lake: {
    hint: "Two stones. Eye. Key. Then the Tide Hall: strike a crystal to drain the water, ride the raft back up. Then even numbers first, odd numbers after.",
    ...blockSet("l", ["#2a6ad8", "#6ec8e8"], false),
    switches: [{ id: "ls", x: -22.4, z: roomZ(1) }],
    doors: doorsFor("l", "plates"),
    keys: [{ id: "lk", x: 22.4, z: roomZ(2), need: "switch" }],
    // Run 249: Payton's Blue Lake tool, the Swim Flippers, in a big chest on the west side of room 6 (flippers.ts).
    chests: [...prizeChests("l", 0, "boom"), { id: "lfl", x: -18.2, z: roomZ(6), need: "none", coins: 0, item: "flippers" }],
    pads: [
      { id: "lpd0", x: -12.2, z: roomZ(3) + 4, n: 1, color: "#c9a227" },
      { id: "lpd1", x: -4.2, z: roomZ(3) + 4, n: 2, color: "#2a6ad8" },
      { id: "lpd2", x: 4.2, z: roomZ(3) + 4, n: 3, color: "#c9a227" },
      { id: "lpd3", x: 12.2, z: roomZ(3) + 4, n: 4, color: "#2a6ad8" },
    ],
    padOrder: [2, 4, 1, 3],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#2a6ad8", "#2a6ad8", "#c9a227", "#c9a227"],
        caption: "The even pair first (2 then 4). Then the odd pair (1 then 3).",
        dots: [2, 4, 1, 3],
      },
    ],
  },
  grave: {
    hint: "Night-eye first. Two stones. Key, and the Dark Goggles. Then the unseen path: the stones show only near you, so follow the blue fires. Then watch the three lights and copy them.",
    ...blockSet("n", null, true),
    switches: [{ id: "ns", x: 22.4, z: roomZ(0) + 2 }],
    doors: doorsFor("n", "switch"),
    keys: [{ id: "nk", x: -22.4, z: roomZ(2), need: "plates" }],
    // Run 254: Payton's Night Grave tool, the Dark Goggles, in a big chest in room 2 (east), before the unseen path.
    chests: [...prizeChests("n", 26), { id: "ngg", x: 18.2, z: roomZ(2) + 4, need: "none", coins: 0, item: "goggles" }],
    eyes: [
      { id: "ne0", x: -10.2, z: roomZ(3), color: "#c8d0e8", size: 1 },
      { id: "ne1", x: 0, z: roomZ(3), color: "#8878c0", size: 1 },
      { id: "ne2", x: 10.2, z: roomZ(3), color: "#e8c040", size: 1 },
    ],
    eyeOrder: [2, 0, 1],
    memory: true,
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#c8d0e8", "#8878c0", "#e8c040"],
        caption: "Watch the three lights. Then hit them in the same order.",
      },
    ],
  },
  waste: {
    hint: "Two sands. Eye. Key. Then keep doubling — 1, 2, 4, 8.",
    ...blockSet("s", ["#c4a060", "#e0c060"], false),
    switches: [{ id: "ss", x: -22.4, z: roomZ(1) }],
    doors: doorsFor("s", "plates"),
    keys: [{ id: "sk", x: 22.4, z: roomZ(2), need: "switch" }],
    chests: prizeChests("s", 28),
    pads: [
      { id: "spd0", x: -12.2, z: roomZ(3), n: 8, color: "#c9a227" },
      { id: "spd1", x: -4.2, z: roomZ(3), n: 1, color: "#8a6a40" },
      { id: "spd2", x: 4.2, z: roomZ(3), n: 4, color: "#c4a060" },
      { id: "spd3", x: 12.2, z: roomZ(3), n: 2, color: "#8a6a40" },
    ],
    padOrder: [1, 2, 4, 8],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#8a6a40", "#8a6a40", "#c4a060", "#c9a227"],
        caption: "Start at one. Keep doubling.",
        dots: [1, 2, 4, 8],
      },
    ],
  },
  echo: {
    hint: "Two plates. Eye. Key. Then four lights. Watch, then copy.",
    ...blockSet("e", ["#6a5a88", "#a070d0"], false),
    switches: [{ id: "es", x: -22.4, z: roomZ(1) }],
    doors: doorsFor("e", "plates"),
    keys: [{ id: "ek", x: 22.4, z: roomZ(2), need: "switch" }],
    chests: prizeChests("e", 80),
    eyes: [
      { id: "ee0", x: -12.2, z: roomZ(3), color: "#c8b0e8", size: 0.95 },
      { id: "ee1", x: -4.2, z: roomZ(3), color: "#8878c0", size: 0.95 },
      { id: "ee2", x: 4.2, z: roomZ(3), color: "#a070d0", size: 0.95 },
      { id: "ee3", x: 12.2, z: roomZ(3), color: "#e8c040", size: 0.95 },
    ],
    eyeOrder: [1, 3, 0, 2],
    memory: true,
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#c8b0e8", "#8878c0", "#a070d0", "#e8c040"],
        caption: "Four lights. Watch them sing. Hit that song back.",
      },
    ],
  },
  ridge: {
    hint: "Two stones. Eye. Key. Then three plus five — step the two parts, then the sum.",
    ...blockSet("rd", ["#50a048", "#c9a227"], false),
    switches: [{ id: "rds", x: -22.4, z: roomZ(1) }],
    doors: doorsFor("rd", "plates"),
    keys: [{ id: "rdk", x: 22.4, z: roomZ(2), need: "switch" }],
    chests: prizeChests("rd", 22),
    pads: [
      { id: "rdp0", x: -10.2, z: roomZ(3), n: 8, color: "#c9a227" },
      { id: "rdp1", x: 0, z: roomZ(3), n: 3, color: "#50a048" },
      { id: "rdp2", x: 10.2, z: roomZ(3), n: 5, color: "#50a048" },
    ],
    padOrder: [3, 5, 8],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#50a048", "#50a048", "#c9a227"],
        caption: "Three, then five, then what they make together.",
        dots: [3, 5, 8],
      },
    ],
  },
  spire: {
    hint: "Eye of hours first. Then stones. Then the key. Then walk the clock: 1 at the top, then 2, 3, 4 around.",
    ...blockSet("sp", null, true),
    switches: [{ id: "sps", x: 22.4, z: roomZ(0) + 2 }],
    doors: doorsFor("sp", "switch"),
    keys: [{ id: "spk", x: -22.4, z: roomZ(2), need: "plates" }],
    // Run 254: Payton's Clock Tower tool, the Time Freezer, in a big chest in room 2 (east).
    chests: [...prizeChests("sp", 24), { id: "spt", x: 18.2, z: roomZ(2) + 4, need: "none", coins: 0, item: "freeze" }],
    pads: clockPads("spp", roomZ(3)),
    padOrder: [1, 2, 3, 4],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#c9a227", "#8090a8", "#8090a8", "#8090a8"],
        caption: "Start at the top. Walk around like a clock. 1, then 2, then 3, then 4.",
        dots: [1, 2, 3, 4],
      },
    ],
  },
  fen: {
    hint: "Two stones on the glass. Eye. Key. Then four plus five, then the sum.",
    ...blockSet("fn", ["#40a090", "#6ec8e8"], false),
    switches: [{ id: "fns", x: -22.4, z: roomZ(1) }],
    doors: doorsFor("fn", "plates"),
    keys: [{ id: "fnk", x: 22.4, z: roomZ(2), need: "switch" }],
    chests: prizeChests("fn", 26),
    pads: [
      { id: "fnp0", x: -10.2, z: roomZ(3), n: 9, color: "#c9a227" },
      { id: "fnp1", x: 0, z: roomZ(3), n: 4, color: "#40a090" },
      { id: "fnp2", x: 10.2, z: roomZ(3), n: 5, color: "#40a090" },
    ],
    padOrder: [4, 5, 9],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#40a090", "#40a090", "#c9a227"],
        caption: "Four, then five, then what they make together.",
        dots: [4, 5, 9],
      },
    ],
  },
  hollow: {
    hint: "Fire eye first. Stones. Key. Then dimmest light to brightest.",
    ...blockSet("hl", ["#e07030", "#c42838"], true),
    switches: [{ id: "hls", x: 22.4, z: roomZ(0) + 2 }],
    doors: doorsFor("hl", "switch"),
    keys: [{ id: "hlk", x: -22.4, z: roomZ(2), need: "plates" }],
    chests: prizeChests("hl", 28),
    eyes: [
      { id: "hle0", x: -12.2, z: roomZ(3), color: "#e8c040", size: 1.2 },
      { id: "hle1", x: -4.2, z: roomZ(3), color: "#5a3a28", size: 0.7 },
      { id: "hle2", x: 4.2, z: roomZ(3), color: "#c07040", size: 0.95 },
      { id: "hle3", x: 12.2, z: roomZ(3), color: "#fff0c8", size: 1.4 },
    ],
    eyeOrder: [1, 2, 0, 3],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#5a3a28", "#c07040", "#e8c040", "#fff0c8"],
        caption: "Dimmest first, then brighter, then brighter, then the brightest.",
      },
    ],
  },
  vault: {
    hint: "Two plates. Eye. Key. Then the lonely numbers that nothing divides: 2, 3, 5, 7.",
    ...blockSet("vt", ["#6a5a88", "#c9a227"], false),
    switches: [{ id: "vts", x: -22.4, z: roomZ(1) }],
    doors: doorsFor("vt", "plates"),
    keys: [{ id: "vtk", x: 22.4, z: roomZ(2), need: "switch" }],
    chests: prizeChests("vt", 90),
    pads: [
      { id: "vtp0", x: -12.2, z: roomZ(3), n: 4, color: "#3a2848" },
      { id: "vtp1", x: -4.2, z: roomZ(3), n: 2, color: "#c9a227" },
      { id: "vtp2", x: 4.2, z: roomZ(3), n: 9, color: "#3a2848" },
      { id: "vtp3", x: 12.2, z: roomZ(3), n: 3, color: "#c9a227" },
      // Run 84: were at roomZ(3) - 10, past the closed south door (splitZ(3)) that the pads open: 5 and 7 could not be
      // stood on, so the vault could not be finished. Now in the room, in front of the door.
      { id: "vtp4", x: -8.2, z: roomZ(3) - 5, n: 5, color: "#c9a227" },
      { id: "vtp5", x: 8.2, z: roomZ(3) - 5, n: 7, color: "#c9a227" },
    ],
    padOrder: [2, 3, 5, 7],
    murals: [
      {
        x: 0,
        z: roomZ(3) + 12.4,
        yaw: 0,
        colors: ["#c9a227", "#c9a227", "#c9a227", "#c9a227"],
        caption: "Only the lonely numbers. Nothing else can cut them. Match the wall. Skip the rest.",
        dots: [2, 3, 5, 7],
      },
    ],
  },
  // Run 252: the Far Tower inside (Payton's plan): push-block floor, light-mirror floor, math-lock floor,
  // timed-switch floor, then two shadow-monster floors. The big door to the top stays shut until Onyx's pass.
  tower: TOWER_PUZZLES,
  arena: {
    hint: "The hour turns. Cut the ring. Waves do not wait.",
    blocks: [],
    plates: [],
    switches: [],
    doors: [],
    keys: [],
    chests: [],
  },
};

// Run 176 CLIMB_BLOCKS: every temple with a climb room gets its room-2 stone + plate + chest.
for (const w of Object.keys(PUZZLES) as WorldId[]) {
  PUZZLES[w] = withClimbBlocks(w, PUZZLES[w]);
}

function clockPads(p: string, z: number): PadSpot[] {
  const spots: { n: number; x: number; z: number }[] = [
    { n: 1, x: 0, z: z + 8 },
    { n: 2, x: 8, z },
    // Run 86: was z - 8, inside the closed south door (splitZ(3)) that the clock opens, so 3 could never be stepped.
    { n: 3, x: 0, z: z - 5 },
    { n: 4, x: -8, z },
  ];
  return spots.map((s) => ({ id: `${p}${s.n}`, x: s.x, z: s.z, n: s.n, color: s.n === 1 ? "#c9a227" : "#8090a8" }));
}

export type PuzzleRuntime = {
  blocks: Block[];
  platesOn: boolean;
  switchOn: boolean;
  switch2On: boolean;
  hasKey: boolean;
  hasKey2: boolean;
  hasBoss: boolean;
  shortcut: boolean;
  padOn: boolean;
  eyeOn: boolean;
  farOn: boolean;
  unlocked: boolean;
  /** Run 175 SLAM_DOORS: the door behind the hero that slammed shut while the room ahead still has foes. */
  trapDoor: string | null;
  opened: Set<string>;
  hint: string;
  eyeSeq: number[];
  padSeq: number[];
  torchSeq: number[];
  memoryT: number;
  memoryI: number;
  memoryReady: boolean;
  lastPadId: string | null;
  lastPadT: number;
  told: Set<string>;
  hitLatch: Set<string>;
  /** Run 252: seconds left on a timed lever (0 = not running). */
  timedT: number;
  /** Run 254: time is stopped (Time Freezer): a running timed lever does not count down. Set by the caller. */
  holdTime?: boolean;
};

export function chestSaveId(world: WorldId, id: string) {
  return `${world}:${id}`;
}

const OPENED = new Set<string>();

export function isChestOpen(saveId: string) {
  if (OPENED.has(saveId)) return true;
  if ((useGame.getState().openedChests ?? []).includes(saveId)) {
    OPENED.add(saveId);
    return true;
  }
  return false;
}

export function markChestOpen(saveId: string) {
  OPENED.add(saveId);
  useGame.getState().openChest(saveId);
}

/** QA fixture only: forget that a chest was opened (probe resets a real chest to test Open + one-time reward). */
export function qaForgetChest(saveId: string) {
  OPENED.delete(saveId);
  const g = useGame.getState();
  useGame.setState({ openedChests: (g.openedChests ?? []).filter((x) => x !== saveId) });
}

/** A key chest opens only with the temple's small key (or once the temple is unlocked). */
export function chestKeyOk(rt: PuzzleRuntime, ch: ChestSpot) {
  // Brief 20 phase 6: the Cinder Pit's number-lock chest opens once its cracked walls were bombed in order (saved).
  if (ch.need === "lock") return (useGame.getState().quests?.fireLock ?? 0) >= 1;
  // Run 176 CLIMB_BLOCKS: climb-room chest stays shut until the climb plate is pressed.
  if (ch.need === "climb") return rt.opened.has("climb") || rt.unlocked;
  return ch.need !== "key" || rt.hasKey || rt.unlocked;
}

/** The Sun Shrine stays open once its plates were pressed or the oak song was played there (saved). */
export const SHRINE_FLAG = "meadow:shrine-open";
export function shrineOpened() {
  return isChestOpen(SHRINE_FLAG);
}
export function openShrine() {
  if (!isChestOpen(SHRINE_FLAG)) markChestOpen(SHRINE_FLAG);
}

export function chestAlreadyLooted(world: WorldId, ch: ChestSpot) {
  const saveId = chestSaveId(world, ch.id);
  if (isChestOpen(saveId)) return true;
  const g = useGame.getState();
  if (ch.item === "sword" && g.hasSword) return true;
  if (ch.item === "axe" && g.hasAxe) return true;
  if (ch.item === "ocarina" && g.hasOcarina) return true;
  // Brief 20 phase 13: bow / boom / bombs / hook chests stay openable when already owned so they pay
  // rupees instead of granting again (see grantChestItem + chestItemAlreadyOwned). Do not mark them looted here.
  if (ch.item === "compass" && g.hasCompass) return true;
  return false;
}

export function makeRuntime(world: WorldId): PuzzleRuntime {
  const spec = PUZZLES[world];
  return {
    blocks: spec.blocks.map((b) => ({ ...b })),
    trapDoor: null,
    platesOn: false,
    switchOn: false,
    switch2On: false,
    hasKey: false,
    hasKey2: false,
    hasBoss: false,
    shortcut: false,
    padOn: false,
    eyeOn: false,
    farOn: false,
    unlocked: false,
    opened: new Set(spec.chests.filter((c) => chestAlreadyLooted(world, c)).map((c) => c.id)),
    hint: spec.hint,
    eyeSeq: [],
    padSeq: [],
    torchSeq: [],
    memoryT: 0,
    memoryI: -1,
    memoryReady: !spec.memory,
    lastPadId: null,
    lastPadT: 0,
    told: new Set(),
    hitLatch: new Set(),
    timedT: 0,
  };
}

/**
 * Puzzle progress kept for this play session, per world, so leaving a dungeon (or warping out) and
 * coming back finds blocks, switches, keys and opened doors where you left them. Cleared on file load.
 */
const kept = new Map<WorldId, PuzzleRuntime>();

export function resumeRuntime(world: WorldId): PuzzleRuntime {
  const old = kept.get(world);
  if (old) {
    // Drop only the in-flight bits (memory playback, debounce latches); keep every solved state.
    old.memoryT = 0;
    old.memoryI = -1;
    // Run 80: a memory room not yet solved plays its song again when you come back (it used to play once, ever).
    old.memoryReady = old.eyeOn || !PUZZLES[world].memory;
    if (!old.memoryReady) {
      old.told.delete("watch");
      old.told.delete("copy");
    }
    old.lastPadId = null;
    old.trapDoor = null; // Run 175 SLAM_DOORS: leaving lets go of a slammed door
    old.lastPadT = 0;
    old.hitLatch = new Set();
    // Run 49 (no softlocks): coming back to a temple whose plate row isn't finished puts the stones back where they
    // started (classic "leave the room to reset"), so a stone shoved into a corner can never lock the run.
    // Solved plate rows keep their stones.
    const spec = PUZZLES[world];
    if (spec.plates.length && ((!old.platesOn && !platesSatisfied(old, spec)) || (spec.plates.some((q) => q.climb) && !old.opened.has("climb") && !climbPlatesSatisfied(old, spec))))
      old.blocks = makeRuntime(world).blocks;
    return old;
  }
  const rt = makeRuntime(world);
  kept.set(world, rt);
  return rt;
}

/**
 * Run 408 CROSSING_PEEK: read this session's puzzle state WITHOUT the "come back resets unsolved stones" side effect
 * of resumeRuntime. Per-frame readers (the Cinder Pit lava check) must use this: calling resumeRuntime every frame put
 * the Stone Crossing stones back to their start each frame, so a push moved a stone 0.5 m and it snapped back.
 */
export function peekRuntime(world: WorldId): PuzzleRuntime | null {
  return kept.get(world) ?? null;
}

export function forgetRuntimes() {
  kept.clear();
}

export function platesSatisfied(rt: PuzzleRuntime, spec: PuzzleSpec): boolean {
  const doorPlates = spec.plates.filter((p) => !p.climb);
  if (!doorPlates.length) return false;
  const used = new Set<string>();
  return doorPlates.every((p) =>
    rt.blocks.some((b) => {
      if (used.has(b.id)) return false;
      // Run 175 BIG_BLOCKS: plate ring is wider for 1.7 m stones (was 0.95).
      if (Math.hypot(b.x - p.x, b.z - p.z) >= 1.15) return false;
      if (p.color && b.color && p.color !== b.color) return false;
      used.add(b.id);
      return true;
    }),
  );
}

/** Run 176 CLIMB_BLOCKS: climb-room plate(s) only. */
export function climbPlatesSatisfied(rt: PuzzleRuntime, spec: PuzzleSpec): boolean {
  const plates = spec.plates.filter((p) => p.climb);
  if (!plates.length) return false;
  const used = new Set<string>();
  return plates.every((p) =>
    rt.blocks.some((b) => {
      if (used.has(b.id)) return false;
      if (Math.hypot(b.x - p.x, b.z - p.z) >= 1.15) return false;
      if (p.color && b.color && p.color !== b.color) return false;
      used.add(b.id);
      return true;
    }),
  );
}

export function doorOpen(rt: PuzzleRuntime, door: Door): boolean {
  if (rt.trapDoor === door.id) return false; // Run 175 SLAM_DOORS: shut behind him until the room is cleared
  if (rt.unlocked) return true;
  if (door.need === "trap") return true;
  if (door.need === "plates") return rt.platesOn;
  if (door.need === "switch") return rt.switchOn;
  if (door.need === "switch2") return rt.switch2On;
  if (door.need === "key") return rt.hasKey || rt.unlocked;
  if (door.need === "key2") return rt.hasKey2 || rt.unlocked;
  if (door.need === "boss") return rt.hasBoss || rt.unlocked;
  if (door.need === "shortcut") return rt.shortcut || rt.farOn;
  if (door.need === "pads") return rt.padOn;
  if (door.need === "eyes") return rt.eyeOn;
  if (door.need === "far") return rt.farOn;
  // Brief 20 phase 9c: a fight room's door (the Current Room's Snapjaws); kept in the runtime's opened set.
  if (door.need === "foes") return rt.opened.has("foes");
  if (door.need === "wing") return wingOpen(rt.opened, door.id);
  if (door.need === "trial") {
    const t = trialById(door.id);
    return !t || trialDone(rt.opened, t);
  }
  return false;
}

export function keyVisible(rt: PuzzleRuntime, key: KeySpot): boolean {
  if (rt.opened.has(key.id)) return false;
  if (key.kind === "boss" && rt.hasBoss) return false;
  if (key.kind === "key2" && rt.hasKey2) return false;
  if ((!key.kind || key.kind === "small") && rt.hasKey && key.id === "ck") return false;
  if (key.need === "none") return true;
  if (key.need === "plates") return rt.platesOn;
  if (key.need === "pads") return rt.padOn;
  if (key.need === "eyes") return rt.eyeOn;
  if (key.need === "far") return rt.farOn;
  return rt.switchOn;
}

export function collideDoors(rt: PuzzleRuntime, spec: PuzzleSpec, nx: number, nz: number): boolean {
  for (const d of spec.doors) {
    if (doorOpen(rt, d)) continue;
    if (d.axis === "x") {
      if (Math.abs(nx - d.x) < 0.95 && Math.abs(nz - d.z) < d.w * 0.56) return true;
    } else if (Math.abs(nx - d.x) < d.w * 0.56 && Math.abs(nz - d.z) < 0.95) return true;
  }
  return false;
}

export function nearestBlock(rt: PuzzleRuntime, px: number, pz: number, max = 1.75) {
  let best: Block | null = null;
  let bestD = max;
  for (const b of rt.blocks) {
    const d = Math.hypot(px - b.x, pz - b.z);
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

export function collideBlocks(rt: PuzzleRuntime, nx: number, nz: number, skipId?: string | null): { x: number; z: number } | null {
  for (const b of rt.blocks) {
    if (skipId && b.id === skipId) continue;
    const dx = nx - b.x;
    const dz = nz - b.z;
    const rad = 1.35; // Run 175 BIG_BLOCKS: 1.7 m stones (was 0.95 for 0.9 m)
    const d2 = dx * dx + dz * dz;
    if (d2 < rad * rad && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      return { x: b.x + (dx / d) * rad, z: b.z + (dz / d) * rad };
    }
  }
  return null;
}

/** Temple stones stay inside the temple box; the meadow's forecourt stones (x ~ -87) were clamped to x=-66 on
 * the first shove (Run 30), so pass bounded=false outdoors, where walls and the shrine already stop them. */
export function shoveBlock(b: Block, ux: number, uz: number, dist: number, bounded = true) {
  b.x += ux * dist;
  b.z += uz * dist;
  if (!bounded) return;
  b.x = Math.max(-66, Math.min(66, b.x));
  b.z = Math.max(-720, Math.min(36, b.z));
}

export function pushSeq(seq: number[], next: number, order: number[]): { seq: number[]; ok: boolean; done: boolean } {
  const i = seq.length;
  if (i < order.length && order[i] === next) {
    const ns = [...seq, next];
    return { seq: ns, ok: true, done: ns.length >= order.length };
  }
  if (order[0] === next) {
    return { seq: [next], ok: true, done: order.length === 1 };
  }
  return { seq: [], ok: false, done: false };
}

export function seqComplete(rt: PuzzleRuntime, spec: PuzzleSpec): boolean {
  if (spec.eyeOrder?.length) return rt.eyeSeq.length >= spec.eyeOrder.length;
  if (spec.padOrder?.length) return rt.padSeq.length >= spec.padOrder.length;
  if (spec.torchOrder?.length) return rt.torchSeq.length >= spec.torchOrder.length;
  return false;
}

export type PuzzleHit = { x: number; z: number; r: number };

/** Room index along the temple (room i runs from splitZ(i - 1) down to splitZ(i)). */
function roomOf(z: number) {
  return Math.ceil((splitZ(0) - z) / (splitZ(0) - splitZ(1)));
}

/**
 * Run 81: when the memory song may start. It used to start at 16 m from any eye, which reached through the room's
 * south wall from the next room. Now you must be in the eyes' own room, within 16 m, and either see every eye past the
 * mural plaque (4.6 m wide, plus a little), or stand at the plaque's face, which lights its circles along with the eyes
 * (puzzleLayer), since from the middle of the room the follow camera can never frame all the eyes at once.
 */
export function memoryInView(spec: PuzzleSpec, px: number, pz: number): boolean {
  const eyes = spec.eyes ?? [];
  if (!eyes.length) return false;
  if (!eyes.some((e) => Math.hypot(px - e.x, pz - e.z) < 16)) return false;
  if (eyes.some((e) => roomOf(e.z) !== roomOf(pz))) return false;
  const room = roomOf(eyes[0]!.z);
  let blocked = false;
  for (const m of spec.murals ?? []) {
    if (roomOf(m.z) !== room) continue;
    const ez = eyes[0]!.z;
    if ((pz - m.z) * (ez - m.z) < 0 && Math.abs(pz - m.z) < 9 && Math.abs(px - m.x) < 6) return true;
    for (const e of eyes) {
      if ((pz - m.z) * (e.z - m.z) >= 0) continue;
      const t = (m.z - pz) / (e.z - pz);
      if (Math.abs(px + (e.x - px) * t - m.x) < 2.6) blocked = true;
    }
  }
  return !blocked;
}

const trialLast = new WeakMap<PuzzleRuntime, string>();

export function stepPuzzle(
  world: WorldId,
  rt: PuzzleRuntime,
  spec: PuzzleSpec,
  px: number,
  pz: number,
  dt: number,
  hits: PuzzleHit[],
  now: number,
  blade = false,
): { hint: string | null; sfx: "ok" | "miss" | "chime" | "key" | "pick" | null } {
  let cue: { hint: string | null; sfx: "ok" | "miss" | "chime" | "key" | "pick" | null } = { hint: null, sfx: null };
  const say = (id: string, msg: string, sound: typeof cue.sfx = "ok") => {
    if (rt.told.has(id)) return;
    rt.told.add(id);
    cue = { hint: msg, sfx: sound };
  };
  const blurt = (msg: string, sound: typeof cue.sfx) => {
    cue = { hint: msg, sfx: sound };
  };

  if (platesSatisfied(rt, spec)) {
    if (!rt.platesOn) say("plates", "Both stones are on the plates. A door opened.", "chime");
    rt.platesOn = true;
  }

  const struck = (x: number, z: number, r: number) => hits.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r) || Math.hypot(px - x, pz - z) < r;
  const projectile = (x: number, z: number, r: number) => hits.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r);

  for (const s of spec.switches) {
    if (s.ranged) {
      if (!rt.farOn && projectile(s.x, s.z, 0.9)) {
        rt.farOn = true;
        rt.shortcut = true;
        say("far", "You hit the far eye! A door opened back in the big hall.", "chime");
      }
      continue;
    }
    const second = spec.switches.indexOf(s) > 0;
    if (second) continue;
    // Run 175 LEVERS: the switch is a lever; with a sword it must be struck (sword, arrow, boomerang), not walked
    // into. Without a sword (blade false) walking into it still pulls it, so no dungeon can lock.
    const leverHit = blade ? projectile(s.x, s.z, 0.85) : struck(s.x, s.z, 0.85);
    if (s.timed) {
      // Run 252: timed switch. The door opens for s.timed seconds; get through it and it stays open for good.
      const door = spec.doors.find((d) => d.need === "switch");
      if (rt.switchOn && !rt.opened.has("timed") && door && pz < door.z - 1.5) {
        rt.opened.add("timed");
        rt.timedT = 0;
        say("timedOk", "You made it through! The door stays open now.", "chime");
      } else if (rt.switchOn && !rt.opened.has("timed")) {
        const before = Math.ceil(rt.timedT);
        if (!rt.holdTime) rt.timedT -= dt; // Run 254: the Time Freezer stops the countdown
        const after = Math.ceil(rt.timedT);
        if (rt.timedT <= 0) {
          rt.switchOn = false;
          rt.timedT = 0;
          rt.told.delete("timed");
          blurt("Too slow! The door shut. Hit the lever and try again.", "miss");
        } else if (after !== before && after <= 5) blurt(`${after}...`, null);
      } else if (!rt.switchOn && leverHit) {
        rt.switchOn = true;
        rt.timedT = s.timed;
        rt.told.delete("timedRun");
        blurt(`Tick-tock! The door is open. Run! ${s.timed} seconds!`, "ok");
      } else if (!rt.switchOn && blade && Math.hypot(px - s.x, pz - s.z) < 1.3) {
        say("leverTip", "A lever. Hit it with your sword!", null);
      }
      continue;
    }
    if (!rt.switchOn && leverHit) {
      rt.switchOn = true;
      say("switch", "Clank! You hit the lever. A key came out.", "ok");
    } else if (!rt.switchOn && blade && Math.hypot(px - s.x, pz - s.z) < 1.3) {
      say("leverTip", "A lever. Hit it with your sword!", null);
    }
  }

  for (const k of spec.keys) {
    if (!keyVisible(rt, k)) continue;
    if (Math.hypot(px - k.x, pz - k.z) < 1.2) {
      rt.opened.add(k.id);
      if (k.kind === "boss") {
        rt.hasBoss = true;
        say("bosskey", "A big key. Heavy gold.", "key");
      } else if (k.kind === "key2") {
        rt.hasKey2 = true;
        say("key2", "Another small key.", "key");
      } else {
        rt.hasKey = true;
        say("key", "A small gold key.", "key");
      }
    }
  }

  if (spec.memory && spec.eyes?.length && spec.eyeOrder?.length) {
    const nearRoom = memoryInView(spec, px, pz);
    if (nearRoom && !rt.memoryReady && rt.memoryI < 0) {
      // memoryT < 0 is a short dark pause before a replay (Run 80); the first showing starts at once.
      rt.memoryT = Math.min(0, rt.memoryT + dt);
      if (rt.memoryT >= 0) {
        rt.memoryI = 0;
        say("watch", "Watch the lights. Then copy them.", "ok");
      }
    }
    if (!rt.memoryReady && rt.memoryI >= 0) {
      rt.memoryT += dt;
      if (rt.memoryT > 0.62) {
        rt.memoryT = 0;
        rt.memoryI += 1;
        if (rt.memoryI >= spec.eyeOrder.length) {
          rt.memoryReady = true;
          rt.memoryI = -1;
          say("copy", "Now you. Same order.", "ok");
        }
      }
    }
  }

  const canHitEyes = !spec.memory || rt.memoryReady;
  if (!canHitEyes && spec.eyes) {
    // Run 83: while the song plays, a swing that touches an eye is held in the latch, so it can't count as a fresh
    // (wrong) hit the frame the song ends and start the song over again; swing again once it has finished.
    for (const e of spec.eyes) {
      const latch = `e:${e.id}`;
      if (hits.some((h) => Math.hypot(h.x - e.x, h.z - e.z) < h.r + 0.7)) rt.hitLatch.add(latch);
      else rt.hitLatch.delete(latch);
    }
  }
  if (canHitEyes && spec.eyes && spec.eyeOrder && !rt.eyeOn) {
    for (let i = 0; i < spec.eyes.length; i++) {
      const e = spec.eyes[i]!;
      const latch = `e:${e.id}`;
      const hitNow = hits.some((h) => Math.hypot(h.x - e.x, h.z - e.z) < h.r + 0.7);
      if (!hitNow) {
        rt.hitLatch.delete(latch);
        continue;
      }
      if (rt.hitLatch.has(latch)) continue;
      rt.hitLatch.add(latch);
      if (rt.eyeSeq.includes(i)) continue;
      const res = pushSeq(rt.eyeSeq, i, spec.eyeOrder);
      rt.eyeSeq = res.seq;
      if (res.done) {
        rt.eyeOn = true;
        if (world !== "cavern") rt.switch2On = true;
        say("seq", "Done! The door is open.", "chime");
      } else if (res.ok) {
        blurt("That one was right. Keep going.", "ok");
      } else if (spec.memory) {
        // Run 80: the song played only once and the miss line sent you to a wall that shows the colours, not the
        // order, so a forgotten song was a dead end. A miss now plays the same song again after a short pause.
        rt.eyeSeq = [];
        rt.memoryReady = false;
        rt.memoryI = -1;
        rt.memoryT = -0.9;
        rt.told.delete("copy");
        blurt("Not that one. Watch the song again.", "miss");
        break;
      } else {
        blurt("Not that one. Look at the pictures on the wall.", "miss");
      }
    }
  }

  if (spec.pads && spec.padOrder && !rt.padOn) {
    let stepped: PadSpot | null = null;
    for (const p of spec.pads) {
      if (Math.hypot(px - p.x, pz - p.z) < 1.15) { // Run 176: match 1.7 m plate ring
        stepped = p;
        break;
      }
    }
    if (!stepped) {
      rt.lastPadId = null;
    } else if (stepped.id !== rt.lastPadId && now - rt.lastPadT > 280) {
      rt.lastPadId = stepped.id;
      rt.lastPadT = now;
      // Run 409 PAD_RESTEP: stepping off and back onto the pad you just got right (the clock's 3 sits against the
      // door wall, so it is easy to wobble off it) used to wipe the whole walk. Re-touching the last pad is ignored.
      const again = rt.padSeq.length > 0 && rt.padSeq[rt.padSeq.length - 1] === stepped.n;
      const res = again ? { seq: rt.padSeq, ok: true, done: false } : pushSeq(rt.padSeq, stepped.n, spec.padOrder);
      rt.padSeq = res.seq;
      if (again) {
        // same pad again: nothing changes
      } else if (res.done) {
        rt.padOn = true;
        if (world !== "cavern") rt.switch2On = true;
        say("seq", "Done! The door is open.", "chime");
      } else if (res.ok) {
        blurt(rt.padSeq.length === 1 ? "A start. Next number." : "Good. Next.", "ok");
      } else {
        blurt("Wrong stone. The wall still knows the order.", "miss");
      }
    }
  }

  if (spec.torches && spec.torchOrder && !rt.switch2On) {
    for (let i = 0; i < spec.torches.length; i++) {
      const t = spec.torches[i]!;
      const latch = `t:${t.id}`;
      const hitNow = hits.some((h) => Math.hypot(h.x - t.x, h.z - t.z) < h.r + 0.65) || Math.hypot(px - t.x, pz - t.z) < 0.8;
      if (!hitNow) {
        rt.hitLatch.delete(latch);
        continue;
      }
      if (rt.hitLatch.has(latch)) continue;
      rt.hitLatch.add(latch);
      if (rt.torchSeq.includes(i)) continue;
      const res = pushSeq(rt.torchSeq, i, spec.torchOrder);
      rt.torchSeq = res.seq;
      if (res.done) {
        rt.switch2On = true;
        say("seq", "Done! The door is open.", "chime");
      } else if (res.ok) {
        blurt("A fire caught. Next bowl.", "ok");
      } else {
        rt.torchSeq = [];
        blurt("The fires went out. The wall counts them.", "miss");
      }
    }
  }

  if (world !== "cavern" && !rt.switch2On && seqComplete(rt, spec)) rt.switch2On = true;

  if (spec.murals) {
    for (const m of spec.murals) {
      if (Math.hypot(px - m.x, pz - m.z) < 4.8) {
        const id = `mural:${m.caption.slice(0, 18)}`;
        if (!rt.told.has(id)) {
          rt.told.add(id);
          if (!cue.hint) cue = { hint: m.caption, sfx: cue.sfx };
        }
      }
    }
  }

  if (world === "cavern" && pz > 8) {
    say("enter", "Sun Hollow. Gold stone on gold. Fire stone on fire.", null);
  }
  // NUM-146: Seal Trials. Step the rune stones in the tablet's order to lift that trial's gate.
  if (spec.trials) {
    let on: { t: SealTrial; id: string; n: number } | null = null;
    for (const t of spec.trials) {
      if (trialDone(rt.opened, t)) continue;
      // Only the trial whose gate is still ahead and whose stones are in this room band.
      for (const r of t.runes) {
        if (Math.hypot(px - r.x, pz - r.z) < 1.2) {
          on = { t, id: r.id, n: r.n };
          break;
        }
      }
      if (on) break;
    }
    if (!on) trialLast.delete(rt);
    else if (trialLast.get(rt) !== on.id) {
      trialLast.set(rt, on.id);
      const res = stepTrial(rt.opened, on.t, on.n);
      if (res === "done") blurt("The rune gate opens!", "chime");
      else if (res === "good") blurt("Good. Next stone.", "ok");
      else if (res === "reset") blurt("Not that stone. Start again from the tablet's first.", "miss");
    }
  }

  const prizeZ = lastRoomZ(world);
  if (prizeZ && pz < prizeZ + 16) {
    say(
      "prize",
      world === "cavern" || world === "marsh" || world === "crater" ? "The jewel is close." : "The last hall. Walk to the light.",
      null,
    );
  }

  return cue;
}

export function dungeonPrizeWorld(world: WorldId) {
  return world === "cavern" || world === "marsh" || world === "crater";
}

// NUM-146 (Kal): Seal Trials in the three jewel temples. Each trial adds a full-width rune gate.
for (const w of ["cavern", "marsh", "crater"] as WorldId[]) {
  const spec = PUZZLES[w];
  const trials = trialsFor(w);
  if (!spec || !trials.length) continue;
  spec.trials = trials;
  for (const t of trials) spec.doors.push({ id: t.id, x: 0, z: t.z, w: 240, need: "trial" });
}
// NUM-146 (Kal): Seal Wings. Lane gates across each lane, and a sealed gate on the main path per wing.
for (const w of ["cavern", "marsh", "crater"] as WorldId[]) {
  const spec = PUZZLES[w];
  if (!spec) continue;
  const wt = wingTrialsFor(w);
  if (!wt.length) continue;
  spec.trials = [...(spec.trials ?? []), ...wt];
  for (const t of wt) spec.doors.push({ id: t.id, x: t.gx ?? 0, z: t.z, w: t.gw ?? 19, need: "trial", axis: "x" });
  for (const wing of wingsFor(w)) spec.doors.push({ id: wing.id, x: 0, z: wing.lockZ, w: 240, need: "wing" });
}
