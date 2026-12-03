import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const r = (p) => readFileSync(new URL(`../src/game/${p}`, import.meta.url), "utf8");

test("397: pond fish take the spare A press (the hero controller eats the raw press first)", () => {
  const play = r("world3d/fishPlay.tsx");
  const swim = play.slice(play.indexOf("function SwimFish"));
  assert.match(swim, /consumeTalkOrSpare\(\)/);
  assert.doesNotMatch(swim, /consumeTalkRaw\(\)/);
});

test("397: saves that learned Mossbeard's firefly lesson before 396 still own the whistle", () => {
  const w = r("whistle.ts");
  assert.match(w, /export function ownsWhistle/);
  assert.match(w, /q\.mossFireflies === 1/);
  assert.match(r("components/Backpack.tsx"), /ownsWhistle\(g\.quests\)/);
});

test("397: called fireflies are drawn in dungeons and never frustum-culled", () => {
  assert.match(r("world3d/dungeon.tsx"), /<WhistleFireflies \/>/);
  assert.match(r("world3d/whistleFireflies.tsx"), /frustumCulled=\{false\}/);
  assert.match(r("world3d/darkWoods.tsx"), /args=\{\[undefined, undefined, n\]\} frustumCulled=\{false\}/);
  // The dungeon fill light restores its own decay after the firefly glow ends.
  assert.match(r("world3d/dungeon.tsx"), /ref\.current\.decay = 2;/);
});

test("397: Mossbeard's jar can be reached from outside his house's solid ring", async () => {
  const { JAR_AT, HOUSE_AT } = await import("../src/game/world3d/darkWoodsData.ts");
  const src = r("world3d/darkWoods.tsx");
  const reach = Number(/const JAR_REACH = ([\d.]+);/.exec(src)?.[1]);
  const solid = Number(/mossHouse", \[\{ x: HOUSE_AT\.x, z: HOUSE_AT\.z, r: ([\d.]+) \}/.exec(src)?.[1]);
  const heroR = 0.45;
  const fromCentre = Math.hypot(JAR_AT.x - HOUSE_AT.x, JAR_AT.z - HOUSE_AT.z);
  // Closest a hero can stand to the jar is the solid ring plus his own radius, minus the jar's offset.
  assert.ok(solid + heroR - fromCentre < reach - 0.3, `jar out of reach: ${solid + heroR - fromCentre} vs ${reach}`);
  assert.match(r("world3d/fishPlay.tsx"), /f\.y = wy - 0\.06/);
});
