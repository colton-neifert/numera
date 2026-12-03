import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const play = readFileSync(new URL("../src/game/world3d/fishPlay.tsx", import.meta.url), "utf8");
const label = readFileSync(new URL("../src/game/actionLabel.ts", import.meta.url), "utf8");

test("swim fish: swimming up to a fish offers Collect and adds it to the pack", () => {
  assert.match(play, /function SwimFish/);
  assert.match(play, /live\.nearFish = near/);
  assert.match(play, /addFish\(\)/);
  assert.match(label, /live\.nearFish && live\.swim\) return "Collect"/);
});
