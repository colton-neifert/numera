// Run 475 FROSTMAWS (pure): fifth soldier kind on the Run 470 brain. Data, camps, damage, sight, weapons (no Ice Shard Bow yet), sounds.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "fm475-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { FOE_WEAPONS } = await import(pathToFileURL(join(dir, "foeWeapons.mjs")).href);
const { CAMPS, SOLDIER_KINDS, FT } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const fm = CAMPS.filter((c) => c.kind === "frostmaw" && !c.variants);

test("frostmaw camps: 2 groups of 4 in the snowy north peaks, one sleeper each", () => {
  assert.equal(fm.length, 2);
  for (const c of fm) { assert.equal(c.tiers.length, 4); assert.ok(c.z > 700); assert.ok(c.sleeper >= 0); }
});

test("frostmaw data: sheet v2 weapons only (no Ice Shard Bow yet), slow, hits hard", () => {
  const k = SOLDIER_KINDS.frostmaw;
  assert.equal(k.tiers.length, 3);
  const used = new Set();
  for (const tier of k.weapons) for (const id of tier) {
    used.add(id);
    assert.equal(FOE_WEAPONS[id].owner, "frostmaw");
    assert.ok(!["bow", "whip", "sling"].includes(FOE_WEAPONS[id].type), id + " needs a ranged attack");
  }
  for (const id of ["ice_fang", "glacier_hammer", "frost_spear", "frozen_club", "tusk_blade"]) assert.ok(used.has(id), id);
  assert.ok(!used.has("ice_shard_bow"));
  assert.ok(Math.abs(k.sight - 20 * FT) < 1e-6);
  assert.ok(k.run < SOLDIER_KINDS.dunejackal.run);
  for (const t of [0, 1, 2]) {
    const s = B.makeSoldier({ ...fm[0], tiers: [t], sleeper: -1 }, 0, 2);
    const n = B.soldierDmg(s);
    assert.ok(n >= 17 && n <= 26, String(n));
  }
});

test("frostmaw sounds exist", () => {
  for (const n of ["fm-hurt", "fm-windup", "fm-swing", "fm-hit"]) assert.ok(existsSync("public/game/sfx/" + n + ".mp3"), n);
});

test("a frostmaw sitter notices a hero in front inside sight, not one far off", () => {
  const camp = CAMPS.find((c) => c.kind === "frostmaw");
  const mk = () => {
    const s = B.makeSoldier({ ...camp, sleeper: -1 }, 0, 1.3);
    s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.seatYaw = 0; s.campX = 0; s.campZ = 0; s.st = "sit";
    return s;
  };
  const h = (z) => ({ x: 0, z, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true });
  const near = mk(), far = mk();
  let t = 0;
  for (; t < 10 && !near.alerted; t += 1 / 30) B.stepSoldier(near, 1 / 30, h(4), { canAttack: true, solid: null });
  assert.ok(near.alerted && t < 6, String(t));
  for (let u = 0; u < 5; u += 1 / 30) B.stepSoldier(far, 1 / 30, h(26), { canAttack: true, solid: null });
  assert.ok(!far.alerted);
});
