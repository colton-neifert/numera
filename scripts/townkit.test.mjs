// Brief 20 phase 3: sword + shield to leave Oakstead (pure rules) and the old-save exemption.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "townkit-"));
writeFileSync(join(dir, "t.mjs"), ts.transpileModule(readFileSync("src/game/townKit.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const t = await import(pathToFileURL(join(dir, "t.mjs")).href);
const fresh = { hasSword: false, hasShield: false, hasHorse: false, gems: { emerald: false, ruby: false, sapphire: false }, worldsCleared: [], quests: {} };

test("a new game can't leave without both; sword alone or shield alone is not enough", () => {
  assert.equal(t.mayLeaveTown(fresh), false);
  assert.equal(t.mayLeaveTown({ ...fresh, hasSword: true }), false);
  assert.equal(t.mayLeaveTown({ ...fresh, hasShield: true }), false);
  assert.equal(t.mayLeaveTown({ ...fresh, hasSword: true, hasShield: true }), true);
});

test("old saves past the opening are exempt (jewel, temple, horse, left before); meadow-cleared alone is not", () => {
  assert.ok(t.mayLeaveTown({ ...fresh, gems: { ...fresh.gems, emerald: true } }));
  assert.ok(t.mayLeaveTown({ ...fresh, worldsCleared: ["meadow", "cavern"] }));
  assert.ok(t.mayLeaveTown({ ...fresh, hasHorse: true }));
  assert.ok(t.mayLeaveTown({ ...fresh, quests: { leftTown: 1 } }));
  assert.ok(!t.mayLeaveTown({ ...fresh, worldsCleared: ["meadow"] }));
  assert.ok(!t.leaveExempt({ ...fresh, quests: null }));
});

test("Ash's shield is due after the spin lesson, once, only if you have none", () => {
  assert.ok(!t.shieldDue({ hasShield: false, quests: { ash: 1 } }));
  assert.ok(t.shieldDue({ hasShield: false, quests: { ash: 2 } }));
  assert.ok(t.shieldDue({ hasShield: false, quests: { ash: 5 } }));
  assert.ok(!t.shieldDue({ hasShield: true, quests: { ash: 2 } }));
  assert.ok(!t.shieldDue({ hasShield: false, quests: { ash: 2, shieldGift: 1 } }));
});

test("the town edge keeps the inn inside and the blocker line names what is missing", () => {
  assert.ok(t.TOWN_EXIT_R >= 95 && t.TOWN_FAR_R > t.TOWN_EXIT_R);
  assert.equal(Math.round(t.townD(0, -8)), 100);
  assert.match(t.blockLine("Payton", { hasSword: false, hasShield: false }), /sword AND a shield/);
  assert.match(t.blockLine("Payton", { hasSword: true, hasShield: false }), /shield/);
  assert.match(t.blockLine("", { hasSword: false, hasShield: true }), /friend/);
});
