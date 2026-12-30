import type { WorldId } from "../types";
import { withWingWalls, WING_OUTER } from "./sealWings";

export const DUNGEON_ROOM = 64;
export const HALL_HALF = 48;
export const DOOR_W = 8.4;
export const Z_MAX = 28.4;
export const DOOR_GAP = 4.4;
export const WALL_T = 1.42;

export function dungeonRoomCount(world: WorldId): number {
  if (world === "meadow" || world === "keep" || world === "arena") return 0;
  if (world === "cavern" || world === "marsh") return 12;
  // Brief 20 phase 6: the Fire Temple is the first dungeon, so it is shorter (was 14 rooms).
  if (world === "crater") return FIRE_ROOMS;
  // Run 252: the Far Tower inside is 8 floors (4 puzzle floors, 2 fight floors, Onyx's floor, the top).
  if (world === "tower") return TOWER_ROOMS;
  return 14;
}

export const FIRE_ROOMS = 10;
export const TOWER_ROOMS = 8;

/**
 * Brief 20 phase 6: an old save resuming inside a temple that got shorter lands in the nearest room that still
 * exists (the last one), on its middle line, instead of in solid rock past the new back wall.
 */
export function clampResumeToRooms(world: WorldId, x: number, z: number): { x: number; z: number } {
  const n = dungeonRoomCount(world);
  if (!n) return { x, z };
  const last = roomZ(n - 1);
  if (z >= last - 8) return { x, z };
  return { x: 0, z: last + 12 };
}

export function roomZ(i: number) {
  return 16 - i * DUNGEON_ROOM;
}

export function splitZ(i: number) {
  return 8.4 - i * DUNGEON_ROOM;
}

export function lastRoomZ(world: WorldId) {
  const n = dungeonRoomCount(world);
  return n > 0 ? roomZ(n - 1) : 0;
}

export function dungeonSpan(world: WorldId): { x: number; zMin: number; zMax: number } {
  const n = dungeonRoomCount(world);
  if (!n) return { x: 39.4, zMin: -43.2, zMax: 35.2 };
  if (world === "cavern") return { x: WING_OUTER + 1.2, zMin: Z_MAX - n * DUNGEON_ROOM + 1.35, zMax: 27.05 };
  // Run 177 DUNGEON_GRAPH: Cinder/Reed room graphs push past HALL_HALF via alcoves.
  if (world === "crater" || world === "marsh") {
    const shapes = world === "crater" ? CRATER_SHAPE : MARSH_SHAPE;
    let maxX = HALL_HALF;
    for (const s of shapes) maxX = Math.max(maxX, s.halfW + (s.east ?? 0), s.halfW + (s.west ?? 0));
    return { x: Math.max(maxX + 0.9, WING_OUTER + 1.2), zMin: Z_MAX - n * DUNGEON_ROOM + 1.35, zMax: 27.05 };
  }
  return { x: HALL_HALF - 0.55, zMin: Z_MAX - n * DUNGEON_ROOM + 1.35, zMax: 27.05 };
}

export function roomCenters(n: number) {
  return Array.from({ length: n }, (_, i) => roomZ(i));
}

export type RoomShape = {
  halfW: number;
  east?: number;
  west?: number;
  alcoveHalf?: number;
  westOpen?: "n" | "s";
  eastOpen?: "n" | "s";
};

/** Sun Hollow — 12 rooms with a hub, two wings, and a later shortcut. */
/** Run 177 DUNGEON_GRAPH g: mid-path rooms diverge — wide root-weave den, pad terrace, tight Three Suns, bow dais. */
export const CAVERN_SHAPE: RoomShape[] = [
  { halfW: 18 },
  { halfW: 47 },
  { halfW: 30, east: 38, west: 36, alcoveHalf: 14, westOpen: "n" },
  { halfW: 28 }, // 3 root weave + vine climb ledge
  { halfW: 24 }, // 4 number-pad terrace
  { halfW: 18 }, // 5 Three Suns (tight)
  { halfW: 26 }, // 6 bow dais
  { halfW: 24, west: 34, alcoveHalf: 12, westOpen: "s" },
  { halfW: 22 }, // 8 canopy walk rope bridges
  { halfW: 16 },
  { halfW: 18 },
  { halfW: 30 },
];

