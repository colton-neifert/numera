// Run 479 HEAT_GAUGE: heat math.
import { test } from "node:test";
import assert from "node:assert/strict";
const H = () => import("../src/game/heatGauge.ts");

test("479: cold far away, burning close, rising as you get nearer", async () => {
  const { heatFor, HEAT_FAR, HEAT_NEAR } = await H();
  assert.equal(heatFor(HEAT_FAR), 0);
  assert.equal(heatFor(200), 0);
  assert.equal(heatFor(HEAT_NEAR), 1);
  assert.equal(heatFor(0), 1);
  let prev = 0;
  for (let d = HEAT_FAR - 1; d > HEAT_NEAR; d -= 2) {
    const h = heatFor(d);
    assert.ok(h >= prev, "heat never drops as you walk closer");
    prev = h;
  }
});

test("479: nearest hidden thing counts, found ones do not", async () => {
  const { heatAt, HEAT_SPOTS } = await H();
  const east = HEAT_SPOTS.find((s) => s.key === "field-cache-east");
  assert.ok(heatAt(east.x, east.z, {}) > 0.99);
  assert.equal(heatAt(east.x, east.z, { openedChests: ["pay:field-cache-east"] }), 0);
  assert.equal(heatAt(5000, 5000, {}), 0);
});

test("479: words", async () => {
  const { heatWord } = await H();
  assert.equal(heatWord(0), "Cold");
  assert.equal(heatWord(0.4), "Warm");
  assert.equal(heatWord(0.7), "Hot");
  assert.equal(heatWord(1), "Burning!");
});
