// NUM-122: villager defensive arm poses (Run 452 TODO).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defendPoseOf, isDefending, react, reactSay } from "../src/game/world3d/reactions.ts";

test("defend pose is stable per villager and both poses are used", () => {
  const ids = ["nora", "tuck", "pax", "gus", "hilda", "wren", "brant", "nell", "dot"];
  const seen = new Set();
  for (const id of ids) {
    const p = defendPoseOf(id);
    assert.ok(p === "out" || p === "face");
    assert.equal(defendPoseOf(id), p);
    seen.add(p);
  }
  assert.equal(seen.size, 2);
});

test("a startled reaction counts as defending; happy / mad do not", () => {
  assert.equal(isDefending("zz1"), false);
  react("zz1", "slash", 100, false, () => 0);
  assert.equal(reactSay.zz1.mood, "surprised");
  assert.equal(isDefending("zz1"), true);
  reactSay.zz2 = { text: "x", mood: "mad", left: 1 };
  assert.equal(isDefending("zz2"), false);
});

test("actors use the defensive poses for scared / surprised villagers", () => {
  const src = readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
  assert.match(src, /defendPoseOf\(moodId\) === "face"/);
  assert.match(src, /const defending = isDefending\(moodId\)/);
  assert.doesNotMatch(src, /Startle: hands snap up in front of the chest/);
});
