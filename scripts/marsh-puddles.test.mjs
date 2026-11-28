// Run 338: real still-water puddles in the rainy marsh's flat low spots.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "marsh-"));
writeFileSync(join(dir, "i.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const I = await import(pathToFileURL(join(dir, "i.mjs")).href);

test("Run 338: the rainy marsh has a handful of real still-water puddles in low spots", () => {
  const puds = I.marshPuddles();
  assert.ok(puds.length >= 12 && puds.length <= 22, `count ${puds.length}`);
  const S = I.CLIMATE_SPOTS.rain;
  const seen = new Set();
  for (const p of puds) {
    const d = Math.hypot(p.x - S.x, p.z - S.z);
    assert.ok(d < S.rOut, "inside the marsh");
    assert.ok(p.y > I.SEA_Y + 1, "above the sea");
    assert.ok(p.rx >= 2 && p.rx <= 6.5 && p.rz >= 1.8 && p.rz <= 6, `size ${p.rx} ${p.rz}`);
    assert.ok(I.marshPuddleW(p.x, p.z) > 0.7, "on a wet patch");
    assert.equal(I.lavaAt(p.x, p.z), null);
    const key = `${p.x},${p.z}`;
    assert.ok(!seen.has(key), "unique");
    seen.add(key);
    for (const o of puds) {
      if (o === p) continue;
      assert.ok(Math.hypot(p.x - o.x, p.z - o.z) > 12, "spread out");
    }
  }
});
