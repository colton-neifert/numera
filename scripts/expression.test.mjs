// expression: 12 named states + neutral all map to drawn parts; per-id eyes are stable and varied.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "expr-"));
const tr = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "npcBody.mjs"), tr("src/game/world3d/npcBody.ts"));
writeFileSync(join(dir, "e.mjs"), tr("src/game/world3d/expression.ts").replace('"./npcBody"', '"./npcBody.mjs"'));
const e = await import(pathToFileURL(join(dir, "e.mjs")).href);

test("every brief expression has distinct parts", () => {
  assert.equal(e.EXPRESSIONS.length, 14); // Run 37 added "forced" (brave smile)
  const seen = new Set(e.EXPRESSIONS.map((x) => JSON.stringify(e.exprFace(x))));
  assert.equal(seen.size, 14);
  assert.equal(e.lineExpr("I am fine. Really."), "forced");
  assert.equal(e.lineExpr("The house is empty now."), "sad");
  // Run 46: sad beats fear unless the line is about danger.
  assert.equal(e.lineExpr("I am afraid of being like the house past the south rise. Empty, and nobody even wonders."), "sad");
  assert.equal(e.lineExpr("I am scared the wolves will attack and we get lost."), "worried");
  assert.equal(e.lineExpr("Cold forge. That is my nightmare."), "sad");
  assert.equal(e.lineExpr("The thing I am scared of is freezing."), "worried");
  assert.equal(e.moodExpr("laugh"), "laughing");
  assert.equal(e.moodExpr("idle"), undefined);
});

test("per-id eyes stable and varied", () => {
  assert.deepEqual(e.npcEyes("oak1"), e.npcEyes("oak1"));
  const ids = Array.from({ length: 20 }, (_, i) => "v" + i);
  assert.ok(new Set(ids.map((i) => JSON.stringify(e.npcEyes(i)))).size >= 3);
  assert.ok(new Set(ids.map((i) => e.npcIris(i))).size >= 3);
  assert.equal(e.npcIris("x", "#123456"), "#123456");
});