/**
 * Run 177 DUNGEON_GRAPH: Cinder Pit — fire layout. Wide lava halls, a west forge alcove at the bowl room,
 * then a NARROW fire-bridge choke (halfW 11) so the spout run feels like a real bridge corridor.
 * Room 2 stays >= 32 so the climb balcony (x -31..-25) still fits.
 */
export const CRATER_SHAPE: RoomShape[] = [
  { halfW: 28 }, // 0 ash landing
  { halfW: 38 }, // 1 eye + lava stream
  { halfW: 34 }, // 2 climb balcony
  { halfW: 34, west: 28, alcoveHalf: 12 }, // 3 bowl hall + forge wing
  { halfW: 32 }, // 4 magma chicane (interior partitions)
  { halfW: 30 }, // 5 bomb bag
  { halfW: 28 }, // 6 cracked walls
  { halfW: 11 }, // 7 fire bridge — narrow choke
  { halfW: 26 }, // 8 ante
  { halfW: 36 }, // 9 Ashmaw arena
];

/**
 * Run 177 DUNGEON_GRAPH: Reed Crypt — water layout. Round landing, east dock alcove by the floating path,
 * wide current/hook halls, a reed-channel mid room (interior lanes). Keeps halfW >= 26 so rafts/hook rings fit.
 */
export const MARSH_SHAPE: RoomShape[] = [
  { halfW: 30 }, // 0 swirl landing
  { halfW: 32, east: 26, alcoveHalf: 11 }, // 1 floating path + east dock
  { halfW: 34 }, // 2 climb
  { halfW: 30 }, // 3 three eyes
  { halfW: 36 }, // 4 current room (wide)
  { halfW: 32 }, // 5 reed channel (interior lanes)
  { halfW: 30 }, // 6 hookshot
  { halfW: 28 }, // 7
  { halfW: 34 }, // 8 hook crossing
  { halfW: 28 }, // 9
  { halfW: 32 }, // 10 water gates
  { halfW: 36 }, // 11 boss
];

export type Wall = { x: number; z: number; w: number; d: number };

function wall(x: number, z: number, w: number, d: number): Wall {
  return { x, z, w, d };
}

function roomBand(i: number) {
  const z0 = i === 0 ? Z_MAX : splitZ(i - 1);
  const z1 = splitZ(i);
  return { z0, z1, zC: roomZ(i), zMid: (z0 + z1) * 0.5, depth: Math.abs(z0 - z1) };
}

function splitPair(z: number, half: number, gap = DOOR_GAP): Wall[] {
  const w = half - gap;
  if (w < 1.2) return [];
  const cx = (half + gap) * 0.5;
  return [wall(-cx, z, w, WALL_T), wall(cx, z, w, WALL_T)];
}

function sideRun(x: number, z0: number, z1: number): Wall {
  const mid = (z0 + z1) * 0.5;
  return wall(x, mid, WALL_T, Math.abs(z1 - z0) + WALL_T);
}

function alcoveBox(sign: 1 | -1, zC: number, halfW: number, extra: number, ah: number, skip?: "n" | "s"): Wall[] {
  const outer = sign * (halfW + extra);
  const depth = extra;
  const midX = sign * (halfW + extra * 0.5);
  const walls: Wall[] = [wall(outer + sign * WALL_T * 0.5, zC, WALL_T, ah * 2 + WALL_T)];
  if (skip !== "s") walls.push(wall(midX, zC + ah + WALL_T * 0.5, depth + WALL_T, WALL_T));
  if (skip !== "n") walls.push(wall(midX, zC - ah - WALL_T * 0.5, depth + WALL_T, WALL_T));
  return walls;
}

