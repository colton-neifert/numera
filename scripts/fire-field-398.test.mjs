// Run 398 FIRE_FIELD: the Fire Ring is a full force field of flame that keeps burning, lights grass, and rain douses it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ring = readFileSync("src/game/world3d/fireRing.tsx", "utf8");
const skills = readFileSync("src/game/skills.ts", "utf8");
const fire = readFileSync("src/game/world3d/grassFire.tsx", "utf8");

test("Run 398: the wall is one unbroken strip all the way round, bright at the bottom, with a capped instanced flame count", () => {
  assert.match(ring, /const SEG = \d+/);
  assert.match(ring, /% SEG\)/, "strip wraps around the full circle");
  assert.match(ring, /instancedMesh/);
  assert.match(ring, /live\.quality === "low" \? 24 : 44/);
  assert.match(ring, /fireArrowLanded/, "lights the grass");
});

test("Run 398: it keeps burning until it burns itself out, and rain speeds that up", () => {
  assert.match(skills, /burn: 9/);
  assert.match(skills, /live\.fireWall = \{ x: live\.x/);
  assert.match(skills, /live\.raining && live\.fireWall\.t > FIRE_RING\.dur \? 3 : 1/);
  assert.match(fire, /live\.raining && b\.t < SPREAD_S \+ 1\.2 \? 3 : 1/);
});

test("Run 398: the damage burst is unchanged (short), only the visual wall lingers", () => {
  assert.match(skills, /dur: 0\.7/);
  assert.match(skills, /live\.fireRing\.t > FIRE_RING\.dur \+ 0\.35\) live\.fireRing = null/);
});
