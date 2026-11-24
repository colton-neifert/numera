// Run 274 Phase A: quiet HUD collect popups — stack, queue, format, and prime rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "collect-"));
const pantryJs = ts.transpileModule(readFileSync("src/game/pantry.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const mixesJs = ts.transpileModule(readFileSync("src/game/mixes.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, importsNotUsedAsValues: "remove" },
}).outputText.replace(/^import .* from "\.\/pantry";\n/m, "");
writeFileSync(join(dir, "mixes.mjs"), mixesJs);
writeFileSync(join(dir, "pantry.mjs"), pantryJs.replace(/from "\.\/mixes"/g, 'from "./mixes.mjs"'));
const popJs = ts.transpileModule(readFileSync("src/game/collectPopup.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
writeFileSync(join(dir, "collectPopup.mjs"), popJs.replace(/from "\.\/pantry"/g, 'from "./pantry.mjs"'));
const C = await import(pathToFileURL(join(dir, "collectPopup.mjs")).href);

const base = () => ({
  screen: "overworld",
  coins: 12,
  coinsMax: 100,
  arrows: 5,
  arrowsMax: 20,
  bombs: 0,
  bombsMax: 20,
  seeds: 0,
  seedsMax: 20,
  apples: 1,
  mushrooms: 0,
  rocks: 0,
  wood: 0,
  fish: 0,
  cooked: 0,
  pantry: {},
  hp: 12,
  maxHp: 16,
  heartsExtra: 0,
});

test("a coin pickup shows have / max in fancy form, and flashes Full at the cap", () => {
  const s = base();
  const prev = C.collectSnapshot(s, 0);
  const next = C.collectSnapshot({ ...s, coins: 13 }, 0);
  const evs = C.diffCollects(prev, next, { ...s, coins: 13 });
  assert.equal(evs.length, 1);
  assert.equal(evs[0].id, "coins");
  assert.equal(evs[0].name, "Rupees");
  assert.equal(evs[0].art, "rupee");
  assert.equal(evs[0].have, 13);
  assert.equal(evs[0].max, 100);
  assert.equal(evs[0].gained, 1);
  assert.equal(evs[0].full, false);
  assert.equal(C.formatCollectCount(13, 100, false), "13  /  100");
  assert.match(C.collectAria(evs[0]), /Rupees, 13 of 100/);
  assert.equal(C.formatCollectCount(100, 100, true), "100  /  100  Full");
});

test("every stackable kind, including pantry food and keys, can raise a popup", () => {
  const s = base();
  const prev = C.collectSnapshot(s, 0);
  const next = C.collectSnapshot({
    ...s,
    arrows: 6,
    bombs: 2,
    seeds: 3,
    apples: 2,
    mushrooms: 1,
    rocks: 4,
    wood: 2,
    fish: 1,
    cooked: 1,
    pantry: { banana: 2 },
  }, 1);
  const evs = C.diffCollects(prev, next, { ...s, arrows: 6, bombs: 2, seeds: 3, apples: 2, fish: 1, pantry: { banana: 2 } });
  const ids = evs.map((e) => e.id).sort();
  assert.deepEqual(ids, [
    "apples",
    "arrows",
    "bombs",
    "cooked",
    "fish",
    "keys",
    "mushrooms",
    "pantry:banana",
    "rocks",
    "seeds",
    "wood",
  ]);
  const fish = evs.find((e) => e.id === "fish");
  assert.equal(fish.max, 12);
  const banana = evs.find((e) => e.id === "pantry:banana");
  assert.equal(banana.name, "Banana");
  assert.equal(banana.max, 99);
  const keys = evs.find((e) => e.id === "keys");
  assert.equal(keys.have, 1);
  assert.equal(keys.max, null);
  assert.equal(C.formatCollectCount(1, null, false), "1");
});

test("rapid grabs of the same item refresh one card; different items stack, then queue", () => {
  C.resetCollectKeys();
  const s = base();
  const e1 = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot({ ...s, coins: 13 }, 0), { ...s, coins: 13 })[0];
  let { cards, queue } = C.applyCollectEvents([], [], [e1], 0);
  assert.equal(cards.length, 1);
  const e2 = C.diffCollects(C.collectSnapshot({ ...s, coins: 13 }, 0), C.collectSnapshot({ ...s, coins: 16 }, 0), { ...s, coins: 16 })[0];
  ({ cards, queue } = C.applyCollectEvents(cards, queue, [e2], 200));
  assert.equal(cards.length, 1);
  assert.equal(cards[0].have, 16);
  assert.equal(cards[0].gained, 4);
  assert.equal(cards[0].until, 200 + C.HOLD_MS);

  const kinds = ["arrows", "bombs", "seeds", "apples"].map((id, i) => {
    const before = C.collectSnapshot(s, 0);
    const afterS = { ...s, [id]: (s[id] ?? 0) + 1 };
    return C.diffCollects(before, C.collectSnapshot(afterS, 0), afterS)[0];
  });
  ({ cards, queue } = C.applyCollectEvents(cards, queue, kinds, 400));
  // one coin card already visible, plus three new, one queued
  assert.equal(cards.filter((c) => !c.fading).length, C.MAX_VISIBLE);
  assert.equal(queue.length, 2);
  assert.ok(queue.some((e) => e.id === "apples"));
});

test("a fading card is replaced from the queue after it times out", () => {
  C.resetCollectKeys();
  const s = base();
  const evs = ["coins", "arrows", "bombs", "seeds"].map((id) => {
    const afterS = { ...s, [id]: (s[id] ?? 0) + 1 };
    return C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot(afterS, 0), afterS)[0];
  });
  let { cards, queue } = C.applyCollectEvents([], [], evs, 0);
  assert.equal(cards.length, 3);
  assert.equal(queue.length, 1);
  ({ cards, queue } = C.tickCollectCards(cards, queue, C.HOLD_MS));
  assert.equal(cards.filter((c) => c.fading).length, 3);
  ({ cards, queue } = C.tickCollectCards(cards, queue, C.HOLD_MS + C.FADE_MS));
  assert.equal(cards.length, 1);
  assert.equal(cards[0].id, "seeds");
  assert.equal(queue.length, 0);
  assert.equal(cards[0].fading, false);
});

