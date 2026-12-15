// Run 450 BACKPACK_PAD: pure tab + grid math.
import { test } from "node:test";
import assert from "node:assert/strict";
const P = () => import("../src/game/packTabs.ts");

test("467: tabs are in BotW order, with our Gear and System tabs, and RB / LB wrap", async () => {
  const { PACK_TABS, stepTab } = await P();
  assert.deepEqual(PACK_TABS.map((t) => t.name), ["Weapons", "Bows & Arrows", "Shields", "Outfits", "Materials", "Food", "Key Items", "Gear", "System"]);
  const n = PACK_TABS.length;
  assert.equal(stepTab(0, -1), n - 1);
  assert.equal(stepTab(n - 1, 1), 0);
  assert.equal(stepTab(2, 1), 3);
});

test("467: grids are padded with empty squares so they look full (20 minimum, whole rows)", async () => {
  const { padSlots } = await P();
  assert.equal(padSlots(0), 20);
  assert.equal(padSlots(3), 20);
  assert.equal(padSlots(20), 20);
  assert.equal(padSlots(21), 25);
  assert.equal(padSlots(26), 30);
});

test("467: Y sorts by type, name, then most first, and the picked order is stable", async () => {
  const { nextSort, sortPackItems } = await P();
  assert.equal(nextSort("type"), "name");
  assert.equal(nextSort("name"), "most");
  assert.equal(nextSort("most"), "type");
  const list = [{ name: "Pear", count: 2 }, { name: "Apple", count: 9 }, { name: "Fig" }];
  assert.deepEqual(sortPackItems(list, "type").map((x) => x.name), ["Pear", "Apple", "Fig"]);
  assert.deepEqual(sortPackItems(list, "name").map((x) => x.name), ["Apple", "Fig", "Pear"]);
  assert.deepEqual(sortPackItems(list, "most").map((x) => x.name), ["Apple", "Pear", "Fig"]);
  assert.deepEqual(list.map((x) => x.name), ["Pear", "Apple", "Fig"]); // never mutates
});

test("450: grid rows, sections start on a new row (arrows under the bows)", async () => {
  const { layoutGrid } = await P();
  const c = layoutGrid([2, 1], 5);
  assert.deepEqual(c.map((x) => [x.row, x.col, x.section]), [[0, 0, 0], [0, 1, 0], [1, 0, 1]]);
  const big = layoutGrid([7], 5);
  assert.deepEqual(big.map((x) => [x.row, x.col]), [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 0], [1, 1]]);
});

test("450: left / right walk in order and clamp, up / down keep the column", async () => {
  const { layoutGrid, moveInGrid } = await P();
  const c = layoutGrid([7], 5);
  assert.equal(moveInGrid(c, 0, "left"), 0);
  assert.equal(moveInGrid(c, 4, "right"), 5); // end of row 0 steps to the start of row 1
  assert.equal(moveInGrid(c, 6, "right"), 6);
  assert.equal(moveInGrid(c, 1, "down"), 6);
  assert.equal(moveInGrid(c, 3, "down"), 6); // nearest column on the short last row
  assert.equal(moveInGrid(c, 6, "up"), 1);
  assert.equal(moveInGrid(c, 2, "up"), 2); // top row: stays
  assert.equal(moveInGrid(c, 6, "down"), 6); // bottom row: stays
});

test("450: moving down from a bow lands on the arrows below it", async () => {
  const { layoutGrid, moveInGrid } = await P();
  const c = layoutGrid([2, 1], 5);
  assert.equal(moveInGrid(c, 1, "down"), 2);
  assert.equal(moveInGrid(c, 2, "up"), 0);
});

test("450: empty grid is safe", async () => {
  const { moveInGrid } = await P();
  assert.equal(moveInGrid([], 0, "down"), 0);
});

import { readFileSync } from "node:fs";
const pad = () => import("../src/game/padMap.ts");
const smp = (down = [], ax = [0, 0, 0, 0]) => {
  const b = Array(16).fill(false);
  for (const i of down) b[i] = true;
  return { connected: true, buttons: b, axes: ax };
};

test("450: in menus RB / LB and a right-stick flick switch tabs, Y is 'more'", async () => {
  const { mapPadFrame, freshHolds, PAD } = await pad();
  const t = (prev, curr) => mapPadFrame(prev, curr, "menu", 0, freshHolds(), false).actions.map((a) => (a.dir != null ? `${a.type}:${a.dir}` : a.type));
  assert.ok(t(smp(), smp([PAD.RB])).includes("tab:1"));
  assert.ok(t(smp(), smp([PAD.LB])).includes("tab:-1"));
  assert.ok(t(smp(), smp([], [0, 0, 0.9, 0])).includes("tab:1"));
  assert.ok(t(smp(), smp([], [0, 0, -0.9, 0])).includes("tab:-1"));
  // holding the stick over does not repeat
  assert.ok(!t(smp([], [0, 0, 0.9, 0]), smp([], [0, 0, 0.95, 0])).includes("tab:1"));
  assert.ok(t(smp(), smp([PAD.Y])).includes("alt"));
});

test("450: the field never gets tab / alt actions", async () => {
  const { mapPadFrame, freshHolds, PAD } = await pad();
  const acts = mapPadFrame(smp(), smp([PAD.Y]), "field", 0, freshHolds(), false).actions.map((a) => a.type);
  assert.ok(!acts.includes("alt") && !acts.includes("tab"));
});

test("450: rescue stew goes to the pack, never eaten for him", () => {
  const claim = readFileSync(new URL("../src/game/world3d/folkClaim.ts", import.meta.url), "utf8");
  assert.match(claim, /addPantry\("stew"\)/);
  assert.doesNotMatch(claim, /healAll|mealFastLeft/);
  const store = readFileSync(new URL("../src/game/store.ts", import.meta.url), "utf8");
  assert.match(store, /id === "stew"\) live\.mealFastLeft = 300/);
});

import { existsSync } from "node:fs";
test("467: the pack is a full-screen BotW-style menu with an action list, sort, corner hearts + rupees, and the menu tick", () => {
  const src = readFileSync(new URL("../src/game/components/Backpack.tsx", import.meta.url), "utf8");
  assert.match(src, /data-testid="pack-actions"/);
  assert.match(src, /data-testid="pack-corner"/);
  assert.match(src, /label: "Hold"/);
  assert.match(src, /label: "Drop"|"Drop"/);
  assert.match(src, /sfx\.menuMove\(\)/);
  assert.match(src, /sfx\.packOpen\(\)/);
  assert.match(src, /sfx\.munch\(\)/);
  assert.match(src, /pack-sparkles/);
  assert.match(src, /<PackHero \/>/);
  assert.doesNotMatch(src, /sfx\.select\(\);\s*\n\s*select\(i\)/);
});
