// NUM-109: rechargeable bombs without a count. Square bombs are an infinite tool with a 1.2 s recharge after each
// blast: nothing grants bomb ammo, nothing shows a numeric bomb count, and old saves with bombs: 30 still load.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const store = new Map();
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };
localStorage.setItem("numera.kit", "1"); // dev kit on, so testGearPatch / kitExtrasPatch return real patches

const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const S = await server.ssrLoadModule("/src/game/store.ts");
const K = await server.ssrLoadModule("/src/game/kit.ts");
const SV = await server.ssrLoadModule("/src/game/saves.ts");
const T = await server.ssrLoadModule("/src/game/world3d/traderRules.ts");
const C = await server.ssrLoadModule("/src/game/collectPopup.ts");
const PL = await server.ssrLoadModule("/src/game/pickupLabels.ts");
const GP = await server.ssrLoadModule("/src/game/groundPickup.ts");
const W = await server.ssrLoadModule("/src/game/wandCommands.ts");
const SW = await server.ssrLoadModule("/src/game/world3d/shopWares.tsx");
const B = await server.ssrLoadModule("/src/game/bombBall.ts");
const g = () => S.useGame.getState();

test("no bomb ammo granted on unlock, from shops/traders, from drops, or from the dev kit", () => {
  S.useGame.setState({ hasBombs: false, bombs: 0, bombsMax: 20, coins: 500 });
  g().grantBombs();
  assert.equal(g().hasBombs, true, "unlock still works");
  assert.equal(g().bombs, 0, "unlock gives no ammo");
  assert.equal(g().addBombs(5), 0);
  assert.equal(g().bombs, 0, "addBombs never adds a count");
  const coins = g().coins;
  assert.equal(g().buyBombBag(), false, "no bomb bag upgrade");
  assert.equal(g().coins, coins, "bomb bag never charges");

  // traders
  assert.equal(T.BUY_WARES.some((w) => w.id === "bombs"), false);
  const bag = { ...T.emptyBag?.() ?? {}, coins: 500, hasBombs: true, bombs: 0, bombsMax: 20 };
  assert.equal(T.applyBuy(bag, "bombs").ok, false);
  // shops / counters
  assert.equal(SW.OAK_STOCK.includes("bombBag"), false);
  const yard = read("src/game/world3d/castleYard.tsx");
  assert.doesNotMatch(yard, /id: "bombs"|id === "bombs"|"bombBag"/);
  assert.doesNotMatch(read("src/game/screens/OverworldScreen.tsx"), /id: "bombBag"/);
  // drops, chests, finds, nooks
  for (const f of ["src/game/world3d/WorldCanvas.tsx", "src/game/world3d/finds.tsx", "src/game/world3d/nooks.tsx", "src/game/world3d/years.tsx"]) {
    assert.doesNotMatch(read(f), /addBombs\(|setState\(\{ bombs:/, f + " grants no bomb ammo");
  }
  // dev kit
  assert.equal(K.TEST_ALL_GEAR, true);
  const kit = K.testGearPatch();
  assert.equal("bombs" in kit, false);
  assert.equal("bombsMax" in kit, false);
  assert.equal("bombsMax" in (K.kitExtrasPatch({}) ?? {}), false);
});

test("no numeric bomb count in popups, pickup labels, Backpack, or HUD", () => {
  assert.equal(C.STACK_IDS.includes("bombs"), false);
  const s = { screen: "overworld", coins: 5, arrows: 5, bombs: 0, seeds: 0 };
  const before = C.collectSnapshot(s, 0);
  const after = C.collectSnapshot({ ...s, bombs: 30 }, 0);
  assert.equal(C.diffCollects(before, after, { ...s, bombs: 30 }).length, 0, "bomb count changes raise no popup");
  assert.equal(PL.PICKUP_ITEMS.some((it) => it.key === "bombs"), false);
  assert.equal("bombs" in PL.countsOf({ bombs: 30 }), false);
  assert.notEqual(GP.dropPrompt("bomb", 1).name, "Bomb");
  const pack = read("src/game/components/Backpack.tsx");
  const bombEntry = pack.slice(pack.indexOf('id: "bomb",'), pack.indexOf('id: "bomb",') + 900);
  assert.doesNotMatch(bombEntry, /count:|max:/);
  const hud = read("src/game/screens/OverworldScreen.tsx");
  assert.doesNotMatch(hud, /bomb: bombs|holding === "bomb" \? \{ n:/);
  assert.doesNotMatch(read("src/game/components/BombCooldown.tsx"), /\{[^}]*\b(bombs|count)\b[^}]*\}<\/|x\{/);
});

test("40 bomb cycles in a row never run out, with the 1.2s recharge", () => {
  assert.equal(B.BOMB_COOLDOWN, 1.2);
  S.useGame.setState({ hasBombs: true, bombs: 0 });
  const flat = () => 0;
  const hero = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
  const s = B.freshBombBall();
  for (let i = 0; i < 40; i++) {
    assert.equal(g().spendBomb(), true, "cycle " + i + ": bombs never run out");
    assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "spawn", "cycle " + i);
    assert.equal(B.applyBombCmd(s, "throw", hero, flat).event, "throw");
    assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "detonate");
    assert.equal(s.phase, "cooldown");
    B.stepBombBall(s, 0.6, flat);
    assert.equal(s.phase, "cooldown", "still cooling at 0.6s");
    assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "cooldown");
    B.stepBombBall(s, 0.61, flat);
    assert.equal(s.phase, "idle", "ready again after 1.2s");
  }
  assert.equal(g().bombs, 0);
  S.useGame.setState({ hasBombs: false });
  assert.equal(g().spendBomb(), false, "locked bombs cannot be used");
});

