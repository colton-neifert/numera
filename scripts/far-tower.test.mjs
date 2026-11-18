// Run 252: Far Tower inside (new WorldId "tower") - wiring + save-safety checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "ft-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "templePlan.mjs"), tx("src/game/templePlan.ts"));
writeFileSync(join(dir, "farDoor.mjs"), tx("src/game/world3d/farDoor.ts").replace(/from "\.\.\/templePlan"/g, 'from "./templePlan.mjs"'));
writeFileSync(join(dir, "dungeonLayout.mjs"), tx("src/game/world3d/dungeonLayout.ts"));
const F = await import(pathToFileURL(join(dir, "farDoor.mjs")).href);
const L = await import(pathToFileURL(join(dir, "dungeonLayout.mjs")).href);
const read = (p) => readFileSync(p, "utf8");
const ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];

test("tower is a WorldId with empty save maps, but not a temple or in WORLD_ORDER", () => {
  assert.match(read("src/game/types.ts"), /\| "tower";/);
  assert.match(read("src/game/saves.ts"), /tower: \[\],\n\} as Record<WorldId, string\[\]>/);
  assert.match(read("src/game/saves.ts"), /defeated: \{ \.\.\.EMPTY_MAP, \.\.\.data\.defeated \}/);
  const content = read("src/game/content.ts");
  const order = content.slice(content.indexOf("export const WORLD_ORDER"), content.indexOf("];", content.indexOf("export const WORLD_ORDER")));
  assert.doesNotMatch(order, /tower/);
  assert.match(content, /name: "The Far Tower"/);
  assert.doesNotMatch(read("src/game/templePlan.ts"), /"tower"/);
});

test("8 floors; door opens only with all 8 marks and then leads inside", () => {
  assert.equal(L.dungeonRoomCount("tower"), 8);
  for (let i = 0; i < 8; i++) assert.equal(F.farDoorEnters(ORDER.slice(0, i)), false);
  assert.equal(F.farDoorEnters(ORDER), true);
  assert.ok(F.FD_ENTER_AT > F.FD_TIMING.open && F.FD_ENTER_AT < F.FD_TIMING.end);
  const out = F.towerOutSpot();
  assert.ok(Math.hypot(out.x - F.FD_TOWER.x, out.z - F.FD_TOWER.z) > 10);
  assert.doesNotMatch(F.farDoorLines(ORDER).hint, /next update/);
  const art = read("src/game/world3d/farDoorArt.tsx");
  assert.match(art, /to: "tower"/);
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.equal((wc.match(/worldId === "tower"\) \{ const o = towerOutSpot\(\)/g) ?? []).length, 2);
});

test("floor puzzles: push-block, light mirrors, math lock, timed lever, shadow floors, shut top door", () => {
  const p = read("src/game/world3d/puzzles.ts");
  for (const need of ["plates", "eyes", "pads", "switch", "trap", "boss"]) assert.match(p, new RegExp(`id: "twd\\d?", x: 0, z: splitZ\\(\\d\\), w: 8.8, need: "${need}"`));
  assert.match(p, /padOrder: \[3, 4, 12\]/);
  assert.match(p, /timed: TOWER_TIMED_SECONDS/);
  assert.match(p, /rt\.opened\.add\("timed"\)/);
  const f = read("src/game/world3d/field.ts");
  assert.match(f, /kind: "shadowfang"/);
  assert.match(f, /if \(world === "tower"\) \{/);
  assert.match(read("src/game/world3d/emberBat.tsx"), /TOWER_BAT_LANES/);
});
