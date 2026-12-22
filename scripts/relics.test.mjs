// Temple relics (pure): mapping, old-save migration, breath rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "relic-"));
writeFileSync(join(dir, "r.mjs"), ts.transpileModule(readFileSync("src/game/relics.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const r = await import(pathToFileURL(join(dir, "r.mjs")).href);

test("each temple maps to one relic, others none", () => {
  assert.equal(r.relicForWorld("marsh"), "waterSuit");
  assert.equal(r.relicForWorld("crater"), "heatSuit");
  assert.equal(r.relicForWorld("cavern"), "lantern");
  assert.equal(r.relicForWorld("meadow"), null);
  assert.equal(r.relicForWorld("keep"), null);
});

test("old saves load: empty -> none, jewel held -> relic, explicit flags win, bad wear dropped", () => {
  assert.deepEqual(r.migrateRelics(undefined), { hasWaterSuit: false, hasHeatSuit: false, hasLantern: false, wearSuit: "" });
  assert.deepEqual(r.migrateRelics({ gems: { sapphire: true, ruby: false, emerald: true } }), { hasWaterSuit: true, hasHeatSuit: false, hasLantern: true, wearSuit: "" });
  assert.equal(r.migrateRelics({ gems: { ruby: true }, hasHeatSuit: false }).hasHeatSuit, false);
  assert.equal(r.migrateRelics({ wearSuit: "heat" }).wearSuit, "");
  assert.equal(r.migrateRelics({ wearSuit: "nonsense", hasWaterSuit: true }).wearSuit, "");
  assert.equal(r.migrateRelics({ wearSuit: "water", hasWaterSuit: true }).wearSuit, "water");
});

test("breath drains only underwater without the suit and refills", () => {
  let a = r.BREATH.max;
  for (let i = 0; i < 60; i++) a = r.stepBreath(a, 0.1, true, false).air;
  assert.ok(a < r.BREATH.max - 5);
  assert.equal(r.stepBreath(3, 1, true, true).air, 3 + r.BREATH.refill);
  assert.ok(r.stepBreath(0, 0.1, true, false).air === 0);
  assert.ok(r.stepBreath(0, 1, false, false).air > 0);
});

test("a temple's chest item is never granted outside before that temple is cleared", () => {
  assert.equal(r.outsideMayGrant("bow", []), false);
  assert.equal(r.outsideMayGrant("bow", ["meadow", "keep"]), false);
  assert.equal(r.outsideMayGrant("bow", ["cavern"]), true);
  // NUM-126: the slingshot is gone, so it is no longer a temple prize.
  assert.equal("sling" in r.TEMPLE_ITEM, false);
  assert.equal(r.outsideMayGrant("hook", []), false);
  assert.equal(r.outsideMayGrant("hook", ["marsh"]), true);
  assert.equal(r.outsideMayGrant("bombs", ["crater"]), true);
});

test("a chest never grants an owned item — it pays rupees instead", () => {
  assert.equal(r.OWNED_CHEST_RUPEES, 20);
  assert.equal(r.chestItemAlreadyOwned("bow", { hasBow: true }), true);
  assert.equal(r.chestItemAlreadyOwned("bow", { hasBow: false }), false);
  assert.equal(r.chestItemAlreadyOwned("sling", { hasSling: true }), false); // NUM-126: no slingshot chests
  assert.equal(r.chestItemAlreadyOwned("hook", { hasHook: true }), true);
  assert.equal(r.chestItemAlreadyOwned("hook", { hasHook: false }), false);
  assert.equal(r.chestItemAlreadyOwned("bombs", { hasBombs: true }), true);
  assert.equal(r.chestItemAlreadyOwned("boom", { hasBoom: true }), true);
  assert.equal(r.chestItemAlreadyOwned("coin", { hasBow: true }), false);
  assert.equal(r.chestItemAlreadyOwned(undefined, { hasBow: true }), false);
});