test("eating food heals you without a second heart popup; a grass heart and a container do pop", () => {
  const s = { ...base(), apples: 2, hp: 8, maxHp: 16 };
  const afterEat = { ...s, apples: 1, hp: 12 };
  const evsEat = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot(afterEat, 0), afterEat);
  assert.equal(evsEat.length, 0);

  const afterHeart = { ...s, hp: 12 };
  const evsHeart = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot(afterHeart, 0), afterHeart);
  assert.equal(evsHeart.length, 1);
  assert.equal(evsHeart[0].kind, "heart");
  assert.equal(evsHeart[0].have, 3);
  assert.equal(evsHeart[0].max, 4);
  assert.match(C.collectAria(evsHeart[0]), /Heart, 3 of 4 hearts/);
  assert.equal(C.formatHearts(14), "3½");

  const afterBox = { ...s, heartsExtra: 1, hp: 20, maxHp: 20 };
  const evsBox = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot(afterBox, 0), afterBox);
  assert.equal(evsBox[0].kind, "container");
  assert.equal(evsBox[0].full, true);
});

test("loading a save or leaving the overworld primes the watch, so counts do not pop", () => {
  assert.equal(C.shouldPrimeCollects("title", "overworld"), true);
  assert.equal(C.shouldPrimeCollects(undefined, "overworld"), true);
  assert.equal(C.shouldPrimeCollects("overworld", "overworld"), false);
  assert.equal(C.shouldPrimeCollects("overworld", "title"), true);
});

test("the HUD no longer keeps always-on coin or Find Pip chips, and the popup is wired up", () => {
  const over = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
  const cluster = readFileSync("src/game/components/ItemCluster.tsx", "utf8");
  const pack = readFileSync("src/game/components/Backpack.tsx", "utf8");
  const hud = readFileSync("src/game/components/Hud.tsx", "utf8");
  assert.match(over, /CollectPopup/);
  assert.doesNotMatch(over, /oot-coins/);
  assert.match(over, /data-testid="find-pip-chip"/);
  assert.match(over, /data-testid="pad-menu"/);
  // The chip must live inside the menu, not as a permanent top-left badge.
  const chipAt = over.indexOf('data-testid="find-pip-chip"');
  const menuAt = over.indexOf('data-testid="pad-menu"');
  assert.ok(menuAt >= 0 && chipAt > menuAt && chipAt - menuAt < 600);
  assert.match(pack, /find-pip-pack/);
  assert.match(pack, /pack-count/);
  assert.match(cluster, /ammo counts live on the collect popup/);
  assert.doesNotMatch(cluster, /text-\[7cff5a\]/);
  // Hearts helpers stay in Hud; the always-on rupee pile is no longer mounted.
  assert.match(hud, /export function Hearts/);
  assert.match(over, /<Hearts /);
  assert.match(over, /showMagic/);
});

