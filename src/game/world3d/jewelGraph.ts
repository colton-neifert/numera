import type { WorldId } from "../types";
import { WALL_T, roomZ, type Wall } from "./dungeonLayout";

/**
 * Run 177 DUNGEON_GRAPH: playable interior partitions that make the three jewel temples feel different to WALK
 * through (not just recolored). Cinder Pit forces Stone Crossing (push-block lava gaps), an S-chicane over a lava trench, and a Fire Bridge over a lava
 * lake; Reed Crypt splits a mid hall into twin wet lanes with a climb-out deck; Sun Hollow weaves mid-path roots past the hub, climbs vine walls to a heart ledge, and spans a canopy rope-bridge hall.
 */

export type JewelHole = { x: number; z: number; hx: number; hz: number };

function wall(x: number, z: number, w: number, d: number): Wall {
  return { x, z, w, d };
}

/** Stone Crossing -- Cinder Pit room 1. Two lava gaps; coloured stones on matching plates fill them and open the path. */
export const CROSS_ROOM = 1;
export const CROSS_Z = roomZ(CROSS_ROOM);
export const CROSS_GAPS: { x: number; z: number; r: number; hx: number; hz: number; color: string }[] = [
  { x: -5.2, z: CROSS_Z + 6, r: 2.15, hx: 2.4, hz: 2.4, color: "#e07030" }, // south gap (orange)
  { x: 5.2, z: CROSS_Z - 4, r: 2.15, hx: 2.4, hz: 2.4, color: "#c42838" }, // north gap (red), still inside room 1
];
/** Coloured floor chevrons from the push-stone starts toward each matching plate (readability). */
export const CROSS_MARKS: { x: number; z: number; r: number; color: string }[] = [
  { x: -5.2, z: CROSS_Z + 14.5, r: 0.95, color: "#e07030" },
  { x: -5.2, z: CROSS_Z + 10.5, r: 0.95, color: "#e07030" },
  { x: 5.2, z: CROSS_Z + 14.5, r: 0.95, color: "#c42838" },
  { x: 5.2, z: CROSS_Z + 1.5, r: 0.95, color: "#c42838" },
  { x: 5.2, z: CROSS_Z - 1.5, r: 0.95, color: "#c42838" },
];
/** Start pads under the coloured push stones (same coords as puzzles crater blocks). */
export const CROSS_STARTS: { x: number; z: number; color: string }[] = [
  { x: -5.2, z: CROSS_Z + 18, color: "#e07030" },
  { x: 5.2, z: CROSS_Z + 18, color: "#c42838" },
];

/** Magma Chicane — Cinder Pit room 4. Two offset stubs force an S-path; a lava trench sits in the blocked middle. */
export const MAGMA_ROOM = 4;
export const MAGMA_Z = roomZ(MAGMA_ROOM);
/** Lava trench cut in the floor (hole) — stepping in is handled by RelicHazards via jewelLavaPools. */
export const MAGMA_TRENCH: JewelHole = { x: 0, z: MAGMA_Z, hx: 6.4, hz: 4.2 };
/** Safe stepping pads across the trench (stand spots). */
export const MAGMA_PADS: { x: number; z: number; r: number }[] = [
  { x: -4.2, z: MAGMA_Z + 5.5, r: 1.35 },
  { x: 4.2, z: MAGMA_Z - 5.5, r: 1.35 },
  { x: 0, z: MAGMA_Z, r: 1.15 },
];

/** Fire Bridge — Cinder Pit room 7. Narrow hall over a lava lake; a stone strip is the only safe path. */
export const BRIDGE_ROOM = 7;
export const BRIDGE_Z = roomZ(BRIDGE_ROOM);
export const BRIDGE_LAKE: JewelHole = { x: 0, z: BRIDGE_Z - 8, hx: 10.4, hz: 18 };
/** Safe bridge strip down the middle (spouts sit on this). */
export const BRIDGE_STRIP = { x: 0, z: BRIDGE_Z - 8, hx: 8.0, hz: 18, top: 0.06 }; // covers spout |x|<=7.5; gutters at edges

/** Reed Channel — Reed Crypt room 5. Twin wet lanes with a center deck you climb onto. */
export const REED_ROOM = 5;
export const REED_Z = roomZ(REED_ROOM);
export const REED_DECK = { x: 0, z: REED_Z, hx: 3.2, hz: 8.4, top: 0.02 }; // top-POOL_BED < 0.85 step limit
export const REED_LANES: JewelHole[] = [
  { x: -11.5, z: REED_Z, hx: 7.2, hz: 10.5 },
  { x: 11.5, z: REED_Z, hx: 7.2, hz: 10.5 },
];

