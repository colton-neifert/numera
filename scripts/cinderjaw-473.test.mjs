// Run 473 CINDERJAWS (pure): third soldier kind on the Run 470 brain. Data, camps, damage, sight, weapons (no bow / whip yet).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "cj473-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { FOE_WEAPONS } = await import(pathToFileURL(join(dir, "foeWeapons.mjs")).href);
const { CAMPS, SOLDIER_KINDS, FT } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const cj = CAMPS.filter((c) => c.kind === "cinderjaw" && !c.variants);

test("cinderjaw camps: 2 groups of 4 in the Ember Mountains (island north-west), one sleeper each", () => {
  assert.equal(cj.length, 2);
  for (const c of cj) { assert.equal(c.tiers.length, 4); assert.ok(c.x < -500 && c.z > 700); assert.ok(c.sleeper >= 0); }
});

test("cinderjaw data: 3 tiers, only melee weapons from the Cinderjaw sheet, sight ~22 ft, 4-5 heart hits", () => {
  const k = SOLDIER_KINDS.cinderjaw;
  assert.equal(k.tiers.length, 3);
  for (const tier of k.weapons) for (const id of tier) {
    assert.equal(FOE_WEAPONS[id].owner, "cinderjaw");
    assert.ok(!["bow", "whip", "sling"].includes(FOE_WEAPONS[id].type), id + " needs a ranged/whip attack");
  }
  assert.ok(Math.abs(k.sight - 22 * FT) < 1e-6);
  for (const t of [0, 1, 2]) {
    const s = B.makeSoldier({ ...cj[0], tiers: [t], sleeper: -1 }, 0, 2);
    const n = B.soldierDmg(s);
    assert.ok(n >= 16 && n <= 24, String(n));
    assert.ok(k.weapons[t].includes(s.weapon));
  }
});

test("a cinderjaw sitter notices a hero in front inside sight but not one far off", () => {
  const mk = () => {
    const s = B.makeSoldier({ ...cj[0], sleeper: -1 }, 0, 1.3);
    s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.seatYaw = 0; s.campX = 0; s.campZ = 0; s.st = "sit";
    return s;
  };
  const h = (z) => ({ x: 0, z, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true });
  const near = mk(), far = mk();
  let t = 0;
  for (; t < 10 && !near.alerted; t += 1 / 30) B.stepSoldier(near, 1 / 30, h(4), { canAttack: true, solid: null });
  assert.ok(near.alerted && t < 6, String(t));
  for (let u = 0; u < 5; u += 1 / 30) B.stepSoldier(far, 1 / 30, h(22), { canAttack: true, solid: null });
  assert.ok(!far.alerted);
});
