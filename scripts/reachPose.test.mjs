// Run 57: hands reach for chests and doors — the curves start from a hang and end where the old snap pose was.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "reach-"));
writeFileSync(join(dir, "r.mjs"), ts.transpileModule(readFileSync("src/game/world3d/reachPose.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { chestReach, doorReach, CHEST_REACH_END } = await import(pathToFileURL(join(dir, "r.mjs")).href);

test("chest: hang, reach low to the lid, lift with it", () => {
  assert.ok(Math.abs(chestReach(0).arm + 0.15) < 1e-9);
  const low = chestReach(0.3);
  // Run 87: forward is +pitch (the hero faces -z) and leaning over the lid is -pitch.
  assert.ok(Math.abs(low.arm - 0.95) < 1e-9 && low.lean < -0.25 && low.knee > 0.35);
  const top = chestReach(CHEST_REACH_END);
  assert.ok(top.arm > 2 && top.lean > -0.1 && top.knee === 0);
  for (let t = 0; t < CHEST_REACH_END; t += 0.05) assert.ok(chestReach(t + 0.05).arm >= chestReach(t).arm - 1e-9, "arms only rise");
});

test("door: palms rise to the old push pose", () => {
  assert.ok(Math.abs(doorReach(0).arm + 0.15) < 1e-9);
  assert.ok(Math.abs(doorReach(0.25).arm - 1.47) < 1e-9 && doorReach(0.25).lean < 0);
  assert.ok(doorReach(0.12).arm < 1.47 && doorReach(0.12).arm > -0.15);
});
