// Run 474 DUNE JACKALS (pure): fourth soldier kind on the Run 470 brain. Data, camps, damage, sight, weapons (no bow / whip yet).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "dj474-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { FOE_WEAPONS } = await import(pathToFileURL(join(dir, "foeWeapons.mjs")).href);
const { CAMPS, SOLDIER_KINDS, FT } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const dj = CAMPS.filter((c) => c.kind === "dunejackal" && !c.variants);

test("dune jackal camps: 2 groups of 4 in the Golden Sands (east), one sleeper each", () => {
  assert.equal(dj.length, 2);
  for (const c of dj) { assert.equal(c.tiers.length, 4); assert.ok(c.x > 800 && c.z < -300); assert.ok(c.sleeper >= 0); }
});

test("dune jackal data: sheet v2 weapons only (no bow / whip yet), fast, sharp-eyed, 3-4 heart hits", () => {
  const k = SOLDIER_KINDS.dunejackal;
  assert.equal(k.tiers.length, 3);
  const used = new Set();
  for (const tier of k.weapons) for (const id of tier) {
    used.add(id);
    assert.equal(FOE_WEAPONS[id].owner, "dunejackal");
    assert.ok(!["bow", "whip", "sling"].includes(FOE_WEAPONS[id].type), id + " needs a ranged/whip attack");
  }
  for (const id of ["sand_scimitar", "hook_blade", "raider_spear", "bandit_dagger"]) assert.ok(used.has(id), id);
  assert.ok(Math.abs(k.sight - 26 * FT) < 1e-6);
  assert.ok(k.run > SOLDIER_KINDS.rustback.run && k.dmg < SOLDIER_KINDS.rustback.dmg);
  for (const t of [0, 1, 2]) {
    const s = B.makeSoldier({ ...dj[0], tiers: [t], sleeper: -1 }, 0, 2);
    const n = B.soldierDmg(s);
    assert.ok(n >= 12 && n <= 20, String(n));
  }
});

test("a dune jackal sitter notices a hero in front inside sight, not one far off", () => {
  const mk = () => {
    const s = B.makeSoldier({ ...dj[0], sleeper: -1 }, 0, 1.3);
    s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.seatYaw = 0; s.campX = 0; s.campZ = 0; s.st = "sit";
    return s;
  };
  const h = (z) => ({ x: 0, z, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true });
  const near = mk(), far = mk();
  let t = 0;
  for (; t < 10 && !near.alerted; t += 1 / 30) B.stepSoldier(near, 1 / 30, h(5), { canAttack: true, solid: null });
  assert.ok(near.alerted && t < 6, String(t));
  for (let u = 0; u < 5; u += 1 / 30) B.stepSoldier(far, 1 / 30, h(26), { canAttack: true, solid: null });
  assert.ok(!far.alerted);
});
