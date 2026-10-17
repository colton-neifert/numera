// Run 50: sword swing curve has anticipation, a cut, follow-through past the arc, and recovery toward guard.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "swing-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/world3d/swingCurve.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { swingCurve } = await import(pathToFileURL(join(dir, "s.mjs")).href);

test("swing phases", () => {
  assert.equal(swingCurve(0.24).wind, 1); // full wind-up
  assert.equal(swingCurve(0.1).ease, 0); // no cut during anticipation
  assert.ok(Math.abs(swingCurve(0.56).ease - 1) < 1e-9); // arc complete
  assert.ok(swingCurve(0.68).ease > 1.05); // follow-through overshoot
  assert.ok(swingCurve(1).ease < 0.6 && swingCurve(1).ease > 0.5); // recovered partway to guard
  let prev = swingCurve(0.7).ease;
  for (let t = 0.72; t <= 1; t += 0.02) { const e = swingCurve(t).ease; assert.ok(e <= prev + 1e-9); prev = e; } // smooth return, no snap back up
});
