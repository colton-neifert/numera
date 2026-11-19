// Run 254: Night Grave's Dark Goggles (temple plan tool 6).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "goggles-"));
const src = readFileSync("src/game/goggles.ts", "utf8");
writeFileSync(join(dir, "goggles.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const G = await import(pathToFileURL(join(dir, "goggles.mjs")).href);
const read = (f) => readFileSync(f, "utf8");

test("goggles are a new quest flag: old saves and new games start without them", () => {
  assert.equal(G.GOGGLES_QUEST, "goggles");
  assert.equal(G.hasGoggles(undefined), false);
  assert.equal(G.hasGoggles({}), false);
  assert.equal(G.hasGoggles({ templePlan8: 1, flippers: 1 }), false);
  assert.equal(G.hasGoggles({ goggles: 1 }), true);
});

test("goggles show the unseen path further than the lantern, and lift the dark", () => {
  assert.ok(G.revealRadius(false, true) > G.revealRadius(true, false));
  assert.ok(G.revealRadius(true, false) > G.revealRadius(false, false));
  const v = G.goggleView({ near: 12, far: 58, hemi: 0.56, amb: 0.3 });
  assert.ok(v.far > 58 && v.near > 12 && v.hemi > 0.56 && v.amb > 0.3);
  assert.ok(v.far < 120, "still a dark place, not daylight");
});

test("Night Grave has a big goggles chest before the unseen path, and it is granted once", () => {
  const puzzles = read("src/game/world3d/puzzles.ts");
  assert.match(puzzles, /id: "ngg", x: 18\.2, z: roomZ\(2\) \+ 4, need: "none", coins: 0, item: "goggles"/);
  assert.match(puzzles, /"flippers", "goggles"[^\]]*\]\)/, "goggles are big loot");
  const canvas = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(canvas, /item === "goggles"/);
  assert.match(canvas, /setQuest\(GOGGLES_QUEST, 1\)/);
  assert.match(canvas, /if \(hasGoggles\(g\.quests\)\) \{\s*g\.addCoins\(OWNED_CHEST_RUPEES\)/);
  const items = read("src/game/items.ts");
  assert.match(items, /goggles: \{ title: "You got the Dark Goggles!"/);
  const sig = read("src/game/world3d/templeSig.ts");
  assert.match(sig, /graveReveal\(d: number, lantern: boolean, solved: boolean, goggles = false\)/);
});

test("goggles show in the backpack and as a HUD chip, no new light", () => {
  assert.match(read("src/game/components/Backpack.tsx"), /name: "Dark Goggles"/);
  assert.match(read("src/game/components/AirMeter.tsx"), /export function GoggleRim/);
  assert.match(read("src/game/screens/OverworldScreen.tsx"), /<GoggleRim \/>/);
  const canvas = read("src/game/world3d/WorldCanvas.tsx");
  const i = canvas.indexOf("const gogOn");
  assert.ok(i > 0);
  assert.doesNotMatch(canvas.slice(i, i + 900), /Light/);
});
