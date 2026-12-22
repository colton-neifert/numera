// Run 337 HOPPER_LOOT: animals drop meat, gross/bog critters drop a part (never guts); meat cooks for more hearts.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "loot-"));
const load = (src, name) => {
  writeFileSync(join(dir, name), ts.transpileModule(readFileSync(src, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText);
  return import(pathToFileURL(join(dir, name)).href);
};

const L = await load("src/game/loot.ts", "loot.mjs");

test("Run 337: animal hoppers drop meat; the Bog Hopper drops a scale, never guts", () => {
  assert.equal(L.foeDrop("ember"), "meat");
  assert.equal(L.foeDrop("frost"), "meat");
  assert.equal(L.foeDrop("dunes"), "meat");
  assert.equal(L.foeDrop("pine"), "meat");
  assert.equal(L.foeDrop("marsh"), "scale");
  // NUM-124: Kal asked for guts, so Gooey Guts is now a creature part.
  assert.deepEqual([...L.CREATURE_PART_IDS].sort(), ["bone", "horn", "scale", "tooth", "guts", "claw", "feather", "shell", "stinger", "jelly", "tusk", "silk"].sort());
  // NUM-8 FORAGE: picked wildflowers, herbs, acorns and pinecones are Materials parts too, but never critter drops.
  assert.deepEqual([...L.PART_IDS].sort(), ["bone", "horn", "scale", "tooth", "guts", "claw", "feather", "shell", "stinger", "jelly", "tusk", "silk", "sunblossom", "skybell", "mint", "acorn", "pinecone", "firefly"].sort());
  assert.ok(!L.isLootKind("sunblossom") && L.isLootKind("scale"));
  assert.equal(L.lootName("meat"), "Raw Meat");
  assert.equal(L.lootName("scale"), "Bog Scale");
});

test("Run 337: unknown part ids in old saves are ignored; known parts clamp", () => {
  assert.deepEqual(L.normParts(undefined), {});
  assert.deepEqual(L.normParts({ scale: 2, glorp: 9, horn: -1, bone: 3.8, tooth: 200 }), { scale: 2, bone: 3, tooth: 99 });
});

test("Run 337: raw meat fills one heart, roast meat fills two, and a fire cooks it", async () => {
  writeFileSync(join(dir, "mixes.mjs"), ts.transpileModule(readFileSync("src/game/mixes.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText);
  // pantry imports mixes — rewrite the import to the local mixes file after transpile? easier: transpile both and fix import.
  let pantry = ts.transpileModule(readFileSync("src/game/pantry.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  pantry = pantry.replace("./mixes", "./mixes.mjs");
  writeFileSync(join(dir, "kitchen106.mjs"), ts.transpileModule(readFileSync("src/game/kitchen106.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText.replace(/from "\.\/mixes"/g, 'from "./mixes.mjs"'));
  pantry = pantry.replace("./kitchen106", "./kitchen106.mjs");
  writeFileSync(join(dir, "pantry.mjs"), pantry);
  const P = await import(pathToFileURL(join(dir, "pantry.mjs")).href);
  assert.equal(P.PANTRY.meat.hp, 4);
  assert.equal(P.PANTRY.roastMeat.hp, 8);
  assert.equal(P.COOKS.meat.to, "roastMeat");
  assert.equal(P.COOKS.meat.hp, 8);
  assert.ok(P.RAW_ORDER.includes("meat"));
});
