// Run 346: ripe bananas, flowers and heartfruit twinkle like ground drops; hover over the vent holds (rules).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// NUM-123: the registry moved to sparkSpotsRegistry.ts (import-cycle fix); fx.tsx re-exports it.
const fx = readFileSync("src/game/world3d/fx.tsx", "utf8") + readFileSync("src/game/world3d/sparkSpotsRegistry.ts", "utf8");
const pp = readFileSync("src/game/world3d/pantryPlay.tsx", "utf8");
test("sparkle pass draws registered spots only while ripe, and still draws live.drops", () => {
  assert.match(fx, /export const sparkSpots: SparkSpot\[\] = \[\]/);
  assert.match(fx, /for \(const d of live\.drops\) all\.push/);
  assert.match(fx, /sp\.ready\(\)/);
});
test("every pantry plant registers a spot tied to its regrow timer", () => {
  for (const k of ["banana", "flower", "heartfruit"]) assert.match(pp, new RegExp(`ready: \\(\\) => pantryState\\.${k}\\[i\\] === 0`));
});
