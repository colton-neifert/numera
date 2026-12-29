// Run 483 INSTANT_ALERT (Kal t1407u): a hero who runs right up in plain view gets the "!" at once.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "alert483-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { CAMPS } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);

function setup(campId, idx) {
  const camp = CAMPS.find((c) => c.id === campId);
  const s = B.makeSoldier(camp, idx, 1.3);
  s.st = "sit";
  return s;
}
const heroAt = (s, dist, ang = 0, extra = {}) => ({
  x: s.x + Math.sin(s.yaw + ang) * dist, z: s.z + Math.cos(s.yaw + ang) * dist, y: 0, noise: 1, crouch: false,
  shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true, ...extra,
});
const step = (s, h) => B.stepSoldier(s, 1 / 60, h, { canAttack: true, solid: null });

test("instant !: close, in front, standing, clear sight -> alerted on the first frame", () => {
  const s = setup("rb1", 0);
  const ev = step(s, heroAt(s, 3.5));
  assert.ok(s.alerted);
  assert.ok(ev.some((e) => e.k === "alert"));
});

test("gradual ?: far, to the side, behind, crouched or blocked keeps the build-up", () => {
  for (const [dist, ang, extra] of [[9, 0, {}], [3.5, 1.4, {}], [3.0, Math.PI, {}], [3.5, 0, { crouch: true }], [3.5, 0, { los: false }]]) {
    const s = setup("rb1", 0);
    step(s, heroAt(s, dist, ang, extra));
    assert.ok(!s.alerted, JSON.stringify([dist, ang, extra]));
  }
  const far = setup("rb1", 0);
  step(far, heroAt(far, 9));
  assert.ok(far.meter >= 0, "meter still used");
});

test("sleepers are not instantly alerted, and giants see clearly a bit farther", () => {
  const camp = CAMPS.find((c) => c.id === "rb1");
  const sleeper = B.makeSoldier(camp, camp.sleeper, 1.3);
  sleeper.st = "sleep";
  step(sleeper, heroAt(sleeper, 3));
  assert.ok(!sleeper.alerted);
  const g = setup("rbG", 0);
  assert.equal(g.variant, "giant");
  step(g, heroAt(g, 5.3));
  assert.ok(g.alerted, "giant at 5.3 m");
  const n = setup("rb1", 0);
  step(n, heroAt(n, 5.3));
  assert.ok(!n.alerted, "normal at 5.3 m");
});
