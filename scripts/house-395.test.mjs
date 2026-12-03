import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const house = readFileSync("src/game/world3d/house.tsx", "utf8");
test("run 395: cottage ceiling is tall, double-sided and the camera is kept inside the room", () => {
  assert.match(house, /COTTAGE_H = 4\.5/);
  assert.match(house, /big \? 3\.4 : COTTAGE_H/);
  assert.match(house, /color: "#3a2a18", side: 2/);
  assert.match(house, /export function clampHouseCam/);
  assert.match(readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8"), /clampHouseCam\(camera\)/);
});
test("run 395: furniture varies per interior style", () => {
  for (const id of ["wood", "brick", "drywall", "stone", "whitewash", "timber", "panel", "clay"]) assert.match(house, new RegExp(`\\n\\t${id}: \\{ top:`), id);
  for (const k of ["round", "slab", "trestle", "plank"]) assert.match(house, new RegExp(`table: "${k}"`));
  for (const k of ["stool", "cushion", "spindle", "slat"]) assert.match(house, new RegExp(`chair: "${k}"`));
});
test("run 395: bunk ladder leans on the bed end", () => {
  assert.match(house, /x: L \+ \.12, z: W \* \.5, h: 2\.1, bed: true/);
  assert.match(house, /rotation: \[-\.12, 0, 0\]/);
});
