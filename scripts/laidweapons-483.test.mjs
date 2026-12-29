// Run 483 LAID_WEAPONS (Kal t1408u): some sitting soldiers lay their weapon beside them, fetch it when alerted,
// and fight unarmed if the hero grabbed it first.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "laid483-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { CAMPS } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const dt = 1 / 60;
const camp = CAMPS.find((c) => c.id === "rb1");
const hero = (x, z) => ({ x, z, y: 0, noise: 0, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true });

test("some sitters lay their weapon beside them; sleepers and the others hold theirs", () => {
  const us = camp.tiers.map((_, i) => B.makeSoldier(camp, i, 1.3));
  assert.ok(us.some((s) => s.laid) && us.some((s) => !s.laid && !s.sleeper));
  for (const s of us) {
    if (s.sleeper) assert.ok(!s.laid);
    assert.equal(s.armed, !s.laid);
    if (s.laid) assert.ok(Math.hypot(s.laidX - s.x, s.laidZ - s.z) > 0.8);
  }
});

test("an alerted sitter walks to its laid weapon, picks it up, then fights armed", () => {
  const i = camp.tiers.findIndex((_, k) => B.makeSoldier(camp, k, 1.3).laid);
  const s = B.makeSoldier(camp, i, 1.3);
  const h = hero(s.x + Math.sin(s.yaw) * 3, s.z + Math.cos(s.yaw) * 3);
  let picked = false, sawFetch = false;
  for (let t = 0; t < 8; t += dt) {
    const ev = B.stepSoldier(s, dt, h, { canAttack: true, solid: null });
    if (s.st === "fetch") sawFetch = true;
    if (ev.some((e) => e.k === "pickedUp")) picked = true;
  }
  assert.ok(sawFetch && picked);
  assert.ok(!s.laid && s.armed);
});

test("if the hero grabs the laid weapon first, the soldier fights unarmed", () => {
  const i = camp.tiers.findIndex((_, k) => B.makeSoldier(camp, k, 1.3).laid);
  const s = B.makeSoldier(camp, i, 1.3);
  assert.ok(B.takeLaidWeapon(s));
  assert.ok(!B.takeLaidWeapon(s));
  const h = hero(s.x + Math.sin(s.yaw) * 3, s.z + Math.cos(s.yaw) * 3);
  for (let t = 0; t < 6; t += dt) B.stepSoldier(s, dt, h, { canAttack: true, solid: null });
  assert.ok(s.alerted && !s.armed && !s.laid);
  assert.notEqual(s.st, "fetch");
});
