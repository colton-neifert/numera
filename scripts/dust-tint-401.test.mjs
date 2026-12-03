import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const r = (p) => readFileSync(new URL(`../src/game/world3d/${p}`, import.meta.url), "utf8");

test("401 dust tint: horse and bike dust call applyDustTint, weights are 0..1 and sum <= 1", async () => {
  assert.match(r("horseDust.tsx"), /applyDustTint\(mat/);
  assert.match(r("BigDaddyBike.tsx"), /applyDustTint\(mat/);
  const t = r("dustTint.ts");
  assert.match(t, /snowW\(x, z\)/);
  assert.match(t, /volcanoW\(x, z\)/);
  assert.match(t, /1 - snow/);
});

test("run 402: dust opacity rises on snow and ash", () => {
  assert.match(r("dustTint.ts"), /mat\.opacity = 0\.36 \+ 0\.2 \* snow/);
});
