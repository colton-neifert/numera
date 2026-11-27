// Run 324 SAME_WORLD: villagers share the hero's visual world (connected shoulders, hanging arms,
// varied eyes / legs / skinny vs sturdy builds) without becoming clones. Tuck has no grey mouth.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("villager shoulders sit in the shirt, not out at 0.285 with a puffed pad", () => {
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /const NPC_ARM_X = 0\.222;/);
  assert.match(a, /const NPC_ARM_Z = -0\.008;/);
  assert.match(a, /position=\{\[-armX, 0\.41, armZ\]\}/);
  assert.match(a, /position=\{\[armX, 0\.41, armZ\]\}/);
  // Hero live anchors stay put.
  assert.match(a, /const HERO_ARM_X = 0\.285;/);
  assert.match(a, /if \(lArm\.current\) \(lArm\.current\.position\.x = -0\.285\)/);
});

test("idle villagers hang arms down at the sides with a gentle sway, not behind the back", () => {
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /const hangX = -0\.05 \+ hangSway \* 0\.03;/);
  assert.doesNotMatch(a, /rArm\.current\.rotation\.set\(-1\.05, -0\.1, -0\.16\)/);
  assert.match(a, /look\.prop === "basket"/);
});

test("npcBody yields varied leg lengths and skinny vs sturdy limbs", () => {
  const b = read("src/game/world3d/npcBody.ts");
  assert.match(b, /legK/);
  assert.match(b, /limbSlim/);
  assert.match(b, /build === "slim"/);
  assert.match(b, /build === "tall"/);
});

test("Tuck's mustache is two lobes under the nose, not a grey sphere on the mouth", () => {
  const h = read("src/game/world3d/heroes.tsx");
  const i = h.indexOf("{look.mustache ?");
  assert.ok(i > 0);
  const block = h.slice(i, i + 900);
  assert.doesNotMatch(block, /position=\{\[0, 0\.64, -0\.3\]\}/);
  assert.match(block, /position=\{\[0, 0\.695, -0\.285\]\}/);
});

test("more natural eye shapes exist for neighbour variety", () => {
  const p = read("src/game/world3d/people/facePresets.ts");
  for (const name of ["hazelOpen", "greenSoft", "amberWide", "slateKeen"]) {
    assert.match(p, new RegExp(`\\b${name}:`));
  }
});