/** Shared room-graph wall builder (Sun Hollow / Cinder Pit / Reed Crypt). */
export function shapeWalls(shapes: RoomShape[]): Wall[] {
  const walls: Wall[] = [];
  const n = shapes.length;
  if (!n) return walls;
  const first = shapes[0]!;
  const last = shapes[n - 1]!;
  walls.push(wall(0, Z_MAX, first.halfW * 2 + 2, WALL_T));
  walls.push(wall(0, splitZ(n - 1), last.halfW * 2 + 2, WALL_T));

  for (let i = 0; i < n; i++) {
    const s = shapes[i]!;
    const { z0, z1, zC } = roomBand(i);
    const ah = s.alcoveHalf ?? 12;
    const openE = (s.east ?? 0) > 0;
    const openW = (s.west ?? 0) > 0;

    if (!openE && !openW) {
      walls.push(sideRun(s.halfW + WALL_T * 0.5, z0, z1));
      walls.push(sideRun(-(s.halfW + WALL_T * 0.5), z0, z1));
    } else {
      const gapZ0 = zC + ah;
      const gapZ1 = zC - ah;
      walls.push(sideRun(s.halfW + WALL_T * 0.5, z0, gapZ0));
      walls.push(sideRun(s.halfW + WALL_T * 0.5, gapZ1, z1));
      walls.push(sideRun(-(s.halfW + WALL_T * 0.5), z0, gapZ0));
      walls.push(sideRun(-(s.halfW + WALL_T * 0.5), gapZ1, z1));
      if (openE) walls.push(...alcoveBox(1, zC, s.halfW, s.east!, ah, s.eastOpen));
      else walls.push(wall(s.halfW + WALL_T * 0.5, zC, WALL_T, ah * 2));
      if (openW) walls.push(...alcoveBox(-1, zC, s.halfW, s.west!, ah, s.westOpen));
      else walls.push(wall(-(s.halfW + WALL_T * 0.5), zC, WALL_T, ah * 2));
    }

    if (i < n - 1) {
      const next = shapes[i + 1]!;
      const z = splitZ(i);
      const narrow = Math.min(s.halfW, next.halfW);
      walls.push(...splitPair(z, narrow));
      if (s.halfW > narrow + 1) {
        const extra = s.halfW - narrow;
        const cx = narrow + extra * 0.5;
        walls.push(wall(cx, z + 0.85, extra + 0.5, WALL_T));
        walls.push(wall(-cx, z + 0.85, extra + 0.5, WALL_T));
      }
      if (next.halfW > narrow + 1) {
        const extra = next.halfW - narrow;
        const cx = narrow + extra * 0.5;
        walls.push(wall(cx, z - 0.85, extra + 0.5, WALL_T));
        walls.push(wall(-cx, z - 0.85, extra + 0.5, WALL_T));
      }
    }
  }
  return walls;
}

export function cavernWalls(): Wall[] {
  const walls = shapeWalls(CAVERN_SHAPE);
  // Shortcut hall: room 7 west alcove → hub west alcove (runs south, +Z).
  const hub = roomZ(2);
  const far = roomZ(7);
  const hx = -48;
  const hw = 5.6;
  const zSouth = hub - 14;
  const zNorth = far + 12;
  const mid = (zSouth + zNorth) * 0.5;
  const run = Math.abs(zSouth - zNorth);
  walls.push(wall(hx + hw, mid, WALL_T, run + WALL_T));
  walls.push(wall(hx - hw, mid, WALL_T, run + WALL_T));
  return withWingWalls("cavern", walls); // NUM-146 Seal Wings
}

export function craterWalls(): Wall[] {
  return withWingWalls("crater", shapeWalls(CRATER_SHAPE));
}

export function marshWalls(): Wall[] {
  return withWingWalls("marsh", shapeWalls(MARSH_SHAPE));
}

export function cavernHalfW(i: number) {
  return CAVERN_SHAPE[i]?.halfW ?? 22;
}

export function jewelHalfW(world: WorldId, i: number): number | null {
  if (world === "cavern") return cavernHalfW(i);
  if (world === "crater") return CRATER_SHAPE[i]?.halfW ?? null;
  if (world === "marsh") return MARSH_SHAPE[i]?.halfW ?? null;
  return null;
}
