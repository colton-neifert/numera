// Run 177 DUNGEON_ID: pure signature-room rules (grave path + lake basin).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "sig-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/world3d/templeSig.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const S = await import(pathToFileURL(join(dir, "s.mjs")).href);

test("grave: path stones are walkable; the pit falls away", () => {
  const mid = S.GRAVE_PATH[4];
  assert.equal(S.graveFloor(mid.x, mid.z), 0);
  assert.ok(S.graveFloor(18, -140) < -2);
});

test("grave: reveal grows with lantern and stays lit when solved", () => {
  assert.ok(S.graveReveal(1.0, false, false) > S.graveReveal(8, false, false));
  assert.equal(S.graveReveal(40, false, true), 1);
  assert.ok(S.graveReveal(6, true, false) > S.graveReveal(6, false, false));
});

test("lake: raft floats; deep basin drops; drained bed is walkable", () => {
  assert.ok(S.onRaft(S.RAFT.x, S.RAFT.z));
  assert.ok(S.tooDeep(S.WATER_HIGH, S.BASIN.bed));
  assert.equal(S.lakeFloor(0, -140, S.WATER_LOW), S.BASIN.bed);
  assert.ok(S.lakeFloor(S.RAFT.x, S.RAFT.z, S.WATER_HIGH) > -0.5);
});

test("sigHoles cut floor for grave and lake only so far", () => {
  assert.equal(S.sigHoles("grave").length, 1);
  assert.equal(S.sigHoles("lake").length, 1);
  assert.equal(S.sigHoles("waste").length, 0);
});

test("sigWalls always include the chamber sides for a sig world", () => {
  assert.ok(S.sigWalls("grave").length >= 2);
  assert.equal(S.sigWalls("meadow").length, 0);
});
