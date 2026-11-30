import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ride = readFileSync("src/game/intro/RideCanvas.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
test("title ride driver is mounted before the horse so she reads this frame's spot", () => {
  const d = ride.indexOf("<RideDriver");
  const h = ride.indexOf("<N64Horse");
  assert.ok(d > 0 && h > d);
});
test("title horse follows the title set's own ground", () => {
  assert.match(ride, /<N64Horse[^>]*ground=\{titleGround\}/);
  assert.match(actors, /export function N64Horse\(\{ x, z, ground \}/);
  assert.match(actors, /const H = ground \?\? heightAt;/);
});
test("ride pose is one pure function shared by driver and camera", () => {
  assert.equal((ride.match(/ridePose\(/g) || []).length, 3);
});
