// Run 394c: the map is a full-screen parchment view opened from a backpack button, not a tab or the corner minimap.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pack = readFileSync("src/game/components/Backpack.tsx", "utf8");
const mini = readFileSync("src/game/components/Minimap.tsx", "utf8");
const over = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
const hud = readFileSync("src/game/components/Hud.tsx", "utf8");
const art = readFileSync("src/game/components/valeMapArt.ts", "utf8");
const world = readFileSync("src/game/components/WorldMap.tsx", "utf8");
const live = readFileSync("src/game/world3d/live.ts", "utf8");

test("Run 394c: backpack has a Map button, not a Map tab or a map item", () => {
  assert.match(pack, /data-testid="pack-open-map"/);
  assert.match(pack, /onOpenMap/);
  assert.match(pack, /🗺️ Map/);
  assert.doesNotMatch(pack, /pack-tab-map/);
  assert.doesNotMatch(pack, /id: "map", name:/);
  assert.doesNotMatch(pack, /Some Meadow/);
  assert.doesNotMatch(pack, /list\.push\(\{\s*id: "map"/);
  assert.doesNotMatch(pack, /rememberPackPage/);
  assert.doesNotMatch(pack, /<ValeMap /);
});

test("Run 394c: the corner minimap is display-only; a backpack button opens a full-screen map", () => {
  assert.doesNotMatch(mini, /onOpen\?:/);
  assert.doesNotMatch(mini, /minimap-open/);
  assert.match(mini, /data-testid="minimap"/);
  assert.match(over, /onOpenMap=/);
  assert.match(over, /setWorldMap\(true\)/);
  assert.match(over, /<WorldMap/);
  assert.match(world, /data-testid="world-map"/);
  assert.match(world, /data-testid="world-map-close"/);
  assert.match(world, /safe-area-inset/);
  assert.match(live, /openMap: false/);
});

test("Run 394c: ValeMap is painted parchment with pan, pinch-zoom, and tap-to-travel that ignores drags", () => {
  assert.match(art, /export function paintValeMap/);
  assert.match(art, /export function placeMapLabels/);
  assert.match(art, /parchment|Parchment|#ead7ae|#e2cc9a/);
  assert.match(art, /RIVER_RUN/);
  assert.match(art, /POND/);
  assert.match(art, /vignette|Vignette/);
  assert.match(art, /drawDeciduous/);
  assert.match(art, /drawConifer/);
  assert.match(art, /meander/);
  assert.match(art, /drawCliffRing/);
  assert.match(art, /paperGrain/);
  assert.match(art, /drawHillRange/);
  assert.doesNotMatch(hud, /repeating-linear-gradient\(90deg/);
  assert.match(hud, /export const MAP_ZOOM_MIN = 1/);
  assert.match(hud, /export const MAP_ZOOM_MAX = 4/);
  assert.match(hud, /centerHero/);
  assert.match(hud, /pointerdown/);
  assert.match(hud, /wheel/);
  assert.match(hud, /pts\.size >= 2/);
  assert.match(hud, /if \(mapDrag\.current\.moved\) return/);
  assert.match(hud, /__valeMapSetZoom/);
  assert.match(hud, /wayGlow/);
  assert.match(hud, /placeMapLabels/);
  assert.match(hud, /vale-map-fill/);
  assert.match(hud, /map-compass/);
  assert.match(hud, /VALE_VIEW_M|const want = 560/);
  assert.doesNotMatch(readFileSync("src/styles.css", "utf8"), /\.vale-map \{\s*height: 17\.5rem/);
});
