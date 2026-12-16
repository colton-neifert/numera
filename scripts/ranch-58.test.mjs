// Run 502 RANCH (NUM-58, Kal's plan): drink bottles (max 3, drinks only), milk (2 drinks, speed boost), tea,
// the rancher's missing hens, eggs from sword hits, and the kid-friendly chicken swarm.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BOTTLE_MAX, MILK_DRINKS, bottleRoom, totalBottles, emptyBottles, fillBottle, DRINKS, drinkFast,
  henHit, EGGS_PER_HEN, SWARM_MAX, SWARM_TIME, swarmOver, swarmPeck, swarmCount, SWARM_HP_FLOOR,
  RANCH, LOST_HENS, inPen, clampPen, hensHome, HENS_ALL, ranchFenceRuns, RANCHER_AT, TEA_AT,
} from "../src/game/world3d/ranchRules.ts";

test("bottles: at most 3 in all, counting Nana's old bottle", () => {
  assert.equal(BOTTLE_MAX, 3);
  assert.equal(bottleRoom({}), 3);
  assert.equal(bottleRoom({ tonic: 1 }), 2);
  assert.equal(bottleRoom({ tonic: 2, drinkBottles: 2 }), 0);
  assert.equal(totalBottles({ tonic: 1, drinkBottles: 5 }), 3);
});

test("bottles: milk fills one bottle with 2 drinks, tea one bottle; no fill without an empty bottle", () => {
  assert.equal(MILK_DRINKS, 2);
  const q = { drinkBottles: 1 };
  const m = fillBottle(q, {}, "milk");
  assert.equal(m.milk, 2);
  assert.equal(emptyBottles(q, m), 0);
  assert.equal(fillBottle(q, m, "tea"), null);
  assert.equal(emptyBottles(q, { milk: 1 }), 0, "a half bottle of milk still takes the bottle");
  assert.equal(emptyBottles(q, {}), 1);
  const t = fillBottle({ drinkBottles: 2 }, { bottleTea: 1 }, "tea");
  assert.equal(t.bottleTea, 2);
  assert.equal(fillBottle({ tonic: 1 }, {}, "milk"), null, "Nana's bottle is not a drink bottle");
});

test("drinks: refill hearts and give a short speed boost that never shortens a longer one", () => {
  assert.ok(DRINKS.milk.hp >= 4 && DRINKS.bottleTea.hp >= 4);
  assert.ok(DRINKS.milk.fastS > 5 && DRINKS.milk.fastS <= 60);
  assert.equal(drinkFast(0, "milk"), DRINKS.milk.fastS);
  assert.equal(drinkFast(300, "bottleTea"), 300);
  assert.match(readFileSync("src/game/store.ts", "utf8"), /if \(isDrink\(id\)\) live\.mealFastLeft = drinkFast\(/);
});

test("eggs: raw and cooked, through the existing pantry, cook fire and eating", () => {
  const pantry = readFileSync("src/game/pantry.ts", "utf8");
  assert.match(pantry, /egg: [{] name: "Egg", hp: 2/);
  assert.match(pantry, /egg: [{] to: "friedEgg"/);
  assert.match(pantry, /friedEgg: [{] name: "Fried Egg", hp: 6/);
  assert.match(pantry, /milk: [{] name: "Bottle of Milk"/);
  assert.match(pantry, /bottleTea: [{] name: "Bottle of Tea"/);
  for (const f of ["src/game/components/CookPanel.tsx", "src/game/components/MixBox.tsx"]) assert.match(readFileSync(f, "utf8"), /egg: g\.pantry\?\.egg/, f);
});

test("hens: two sword hits lay eggs, the third crows", () => {
  assert.equal(EGGS_PER_HEN, 2);
  assert.equal(henHit(1), "egg");
  assert.equal(henHit(2), "egg");
  assert.equal(henHit(3), "crow");
  assert.equal(henHit(4), "crow");
  for (const f of ["src/game/world3d/meadowArt.tsx", "src/game/world3d/townLife.tsx", "src/game/world3d/ranch.tsx"]) {
    assert.match(readFileSync(f, "utf8"), /henStruck\(/, f);
  }
});

test("swarm: capped at 12, ends after ~10 s or when he runs away, never takes the last heart", () => {
  assert.equal(SWARM_MAX, 12);
  assert.ok(SWARM_TIME >= 8 && SWARM_TIME <= 12);
  assert.equal(swarmCount(0), 0);
  assert.ok(swarmCount(0.5) < SWARM_MAX, "hens fly in a few at a time");
  assert.equal(swarmCount(5), SWARM_MAX);
  assert.equal(swarmCount(50), SWARM_MAX);
  assert.equal(swarmOver(SWARM_TIME - 0.1, 0), false);
  assert.equal(swarmOver(SWARM_TIME, 0), true);
  assert.equal(swarmOver(1, 40), true);
  assert.equal(swarmPeck(40), 2);
  assert.equal(swarmPeck(SWARM_HP_FLOOR + 1), 1);
  assert.equal(swarmPeck(SWARM_HP_FLOOR), 0);
  assert.equal(swarmPeck(1), 0);
  const fx = readFileSync("src/game/world3d/henFx.tsx", "utf8");
  assert.match(fx, /rumble\("peck"\)/, "controller rumble on a swarm hit");
  assert.match(fx, /playClip\("hen-crow"/);
  assert.match(fx, /playClip\("hen-cluck"/);
  assert.match(fx, /playClip\("egg-pop"/);
});

test("ranch: pen on the Oakstead green, four lost hens outside it, rancher and tea seller nearby", () => {
  assert.equal(LOST_HENS.length, 4);
  for (const h of LOST_HENS) assert.equal(inPen(h.x, h.z), false);
  assert.equal(inPen(RANCH.x, RANCH.z), true);
  assert.equal(inPen(RANCH.x, RANCH.z - RANCH.hd - 1), false);
  const c = clampPen(RANCH.x + 20, RANCH.z);
  assert.ok(c && inPen(c.x, c.z));
  assert.equal(clampPen(RANCH.x, RANCH.z), null);
  assert.equal(hensHome(0), 0);
  assert.equal(hensHome(0b0101), 2);
  assert.equal(hensHome(HENS_ALL), 4);
  const runs = ranchFenceRuns();
  assert.equal(runs.length, 4);
  assert.equal(runs.filter((r) => r.gate).length, 1);
  for (const p of [RANCHER_AT, TEA_AT]) assert.ok(Math.hypot(p.x - RANCH.x, p.z - RANCH.z) < 40);
  assert.match(readFileSync("src/game/world3d/village.tsx", "utf8"), /ranchFenceRuns\(\)/);
  const d = readFileSync("src/game/dialogue.ts", "utf8");
  assert.match(d, /id: "rancher"/);
  assert.match(d, /id: "teaseller"/);
  for (const a of ["ranch-start", "ranch-reward", "ranch-milk", "tea-fill"]) assert.ok(d.includes('act: "' + a + '"'), a);
});

