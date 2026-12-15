import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("every interior style has its own extra furniture", () => {
  const src = readFileSync("src/game/world3d/interiorExtras.tsx", "utf8");
  for (const id of ["wood", "brick", "drywall", "stone", "whitewash", "timber", "panel", "clay"]) {
    assert.match(src, new RegExp(`\\n  ${id}: \\[`), id);
  }
  assert.match(readFileSync("src/game/world3d/house.tsx", "utf8"), /StyleExtrasHere/);
});
test("unused music slider state is gone from OverworldScreen", () => {
  assert.doesNotMatch(readFileSync("src/game/screens/OverworldScreen.tsx", "utf8"), /musicVol/);
});
test("doors creak open and thud shut", () => {
  const w = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.ok((w.match(/sfx\.doorOpen\(\)/g) ?? []).length >= 2); // Run 457: door creak clip replaced the synthesized creak
  assert.match(w, /the door shuts behind you/);
});
test("run 361: style extras sit flush on the north wall and clear of fixed furniture", async () => {
  const src = readFileSync("src/game/world3d/interiorExtras.tsx", "utf8");
  assert.match(src, /NORTH_WALL_Z/);
  assert.doesNotMatch(src, /s: \[0\.34, 0\.3, 0\.34\]/); // lamp disc was wider than its table
  // fixed furniture footprints in room space: basin (3.6,-3.4) .7x.5, bunk+ladder x<-3.0, stove/plant far west/south
  const raw = src.match(/p: \[(-?[\d.]+), [\d.]+, (-?[\d.]+)\]/g).map((m) => m.match(/-?[\d.]+/g).map(Number));
  for (const [x] of raw) assert.ok(x + 2.8 < 3.2 && x + 2.8 > -0.6, `x ${x} inside the clear north span`);
});
test("run 361: leaving the tree house thuds the door shut", () => {
  const w = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(w, /leaving the tree house shuts its door too/);
});
