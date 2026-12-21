// Run 339 TRAVELING_TRADERS: 4 walkers with backpack routes; sell parts/meat, buy arrows/bombs/potions; greeting; old saves.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "traders-"));
const load = (src, name, fix) => {
  let out = ts.transpileModule(readFileSync(src, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  if (fix) out = fix(out);
  writeFileSync(join(dir, name), out);
  return import(pathToFileURL(join(dir, name)).href);
};

const loot = ts.transpileModule(readFileSync("src/game/loot.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
writeFileSync(join(dir, "loot.mjs"), loot);
const T = await load("src/game/world3d/traderRules.ts", "traderRules.mjs", (s) => s.replace("../loot", "./loot.mjs"));

test("Run 339: four traders walk looping paths between towns and regions", () => {
  assert.equal(T.TRADERS.length, 4);
  const names = T.TRADERS.map((t) => t.name).sort();
  assert.deepEqual(names, ["Calder", "Osmond", "Rue", "Tavia"].sort());
  for (const t of T.TRADERS) {
    assert.ok(T.isTraderId(t.id), t.id);
    assert.ok(t.route.length >= 4, t.id);
    assert.ok(T.pathLen(t.route) > 400, `${t.id} path too short`);
    const a = T.alongPath(t.route, 0);
    assert.equal(Math.round(a.x), Math.round(t.route[0].x));
    assert.equal(Math.round(a.z), Math.round(t.route[0].z));
    const mid = T.alongPath(t.route, T.pathLen(t.route) * 0.5);
    assert.ok(Math.hypot(mid.x - a.x, mid.z - a.z) > 40, `${t.id} mid is still at start`);
    const looped = T.alongPath(t.route, T.pathLen(t.route) + 8);
    const again = T.alongPath(t.route, 8);
    assert.ok(Math.hypot(looped.x - again.x, looped.z - again.z) < 0.01, `${t.id} does not loop`);
  }
  assert.equal(T.isTraderId("nora"), false);
  assert.equal(T.isTraderId(""), false);
  // Each route visits more than one place (Oakstead plus at least one far region).
  const far = {
    "pack-calder": T.STOPS.dunes,
    "pack-rue": T.STOPS.marsh,
    "pack-osmond": T.STOPS.frost,
    "pack-tavia": T.STOPS.beach,
  };
  for (const t of T.TRADERS) {
    const goal = far[t.id];
    assert.ok(t.route.some((p) => Math.hypot(p.x - goal.x, p.z - goal.z) < 1), `${t.id} misses its far stop`);
    assert.ok(t.route.some((p) => Math.hypot(p.x - T.STOPS.oak.x, p.z - T.STOPS.oak.z) < 1), `${t.id} misses Oakstead`);
  }
});

test("Run 339: greeting and modest prices; parts and meat sell, useful wares buy", () => {
  assert.equal(T.TRADER_GREET, "Got anything to trade, traveler?");
  assert.equal(T.SELL_PRICES.meat, 5);
  assert.equal(T.SELL_PRICES.roastMeat, 10);
  assert.equal(T.SELL_PRICES.scale, 12);
  assert.ok(T.SELL_PRICES.bone <= 12 && T.SELL_PRICES.horn <= 12);
  const arrows = T.buyWare("arrows");
  assert.equal(arrows.price, 10);
  assert.equal(arrows.count, 5);
  assert.equal(T.buyWare("red").price, 16);
  assert.ok(T.BUY_WARES.every((w) => w.price <= 20));
});

test("Run 339: selling parts and meat pays rupees and spends the item; full wallet and empty bag fail safely", () => {
  const bag = { ...T.emptyBag(), coins: 20, coinsMax: 100, pantry: { meat: 2, roastMeat: 1 }, parts: { scale: 1, horn: 0 } };
  const meat = T.applySell(bag, "meat");
  assert.equal(meat.ok, true);
  assert.equal(meat.bag.coins, 25);
  assert.equal(meat.bag.pantry.meat, 1);
  const scale = T.applySell(meat.bag, "scale");
  assert.equal(scale.ok, true);
  assert.equal(scale.bag.coins, 37);
  assert.equal(scale.bag.parts.scale, undefined);
  assert.equal(T.applySell(scale.bag, "scale").ok, false);
  const full = T.applySell({ ...T.emptyBag(), coins: 100, coinsMax: 100, pantry: { meat: 1 } }, "meat");
  assert.equal(full.ok, false);
  assert.match(full.reason, /wallet/i);
  // Old saves: missing parts/pantry behave as empty.
  const old = T.emptyBag();
  assert.equal(T.sellCount(old, "bone"), 0);
  assert.equal(T.applySell(old, "bone").ok, false);
});

test("Run 339: buying arrows, bombs and potions checks bow/bag, room, hearts and rupees", () => {
  const poor = T.emptyBag();
  assert.equal(T.applyBuy(poor, "arrows").ok, false);
  const noBow = { ...T.emptyBag(), coins: 40, hasBow: false };
  assert.match(T.applyBuy(noBow, "arrows").reason, /bow/i);
  const ready = { ...T.emptyBag(), coins: 40, hasBow: true, arrows: 2, arrowsMax: 20, hasBombs: true, bombs: 1, bombsMax: 20, hp: 4, hpMax: 12 };
  const a = T.applyBuy(ready, "arrows");
  assert.equal(a.ok, true);
  assert.equal(a.bag.arrows, 7);
  assert.equal(a.bag.coins, 30);
  // NUM-109: traders never sell bomb ammo (square bombs are infinite with a short cooldown).
  assert.equal(T.BUY_WARES.some((w) => w.id === "bombs"), false);
  const b = T.applyBuy(a.bag, "bombs");
  assert.equal(b.ok, false);
  assert.equal(b.bag, undefined);
  const r = T.applyBuy(a.bag, "red");
  assert.equal(r.ok, true);
  assert.equal(r.bag.hp, 12);
  assert.equal(T.applyBuy(r.bag, "red").ok, false);
  const blu = T.applyBuy({ ...r.bag, coins: 20, hp: 8 }, "blue");
  assert.equal(blu.ok, true);
  assert.equal(blu.effect.potion, "blue");
  const fullQ = T.applyBuy({ ...T.emptyBag(), coins: 40, hasBow: true, arrows: 20, arrowsMax: 20 }, "arrows");
  assert.match(fullQ.reason, /quiver/i);
});
