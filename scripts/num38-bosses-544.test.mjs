// Run 544 (NUM-38): real --enemies=1 fights for the six temple bosses Run 407 did not cover (Green Forest, Sun Hollow,
// Reed Crypt, Cinder Pit, High Ridge, Clock Tower) all passed with 0 errors; see docs/qa-playthrough8.md. This keeps the
// boss setups the QA script fights against in place, and pins the Reed Crypt "Ouch! You need the Iron Boots." toast seen
// in Run 543's hook-room landing as the whole-temple outfit rule (Run 158 b37), not a hook-room or far-bank hazard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const qa = readFileSync("scripts/qa-playthrough8.mjs", "utf8");
const relic = readFileSync("src/game/world3d/relicPlay.tsx", "utf8");
const doc = readFileSync("docs/qa-playthrough8.md", "utf8");

test("the QA chain still knows all eight temples and their enemies-on boss paths", () => {
  assert.match(qa, /const ORDER = \["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"\];/);
  assert.match(qa, /const ENEMIES = arg\("enemies", "0"\) === "1";/);
  assert.match(qa, /async function jewelBoss\(/);
  assert.match(qa, /async function fight\(/);
});

test("boss setups: warden temples, Brinecoil, Ashmaw and Thornmantis arenas exist", async () => {
  const s = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  try {
    const F = await s.ssrLoadModule("/src/game/world3d/field.ts");
    for (const w of ["grove", "ridge", "spire", "grave", "lake"]) {
      const a = F.fieldActorsAll(w).enemies.find((e) => e.id === `${w}-warden`);
      assert.ok(a, `${w}-warden is placed`);
      assert.ok(Number.isFinite(a.z));
    }
    const A = await s.ssrLoadModule("/src/game/world3d/ashmawRules.ts");
    assert.ok(Number.isFinite(A.ARENA.z) && A.MAX_HP > 0 && A.QUEST === "ashmaw");
    const B = await s.ssrLoadModule("/src/game/world3d/brinecoilRules.ts");
    assert.ok(Array.isArray(B.PLATFORMS) && B.PLATFORMS.length > 0);
    const T = await s.ssrLoadModule("/src/game/world3d/thornmantisRules.ts");
    assert.ok(Number.isFinite(T.ARENA.z));
  } finally {
    await s.close();
  }
});

test("Reed Crypt Iron Boots toast is the whole-temple outfit rule, not a far-bank hazard", async () => {
  const s = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  try {
    const O = await s.ssrLoadModule("/src/game/heroOutfits.ts");
    // no position in the rule: it applies anywhere inside the temple, every OUTFIT_HAZARD.every seconds
    assert.equal(O.outfitNeeded.length, 3);
    assert.equal(O.outfitNeeded("marsh", null, true), "iron");
    assert.equal(O.outfitNeeded("marsh", null, false), null);
    assert.equal(O.outfitSafe("iron", "iron", ""), true);
    assert.equal(O.outfitSafe("iron", "", "water"), true); // the Water Suit counts as the Iron Boots
    assert.equal(O.outfitSafe("iron", "", ""), false);
    assert.ok(O.HERO_OUTFITS.some((o) => o.id === "iron"), "Iron Boots are in the Backpack clothes list");
  } finally {
    await s.close();
  }
  // the toast comes only from the timed outfit check, which reads no x/z
  assert.match(relic, /const need = outfitNeeded\(worldId, live\.realm, isDungeon\(worldId\)\);/);
  assert.match(relic, /Ouch! You need the \$\{heroOutfitById\(need\)\?\.name\}\./);
});

test("qa doc records the Run 544 boss fights and drops the gap", () => {
  assert.match(doc, /## Run 544/);
  for (const n of ["Green Forest", "Sun Hollow", "Reed Crypt", "Cinder Pit", "High Ridge", "Clock Tower"]) assert.ok(doc.includes(n));
  assert.doesNotMatch(doc, /Real fights for the other temple bosses/);
});
