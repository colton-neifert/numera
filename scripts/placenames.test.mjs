// Run 384 PLACE_NAMES: reveals are rare (first visit only, cooldown, settle time) and spoiler-free.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "pn-"));
const tr = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "waystoneRules.js"), tr("src/game/world3d/island/waystoneRules.ts"));
writeFileSync(join(dir, "placeNames.js"), tr("src/game/world3d/island/placeNames.ts").replace('"./waystoneRules"', '"./waystoneRules.js"'));
const P = await import(pathToFileURL(join(dir, "placeNames.js")).href);

test("Run 384: Oakstead (home) has no reveal; every other waystone region does", () => {
  assert.ok(!P.PLACES.some((p) => p.id === "oakstead"));
  assert.ok(P.PLACES.length >= 8);
  assert.equal(P.placeAt(12, -96), null);
});

test("Run 384: standing in a region finds it, open ground finds nothing", () => {
  const d = P.PLACES.find((p) => p.id === "dunes");
  assert.equal(P.placeAt(d.x + 40, d.z - 30)?.id, "dunes");
  assert.equal(P.placeAt(d.x + 400, d.z), null);
});

test("Run 384: first visit only, after cooldown and settle", () => {
  const d = P.PLACES.find((p) => p.id === "dunes");
  assert.equal(P.mayReveal(d, {}, 999, 999), true);
  assert.equal(P.mayReveal(d, { [P.placeKey("dunes")]: 1 }, 999, 999), false, "seen once, never again");
  assert.equal(P.mayReveal(d, {}, 10, 999), false, "cooldown");
  assert.equal(P.mayReveal(d, {}, 999, 2), false, "just arrived");
  assert.equal(P.mayReveal(null, {}, 999, 999), false);
});

test("Run 384: names are short plain words, no spoilers", () => {
  for (const p of P.PLACES) {
    assert.ok(p.name.length <= 20, p.name);
    assert.ok(!/veyr|malverak|boss|dragon|king/i.test(p.name), p.name);
  }
});
