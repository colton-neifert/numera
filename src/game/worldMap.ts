/**
 * NUM-54 VIEW MAP (Kal's Xbox list): the View button (gamepad 8) or M opens / closes a full-screen world map.
 * The whole island is visible from the start. Only awakened teleport stations (waystones) are marked, plus the hero.
 * The illustrated map includes the castle on Duskspire Isle, as Kal requested. No dungeon, boss or other castle or keep markers. Pure state + rules here; drawing lives in components/WorldMapScreen.tsx.
 */
import { live } from "./world3d/live";
import { kneeLive } from "./world3d/kneeBallLive";
import { arriveAt } from "./world3d/island/waystoneRules";
import { MAP_BOUNDS, MAP_HOVER_R, canOpenMap, mapStations, stationNearCursor } from "./worldMapRules";

export { MAP_BOUNDS, mapStations, mapMarkers, worldToMap, stationNearCursor } from "./worldMapRules";
import { startTeleportCine } from "./world3d/shortCine";
import { sfx } from "./audio";
import { useGame } from "./store";

function questsNow(): Record<string, number> | undefined {
  try {
    return useGame.getState().quests;
  } catch {
    return undefined;
  }
}

export const worldMap = {
  open: false,
  cx: 0,
  cz: 0,
  hover: null as string | null,
};

const listeners = new Set<() => void>();
export function subscribeWorldMap(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function notify() {
  for (const fn of listeners) fn();
}

function clampCursor() {
  const b = MAP_BOUNDS;
  worldMap.cx = Math.max(b.x0, Math.min(b.x1, worldMap.cx));
  worldMap.cz = Math.max(b.z0, Math.min(b.z1, worldMap.cz));
}

export function openWorldMap() {
  if (kneeLive.playing) return;
  if (worldMap.open) return;
  if (!canOpenMap(live)) return;
  worldMap.open = true;
  worldMap.cx = live.x;
  worldMap.cz = live.z;
  worldMap.hover = null;
  refreshHover(questsNow());
  live.paused = true;
  try {
    sfx.mapOpen();
  } catch {
    /* ignore */
  }
  notify();
}

export function closeWorldMap() {
  if (!worldMap.open) return;
  worldMap.open = false;
  worldMap.hover = null;
  live.paused = false;
  try {
    sfx.mapClose();
  } catch {
    /* ignore */
  }
  notify();
}

export function toggleWorldMap() {
  if (worldMap.open) closeWorldMap();
  else openWorldMap();
}

/** Highlight the awakened station under the cursor, if any. */
export function refreshHover(quests: Record<string, number> | undefined | null) {
  const h = stationNearCursor(mapStations(quests), worldMap.cx, worldMap.cz, MAP_HOVER_R);
  setHover(h ? h.id : null);
}

let stickNavigation: { scale: () => number; moved: () => void } | null = null;
export function setMapStickNavigation(nav: typeof stickNavigation) {
  stickNavigation = nav;
}

export function selectMapPoint(x: number, z: number, station?: string | null) {
  if (!worldMap.open) return;
  worldMap.cx = x;
  worldMap.cz = z;
  clampCursor();
  refreshHover(questsNow());
  if (station !== undefined) setHover(station);
  notify();
}

/** Move the cursor by a stick sample (sx right +, sy down +), dt seconds. */
export function moveCursor(sx: number, sy: number, dt: number) {
  if (!worldMap.open) return;
  const speed = ((MAP_BOUNDS.x1 - MAP_BOUNDS.x0) * 0.3) / (stickNavigation?.scale() ?? 1); // cross the map in ~3.3 s
  worldMap.cx += sx * speed * dt;
  worldMap.cz += sy * speed * dt;
  clampCursor();
  stickNavigation?.moved();
  notify();
  refreshHover(questsNow());
}

export function setHover(id: string | null) {
  if (worldMap.hover === id) return;
  worldMap.hover = id;
  notify();
}

/** A on a highlighted awakened station: fast-travel there with the existing teleport flow. */
export function travelToHovered(quests: Record<string, number> | undefined | null): boolean {
  if (!worldMap.open || !worldMap.hover) return false;
  const w = mapStations(quests).find((s) => s.id === worldMap.hover);
  if (!w) return false;
  closeWorldMap();
  const a = arriveAt(w);
  startTeleportCine(a.x, a.z, a.yaw, w.name);
  return true;
}
