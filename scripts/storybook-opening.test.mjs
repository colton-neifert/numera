import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STORYBOOK_PAGES, STORYBOOK_QUEST, PIP_NOTE, storybookShouldOpen } from "../src/game/storybookPages.ts";

test("storybook has 4-6 pages telling the legend and ends on the old map note (NUM-128: no Pip, no Onyx)", () => {
  assert.ok(STORYBOOK_PAGES.length >= 4 && STORYBOOK_PAGES.length <= 6);
  const all = STORYBOOK_PAGES.map((p) => p.text).join(" ");
  assert.match(all, /first wizards/);
  assert.match(all, /crystal/);
  assert.match(all, /Three Jewels/);
  assert.match(all, /trap door/);
  assert.doesNotMatch(all, /\bPip\b|Onyx|dragon/i);
  assert.equal(PIP_NOTE, "The Three Jewels open the castle trap door. Find them first!");
  assert.equal(STORYBOOK_PAGES.at(-1).text, PIP_NOTE);
  assert.equal(/taken|captured|Veyr|blood/i.test(all), false);
});

test("only a fresh new game or a menu replay opens the book; loading a save never does", () => {
  assert.equal(storybookShouldOpen(null, {}), false);
  assert.equal(storybookShouldOpen(undefined, { fieldVisit: 1 }), false);
  assert.equal(storybookShouldOpen("new", {}), true);
  assert.equal(storybookShouldOpen("new", { [STORYBOOK_QUEST]: 1 }), false);
  assert.equal(storybookShouldOpen("replay", { [STORYBOOK_QUEST]: 1 }), true);
  const saves = readFileSync(new URL("../src/game/saves.ts", import.meta.url), "utf8");
  assert.equal(/storybook/.test(saves), false, "load path must not open the book");
});

test("storybook files have no box/sphere or Nintendo names and use narration (no mumbles)", () => {
  for (const f of ["src/game/components/Storybook.tsx", "src/game/storybookPages.ts"]) {
    const t = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(/zelda|\blink\b|ganon|hyrule|navi\b|epona/i.test(t), false, f);
    assert.equal(/Mumble/.test(t), false, f);
  }
});

test("storybook no longer draws the dragon; the Three Jewels page draws three jewels (NUM-128)", () => {
  const text = readFileSync(new URL("../src/game/components/Storybook.tsx", import.meta.url), "utf8");
  assert.equal(text.indexOf("function Dragon"), -1, "dragon drawing removed");
  assert.doesNotMatch(text, /<Dragon\b/);
  const i = text.indexOf("function Jewel");
  assert.ok(i >= 0, "jewel drawing exists");
  assert.equal((text.match(/<Jewel /g) || []).length, 3);
});
