// Run 477 VARIANTS: rare golden and giant soldier variants for all six kinds.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "var477-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { CAMPS, VARIANT_MUL } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const KINDS = ["rustback", "thornkin", "cinderjaw", "dunejackal", "frostmaw", "hollowknight"];

test("variants: every kind has one rare golden and its own giant camp, away from the start", () => {
  for (const k of KINDS) {
    const camps = CAMPS.filter((c) => c.kind === k && c.variants);
    const gold = camps.flatMap((c) => c.variants).filter((v) => v === "golden");
    const giantCamps = camps.filter((c) => c.variants.every((v) => v === "giant"));
    assert.equal(gold.length, 1, k + " golden");
    assert.equal(giantCamps.length, 1, k + " giant camp");
    for (const c of camps) {
      assert.equal(c.variants.length, c.tiers.length, c.id);
      assert.ok(Math.hypot(c.x, c.z) > 150, c.id + " away from the starter area");
    }
  }
});

test("variants: giants are about 1.6x, slower, hit harder and have more HP; golden are tougher with better drops", () => {
  assert.ok(Math.abs(VARIANT_MUL.giant.scale - 1.6) < 0.01);
  assert.ok(VARIANT_MUL.giant.speed < 1 && VARIANT_MUL.giant.hp > VARIANT_MUL.golden.hp && VARIANT_MUL.golden.hp > 1);
  const mk = (id) => {
    const camp = CAMPS.find((c) => c.id === id);
    return camp.tiers.map((_, i) => B.makeSoldier(camp, i, 1.3));
  };
  const gold = mk("rbg").find((s) => s.variant === "golden");
  const mate = mk("rbg").find((s) => !s.variant && s.tier === gold.tier);
  const giant = mk("rbG")[0];
  assert.equal(B.soldierScale(giant), 1.6);
  assert.ok(giant.maxHp > gold.maxHp);
  assert.ok(B.soldierDmg(giant) > B.soldierDmg(gold) && B.soldierDmg(gold) > B.soldierDmg({ ...gold, variant: null }));
  void mate;
  // golden drops: more coins on average
  let cg = 0, cn = 0;
  for (let i = 0; i < 20; i++) {
    const u = i / 20;
    cg += B.rollSoldierDrop(gold, 0.99, u).coins;
    cn += B.rollSoldierDrop({ ...gold, variant: null }, 0.99, u).coins;
  }
  assert.ok(cg > cn * 2, cg + " vs " + cn);
});