/** Root Weave -- Sun Hollow room 3 (after the four-mouth hub). Offset root walls force an S-path; heart nook stays east. */
export const WEAVE_ROOM = 3;
export const WEAVE_Z = roomZ(WEAVE_ROOM);
/** Moss stepping markers along the readable weave (visual + hint path; floor is solid). */
export const WEAVE_MARKS: { x: number; z: number; r: number }[] = [
  { x: 5.2, z: WEAVE_Z + 10.5, r: 1.15 },
  { x: -5.2, z: WEAVE_Z, r: 1.15 },
  // Run 409: was x 5.2, which sits inside the east root wall at z-10.2 (x 0..18.4); the way past that wall is west.
  { x: -5.2, z: WEAVE_Z - 10.5, r: 1.15 },
];

/**
 * Vine Climb -- Sun Hollow room 3 east fork (brief §7.3 item 4). Climbable vine wall up to a heart ledge (`cheart`).
 * Uses the same climb-rect + ladder path as ClimbRoom (cavern skipped that stone balcony on purpose).
 */
export const VINE_HI = { x0: 11.0, x1: 17.4, z0: 5.2, z1: 10.8, rise: 3.25 }; // relative z → WEAVE_Z
export const VINE_MID = { x0: 8.5, x1: 11.15, z0: 6.4, z1: 9.6, rise: 1.35 };
export const VINE_LAD = { x: 10.85, zOff: 8.0 }; // west face of the high ledge
export const VINE_CHEST = { x: 14.2, zOff: 8.0, y: 3.25 };

/** Canopy Walk -- Sun Hollow room 8 (brief §7.3 item 9). Twin rope bridges between trunks; Thorn Pods flank the span. */
export const CANOPY_ROOM = 8;
export const CANOPY_Z = roomZ(CANOPY_ROOM);
/** Elevated rope-bridge decks (mantle height) running N/S between trunk pairs. */
export const CANOPY_BRIDGES: { x: number; z: number; hx: number; hz: number; top: number }[] = [
  { x: -5.2, z: CANOPY_Z, hx: 1.35, hz: 13.5, top: 1.45 },
  { x: 5.2, z: CANOPY_Z, hx: 1.35, hz: 13.5, top: 1.45 },
];
/** Giant trunk posts at bridge ends (collision + look). */
export const CANOPY_TRUNKS: { x: number; z: number; r: number }[] = [
  { x: -5.2, z: CANOPY_Z + 14.2, r: 2.1 },
  { x: 5.2, z: CANOPY_Z + 14.2, r: 2.1 },
  { x: -5.2, z: CANOPY_Z - 14.2, r: 2.1 },
  { x: 5.2, z: CANOPY_Z - 14.2, r: 2.1 },
];

export function jewelPartWalls(world: WorldId): Wall[] {
  if (world === "crater") {
    const z = MAGMA_Z;
    // S-chicane: west stub blocks the south-west approach; east stub blocks the north-east.
    // Gaps on the opposite sides force the zigzag over the pads.
    return [
      wall(-9.5, z + 9.5, 19, 2.4),
      wall(9.5, z - 9.5, 19, 2.4),
      // short guide lips so you don't clip the trench corners from the sides
      wall(-12.5, z, 2.2, 8.4),
      wall(12.5, z, 2.2, 8.4),
    ];
  }
  if (world === "marsh") {
    const z = REED_Z;
    const deck = REED_DECK;
    // Solid face of the center deck (sides) so you bump into it then climb from a lane.
    return [
      wall(-(deck.hx + 0.55), z, WALL_T, deck.hz * 2),
      wall(deck.hx + 0.55, z, WALL_T, deck.hz * 2),
      // north/south lips with a walk gap on the midline so you can leave the deck north/south
      wall(-8.5, z + deck.hz + 0.7, 10, WALL_T),
      wall(8.5, z + deck.hz + 0.7, 10, WALL_T),
      wall(-8.5, z - deck.hz - 0.7, 10, WALL_T),
      wall(8.5, z - deck.hz - 0.7, 10, WALL_T),
    ];
  }
  if (world === "cavern") return [...weavePartWalls(), ...canopyPartWalls()];
  return [];
}

