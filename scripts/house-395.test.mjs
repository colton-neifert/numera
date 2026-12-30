import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const house = readFileSync("src/game/world3d/house.tsx", "utf8");
test("run 395: cottage ceiling is tall, double-sided and the camera is kept inside the room", () => {
  const shell = house.slice(house.indexOf("function RoomShell("), house.indexOf("/** HOUSE_TRIM_326"));
  assert.match(house, /COTTAGE_H = 4\.8/);
  assert.match(house, /export const BIG_H = 6\.2/);
  assert.match(house, /export const HUGE_H = 7\.2/);
  assert.match(house, /export const TOWER_H = TOWER_ROOM_H/);
  assert.match(readFileSync("src/game/world3d/townPlans.ts", "utf8"), /export const TOWER_ROOM_H = 6\.2/);
  assert.match(shell, /const H = huge \? HUGE_H : tall \? TOWER_H : big \? BIG_H : COTTAGE_H/);
  assert.match(shell, /position: \[\s*0,\s*H,\s*0\s*\],\s*rotation: \[\s*Math\.PI \/ 2,\s*0,\s*0\s*\],\s*userData: CEILING_TAG,\s*children: \[_jsx\("planeGeometry", \{ args: \[12\.6 \* S, 11\.6 \* S\] \}\), _jsx\("meshStandardMaterial", \{ map: fmap, color: "#8a5a34", side: 2 \}\)\]/);
  assert.match(house, /export const CEILING_TAG = \{ ceiling: true, noCamHit: true, noCamFade: true \}/);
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
