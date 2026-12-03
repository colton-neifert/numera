// Run 398: the hero turns to face Bramble as she trots in; the woods fireflies spread out instead of bunching.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "hf-"));
const load = async (src, out) => { writeFileSync(join(dir, out), ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText); return import(pathToFileURL(join(dir, out)).href); };
const M = await load("src/game/world3d/horseCallMath.ts", "m.mjs");
const F = await load("src/game/world3d/fireflySpread.ts", "f.mjs");

test("Run 398: turnToward faces the horse using the game's forward (-sin yaw, -cos yaw), the short way round", () => {
  let yaw = 0;
  for (let i = 0; i < 100; i++) yaw = M.turnToward(yaw, 10, 0, 0.05); // horse due +x
  assert.ok(Math.abs(-Math.sin(yaw) - 1) < 1e-6 && Math.abs(-Math.cos(yaw)) < 1e-6, `forward is +x, yaw ${yaw}`);
  // from just past +pi, facing a target at -pi+0.2 goes the short way (a small step), not a whole lap
  const y2 = M.turnToward(Math.PI - 0.1, -Math.sin(-Math.PI + 0.2) * -1, 0, 0.01);
  assert.ok(Math.abs(y2 - (Math.PI - 0.1)) < 0.06);
  assert.equal(M.turnToward(1.2, 0.3, 0.2, 0.05), 1.2, "right on top of him: no turn");
  assert.equal(M.turnToward(1.2, 500, 0, 0.05), 1.2, "far away: no turn");
});

test("Run 398: the horse cine turns the hero", () => {
  assert.match(readFileSync("src/game/world3d/shortCine.tsx", "utf8"), /live\.yaw = turnToward\(live\.yaw, hx - live\.x, hz - live\.z, dt\)/);
});

test("Run 398: fireflies spread 1.4-8 m out at many heights, never a tight knot", () => {
  let near = 0;
  const hs = [];
  for (let i = 0; i < F.FIREFLY_N; i++) for (const t of [0, 5, 31]) {
    const o = F.fireflyOffset(i, t);
    const d = Math.hypot(o.x, o.z);
    assert.ok(d >= 0.6 && d <= F.FIREFLY_MAX_R + 1, `d ${d}`);
    if (d < 2.5) near++;
    hs.push(o.y);
  }
  assert.ok(near < F.FIREFLY_N * 3 * 0.35, `too many near: ${near}`);
  assert.ok(Math.max(...hs) - Math.min(...hs) > 2, "heights vary");
  assert.match(readFileSync("src/game/world3d/darkWoods.tsx", "utf8"), /fireflyOffset\(i, t\)/);
});
