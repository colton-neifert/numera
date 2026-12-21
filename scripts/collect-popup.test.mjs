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
writeFileSync(join(dir, "kitchen106.mjs"), ts.transpileModule(readFileSync("src/game/kitchen106.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText.replace(/from "\.\/mixes"/g, 'from "./mixes.mjs"'));
writeFileSync(join(dir, "pantry.mjs"), pantryJs.replace(/from "\.\/mixes"/g, 'from "./mixes.mjs"').replace(/from "\.\/kitchen106"/g, 'from "./kitchen106.mjs"'));
const popJs = ts.transpileModule(readFileSync("src/game/collectPopup.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
writeFileSync(join(dir, "collectPopup.mjs"), popJs.replace(/from "\.\/pantry"/g, 'from "./pantry.mjs"').replace(/from "\.\/kitchen106"/g, 'from "./kitchen106.mjs"'));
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
  assert.equal(cards[0].shown, 12);
  assert.equal(cards[0].from, 12);
  assert.equal(cards[0].until, 200 + 4 * C.TICK_MS + C.HOLD_MS);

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
  ({ cards, queue } = C.tickCollectCards(cards, queue, C.TICK_MS));
  assert.ok(cards.every((c) => c.shown === c.have));
  const fadeAt = C.TICK_MS + C.HOLD_MS;
  ({ cards, queue } = C.tickCollectCards(cards, queue, fadeAt));
  assert.equal(cards.filter((c) => c.fading).length, 3);
  ({ cards, queue } = C.tickCollectCards(cards, queue, fadeAt + C.FADE_MS));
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

test("the collect popup has no outlined card or plaque behind the icon and counts", () => {
  const css = readFileSync("src/styles.css", "utf8");
  const start = css.indexOf(".collect-card {");
  const end = css.indexOf(".collect-card.is-out");
  assert.ok(start >= 0 && end > start);
  const card = css.slice(start, end);
  assert.match(card, /background:\s*none/);
  assert.match(card, /border:\s*0/);
  assert.match(card, /box-shadow:\s*none/);
  assert.doesNotMatch(card, /border:\s*1/);
  assert.match(css, /\.collect-art > rect \{ display: none/);
  assert.match(css, /text-shadow/);
});



test("rollPlan is one clink per coin, five for five, and a capped longer roll for a huge grab", () => {
  assert.deepEqual(C.rollPlan(1), { clinks: 1, step: 1, duration: C.TICK_MS });
  assert.deepEqual(C.rollPlan(5), { clinks: 5, step: 1, duration: 5 * C.TICK_MS });
  const big = C.rollPlan(100);
  assert.equal(big.clinks, C.MAX_CLINKS);
  assert.equal(big.step, Math.ceil(100 / C.MAX_CLINKS));
  assert.equal(big.duration, C.MAX_CLINKS * C.TICK_MS);
  assert.ok(big.duration < 100 * C.TICK_MS);
});

test("a new card starts at the old count and ticks toward the new one, clinking once per step", () => {
  C.resetCollectKeys();
  const s = base();
  const ev = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot({ ...s, coins: 17 }, 0), { ...s, coins: 17 })[0];
  let { cards, queue } = C.applyCollectEvents([], [], [ev], 0);
  assert.equal(cards[0].shown, 12);
  assert.equal(cards[0].from, 12);
  assert.equal(cards[0].have, 17);
  assert.equal(cards[0].dir, "up");
  let clinks = 0;
  ({ cards, queue, clinks } = C.tickCollectCards(cards, queue, C.TICK_MS));
  assert.equal(cards[0].shown, 13);
  assert.equal(clinks, 1);
  ({ cards, queue, clinks } = C.tickCollectCards(cards, queue, 5 * C.TICK_MS));
  assert.equal(cards[0].shown, 17);
  assert.equal(clinks, 4);
  assert.equal(C.formatDelta(5), "+5");
});

test("spending coins pops downward with a minus sign, and other spends do not", () => {
  const s = { ...base(), coins: 20, arrows: 8 };
  const spend = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot({ ...s, coins: 15 }, 0), { ...s, coins: 15 });
  assert.equal(spend.length, 1);
  assert.equal(spend[0].id, "coins");
  assert.equal(spend[0].dir, "down");
  assert.equal(spend[0].gained, 5);
  assert.equal(spend[0].have, 15);
  assert.equal(C.formatDelta(-5), "−5");
  assert.match(C.collectAria(spend[0]), /−5/);
  C.resetCollectKeys();
  let { cards } = C.applyCollectEvents([], [], spend, 0);
  assert.equal(cards[0].shown, 20);
  const ticked = C.tickCollectCards(cards, [], C.TICK_MS);
  assert.equal(ticked.cards[0].shown, 19);
  assert.equal(ticked.clinks, 1);
  const shot = C.diffCollects(C.collectSnapshot(s, 0), C.collectSnapshot({ ...s, arrows: 7 }, 0), { ...s, arrows: 7 });
  assert.equal(shot.length, 0);
});

test("the cap is shown only when the bag is nearly or fully full", () => {
  assert.equal(C.showCap(13, 100, false), false);
  assert.equal(C.showCap(85, 100, false), true);
  assert.equal(C.showCap(100, 100, true), true);
  assert.equal(C.showCap(4, null, false), false);
});

test("head projection puts a world point in front of the camera onto the screen, a little to the right of the hero", () => {
  const cam = { x: 0, y: 2.4, z: 5.8 };
  const look = { x: 0, y: 1.32, z: 0 };
  const mid = C.projectWorldToScreen(look.x, look.y, look.z, cam, look, C.CAM_FOV, 16 / 9, 1600, 900);
  assert.ok(mid);
  assert.ok(Math.abs(mid.x - 800) < 2);
  assert.ok(Math.abs(mid.y - 450) < 2);
  const hero = { x: 0, y: 0, z: 0 };
  const world = C.headPopupWorld(hero, cam, look);
  assert.ok(world.y > hero.y + 1.3);
  const at = C.projectWorldToScreen(world.x, world.y, world.z, cam, look, C.CAM_FOV, 16 / 9, 1600, 900);
  assert.ok(at);
  assert.ok(at.x > mid.x);
  assert.ok(at.y < mid.y);
});

test("hearts are plain solid red with a gold outline and no shiny highlight (Run 430, Payton), and front-screen HUD chrome has no hard outlines", () => {
  const hud = readFileSync("src/game/components/Hud.tsx", "utf8");
  const start = hud.indexOf("export function HeartIcon");
  const heart = hud.slice(start, hud.indexOf("export function", start + 10) === -1 ? start + 2500 : hud.indexOf("export function", start + 10) || start + 2500);
  // If HeartIcon is last export near Compass, just slice a window.
  const icon = hud.slice(start, start + 1800);
  assert.doesNotMatch(icon, /linearGradient|radialGradient/, "no glossy gradient or highlight on the hearts");
  assert.match(icon, /heart-rim/, "gold outline path");
  assert.match(readFileSync("src/styles.css", "utf8"), /\.heart-icon \.heart-rim \{[^}]*stroke:\s*#f0c33c/);
  assert.doesNotMatch(icon, /emblem|oak-leaf|star path|HeartEmblem|symbol/i);
  assert.doesNotMatch(icon, /stroke="#1a100c"/);
  const css = readFileSync("src/styles.css", "utf8");
  const hs = css.indexOf(".heart-icon {");
  const hcss = css.slice(hs, hs + 500);
  assert.match(hcss, /stroke:\s*none/);
  assert.doesNotMatch(hcss, /stroke:\s*#1a100c/);
  assert.match(css, /\.oot-magic[\s\S]{0,280}border:\s*0/);
  const cluster = readFileSync("src/game/components/ItemCluster.tsx", "utf8");
  assert.doesNotMatch(cluster, /border-2/);
  const pad = readFileSync("src/game/components/TouchPad.tsx", "utf8");
  assert.doesNotMatch(pad, /border-2/);
  const over = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
  assert.doesNotMatch(over, /rounded-full border-2 border-\[#c9a227\]\/70/);
  const mini = readFileSync("src/game/components/Minimap.tsx", "utf8");
  assert.doesNotMatch(mini, /rgba\(240,220,150,0\.9\)/);
});
