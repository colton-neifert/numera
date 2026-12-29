// Run 472 THORNKIN (pure): the second soldier kind reuses the Run 470 brain. Data, camps, damage, sight, weapons.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "tk472-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { FOE_WEAPONS } = await import(pathToFileURL(join(dir, "foeWeapons.mjs")).href);
const { CAMPS, SOLDIER_KINDS, FT } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const tk = CAMPS.filter((c) => c.kind === "thornkin" && !c.variants);

test("thornkin camps: groups of about 4, west in the Ancient Forest, one sleeper each", () => {
  assert.ok(tk.length >= 2);
  for (const c of tk) { assert.equal(c.tiers.length, 4); assert.ok(c.x < -100); assert.ok(c.sleeper >= 0); }
});

test("thornkin data: 3 tiers, weapons come from the Thornkin sheet, sight ~24 ft, lighter hits than rustbacks", () => {
  const k = SOLDIER_KINDS.thornkin;
  assert.equal(k.tiers.length, 3);
  for (const tier of k.weapons) for (const id of tier) assert.equal(FOE_WEAPONS[id].owner, "thornkin");
  assert.ok(Math.abs(k.sight - 24 * FT) < 1e-6);
  for (const t of [0, 1, 2]) {
    const s = B.makeSoldier({ ...tk[0], tiers: [t], sleeper: -1 }, 0, 2);
    const n = B.soldierDmg(s);
    assert.ok(n >= 12 && n < SOLDIER_KINDS.rustback.dmg, String(n));
    assert.ok(k.weapons[t].includes(s.weapon));
  }
});

test("a thornkin camp wakes the same way: sitters notice a hero in front inside sight", () => {
  const c = { ...tk[0], sleeper: -1 };
  const s = B.makeSoldier(c, 0, 1.3);
  s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.seatYaw = 0; s.campX = 0; s.campZ = 0; s.st = "sit";
  const h = { x: 0, z: 4, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true };
  let t = 0;
  for (; t < 10 && !s.alerted; t += 1 / 30) B.stepSoldier(s, 1 / 30, h, { canAttack: true, solid: null });
  assert.ok(s.alerted && t < 6, String(t));
});
