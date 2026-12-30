import type { WorldId } from "../types";
import {
  heightAt,
  standingInWater,
  pathU,
  KEEP_Z,
  SNOW_AT,
  onDrawbridge,
  onStreamBridge,
  isDungeon,
  inIslandSea,
} from "./field";
import { onKeepBridge } from "./keepBrook";
import { ISLAND_ON, islandPaint, duneSand } from "./island/islandShape";
import { climateAt } from "./island/climate";
import { isleSledCover } from "./sledShape";
import { cityGroundCut } from "./cityShape";
import { OAK_STAIRS } from "./oakHill";
import { OAK_STAIR_STYLE } from "./terraceStairStyles";
import { interiorStyleIdOf } from "./interiorStyle";

/**
 * NUM-166 (Kal): "Different sound effects for different places you walk ... Rock places. Stony places. Dirt places.
 * Sandy places. Grass places." The ground under the hero's boots, matching what is drawn there.
 * Pure and cheap enough to call on every footstep (never per frame). Footprints use this same function.
 */
export type StepGround = "grass" | "dirt" | "sand" | "rock" | "stone" | "wood" | "snow" | "water";

export type StepGroundOpts = {
  /** Inside a house (live.house set). */
  indoor?: boolean;
  /** The house id, so town houses with the stone interior style get stone steps. */
  house?: string | null;
  /** live.realm: "market" is the cobbled Market square. */
  realm?: string | null;
  /** live.dungeon. */
  dungeon?: boolean;
  /** Defaults to ISLAND_ON (off in node tests, so tests pass it in). */
  island?: boolean;
};

/** Recorded step clips per ground (public/game/sfx/<name>.mp3). */
export const STEP_CLIPS: Record<StepGround, readonly string[]> = {
  grass: ["footstep-grass-1", "footstep-grass-2", "footstep-grass-3"],
  dirt: ["footstep-dirt-1", "footstep-dirt-2", "footstep-dirt-3"],
  sand: ["step-sand-a", "step-sand-b", "step-sand-c"],
  rock: ["step-rock"],
  stone: ["footstep-stone-1", "footstep-stone-2", "footstep-stone-3"],
  wood: ["footstep-wood-1", "footstep-wood-2", "footstep-wood-3"],
  snow: ["footstep-snow-1", "footstep-snow-2", "footstep-snow-3"],
  water: ["step-water"],
};

/** Old synthesized landing voices only know the old surfaces; map the new grounds onto the nearest one. */
export function landingSurface(g: StepGround): "grass" | "dirt" | "stone" | "wood" | "snow" | "water" {
  if (g === "sand") return "dirt";
  if (g === "rock") return "stone";
  return g;
}

/** Town-kit houses (Ringhold rings, Market houses, far hill towns) use interiorStyleOf; only those can have a stone floor. */
function townKitHouse(id: string) {
  return /^ring-[a-z]\d+$/.test(id) || /^mkt\d+$/.test(id) || /^(village|magic|haunt)\d+$/.test(id);
}

export function houseFloorGround(house: string | null | undefined): "wood" | "stone" {
  if (house && townKitHouse(house) && interiorStyleIdOf(house) === "stone") return "stone";
  return "wood";
}

function onOakStair(x: number, z: number): "wood" | "stone" | null {
  if (x < -6 || x > 240 || z > -290 || z < -440) return null;
  for (const s of OAK_STAIRS) {
    if (Math.abs(x - s.x) < s.half + 0.3 && z <= s.zPath + 0.6 && z >= s.zTop - 0.3) {
      const st = OAK_STAIR_STYLE[s.id] ?? "timber";
      return st === "timber" || st === "logs" ? "wood" : "stone";
    }
  }
  return null;
}

/** Terrain steepness as the ground painter measures it (rise over run across one 1.5 m grid cell). */
function slopeAt(x: number, z: number) {
  const d = 1.5;
  const hx = heightAt(x + d, z) - heightAt(x - d, z);
  const hz = heightAt(x, z + d) - heightAt(x, z - d);
  return Math.hypot(hx, hz) / (2 * d);
}

function keepRoad(x: number, z: number) {
  // Same strip as lush/grid keepRoadU (the dirt road up to the keep), kept local to avoid importing the grass grid.
  if (z < -108 + 10 || z > KEEP_Z - 8) return 0;
  const d = Math.abs(x + Math.sin(z * 0.045) * 1.6);
  return d < 3.2 ? 1 - d / 3.2 : 0;
}

export function stepGroundAt(x: number, z: number, world: WorldId, o: StepGroundOpts = {}): StepGround {
  const island = o.island ?? ISLAND_ON;
  // Houses: wood floors unless the house has a stone floor.
  if (o.indoor) return houseFloorGround(o.house);
  // Dungeon and temple floors are stone.
  if (o.dungeon || isDungeon(world)) return "stone";
  if (world === "keep") return "stone";
  if (o.realm === "market") return "stone";
  // Built wooden decks over water.
  if (world === "meadow") {
    if (onDrawbridge(x, z) || onStreamBridge(x, z) || onKeepBridge(x, z)) return "wood";
  }
  // Water beats everything else.
  if (standingInWater(x, z)) return "water";
  if (island && world === "meadow" && inIslandSea(x, z)) return "water";
  if (world === "meadow") {
    const stair = onOakStair(x, z);
    if (stair) return stair;
    // Ringhold: cobbled streets and plaza inside the wall and through the gates.
    if (cityGroundCut(x, z)) return "stone";
  }
  // Run 114: the arena floor is a packed-sand disc.
  if (world === "arena") return Math.hypot(x, z) < 38 ? "sand" : "dirt";
  if (world !== "meadow") return "stone";
  // Dirt paths and the keep road, then the keep yard paving.
  if (Math.max(pathU(x, z), keepRoad(x, z)) > 0.18) return "dirt";
  if (Math.hypot(x, z - KEEP_Z) < 18) return "stone";

  if (island) {
    // Sled Hill snow is painted over everything there.
    if (isleSledCover(x, z) > 0.5) return "snow";
    if (duneSand(x, z) > 0.5) return "sand";
    const y = heightAt(x, z);
    const slope = slopeAt(x, z);
    const p = islandPaint(x, z, y, slope);
    if (p) {
      const c = climateAt(x, z);
      const flat = 1 - Math.min(1, Math.max(0, (slope - 0.55) * 2.2));
      // Paint order in terrain islandColor: dry, rock, snow, region grounds (snow, marsh mud, desert sand), beach sand.
      let g: StepGround = "grass";
      if (p.dry > 0.5) g = "dirt";
      if (p.rock > 0.5) g = "rock";
      if (p.snow > 0.5) g = "snow";
      if (c.snow * (1 - Math.min(1, Math.max(0, (slope - 0.85) * 2.4)) * 0.55) > 0.45) g = "snow";
      if (c.rain * 0.55 * flat > 0.25) g = "dirt"; // marsh mud
      const steepD = Math.min(1, Math.max(0, (slope - 0.85) * 2.4));
      if (c.desert * (1 - steepD * 0.4) > 0.45) g = "sand";
      if ((p.ash ?? 0) > 0.5 && g === "grass") g = "dirt"; // volcano ash
      if (p.sand > 0.45) g = "sand";
      if (p.wet > 0.5) g = "water";
      return g;
    }
  }
  // The old snow hill north of the village.
  if (Math.hypot(x - SNOW_AT.x, z - SNOW_AT.z) < 70) return "snow";
  return "grass";
}
