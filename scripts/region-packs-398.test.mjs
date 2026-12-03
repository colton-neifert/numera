// Run 398 PACKS: island hoppers come in one small pack of the SAME kind per place, never mixed kinds close together.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "packs-"));
writeFileSync(join(dir, "r.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/regionFoeRules.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const R = await import(pathToFileURL(join(dir, "r.mjs")).href);

test("Run 398: each place has one pack of 2-3 of its own kind, and no more than 10 hoppers overall", () => {
  assert.ok(R.REGION_FOES.length <= 10);
  for (const k of ["ember", "frost", "marsh", "dunes", "pine"]) {
    const l = R.REGION_FOES.filter((f) => f.kind === k);
    assert.ok(l.length >= 2 && l.length <= 3, k);
    for (const a of l) for (const b of l) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) <= R.FOE_PACK_R, `${k} stays together`);
  }
});

test("Run 398: foes of different kinds are never near each other (200 m apart at least)", () => {
  for (const a of R.REGION_FOES) for (const b of R.REGION_FOES) if (a.kind !== b.kind) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 200);
});
test("Run 398: the region foe switch is still exported", () => { assert.equal(R.REGION_FOES_ON, true); });
