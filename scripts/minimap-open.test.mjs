// Run 425 (Payton): the old Map button and its out-of-date full-screen map are gone. The corner minimap stays
// display-only, and travel happens at waystones (WaystoneTravel), not from a map screen.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const pack = readFileSync("src/game/components/Backpack.tsx", "utf8");
const mini = readFileSync("src/game/components/Minimap.tsx", "utf8");
const over = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
const hud = readFileSync("src/game/components/Hud.tsx", "utf8");
const live = readFileSync("src/game/world3d/live.ts", "utf8");

test("Run 425: no Map button in the backpack and no full-screen map screen", () => {
  assert.doesNotMatch(pack, /pack-open-map/);
  assert.doesNotMatch(pack, /onOpenMap/);
  assert.doesNotMatch(pack, /🗺️ Map/);
  assert.doesNotMatch(pack, /pack-tab-map/);
  assert.doesNotMatch(over, /WorldMap|setWorldMap|onOpenMap|live\.openMap/);
  assert.doesNotMatch(over, /🗺️ Map|leaveOverworld/, "the ☰ menu has no Map entry that leaves the world");
  assert.doesNotMatch(hud, /export function ValeMap|paintValeMap/);
  assert.doesNotMatch(live, /openMap:/);
  assert.equal(existsSync("src/game/components/WorldMap.tsx"), false);
  assert.equal(existsSync("src/game/components/valeMapArt.ts"), false);
});

test("Run 425: the corner minimap stays display-only and waystone travel is still mounted", () => {
  assert.doesNotMatch(mini, /onOpen\?:/);
  assert.match(mini, /data-testid="minimap"/);
  assert.match(over, /<WaystoneTravel \/>/);
});
