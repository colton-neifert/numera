import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FOOD_WINDOWS,
  RECIPES,
  cookActAt,
  knownRecipes,
  learnRecipe,
  markReady,
  orderView,
  placeOrder,
  takeDish,
  timerLabel,
} from "../src/game/foodWindow188.ts";
import { collideWindows, customerSpot, windowSpots } from "../src/game/world3d/foodWindowSpots.ts";
import { planDish } from "../src/game/kitchen106.ts";

const W = "oak-hearth";
const hold = () => true;

describe("NUM-188 food windows", () => {
  it("has 2-3 windows in Oakstead and Alderhaven with different menus", () => {
    assert.ok(FOOD_WINDOWS.length >= 2 && FOOD_WINDOWS.length <= 3);
    assert.ok(FOOD_WINDOWS.some((w) => w.town === "Oakstead"));
    assert.ok(FOOD_WINDOWS.some((w) => w.town === "Alderhaven"));
    const menus = FOOD_WINDOWS.map((w) => w.menu.map((m) => m.dish).join(","));
    assert.equal(new Set(menus).size, menus.length);
    for (const w of FOOD_WINDOWS) for (const m of w.menu) assert.ok(m.cookS >= 10 && m.cookS <= 20);
    assert.equal(windowSpots().length, FOOD_WINDOWS.length);
  });

  it("charges once and starts the timer", () => {
    const r = placeOrder({}, 50, W, 0, 1000);
    assert.ok(r.ok);
    assert.equal(r.coins, 50 - FOOD_WINDOWS[0].menu[0].price);
    const v = orderView(r.quests, W, 1000);
    assert.equal(v.phase, "cooking");
    assert.equal(v.left, FOOD_WINDOWS[0].menu[0].cookS);
    const again = placeOrder(r.quests, r.coins, W, 1, 1002);
    assert.equal(again.ok, false);
    assert.equal(again.reason, "busy");
  });

  it("refuses when there are not enough coins and charges nothing", () => {
    const r = placeOrder({}, 2, W, 0, 1000);
    assert.equal(r.ok, false);
    assert.equal(r.reason, "coins");
  });

  it("counts down, becomes ready, and stays ready after leaving", () => {
    const r = placeOrder({}, 50, W, 0, 1000);
    const total = FOOD_WINDOWS[0].menu[0].cookS;
    const mid = orderView(r.quests, W, 1000 + total / 2);
    assert.equal(mid.phase, "cooking");
    assert.ok(Math.abs(mid.left - total / 2) < 1e-6);
    assert.equal(timerLabel(mid.left), "0:" + String(Math.ceil(total / 2)).padStart(2, "0"));
    const done = orderView(r.quests, W, 1000 + total + 500);
    assert.equal(done.phase, "ready");
    const saved = markReady(r.quests, W, 1000 + total + 1);
    assert.ok(saved);
    assert.equal(orderView(saved, W, 5).phase, "ready");
  });

  it("survives save/load (quests round trip through JSON)", () => {
    const r = placeOrder({}, 50, W, 2, 1000);
    const loaded = JSON.parse(JSON.stringify(r.quests));
    const v = orderView(loaded, W, 1004);
    assert.equal(v.phase, "cooking");
    assert.equal(v.dish, FOOD_WINDOWS[0].menu[2].dish);
    assert.ok(Math.abs(v.left - (FOOD_WINDOWS[0].menu[2].cookS - 4)) < 1e-6);
  });

  it("gives the dish once, and keeps it on the counter if the backpack is full", () => {
    const r = placeOrder({}, 50, W, 0, 1000);
    const t = 1100;
    const full = takeDish(r.quests, W, () => false, t);
    assert.equal(full.ok, false);
    assert.equal(full.reason, "full");
    assert.equal(orderView(r.quests, W, t).phase, "ready");
    const got = takeDish(r.quests, W, hold, t);
    assert.ok(got.ok);
    assert.equal(got.dish, FOOD_WINDOWS[0].menu[0].dish);
    assert.equal(orderView(got.quests, W, t).phase, "none");
    const twice = takeDish(got.quests, W, hold, t);
    assert.equal(twice.ok, false);
    // can't take while still cooking
    const early = takeDish(r.quests, W, hold, 1001);
    assert.equal(early.reason, "cooking");
  });

  it("shows the cook walking, chopping, stirring, cooking and coming back", () => {
    const acts = [];
    for (let i = 0; i <= 20; i++) acts.push(cookActAt({ phase: "cooking", dish: "x", left: 1, total: 1, progress: i / 20 }).act);
    for (const a of ["toKitchen", "chop", "stir", "bake", "toCounter"]) assert.ok(acts.includes(a), a);
    assert.equal(cookActAt({ phase: "ready", dish: "x", left: 0, total: 1, progress: 1 }, 0.2).act, "serve");
  });

  it("teaches recipes that are real dishes from the cooking system, saved in a list", () => {
    for (const r of RECIPES) {
      const plan = planDish(r.ings, true);
      assert.ok(plan, r.id);
      assert.equal(plan.id, r.dish);
      assert.ok(r.steps.length >= 3);
    }
    for (const w of FOOD_WINDOWS) assert.ok(RECIPES.some((r) => r.id === w.recipe));
    let q = {};
    assert.equal(knownRecipes(q).length, 0);
    const a = learnRecipe(q, "pumpkin-soup");
    assert.equal(a.isNew, true);
    q = JSON.parse(JSON.stringify(a.quests));
    assert.deepEqual(knownRecipes(q).map((r) => r.id), ["pumpkin-soup"]);
    assert.equal(learnRecipe(q, "pumpkin-soup").isNew, false);
  });

  it("keeps the customer outside the solid serving bay", () => {
    for (const s of windowSpots()) {
      const c = customerSpot(s);
      assert.equal(collideWindows(c.x, c.z), null);
      const inside = { x: s.x - s.nx * 1.2, z: s.z - s.nz * 1.2 };
      assert.ok(collideWindows(inside.x, inside.z));
      const counter = { x: s.x + s.nx * 0.2, z: s.z + s.nz * 0.2 };
      assert.ok(collideWindows(counter.x, counter.z));
    }
  });
});
