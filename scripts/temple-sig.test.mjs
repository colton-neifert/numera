// Run 177 DUNGEON_ID: pure signature-room rules (all ten SIG worlds).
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

test("waste: pads are firm; soft sand sinks; hard sand levels the pit", () => {
  const p = S.WASTE_PADS[0];
  assert.equal(S.wasteFloor(p.x, p.z, false), 0);
  assert.ok(S.wasteFloor(18, -140, false) < 0);
  assert.equal(S.wasteFloor(18, -140, true), 0);
});

test("fen: boardwalk is level; side channel is shallow; gates open by mask", () => {
  assert.equal(S.fenFloor(0, -140), 0);
  assert.ok(S.fenFloor(12, -140) < 0);
  assert.equal(S.fenGateOpen(0, 0, false), false);
  assert.equal(S.fenGateOpen(0, 1, false), true);
});

test("spire: warm beams are solid; cracks fall unless on a beam", () => {
  assert.ok(S.onSpireWarm(0, -130));
  assert.equal(S.spireFloor(0, -130), 0);
  const c = S.SPIRE_CRACKS[0];
  assert.ok(S.spireFloor(c.x, c.z) < -2);
});

test("hollow: stones are solid; lava gutters fall; gates open in order", () => {
  assert.ok(S.onHollowStone(0, -128));
  assert.equal(S.hollowFloor(0, -128), 0);
  assert.ok(S.hollowFloor(18, -140) < -2);
  assert.equal(S.hollowGateOpen(0, 0, false), false);
  assert.equal(S.hollowGateOpen(0, 1, false), true);
});

test("vault: chasm falls until the bridge is down", () => {
  assert.ok(S.vaultFloor(0, -140, false) < -2);
  assert.equal(S.vaultFloor(0, -140, true), 0);
  assert.ok(S.vaultFloor(10, -140, true) < -2);
});

test("echo: barrier stays until the choir finishes", () => {
  assert.equal(S.echoBarrierUp(0, false), true);
  assert.equal(S.echoBarrierUp(S.ECHO_ORDER.length, false), false);
  assert.equal(S.echoBarrierUp(0, true), false);
});

test("ridge: cover is calm; open spans are gale", () => {
  assert.ok(S.inRidgeCover(S.RIDGE_COVER[0].x, S.RIDGE_COVER[0].z));
  assert.equal(S.inRidgeGale(S.RIDGE_COVER[0].x, S.RIDGE_COVER[0].z), false);
  assert.ok(S.inRidgeGale(0, -140));
});

test("grove: plugs clear by mask; roots always wall", () => {
  assert.equal(S.grovePlugOpen(0, 0, false), false);
  assert.equal(S.grovePlugOpen(0, 1, false), true);
  assert.ok(S.GROVE_ROOTS.length >= 3);
});

test("sigHoles cut floor for pit worlds; ridge/echo/grove stay solid", () => {
  assert.equal(S.sigHoles("grave").length, 1);
  assert.equal(S.sigHoles("lake").length, 1);
  assert.equal(S.sigHoles("waste").length, 1);
  assert.equal(S.sigHoles("vault").length, 1);
  assert.ok(S.sigHoles("spire").length >= 3);
  assert.ok(S.sigHoles("hollow").length >= 1);
  assert.ok(S.sigHoles("fen").length >= 2);
  assert.equal(S.sigHoles("ridge").length, 0);
  assert.equal(S.sigHoles("echo").length, 0);
  assert.equal(S.sigHoles("grove").length, 0);
});

test("sigWalls always include the chamber sides for every sig world", () => {
  for (const w of S.SIG_WORLDS) assert.ok(S.sigWalls(w).length >= 2, w);
  assert.equal(S.sigWalls("meadow").length, 0);
});

test("SIG_ATMOS covers all ten signature worlds", () => {
  for (const w of S.SIG_WORLDS) assert.ok(S.SIG_ATMOS[w], w);
});
