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
  assert.ok((w.match(/sfx\.creak\(\)/g) ?? []).length >= 2);
  assert.match(w, /the door shuts behind you/);
});
