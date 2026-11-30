import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bikeDustRate, bikeDustScale, BIKE_DUST_MAX } from "../src/game/world3d/bikeRide.ts";
test("dust only while riding fast on the ground; wheelie throws the most", () => {
  assert.equal(bikeDustRate(0, 0, true), 0);
  assert.equal(bikeDustRate(1, 2, true), 0);
  assert.equal(bikeDustRate(1, 20, false), 0);
  assert.equal(bikeDustRate(0, 20, true), 0);
  assert.ok(bikeDustRate(0, 36, true) > 0);
  assert.ok(bikeDustRate(1, 20, true) > bikeDustRate(0, 36, true));
});
test("puffs swell then vanish", () => {
  assert.equal(bikeDustScale(0), 0);
  assert.equal(bikeDustScale(1), 0);
  assert.ok(bikeDustScale(0.25) > bikeDustScale(0.05));
  assert.ok(bikeDustScale(0.95) < bikeDustScale(0.5));
  for (let u = 0.01; u < 1; u += 0.01) assert.ok(bikeDustScale(u) >= 0 && bikeDustScale(u) < 1.2);
});
test("one small instanced pool, rev blip on wheelie pop", () => {
  assert.ok(BIKE_DUST_MAX <= 24);
  const src = readFileSync("src/game/world3d/BigDaddyBike.tsx", "utf8");
  assert.match(src, /<instancedMesh ref=\{mesh\} args=\{\[geo, mat, BIKE_DUST_MAX\]\}/);
  assert.match(src, /sfx\.bikeRev\(\)/);
  assert.doesNotMatch(src.slice(src.indexOf("function BikeDust"), src.indexOf("export function BigDaddyBike")), /Light/);
  assert.match(readFileSync("src/game/audio.ts", "utf8"), /bikeRev: \(\) =>/);
});
