// NUM-123 (Kal, Dec 22 2026): picking something up must not play the big sword-style spark burst; pickables only get
// the occasional little PickupSparkles twinkle (a couple at a time) so they are easy to see.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p) => readFileSync(new URL("../src/game/world3d/" + p, import.meta.url), "utf8");

test("hand pickups no longer burst sword-style sparks", () => {
  for (const f of ["forage.tsx", "pantryPlay.tsx"]) assert.doesNotMatch(src(f), /sparkAt\(/, f + " still bursts on pickup");
  const dw = src("deepwood.tsx");
  const take = dw.slice(dw.indexOf("function takeHeartShroom"), dw.indexOf("function takeHeartShroom") + 1200);
  assert.doesNotMatch(take, /sparkAt\(/, "heart mushroom pickup still bursts");
});

test("pickables that had no idle twinkle now get the shared occasional twinkle", () => {
  assert.match(src("forage.tsx"), /sparkleListers\.push\(/);
  assert.match(src("forage.tsx"), /forageRipe\(s\.id\)/);
  assert.match(src("deepwood.tsx"), /sparkSpots\.push\(\{[\s\S]*?deepState\.eaten/);
  assert.match(src("FallenSticks.tsx"), /sparkSpots\.push\(/);
  assert.match(src("henFx.tsx"), /sparkleListers\.push\(/);
  assert.match(src("n64.tsx"), /sparkleListers\.push\(\(out\) => \{\s*for \(const p of dropApples\)/);
  // Kal 12:31 PM: logs you pick up keep the sparkle, so chopped-tree wood bundles twinkle too.
  assert.match(src("TreeChopFx.tsx"), /sparkleListers\.push\(\(out\) => \{\s*if \(live\.house\) return;\s*for \(const b of bundles\) if \(b\.grounded && !b\.taken\)/);
  assert.doesNotMatch(src("TreeChopFx.tsx"), /sparkAt\(/);
});

test("the twinkle stays small and occasional, and the nearest pickables win the budget", () => {
  const fx = src("fx.tsx");
  const body = fx.slice(fx.indexOf("function PickupSparkles"), fx.indexOf("function PickupSparkles") + 4000);
  assert.match(body, /for \(const list of sparkleListers\) list\(all\);/);
  assert.match(body, /all\.sort\(/);
  // at most two twinkles per pickable, each shown only part of its cycle
  const loop = body.match(/for \(let k = 0; k < (\d+) && n < SPARK_MAX; k\+\+\)/);
  assert.ok(loop && Number(loop[1]) <= 2, "at most a couple of twinkles per pickable");
  const gate = body.match(/if \(u < ([\d.]+)\) continue/);
  assert.ok(gate && Number(gate[1]) >= 0.3, "twinkles are only shown now and then");
  const size = body.match(/const sc = ([\d.]+) \+ tw \* ([\d.]+);/);
  assert.ok(size && Number(size[1]) + Number(size[2]) <= 1.2, "twinkles stay little");
  // sword hit sparks are untouched
  assert.match(fx, /export function sparkAt\(/);
});
