import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import ts from "typescript";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// transpile the pure modules (their relative imports have no extension) into a temp dir
const dir = mkdtempSync(join(tmpdir(), "shieldwear-"));
const js = (p) => ts.transpileModule(readFileSync(new URL("../" + p, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "durability.mjs"), js("src/game/durability.ts"));
writeFileSync(join(dir, "shieldDurability.mjs"), js("src/game/shieldDurability.ts").replace(/from ["']\.\/durability["']/, 'from "./durability.mjs"'));
writeFileSync(join(dir, "lastHits.mjs"), js("src/game/lastHits.ts").replace(/from ["']\.\/durability["']/, 'from "./durability.mjs"'));
const { SHIELD_USES, shieldDurKey, shieldUsesLeft, wearShieldOnce, carriedShield, otherShield, shieldBroken } = await import(pathToFileURL(join(dir, "shieldDurability.mjs")));
const { lastHitsMult, shownAttack, inLastHits } = await import(pathToFileURL(join(dir, "lastHits.mjs")));
const { durKey } = await import(pathToFileURL(join(dir, "durability.mjs")));

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("shields wear by tier, warn once, break, and fall back to the other shield", () => {
  assert.ok(SHIELD_USES.metal > SHIELD_USES.wood);
  const q = {};
  let warns = 0;
  for (let i = 0; i < SHIELD_USES.wood; i++) if (wearShieldOnce(q, "wood").warn) warns++;
  assert.equal(warns, 1);
  assert.ok(shieldBroken(q, "wood"));
  assert.equal(shieldUsesLeft(q, "metal"), SHIELD_USES.metal);
  // steel carried while it lasts; broken steel falls back to wood; both broken = none
  const g = { hasShield: true, quests: { metalShield: 1, shieldWood: 1 } };
  assert.equal(carriedShield(g), "metal");
  g.quests[shieldDurKey("metal")] = 0;
  assert.equal(carriedShield(g), "wood");
  assert.equal(otherShield(g, "metal"), "wood");
  g.quests[shieldDurKey("wood")] = 0;
  assert.equal(carriedShield(g), null);
  // saved in quests
  assert.equal(shieldDurKey("wood"), "dur_shield_wood");
});

test("last 10 hits: +25% (1.3 / 2.5 shown), breaking hit double", () => {
  assert.equal(inLastHits(11), false);
  assert.equal(inLastHits(10), true);
  assert.equal(lastHitsMult(11), 1);
  assert.equal(lastHitsMult(10), 1.25);
  assert.equal(lastHitsMult(1), 2.5);
  assert.equal(shownAttack(1, 10), 1.3);
  assert.equal(shownAttack(2, 5), 2.5);
  assert.equal(shownAttack(1, 30), 1);
  assert.equal(durKey("steel"), "dur_steel");
});

test("every break uses the glass shatter sound and glassy shards; wired in", () => {
  const sh = read("src/game/world3d/BreakShards.tsx");
  assert.ok(sh.includes('playClip("sword-shatter"'));
  assert.ok(!sh.includes("shield-wood-break") && !sh.includes("shield-metal-break"));
  assert.ok(!existsSync(new URL("../public/game/sfx/shield-wood-break.mp3", import.meta.url)));
  assert.ok(read("src/game/audio.ts").includes("shieldBlockHook?.(); // Run 502 SHIELD_WEAR"));
  assert.ok(read("src/game/world3d/WorldCanvas.tsx").includes("mult *= swordHitMult();"));
  assert.ok(read("src/game/world3d/soldiers/soldierBrain.ts").includes("(hero.dmgMult ?? 1)"));
  assert.ok(read("src/game/components/Backpack.tsx").includes("data-last-hits"));
});
