import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STORYBOOK_PAGES, STORYBOOK_QUEST, PIP_NOTE, storybookShouldOpen } from "../src/game/storybookPages.ts";

test("storybook has 4-6 pages telling Payton's legend and ends on Pip's note", () => {
  assert.ok(STORYBOOK_PAGES.length >= 4 && STORYBOOK_PAGES.length <= 6);
  const all = STORYBOOK_PAGES.map((p) => p.text).join(" ");
  assert.match(all, /first wizards/);
  assert.match(all, /crystal/);
  assert.match(all, /Onyx/);
  assert.match(all, /Far Tower/);
  assert.equal(PIP_NOTE, "Gone to see the strange light! Back soon. - Pip");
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
