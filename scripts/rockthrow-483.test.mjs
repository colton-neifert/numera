// Run 483 ROCK_THROW (Kal t1408u): unarmed soldiers, or soldiers with the hero up high, dig up a rock and throw it.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "rock483-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { CAMPS } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const dt = 1 / 60;
const camp = CAMPS.find((c) => c.id === "rb1");
const hero = (x, z, y = 0) => ({ x, z, y, noise: 0, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true });
function run(s, h, secs) {
  const evs = [];
  const states = new Set();
  for (let t = 0; t < secs; t += dt) {
    evs.push(...B.stepSoldier(s, dt, h, { canAttack: true, solid: null }));
    states.add(s.st);
  }
  return { evs, states };
}

test("an unarmed soldier digs and throws a rock, with a wind-up before the throw", () => {
  const i = camp.tiers.findIndex((_, k) => B.makeSoldier(camp, k, 1.3).laid);
  const s = B.makeSoldier(camp, i, 1.3);
  B.takeLaidWeapon(s);
  const h = hero(s.x + Math.sin(s.yaw) * 7, s.z + Math.cos(s.yaw) * 7);
  const { evs, states } = run(s, h, 7);
  assert.ok(states.has("dig") && states.has("hurl"));
  assert.ok(evs.some((e) => e.k === "dig"));
  assert.ok(evs.filter((e) => e.k === "throwRock").length >= 1);
  assert.ok(B.DIG_S + B.HURL_S * 0.6 >= 1, "time to dodge");
  assert.equal(B.ROCK_DMG, 1);
});

test("a hero up high gets rocks; an armed soldier with the hero on the ground does not throw", () => {
  const j = camp.tiers.findIndex((_, k) => { const m = B.makeSoldier(camp, k, 1.3); return !m.laid && !m.sleeper && !m.archer; }); // NUM-165: rb1-0 is now an archer
  const hi = B.makeSoldier(camp, j, 1.3);
  const up = run(hi, hero(hi.x + Math.sin(hi.yaw) * 6, hi.z + Math.cos(hi.yaw) * 6, 3), 7);
  assert.ok(up.evs.some((e) => e.k === "throwRock"), "high hero");
  const lo = B.makeSoldier(camp, j, 1.3);
  const flat = run(lo, hero(lo.x + Math.sin(lo.yaw) * 6, lo.z + Math.cos(lo.yaw) * 6, 0), 7);
  assert.ok(!flat.evs.some((e) => e.k === "throwRock"), "ground hero");
});
