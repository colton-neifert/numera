import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLADE_USES, WARN_AT, durKey, fraction, heroSwordReturns, isBroken, isLow, nextUsableBlade, usesLeft, warnText, wearOnce } from "../src/game/durability.ts";

test("tiers: higher swords last longer, the Hero's Sword lasts a good while", () => {
  assert.ok(BLADE_USES.steel >= 80);
  assert.ok(BLADE_USES.fire > BLADE_USES.steel && BLADE_USES.ice > BLADE_USES.steel);
  assert.ok(BLADE_USES.shiny > BLADE_USES.fire && BLADE_USES.nightfall >= BLADE_USES.shiny);
  assert.equal(WARN_AT, 0.2);
});

test("wear counts down, warns once at 20% or less, breaks at 0", () => {
  const q = {};
  const b = "steel";
  let warns = 0, broke = 0;
  for (let i = 0; i < BLADE_USES.steel; i++) {
    const r = wearOnce(q, b);
    if (r.warn) warns++;
    if (r.broke) broke++;
  }
  assert.equal(warns, 1);
  assert.equal(broke, 1);
  assert.equal(usesLeft(q, b), 0);
  assert.ok(isBroken(q, b));
  assert.equal(wearOnce(q, b).broke, false);
});

test("warning fires on the hit that reaches 20%", () => {
  const q = {};
  const max = BLADE_USES.fire;
  let at = -1;
  for (let i = 0; i < max; i++) if (wearOnce(q, "fire").warn) at = usesLeft(q, "fire");
  assert.equal(at, Math.floor(max * 0.2));
  q[durKey("fire")] = at;
  assert.ok(fraction(q, "fire") <= 0.2);
  assert.equal(warnText("fire"), "Your Fire Sword is about to break!");
  assert.equal(warnText("steel"), "Your Hero’s Sword is about to break!");
});

test("a broken Hero's Sword comes back fresh in a house; others do not", () => {
  const q = { [durKey("steel")]: 0, [durKey("fire")]: 0 };
  assert.equal(heroSwordReturns(q), true);
  assert.equal(usesLeft(q, "steel"), BLADE_USES.steel);
  assert.equal(heroSwordReturns(q), false);
  assert.ok(isBroken(q, "fire"));
});

test("after a break he switches to another usable sword, or none", () => {
  const q = { [durKey("fire")]: 0 };
  const owned = (b) => b === "steel" || b === "fire";
  assert.equal(nextUsableBlade(q, owned, "fire"), "steel");
  q[durKey("steel")] = 0;
  assert.equal(nextUsableBlade(q, owned, "fire"), null);
});

test("wear is wired to sword hits and saved in quests", () => {
  const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  const so = readFileSync(new URL("../src/game/world3d/soldiers/Soldiers.tsx", import.meta.url), "utf8");
  assert.ok(wc.includes("wearHit(); // Run 488 DURABILITY"));
  assert.ok(so.includes("wearHit(); // Run 488 DURABILITY"));
  const sv = readFileSync(new URL("../src/game/saves.ts", import.meta.url), "utf8");
  assert.ok(sv.includes("quests"));
});
