import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REACH_BACK_S, reachBackPose } from "../src/game/world3d/reachBack.ts";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("reach-back pose: starts and ends at rest, reaches and looks back in the middle, short", () => {
  assert.ok(REACH_BACK_S > 1 && REACH_BACK_S <= 2.5, "short animation");
  assert.deepEqual(reachBackPose(-1), { reach: 0, look: 0, shrug: 0 });
  assert.deepEqual(reachBackPose(REACH_BACK_S), { reach: 0, look: 0, shrug: 0 });
  assert.deepEqual(reachBackPose(99), { reach: 0, look: 0, shrug: 0 });
  const mid = reachBackPose(0.9);
  assert.ok(mid.reach > 0.9, "arm reaches back");
  assert.ok(mid.look > 0.9, "head looks behind");
  assert.ok(reachBackPose(0.1).reach < mid.reach, "eases in");
  assert.ok(reachBackPose(REACH_BACK_S - 0.05).reach < 0.3, "eases out");
});

test("Y with empty hands starts the reach-back, but not while climbing", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /if \(wantSwing && live\.holding === "none" && !live\.climbing && !live\.mounted/);
  assert.match(wc, /live\.reachBackAt = live\.playT/);
  assert.match(wc, /if \(live\.climbing \|\| live\.holding !== "none"\) live\.reachBackAt = -99/);
  assert.ok(read("src/game/world3d/live.ts").includes("reachBackAt: -99"));
  assert.ok(read("src/game/world3d/people/heroProposal.tsx").includes("reachBackPose(live.playT - live.reachBackAt)"));
});
