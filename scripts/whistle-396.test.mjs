import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const r = (p) => readFileSync(new URL(`../src/game/${p}`, import.meta.url), "utf8");

test("whistle: Mossbeard's jar gives it, the pack uses it, it calls fireflies and the horse", () => {
  assert.match(r("world3d/darkWoods.tsx"), /setQuest\("whistle", 1\)/);
  assert.match(r("components/Backpack.tsx"), /cur\.id === "whistle"/);
  const w = r("whistle.ts");
  assert.match(w, /live\.fireflyUntil = /);
  assert.match(w, /live\.horseCall = true/);
});

test("whistle: called fireflies light dark dungeon halls like a lantern", () => {
  assert.match(r("world3d/dungeon.tsx"), /firefliesCalled\(\) && lanternWorld\(worldId\)/);
});
