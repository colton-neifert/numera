/**
 * NUM-54 VIEW MAP: pure rules for the full-screen world map (no DOM, no three), so the node tests can load them.
 * State + side effects live in worldMap.ts.
 */
import { WAYSTONES, wokenIds, type Waystone } from "./world3d/island/waystoneRules";

/** World rectangle shown on the map (north = -z at the top). Covers the whole island and a rim of sea. */
export const MAP_BOUNDS = { x0: -4800, x1: 4400, z0: -3100, z1: 3900 };

/** Awakened teleport stations only. */
export function mapStations(quests: Record<string, number> | undefined | null): Waystone[] {
  const woke = wokenIds(quests);
  return WAYSTONES.filter((w) => woke.includes(w.id));
}

export type MapMarker =
  | { kind: "station"; id: string; name: string; x: number; z: number }
  | { kind: "hero"; x: number; z: number; yaw: number };

/** Markers the map may draw: awakened stations and the hero. Nothing else (spoiler-free by construction). */
export function mapMarkers(quests: Record<string, number> | undefined | null, hero: { x: number; z: number; yaw: number }): MapMarker[] {
  const out: MapMarker[] = mapStations(quests).map((w) => ({ kind: "station", id: w.id, name: w.name, x: w.x, z: w.z }));
  out.push({ kind: "hero", x: hero.x, z: hero.z, yaw: hero.yaw });
  return out;
}

/** World -> map fraction (0..1 left to right, 0..1 top to bottom; north = -z up). */
export function worldToMap(x: number, z: number): { u: number; v: number } {
  const b = MAP_BOUNDS;
  return { u: (x - b.x0) / (b.x1 - b.x0), v: (z - b.z0) / (b.z1 - b.z0) };
}

export function stationNearCursor(stations: Waystone[], cx: number, cz: number, r: number): Waystone | null {
  let best: Waystone | null = null;
  let bd = r;
  for (const s of stations) {
    const d = Math.hypot(s.x - cx, s.z - cz);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Can the map open right now? Not during talks, menus, cutscenes, quizzes or the bazaar. */
export function canOpenMap(s: { talking?: boolean; paused?: boolean; cine?: unknown; doorMath?: unknown; bazaar?: unknown; house?: unknown; dungeon?: unknown }): boolean {
  return !(s.talking || s.paused || s.cine || s.doorMath || s.bazaar || s.house || s.dungeon);
}

/** Which way the cursor picks a highlighted station, in metres. */
export const MAP_HOVER_R = 260;
