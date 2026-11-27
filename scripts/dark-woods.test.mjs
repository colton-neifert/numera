import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WOODS_AT,
  HOUSE_AT,
  MOSSBEARD_AT,
  CAVE_AT,
  FISH_AT,
  TREE_AT,
  RUINS_AT,
  JAR_AT,
  POTIONS_AT,
  POTION_COST,
  FIREFLY_QUEST,
  WOODS_MOSSBEARD_HELLO,
  HEART_ID,
  inRing,
  inWoods,
} from "../src/game/world3d/darkWoodsData.ts";
import { FAR_TOWER_AT } from "../src/game/world3d/pipHideout.ts";

test("woods, house, cave, tree and ruins stay inside the Field ring", () => {
  for (const p of [WOODS_AT, HOUSE_AT, MOSSBEARD_AT, CAVE_AT, FISH_AT, TREE_AT, RUINS_AT, JAR_AT, POTIONS_AT]) {
    assert.equal(inRing(p.x, p.z), true, JSON.stringify(p));
  }
  assert.equal(inWoods(WOODS_AT.x, WOODS_AT.z), true);
  assert.equal(inWoods(HOUSE_AT.x, HOUSE_AT.z), true);
  assert.equal(inWoods(0, -108), false, "village is not the woods");
  assert.equal(inWoods(FAR_TOWER_AT.x, FAR_TOWER_AT.z), false, "Far Tower is not the pond woods");
});

test("woods sit near the pond and away from the village and tower", () => {
  const pond = { x: -104, z: -176 };
  const village = { x: 0, z: -108 };
  const tower = FAR_TOWER_AT;
  const toPond = Math.hypot(WOODS_AT.x - pond.x, WOODS_AT.z - pond.z);
  const toVil = Math.hypot(WOODS_AT.x - village.x, WOODS_AT.z - village.z);
  const toTower = Math.hypot(WOODS_AT.x - tower.x, WOODS_AT.z - tower.z);
  assert.ok(toPond < 40, "woods should sit next to the pond, got " + toPond);
  assert.ok(toVil > 50, "woods should stay out of the village, got " + toVil);
  assert.ok(toTower > 80, "woods should not crowd the Far Tower, got " + toTower);
});

test("potion prices and firefly quest key are stable", () => {
  assert.equal(POTION_COST.red, 20);
  assert.equal(POTION_COST.blue, 25);
  assert.equal(POTION_COST.green, 25);
  assert.equal(FIREFLY_QUEST, "mossFireflies");
  assert.equal(WOODS_MOSSBEARD_HELLO, "Ah, I've been expecting you!");
  assert.equal(HEART_ID, "woods-ruins");
});

test("woods art avoids box and ball primitives", () => {
  const text = readFileSync(new URL("../src/game/world3d/darkWoods.tsx", import.meta.url), "utf8");
  assert.equal(/boxGeometry/i.test(text), false, "no boxGeometry");
  assert.equal(/sphereGeometry/i.test(text), false, "no sphereGeometry");
});

test("new woods text has no Nintendo names", () => {
  const files = [
    "src/game/world3d/darkWoodsData.ts",
    "src/game/world3d/darkWoods.tsx",
    "src/game/world3d/darkWoodsAudio.ts",
  ];
  const banned = /zelda|link|ganon|navi|hyrule|epona|kokiri|sheikah|mipha/i;
  for (const f of files) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(banned.test(text), false, f);
  }
});
