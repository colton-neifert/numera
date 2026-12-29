// Run 475 HOLLOW KNIGHTS (pure): sixth soldier kind on the Run 470 brain. Data, camps (away from the castle), tower shield with a cross,
// weapons, break-apart defeat hook, sounds.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "hk475-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { FOE_WEAPONS } = await import(pathToFileURL(join(dir, "foeWeapons.mjs")).href);
const { CAMPS, SOLDIER_KINDS, FT } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const hk = CAMPS.filter((c) => c.kind === "hollowknight" && !c.variants);

test("hollow knight camps: 2 groups of 4, one sleeper each, far from the castle", () => {
  assert.equal(hk.length, 2);
  for (const c of hk) { assert.equal(c.tiers.length, 4); assert.ok(c.sleeper >= 0); assert.ok(Math.hypot(c.x - 0, c.z - 0) > 150); }
});

test("hollow knight data: knight weapons only (no ranged), tower shield for every tier, blocks often", () => {
  const k = SOLDIER_KINDS.hollowknight;
  assert.equal(k.tiers.length, 3);
  const used = new Set();
  for (const tier of k.weapons) for (const id of tier) {
    used.add(id);
    assert.equal(FOE_WEAPONS[id].owner, "hollowknight");
    assert.ok(!["bow", "whip", "sling"].includes(FOE_WEAPONS[id].type), id);
  }
  for (const id of ["knight_sword", "lance", "royal_halberd", "holy_blade", "soul_mace"]) assert.ok(used.has(id), id);
  assert.deepEqual(k.shields, ["tower_shield", "tower_shield", "tower_shield"]);
  assert.equal(FOE_WEAPONS.tower_shield.owner, "hollowknight");
  assert.ok(k.block > SOLDIER_KINDS.rustback.block);
  assert.ok(Math.abs(k.sight - 22 * FT) < 1e-6);
  for (const t of [0, 1, 2]) {
    const s = B.makeSoldier({ ...hk[0], tiers: [t], sleeper: -1 }, 0, 2);
    const n = B.soldierDmg(s);
    assert.ok(n >= 14 && n <= 24, String(n));
  }
});

test("hollow knights come apart (scatter pose + break sound hooked up) before the dust", () => {
  const src = readFileSync("src/game/world3d/soldiers/Soldiers.tsx", "utf8");
  assert.ok(src.includes('s.kind === "hollowknight" && topple > 0'));
  assert.ok(src.includes('foeClip("hk-break"'));
  const model = readFileSync("src/game/world3d/soldiers/hollowknightModel.ts", "utf8");
  assert.ok(model.includes("body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1)"), "six separate plates");
  const w = readFileSync("src/game/world3d/soldiers/soldierWeaponModels.ts", "utf8");
  assert.ok(w.includes("crossV") && w.includes('case "tower_shield"'));
});

test("hollow knight sounds exist", () => {
  for (const n of ["hk-hurt", "hk-windup", "hk-swing", "hk-hit", "hk-break"]) assert.ok(existsSync("public/game/sfx/" + n + ".mp3"), n);
});

test("a hollow knight sitter notices a hero in front inside sight, not one far off", () => {
  const camp = CAMPS.find((c) => c.kind === "hollowknight");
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
