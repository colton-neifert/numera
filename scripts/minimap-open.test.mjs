// Run 394: a 🗺️ Map tab shows ValeMap; the corner minimap opens the pack on that tab.
// The big map pans (drag) and zooms (pinch / wheel), 1x–4x, starting on the hero.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pack = readFileSync("src/game/components/Backpack.tsx", "utf8");
const mini = readFileSync("src/game/components/Minimap.tsx", "utf8");
const over = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
const hud = readFileSync("src/game/components/Hud.tsx", "utf8");

test("Run 394: backpack has a Map tab that shows ValeMap, not a lost list item", () => {
  assert.match(pack, /id: "map", name: "🗺️ Map"/);
  assert.match(pack, /pack-tab-map/);
  assert.match(pack, /data-testid="pack-map"/);
  assert.match(pack, /sheet === "map"/);
  assert.match(pack, /<ValeMap /);
  assert.match(pack, /export function rememberPackPage/);
  assert.doesNotMatch(pack, /Some Meadow/);
  assert.doesNotMatch(pack, /list\.push\(\{\s*id: "map"/);
});

test("Run 394: the corner minimap is a button that opens the pack on the Map tab", () => {
  assert.match(mini, /onOpen\?: \(\) => void/);
  assert.match(mini, /data-testid="minimap-open"/);
  assert.match(mini, /pointer-events-auto/);
  assert.match(mini, /e\.stopPropagation\(\)/);
  assert.match(over, /rememberPackPage\("map"\)/);
  assert.match(over, /startPackQuiz\(\)/);
});

test("Run 394: ValeMap pans and zooms, clamped, and a drag does not travel", () => {
  assert.match(hud, /export const MAP_ZOOM_MIN = 1/);
  assert.match(hud, /export const MAP_ZOOM_MAX = 4/);
  assert.match(hud, /centerHero/);
  assert.match(hud, /pointerdown/);
  assert.match(hud, /wheel/);
  assert.match(hud, /pts\.size >= 2/);
  assert.match(hud, /if \(mapDrag\.current\.moved\) return/);
  assert.match(hud, /onClick=\{/);
});
