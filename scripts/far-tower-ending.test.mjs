// Run 253: Onyx final boss, Pip at the top, the crystal and the ending book.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "fte-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "top.mjs"), tx("src/game/farTowerTop.ts"));
const T = await import(pathToFileURL(join(dir, "top.mjs")).href);
const read = (p) => readFileSync(p, "utf8");

test("Pip greets only after Onyx is beaten and you come close; crystal only after", () => {
  assert.equal(T.PIP_LINE, "The magic crystal glows softly.");
  assert.doesNotMatch([T.PIP_LINE, T.PIP_LINE2, T.PIP_WAIT].join(" "), /\bPip\b|Onyx|dragon/i);
  assert.equal(T.onyxBeaten(undefined), false);
  assert.equal(T.onyxBeaten(["tower-warden"]), true);
  assert.equal(T.pipShouldGreet(false, false, 2), false);
  assert.equal(T.pipShouldGreet(true, false, 12), false);
  assert.equal(T.pipShouldGreet(true, false, 5), true);
  assert.equal(T.pipShouldGreet(true, true, 5), false);
  // NUM-128: Pip is gone, so the crystal can be taken as soon as the warden is beaten.
  assert.equal(T.crystalTakeable(true, false, false), true);
  assert.equal(T.crystalTakeable(true, true, false), true);
  assert.equal(T.crystalTakeable(true, true, true), false);
});

test("ending quests add flags, keep old ones; old saves read as not-yet", () => {
  const q = T.endingQuests({ hook: 1 });
  assert.equal(q.hook, 1);
  for (const k of ["foundPip", "towerCrystal", "onyxGood", "leafGlider"]) assert.equal(q[k], 1);
  assert.equal(T.onyxIsGood(undefined), false);
  assert.equal(T.onyxIsGood({}), false);
  assert.equal(T.onyxIsGood(q), true);
});

test("wiring: Onyx is the tower boss, last door needs the boss, ending book exists", () => {
  assert.match(read("src/game/world3d/templeBoss.tsx"), /tower/);
  assert.match(read("src/game/world3d/onyxBoss.tsx"), /Onyx, the Shadow Dragon/);
  const pz = read("src/game/world3d/puzzles.ts");
  assert.match(pz, /twd7[\s\S]{0,200}need: "boss"/);
  assert.match(read("src/game/world3d/field.ts"), /tower-warden/);
  const pages = read("src/game/storybookPages.ts");
  assert.match(pages, /ENDING_PAGES/);
  assert.match(pages, /I knew you'd come!|party/i);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /FarTowerTop/);
  // Bloodless: no blood/gore words in the new files.
  for (const f of ["src/game/world3d/onyxBoss.tsx", "src/game/world3d/farTowerTopArt.tsx", "src/game/storybookPages.ts"]) assert.doesNotMatch(read(f), /\b(blood|gore|kill)\b/i);
});
