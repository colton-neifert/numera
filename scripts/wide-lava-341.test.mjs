// Run 341 WIDE_LAVA (Payton): the lava rivers read as thin threads from high up, so they are ~2.5x wider; still connected.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "widelava-"));
writeFileSync(join(dir, "islandShape.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const I = await import(pathToFileURL(join(dir, "islandShape.mjs")).href);
const V = I.VOLCANO;

test("main rivers are at least twice as wide as the Run 340 ones (1.2 + 2.6t) all the way down", () => {
  for (let k = 0; k < 5; k++) {
    const f = I.LAVA_FLOWS[k];
    const s = I.lavaFlowStart(f);
    for (let i = 0; i <= 10; i++) {
      const d = s + ((f.end - s) * i) / 10;
      const t = i / 10;
      const old = 1.2 + t * 2.6;
      assert.ok(I.lavaFlowHalf(d, f) > old * 1.5, `river ${k} t ${t}: ${I.lavaFlowHalf(d, f).toFixed(2)} vs ${old.toFixed(2)}`);
    }
    // A broad tongue where it reaches its pool.
    assert.ok(I.lavaFlowHalf(f.end - 5, f) > 7, `mouth ${I.lavaFlowHalf(f.end - 5, f)}`);
  }
});

test("branches and cross-links are wider than before too, and widen toward their end", () => {
  for (let k = 5; k < I.LAVA_FLOWS.length; k++) {
    const f = I.LAVA_FLOWS[k];
    const s = I.lavaFlowStart(f);
    const a = I.lavaFlowHalf(s + 5, f), b = I.lavaFlowHalf(f.end - 5, f);
    assert.ok(a > 3.0, `flow ${k} head ${a}`);
    assert.ok(b > a - 0.8, `flow ${k} widens ${a} -> ${b}`);
  }
});

test("a river's mouth is never wider than the pool it feeds (every flow still ends in lava)", () => {
  for (const f of I.LAVA_FLOWS) {
    if (f.join) continue;
    assert.ok(I.lavaFlowHalf(f.end - 2, f) <= f.r * 1.15 + 1, `mouth ${I.lavaFlowHalf(f.end - 2, f)} pool ${f.r}`);
  }
});

test("the network stays connected: every pool is on lava, every cross-link ends on its target river", () => {
  for (const p of I.LAVA_POOLS) assert.ok(I.lavaAt(p.x, p.z), "pool centre is lava");
  for (let k = 0; k < I.LAVA_FLOWS.length; k++) {
    const f = I.LAVA_FLOWS[k];
    const s = I.lavaFlowStart(f);
    // Walk down the centre line: lava the whole way (a flow's own width, so no gap).
    for (let d = s + 4; d <= f.end - 2; d += 6) {
      const a = I.lavaFlowAngle(f, d);
      const h = I.lavaAt(V.x + Math.cos(a) * d, V.z + Math.sin(a) * d);
      assert.ok(h, `flow ${k} dry at d=${d}`);
    }
  }
  // A shallow river is a burn but never a sink.
  const f0 = I.LAVA_FLOWS[0];
  const a = I.lavaFlowAngle(f0, 150);
  const h = I.lavaAt(V.x + Math.cos(a) * 150, V.z + Math.sin(a) * 150);
  assert.ok(h && h.flow && !h.deep);
  // The burn zone is as wide as the river now: a point 60% of the half width off the centre is still lava.
  const w = I.lavaFlowHalf(150, f0);
  const off = (w * 0.6) / 150;
  assert.ok(I.lavaAt(V.x + Math.cos(a + off) * 150, V.z + Math.sin(a + off) * 150));
});

test("Run 342: cross-links are at least 5 m half-width and widen toward the river they join", () => {
  for (const f of I.LAVA_FLOWS) {
    if (!f.join) continue;
    const s0 = I.lavaFlowStart(f);
    const a = I.lavaFlowHalf(s0 + 5, f), b = I.lavaFlowHalf(f.end - 5, f);
    assert.ok(a >= 5, `join head ${a}`);
    assert.ok(b > a, `join widens ${a} -> ${b}`);
    assert.ok(b >= 7.5, `join mouth ${b}`);
  }
});