test("Wand unlocks bombs instead of adding ammo", () => {
  S.useGame.setState({ hasBombs: false, bombs: 0, currentWorld: "meadow" });
  const r = W.runWand("give 10 bombs");
  assert.equal(r.ok, true);
  assert.equal(g().hasBombs, true);
  assert.equal(g().bombs, 0);
  assert.doesNotMatch(r.msg, /\+?\d+ bombs/);
  assert.equal(W.EXAMPLES.some((e) => /\d+ bombs/.test(e)), false);
});

test("old saves with bombs: 30 load cleanly and keep bombs unlocked", () => {
  const old = { ...SV.emptySave("Kal"), heroName: "Kal", hasBombs: true, bombs: 30, bombsMax: 30 };
  localStorage.setItem("numera-files-v2", JSON.stringify([{ empty: false, name: "Kal", hearts: 3, worlds: 0, hasSword: true, data: old }, { empty: true }, { empty: true }]));
  S.useGame.setState({ hasBombs: false, bombs: 0 });
  SV.loadSlot(0);
  assert.equal(g().hasBombs, true, "old save keeps bombs unlocked");
  assert.equal(g().heroName, "Kal");
  assert.equal(g().spendBomb(), true);
  assert.equal(g().addBombs(3), 0);
  const snap = SV.snapshotSave();
  assert.equal(snap.hasBombs, true);
});

test("BombCooldownRing / BombRechargeBadge are wired in", () => {
  const src = read("src/game/components/BombCooldown.tsx");
  assert.match(src, /export function BombCooldownRing/);
  assert.match(src, /export function BombRechargeBadge/);
  assert.match(src, /data-testid="bomb-cooldown-ring"/);
  assert.match(src, /data-testid="bomb-recharge-badge"/);
  const cluster = read("src/game/components/ItemCluster.tsx");
  assert.match(cluster, /import \{ BombCooldownRing \}/);
  assert.match(cluster, /it === "bomb" \? <BombCooldownRing \/>/);
  const hud = read("src/game/screens/OverworldScreen.tsx");
  assert.match(hud, /import \{ BombRechargeBadge \}/);
  assert.match(hud, /<BombRechargeBadge/);
});

await server.close();
