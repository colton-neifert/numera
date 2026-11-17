import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const beetle = readFileSync("src/game/world3d/beetle.tsx", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const companion = readFileSync("src/game/companion.ts", "utf8");

test("Green Forest's boss is the Giant Mossy Beetle (bloodless bug, Payton's plan)", () => {
  assert.match(beetle, /BEETLE_WORLD = "grove"/);
  assert.match(beetle, /BEETLE_NAME = "Giant Mossy Beetle"/);
  assert.match(beetle, /worldId === BEETLE_WORLD && kind === "warden"/);
  assert.match(beetle, /forked horn/);
});

test("the beetle has six legs, a pop-open shell for the tell, and a tired pose", () => {
  assert.equal((beetle.match(/\{ z: -?\d/g) ?? []).length, 6);
  assert.match(beetle, /warn = now === "tell"/);
  assert.match(beetle, /tired = now === "sit"/);
  assert.match(beetle, /rotation=\{\[0, Math\.PI, 0\]\}/); // foes face -z
});

test("only the grove warden is swapped; the fight rules and other temples are untouched", () => {
  assert.match(canvas, /isTempleBoss\(worldId, spot\.kind\) \? \(\s*<TempleBossBody/);
  assert.match(canvas, /<N64Foe kind=\{spot\.kind\}/);
  assert.match(canvas, /templeBossName\(worldId\) : "The Hollow Warden"/);
  assert.match(canvas, /noteFoe\(`boss-\$\{worldId\}`/);
  assert.match(companion, /noteFoe\(kind: string, tipOverride\?: string\)/);
});
