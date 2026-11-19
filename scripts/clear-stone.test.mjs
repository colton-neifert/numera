// Run 260: every one of the 8 story temples has a way to be cleared (jewel temples, or the clear stone after the warden).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dun = readFileSync("src/game/world3d/dungeon.tsx", "utf8");
const plan = readFileSync("src/game/templePlan.ts", "utf8");
const order = /TEMPLE_ORDER = \[([^\]]*)\]/.exec(plan)[1].match(/"(\w+)"/g).map((s) => s.replace(/"/g, ""));
const stones = /CLEAR_STONE_TEMPLES = \[([^\]]*)\]/.exec(dun)[1].match(/"(\w+)"/g).map((s) => s.replace(/"/g, ""));
const JEWEL = ["cavern", "marsh", "crater"]; // dungeonGemSpot's jewel pedestals

test("all 8 temples can be cleared", () => {
  assert.equal(order.length, 8);
  for (const w of order) assert.ok(JEWEL.includes(w) || stones.includes(w), `${w} has no clear path`);
});
test("clear stone only after the warden falls, and not once cleared", () => {
  assert.match(dun, /if \(cleared \|\| !\(defeated \?\? \[\]\)\.includes\(`\$\{worldId\}-warden`\)\) return null;/);
  assert.match(dun, /dungeonGemSpot\(worldId, gems, quests, cleared, defeated\)/);
  assert.match(readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8"), /gs0\.defeated\[worldId\]\)/);
});
