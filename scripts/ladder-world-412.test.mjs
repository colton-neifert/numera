// Run 412 LADDER_WORLD: the Field's built-in ladders (the giant fork's 46 m one among them) only exist in the Field.
// Temples reuse the same x/z numbers; the fork's invisible ladder grabbed the hero on the Sun Hollow Root Weave moss path
// (x 5, z -168) and carried him 46 m up into the dark (found by qa-playthrough8-gaps --seg=rooms --room=weave).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const climb = readFileSync("src/game/world3d/climb.ts", "utf8");
const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const label = readFileSync("src/game/actionLabel.ts", "utf8");

test("Run 412: built-in ladders are Field-only; room ladders stay everywhere", () => {
  assert.match(climb, /export function fieldLadders\(world: string\): Ladder\[\] \{\s*return !isDungeon\(world as WorldId\) \? baseLadders\(\)\.concat\(extraLadders\) : extraLadders\.slice\(\);/);
  assert.match(climb, /export function nearLadder\(world: string, x: number, z: number/);
  assert.match(climb, /export function ladderById\(world: string, id: string/);
});

test("Run 412: every caller passes the current world", () => {
  for (const [name, s] of [["WorldCanvas", wc], ["actionLabel", label]]) {
    assert.doesNotMatch(s, /fieldLadders\(\)/, `${name} calls fieldLadders() without a world`);
    assert.doesNotMatch(s, /nearLadder\(live\./, `${name} calls nearLadder without a world`);
  }
  assert.match(wc, /nearLadder\(worldId, live\.x, live\.z\)/);
  // the Field's climbable vine/rock faces (walls.tsx FACES) are drawn and collided only outside temples; grabbing follows
  assert.match(wc, /const held = isDungeon\(worldId\) \? null : grabWall\(\);/);
  assert.match(label, /fieldLadders\(useGame\.getState\(\)\.currentWorld \?\? ""\)/);
});
