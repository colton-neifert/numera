// Run 386: unbaked minimap tiles must not look like open sea, and catch-up bake must make progress each slice.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const src = readFileSync("src/game/components/Minimap.tsx", "utf8");

test("Run 386: the unbaked map fill is a meadow green, not the old navy sea", () => {
  assert.doesNotMatch(src, /#1c3a44/);
  assert.match(src, /#4d6b3c/);
  assert.match(src, /muted meadow green/);
});

test("Run 386: catch-up bake takes a minimum number of rows and a 0 ms timer, so a warp does not sit on a blank disc", () => {
  assert.match(src, /minRows/);
  assert.match(src, /catchUp \? 10 : 0/);
  assert.match(src, /missing \|\| jumped \? 0 : 40/);
  assert.match(src, /__miniBakeNow/);
});
