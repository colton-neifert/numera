// NUM-141 (Kal t1901u/t1902u): villagers kept opening with lines about Mira being in the apple tree.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dlg = readFileSync("src/game/dialogue.ts", "utf8");
const amb = readFileSync("src/game/ambientTalk.ts", "utf8");

test("villager greeting lines no longer all talk about Mira in the tree", () => {
  const start = dlg.indexOf("function missMira(");
  const end = dlg.indexOf("function noticeHorse(", start);
  assert.ok(start > 0 && end > start);
  const body = dlg.slice(start, end);
  const lines = [...body.matchAll(/^\s+(\w+): `(.*)`,$/gm)];
  assert.ok(lines.length >= 26, "all villager greetings present");
  for (const [, who, text] of lines) {
    assert.doesNotMatch(text, /Mira|apples|tree|leaves/i, who + " still talks about Mira");
    assert.ok(text.length > 8, who + " has a real line");
  }
});

test("Mira keeps her own dialogue", () => {
  assert.match(dlg, /speaker: "Mira"/);
});

test("overhead chatter does not call Mira down from the tree", () => {
  assert.doesNotMatch(amb, /Mira/);
});
