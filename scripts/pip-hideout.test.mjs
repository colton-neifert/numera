import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TREE_AT } from "../src/game/world3d/darkWoodsData.ts";
import {
  TREE_AT as HIDE_TREE, HIDE_QUEST, HIDE_PAY, HIDE_JOURNAL, HIDE_LOOK, HIDE_LOOK_PAY,
  TREE_YAW, TRUNK_R, LOOKOUT_H, LOOKOUT_OUT, DOOR_Z, DOOR_HINT, KNOCK_NOTE,
  JOURNAL_FROM, JOURNAL_LINES, HATCH_HINT, HIDE_LINE, HIDE_TIMING,
  treeToTower, lookoutWorld, doorWorld,
  hidePark, hideCam, canSkipHide, doorSwing, pushKnock, knockPairOk, knockPauseOk,
  openTrunkSolids, closedTrunkSolid, lookoutRect, onLookout, FAR_TOWER_AT,
  hideoutFootprint, FOOTPRINT_R, FLOOR_R, FLOOR_Y,
} from "../src/game/world3d/pipHideout.ts";

test("hideout flags are new keys and do not collide", () => {
  assert.equal(HIDE_QUEST, "pipHideoutOpen");
  assert.equal(HIDE_PAY, "pip-hideout");
  assert.equal(HIDE_JOURNAL, "pip-journal");
  assert.equal(HIDE_LOOK, "pip-lookout");
  assert.equal(HIDE_LOOK_PAY, "pip-lookout");
  const keys = [HIDE_QUEST, HIDE_PAY, HIDE_JOURNAL, HIDE_LOOK, "pipHideoutCine"];
  assert.equal(new Set(keys).size, keys.length);
  const reserved = new Set(["onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "mossFireflies", "woods-ruins"]);
  for (const k of keys) assert.equal(reserved.has(k), false, k);
});

test("forgiving knock-knock, pause, knock opens, sloppy timing still works", () => {
  let s = pushKnock([], 1.0);
  assert.equal(s.opened, false);
  s = pushKnock(s.times, 1.35);
  assert.equal(s.opened, false);
  s = pushKnock(s.times, 2.2);
  assert.equal(s.opened, true);
  assert.deepEqual(s.times, []);
});

test("knock windows reject a triple-tap and a too-long pause", () => {
  // three quick taps: pause too short
  let s = pushKnock([], 1);
  s = pushKnock(s.times, 1.2);
  s = pushKnock(s.times, 1.35);
  assert.equal(s.opened, false);
  // first pair too slow (like three slow knocks)
  s = pushKnock([], 1);
  s = pushKnock(s.times, 2.0);
  s = pushKnock(s.times, 2.8);
  assert.equal(s.opened, false);
  assert.equal(knockPairOk(0.1), false);
  assert.equal(knockPairOk(0.4), true);
  assert.equal(knockPauseOk(0.3), false);
  assert.equal(knockPauseOk(1.0), true);
});

test("stale knocks expire so a later pattern can still open", () => {
  let s = pushKnock([], 1);
  s = pushKnock(s.times, 1.3);
  s = pushKnock(s.times, 5.0); // first two expired
  assert.equal(s.opened, false);
  s = pushKnock(s.times, 5.35);
  s = pushKnock(s.times, 6.2);
  assert.equal(s.opened, true);
});

test("journal tells about the strange light at the Far Tower (NUM-128: no Pip)", () => {
  assert.equal(JOURNAL_FROM, "Old Journal");
  assert.equal(JOURNAL_LINES.length, 4);
  const text = JOURNAL_LINES.join(" ");
  assert.match(text, /Day 1/);
  assert.match(text, /Day 4/);
  assert.match(text, /strange light/i);
  assert.match(text, /Far Tower/);
  assert.doesNotMatch(text, /\bPip\b/);
  assert.doesNotMatch(KNOCK_NOTE, /\bPip\b/);
  assert.match(KNOCK_NOTE, /knock twice/i);
  assert.match(HATCH_HINT, /crystal cave/i);
  assert.match(DOOR_HINT, /••/);
});

test("lookout sits toward the Far Tower and high enough to see it", () => {
  const dir = treeToTower();
  assert.ok(dir.L > 100, "tower should be a long way off, got " + dir.L);
  const look = lookoutWorld();
  const vx = look.x - TREE_AT.x;
  const vz = look.z - TREE_AT.z;
  const dot = vx * dir.ux + vz * dir.uz;
  assert.ok(dot > 5, "lookout should jut toward the tower, dot=" + dot);
  assert.ok(LOOKOUT_H >= 8, "lookout should clear the pines");
  assert.equal(FAR_TOWER_AT.x, -188);
  assert.equal(FAR_TOWER_AT.z, -12);
  const rect = lookoutRect(4);
  assert.ok(rect.top === 4 + LOOKOUT_H);
  assert.ok(onLookout(look.x, look.z, 4 + LOOKOUT_H, 4));
  assert.equal(onLookout(TREE_AT.x, TREE_AT.z, 4, 4), false);
});

test("open trunk solids leave a doorway on the door side", () => {
  const closed = closedTrunkSolid();
  assert.equal(closed.length, 1);
  const open = openTrunkSolids();
  assert.ok(open.length >= 6);
  const door = doorWorld();
  for (const s of open) {
    const d = Math.hypot(s.x - door.x, s.z - door.z);
    assert.ok(d > s.r + 0.35, "solid too close to the door " + d);
  }
});

test("door cine helpers are short and skippable", () => {
  assert.equal(canSkipHide(0.2), false);
  assert.equal(canSkipHide(0.41), true);
  assert.equal(doorSwing(0.4), 0);
  assert.ok(doorSwing(HIDE_TIMING.doorDone) > 2);
  const park = hidePark();
  const door = doorWorld();
  const d = Math.hypot(park.x - door.x, park.z - door.z);
  assert.ok(d > 2 && d < 5, "park in front of the door, d=" + d);
  const cam = hideCam(4, 1);
  assert.ok(cam.y > 4);
});

test("hideout art and cine avoid box and ball primitives and Nintendo names", () => {
  const files = [
    "src/game/world3d/pipHideout.ts",
    "src/game/world3d/pipHideoutArt.tsx",
    "src/game/world3d/pipHideoutCine.tsx",
  ];
  const banned = /zelda|link|ganon|navi|hyrule|epona|kokiri|sheikah|mipha|veyr/i;
  for (const f of files) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(/boxGeometry/i.test(text), false, "box in " + f);
    assert.equal(/sphereGeometry/i.test(text), false, "sphere in " + f);
    assert.equal(banned.test(text), false, f);
  }
});

test("waystone leaves the hide cine alone and lets you skip it after 0.4s", () => {
  const text = readFileSync(new URL("../src/game/world3d/waystone.tsx", import.meta.url), "utf8");
  assert.match(text, /kind === "hide"\) return;/);
  assert.match(text, /kind === "hide"\) return c\.t > 0\.4/);
});

