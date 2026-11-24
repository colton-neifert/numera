// Brief 20 phase 4: Waystone Hollow shape (pure): its zone sits far off the map, clear of the other realms, and every
// spot in it (spawn, stone, Garrow, wolves, camp) is inside the walkable clearing.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "way-"));
writeFileSync(join(dir, "islandShape.mjs"), "export const ISLAND_ON = false;\n");
const load = async (f, n) => {
  const src = readFileSync(f, "utf8").replaceAll("./island/islandShape", pathToFileURL(join(dir, "islandShape.mjs")).href);
  writeFileSync(join(dir, n), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, n)).href);
};
const w = await load("src/game/world3d/waystoneShape.ts", "w.mjs");
const d = await load("src/game/world3d/deepShape.ts", "d.mjs");
const m = await load("src/game/world3d/marketShape.ts", "m.mjs");

test("the Hollow's zone is its own (no overlap with Deepwood or the Market)", () => {
  assert.ok(w.inWayZone(w.WAY.x, w.WAY.z));
  for (const [x, z] of [[w.WAY.x - 59, w.WAY.z - 59], [w.WAY.x + 59, w.WAY.z + 59], [w.WAY.x, w.WAY.z]]) {
    assert.equal(d.inDeepZone(x, z), false);
    assert.equal(m.inMarketZone(x, z), false);
  }
  for (const g of d.GLADES) assert.equal(w.inWayZone(g.x, g.z), false);
  assert.equal(w.inWayZone(m.MARKET.x, m.MARKET.z), false);
  assert.equal(w.inWayZone(0, 0), false);
});

test("spawn, stone, Garrow, wolves and camp all sit inside the clearing", () => {
  const r = (p) => Math.hypot(p.x - w.WAY.x, p.z - w.WAY.z);
  for (const p of [w.WAY_STONE, w.GARROW_AT, w.WAY_FIRE, w.WAY_LOG, w.WAY_BEDROLL, ...w.WAY_WOLVES]) assert.ok(r(p) < w.WAY_R - 1, JSON.stringify(p));
  // the way-in spot is in the south slot (walk-through carries him ~3.4 m into the clearing)
  assert.ok(w.WAY_SPAWN.z < w.WAY.z - w.WAY_R + 0.5 && Math.abs(w.WAY_SPAWN.x - w.WAY.x) < w.WAY_GAP_HALF);
  assert.ok(w.WAY_SPAWN.z + 3.4 > w.WAY.z - w.WAY_R + 1, "walks clear of the slot");
  assert.ok(w.inWayZone(w.WAY_SPAWN.x, w.WAY_SPAWN.z));
});