/** Root Weave + Vine Climb buttress (room 3). Drawn by RootWeave / VineClimb art. */
export function weavePartWalls(): Wall[] {
  const z = WEAVE_Z;
  return [
    wall(-9.2, z + 10.2, 18.4, 2.6),
    wall(9.2, z - 10.2, 18.4, 2.6),
    wall(-16.2, z + 1.5, 2.4, 10.5),
    wall(16.2, z - 1.5, 2.4, 10.5),
    wall(0, z, 5.2, 5.2),
    // Vine Climb east buttress behind the heart ledge (brief §7.3 item 4)
    wall(18.6, z + 8, 2.4, 7.2),
    wall(14.6, z + 11.6, 6.8, 2.0),
  ];
}

/** Canopy Walk trunks + center hedge (room 8). Collision only; CanopyWalk draws the look. */
export function canopyPartWalls(): Wall[] {
  const canopy = CANOPY_TRUNKS.map((t) => wall(t.x, t.z, t.r * 1.7, t.r * 1.7));
  canopy.push(wall(0, CANOPY_Z, 5.6, 18));
  return canopy;
}

export function jewelHoles(world: WorldId): JewelHole[] {
  if (world === "crater")
    return [
      ...CROSS_GAPS.map((g) => ({ x: g.x, z: g.z, hx: g.hx, hz: g.hz })),
      MAGMA_TRENCH,
      BRIDGE_LAKE,
    ];
  if (world === "marsh") return [...REED_LANES];
  return [];
}

/** Extra round lava pools for Cinder Pit layout hazards (merged into RelicHazards). */
export function jewelLavaPools(world: WorldId): { x: number; z: number; r: number }[] {
  if (world !== "crater") return [];
  const t = MAGMA_TRENCH;
  const b = BRIDGE_LAKE;
  // Stone Crossing gaps + magma chicane trench + fire-bridge lake (strip/pads/fills are safe).
  return [
    ...CROSS_GAPS.map((g) => ({ x: g.x, z: g.z, r: g.r })),
    { x: t.x - 3.2, z: t.z + 1.2, r: 3.4 },
    { x: t.x + 3.2, z: t.z - 1.2, r: 3.4 },
    { x: t.x, z: t.z, r: 2.6 },
    { x: b.x - 4, z: b.z + 6, r: 4.2 },
    { x: b.x + 4, z: b.z - 6, r: 4.2 },
    { x: b.x - 3, z: b.z - 2, r: 3.8 },
    { x: b.x + 3, z: b.z + 2, r: 3.8 },
    { x: b.x, z: b.z, r: 5.2 },
  ];
}


/** True when standing in a Stone Crossing gap that a push-block currently covers (fills the lava). */
export function onCrossingFill(x: number, z: number, blocks: { x: number; z: number }[]) {
  for (const g of CROSS_GAPS) {
    if (Math.hypot(x - g.x, z - g.z) >= g.r * 0.95) continue;
    return blocks.some((b) => Math.hypot(b.x - g.x, b.z - g.z) < 1.4);
  }
  return false;
}

export function inCrossingGap(x: number, z: number) {
  return CROSS_GAPS.some((g) => Math.hypot(x - g.x, z - g.z) < g.r * 0.95);
}

/** True when standing on a Magma Chicane pad (safe over the trench). */
export function onMagmaPad(x: number, z: number) {
  for (const p of MAGMA_PADS) if (Math.hypot(x - p.x, z - p.z) < p.r) return true;
  return false;
}

export function onBridgeStrip(x: number, z: number) {
  return Math.abs(x - BRIDGE_STRIP.x) < BRIDGE_STRIP.hx && Math.abs(z - BRIDGE_STRIP.z) < BRIDGE_STRIP.hz;
}

/** Gentle lane currents: west lane pulls north (−Z), east lane pulls south (+Z). Climb the deck to leave. */
export const REED_FLOW = 2.2;
export function reedFlow(x: number, z: number): { vx: number; vz: number } | null {
  for (const h of REED_LANES) {
    if (Math.abs(x - h.x) < h.hx - 0.4 && Math.abs(z - h.z) < h.hz - 0.4) {
      const along = h.x < 0 ? -1 : 1; // west → −Z, east → +Z
      return { vx: 0, vz: along * REED_FLOW };
    }
  }
  return null;
}
