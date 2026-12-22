// Run 319 TOWER_CLEARING: Far Tower moved into a mossy West-woods clearing with ruins.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ONYX_TOWER } from "../src/game/world3d/onyxCine.ts";
import { FAR_TOWER_AT } from "../src/game/world3d/pipHideout.ts";
import {
  TOWER_CLEARING_AT,
  CLEARING_R,
  WOODS_INNER,
  WOODS_OUTER,
  inTowerClearing,
  approachGap,
  clearingTrees,
  clearingRuins,
  clearingMoss,
  clearingSolids,
} from "../src/game/world3d/towerClearing.ts";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Far Tower coords stay in lockstep across data files", () => {
  assert.equal(FAR_TOWER_AT.x, -188);
  assert.equal(FAR_TOWER_AT.z, -12);
  assert.deepEqual(ONYX_TOWER, FAR_TOWER_AT);
  assert.deepEqual(TOWER_CLEARING_AT, FAR_TOWER_AT);
  const life = read("src/game/world3d/fieldLife.tsx");
  assert.match(life, /export const FAR_TOWER = \{ x: -188, z: -12 \}/);
  assert.match(read("src/game/world3d/farDoor.ts"), /export const FD_TOWER = \{ x: -188, z: -12 \}/);
  const old = Math.hypot(-40 - FAR_TOWER_AT.x, -24 - FAR_TOWER_AT.z);
  assert.ok(old > 140, "tower should sit far from the old mid-Field pad, got " + old);
  const ring = Math.hypot(FAR_TOWER_AT.x, FAR_TOWER_AT.z + 8);
  assert.ok(ring < 198, "tower stays inside the walkable Field ring");
});

test("a mossy clearing of trees and ruins rings the tower, with the high-door approach left open", () => {
  const trees = clearingTrees();
  const ruins = clearingRuins();
  const moss = clearingMoss(ruins, trees);
  const solids = clearingSolids(trees, ruins);
  assert.ok(trees.length >= 40, "woods ring should feel dense, got " + trees.length);
  assert.ok(ruins.filter((r) => r.kind === "wall").length >= 6, "broken walls around the clearing");
  assert.ok(ruins.some((r) => r.kind === "fallen"), "fallen pillars");
  assert.ok(ruins.some((r) => r.kind === "stub"), "standing pillar stubs");
  assert.ok(ruins.filter((r) => r.kind === "boulder").length >= 6, "mossy boulders");
  assert.ok(moss.length >= 12, "moss on ruins and roots");
  assert.ok(solids.length >= trees.length, "trees and ruins register as solids");
  assert.equal(trees.some((t) => inTowerClearing(t.x, t.z)), false, "no trunks in the open clearing");
  assert.equal(trees.some((t) => approachGap(t.x, t.z)), false, "high-door approach stays clear of trunks");
  assert.ok(ruins.every((r) => Math.hypot(r.x, r.z) > 10), "ruins sit outside the tower foot");
  assert.ok(CLEARING_R < WOODS_INNER && WOODS_INNER < WOODS_OUTER);
});

test("Far Tower architecture is left untouched, and the clearing avoids boxy or ball primitives", () => {
  const art = read("src/game/world3d/towerClearingArt.tsx");
  const data = read("src/game/world3d/towerClearing.ts");
  const life = read("src/game/world3d/fieldLife.tsx");
  assert.match(art, /The Far Tower mesh \(fieldLife.farTowerGeo\) is not edited/);
  assert.equal(/farTowerGeo/.test(art.replace("fieldLife.farTowerGeo", "")), false);
  assert.match(art, /rockGeo/);
  assert.match(art, /fieldRockMaterial/);
  assert.equal(/boxGeometry/i.test(art), false, "no boxy ruin blocks");
  assert.equal(/dodecahedronGeometry/.test(art + data), false);
  assert.match(life, /function farTowerGeo\(\)/);
});

test("story, hints and dialogue point to the West woods, not the middle of the Field", () => {
  const rescue = read("src/game/rescue.ts");
  assert.match(rescue, /West woods/);
  assert.doesNotMatch(rescue, /middle of Numera Field/);
  assert.doesNotMatch(rescue, /middle of the Field/);
  const hint = read("src/game/hint.ts");
  assert.match(hint, /hidden in the West woods/);
  assert.doesNotMatch(hint, /middle of the Field/);
  const dlg = read("src/game/dialogue.ts");
  assert.match(dlg, /The Far Tower stands far out in the West woods/);
  assert.doesNotMatch(dlg, /The Far Tower stands in the middle of the Field/);
  const story = read("src/game/story.ts");
  // NUM-128: the prologue no longer names the tower (its old line was about Pip and the shadow dragon); it must not put it in the Field.
  assert.doesNotMatch(story, /middle of (Numera |the )?Field/);
  const meadow = read("src/game/world3d/meadowArt.tsx");
  assert.match(meadow, /<TowerClearing \/>/);
  assert.match(meadow, /<TowerClearingTrees \/>/);
});