test("tree stays at the run214 woods spot", () => {
  assert.equal(TREE_AT.x, -90);
  assert.equal(TREE_AT.z, -145);
  assert.deepEqual(HIDE_TREE, TREE_AT);
  assert.equal(TREE_YAW, -0.5);
  assert.ok(TRUNK_R > 2.2);
  assert.ok(DOOR_Z > 2.4);
  assert.ok(LOOKOUT_OUT > 5);
});

test("hideout footprint covers the tree and floor, not the far meadow", () => {
  assert.equal(hideoutFootprint(TREE_AT.x, TREE_AT.z), true);
  assert.equal(hideoutFootprint(TREE_AT.x + 3.5, TREE_AT.z), true);
  assert.equal(hideoutFootprint(TREE_AT.x + FOOTPRINT_R + 0.2, TREE_AT.z), false);
  assert.equal(hideoutFootprint(0, 0), false);
  assert.ok(FOOTPRINT_R > TRUNK_R);
  assert.ok(FLOOR_R > 2.5 && FLOOR_R < 3.2, "floor should seal under the inner wall");
  assert.ok(FLOOR_Y > 0.05 && FLOOR_Y < 0.4);
});

test("door cine at late t looks into the room, not at the door slab", () => {
  const door = doorWorld();
  const cam = hideCam(4, 2.4);
  const lookToTree = Math.hypot(cam.lx - TREE_AT.x, cam.lz - TREE_AT.z);
  const lookToDoor = Math.hypot(cam.lx - door.x, cam.lz - door.z);
  assert.ok(lookToTree < TRUNK_R, "look should land inside the trunk, got " + lookToTree);
  assert.ok(lookToTree < lookToDoor, "look should be closer to the room than the door");
  const camToTree = Math.hypot(cam.x - TREE_AT.x, cam.z - TREE_AT.z);
  assert.ok(camToTree > TRUNK_R, "camera stays outside the trunk");
});

test("hideout art is a warm lived-in room with recognizable props", () => {
  const art = readFileSync(new URL("../src/game/world3d/pipHideoutArt.tsx", import.meta.url), "utf8");
  for (const needle of [
    "quiltTex", "rugTex", "windowTex", "glowDiscTex",
    "HangingLantern", "RoundWindow", "SnackBasket", "DeskJournal",
    "HatOnPeg", "pointLight", "FLOOR_R", "FLOOR_Y",
  ]) {
    assert.ok(art.includes(needle), "missing " + needle);
  }
  assert.match(art, /kind: "metal"/);
  assert.match(art, /trapdoor|iron ring|pull ring/i);
  const grass = readFileSync(new URL("../src/game/world3d/lush/grass.tsx", import.meta.url), "utf8");
  const grid = readFileSync(new URL("../src/game/world3d/lush/grid.ts", import.meta.url), "utf8");
  const woods = readFileSync(new URL("../src/game/world3d/darkWoods.tsx", import.meta.url), "utf8");
  const life = readFileSync(new URL("../src/game/world3d/fieldLife.tsx", import.meta.url), "utf8");
  assert.match(grass, /hideoutFootprint/);
  assert.match(grid, /hideoutFootprint/);
  assert.match(woods, /hideoutFootprint/);
  assert.match(life, /hideoutFootprint/);
});
