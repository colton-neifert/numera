// Run 70: villagers idle out of step — stable per id, spread phases, tempo within ±15%.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "idleseed-"));
writeFileSync(join(dir, "t.mjs"), ts.transpileModule(readFileSync("src/game/world3d/idleSeed.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { idleSeed } = await import(pathToFileURL(join(dir, "t.mjs")).href);

test("stable per id, hero/unnamed unchanged", () => {
  assert.deepEqual(idleSeed("oak4"), idleSeed("oak4"));
  assert.deepEqual(idleSeed(undefined), { phase: 0, tempo: 1 });
});

test("a crowd is out of step and within the tempo band", () => {
  const ids = ["oak1", "oak2", "oak3", "oak4", "oak5", "ash", "rook", "tallow", "flint", "quill", "cobb", "lark"];
  const s = ids.map(idleSeed);
  for (const x of s) assert.ok(x.tempo >= 0.85 && x.tempo <= 1.15, String(x.tempo));
  // breathing (sin(phase)) differs: not all within a narrow band
  const b = s.map((x) => Math.sin(x.phase));
  assert.ok(Math.max(...b) - Math.min(...b) > 1, "breath spread " + b.map((v) => v.toFixed(2)));
  assert.ok(new Set(s.map((x) => x.tempo.toFixed(3))).size >= 10, "tempos vary");
});
