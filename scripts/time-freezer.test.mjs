// Run 254: Clock Tower's Time Freezer (temple plan tool 8).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "tf-"));
writeFileSync(join(dir, "tf.mjs"), ts.transpileModule(readFileSync("src/game/timeFreeze.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const T = await import(pathToFileURL(join(dir, "tf.mjs")).href);
const read = (f) => readFileSync(f, "utf8");

test("the Time Freezer is a new quest flag: old saves and new games start without it", () => {
  assert.equal(T.TF_QUEST, "timeFreezer");
  assert.equal(T.hasTimeFreezer(undefined), false);
  assert.equal(T.hasTimeFreezer({ goggles: 1, flippers: 1 }), false);
  assert.equal(T.hasTimeFreezer({ timeFreezer: 1 }), true);
});

test("near monsters freeze, far ones do not; bosses only for a short moment; a longer freeze is kept", () => {
  const foes = { "n-fang1": { x: 3, z: 0 }, "n-far": { x: 60, z: 0 }, "tower-warden": { x: 0, z: 5 } };
  const f = T.freezeUntil(foes, 0, 0, 100, { "n-fang1": 200 });
  assert.equal(f["n-far"], undefined);
  assert.equal(f["tower-warden"], 100 + T.TF_BOSS_SECONDS);
  assert.equal(f["n-fang1"], 200);
  const g = T.freezeUntil(foes, 0, 0, 100);
  assert.equal(g["n-fang1"], 100 + T.TF_SECONDS);
  assert.ok(T.TF_BOSS_SECONDS < T.TF_SECONDS && T.TF_COOLDOWN > T.TF_SECONDS);
});

test("wind-up and the timed lever pause", () => {
  assert.equal(T.windUpLeft(110, 104), 6);
  assert.equal(T.windUpLeft(110, 120), 0);
  assert.equal(T.timedStep(5, 0.5, true), 5);
  assert.equal(T.timedStep(5, 0.5, false), 4.5);
  const p = read("src/game/world3d/puzzles.ts");
  assert.match(p, /if \(!rt\.holdTime\) rt\.timedT -= dt;/);
  assert.match(read("src/game/world3d/puzzleLayer.tsx"), /rt\.holdTime = live\.timeFreezeUntil > live\.playT;/);
});

test("Clock Tower big chest, C button (code appended so old C slots keep their items), HUD", () => {
  const p = read("src/game/world3d/puzzles.ts");
  assert.match(p, /id: "spt", x: 18\.2, z: roomZ\(2\) \+ 4, need: "none", coins: 0, item: "freeze"/);
  assert.match(p, /"goggles", "freeze"\]\)/);
  const c = read("src/game/cButtons.ts");
  assert.match(c, /\["axe", "bow", "sling", "boom", "bomb", "pole", "bottle", "ocarina", "hook", "fire", "freeze", "grow", "light", "dash", "spark"\] as const/);
  assert.match(c, /case "freeze": return \(g\.quests\?\.timeFreezer \?\? 0\) >= 1;/);
  const w = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(w, /g\.setQuest\(TF_QUEST, 1\);\s*autoAssignC\("freeze"\);/);
  assert.match(read("src/game/components/ItemCluster.tsx"), /freeze: "Time Freezer"/);
  assert.match(read("src/game/components/Backpack.tsx"), /name: "Time Freezer"/);
  assert.match(read("src/game/screens/OverworldScreen.tsx"), /<TimeFreezeTint \/>/);
  assert.match(read("src/game/items.ts"), /freeze: \{ title: "You got the Time Freezer!"/);
});
