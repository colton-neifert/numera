// NUM-124 MORE_DROPS (Kal, Dec 22): defeated enemies leave more kinds of things, including guts, not just a Sharp Tooth.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "num124-drops-"));
const load = (src, name) => {
  writeFileSync(join(dir, name), ts.transpileModule(readFileSync(src, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText);
  return import(pathToFileURL(join(dir, name)).href);
};
const L = await load("src/game/loot.ts", "loot.mjs");
let trader = ts.transpileModule(readFileSync("src/game/world3d/traderRules.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText.replace(/from "\.\.\/loot"/g, 'from "./loot.mjs"');
writeFileSync(join(dir, "traderRules.mjs"), trader);
const T = await import(pathToFileURL(join(dir, "traderRules.mjs")).href);
const G = await load("src/game/groundPickup.ts", "groundPickup.mjs").catch(() => null);

const NEW = ["guts", "claw", "feather", "shell", "stinger", "jelly", "tusk", "silk"];
const STEPS = Array.from({ length: 40 }, (_, i) => i / 40);

test("NUM-124: eight new creature parts exist, with names, and count as loot and parts", () => {
  for (const id of NEW) {
    assert.ok(L.CREATURE_PART_IDS.includes(id), id + " is a creature part");
    assert.ok(L.PARTS[id]?.name, id + " has a name");
    assert.ok(L.isLootKind(id) && L.isPartId(id), id + " is loot");
  }
  assert.equal(L.PARTS.guts.name, "Gooey Guts");
  assert.deepEqual(L.normParts({ guts: 3, silk: 2 }), { guts: 3, silk: 2 });
});

test("NUM-124: traveling traders buy every new part, and the pickup prompt names it", () => {
  for (const id of NEW) {
    assert.ok(T.SELL_PRICES[id] > 0, id + " sells");
    assert.equal(T.SELL_LABELS[id], L.PARTS[id].name);
    assert.ok(T.SELL_ORDER.includes(id), id + " is on the sell list");
  }
  if (G) for (const id of NEW) assert.equal(G.dropPrompt(id, 1).name, L.PARTS[id].name);
});

test("NUM-124: camp soldiers no longer always leave a Sharp Tooth; each kind leaves parts that fit it", () => {
  const all = new Set();
  for (const kind of ["rustback", "thornkin", "cinderjaw", "dunejackal", "frostmaw", "hollowknight"]) {
    const got = new Set(STEPS.map((u) => L.soldierPart(kind, u)));
    assert.ok(got.size >= 2, kind + " leaves more than one kind of part");
    for (const p of got) { assert.ok(L.CREATURE_PART_IDS.includes(p)); all.add(p); }
  }
  assert.ok(all.size >= 6, "soldiers together leave many kinds");
  const hollow = new Set(STEPS.map((u) => L.soldierPart("hollowknight", u)));
  assert.ok(hollow.has("bone") && hollow.has("guts"));
});

test("NUM-124: wild foes leave fitting parts (feathers from birds, silk from spiders, shells from bugs), and guts exist", () => {
  const set = (sp) => new Set(STEPS.map((u) => L.wildPart(sp, u)));
  assert.ok(set("rookbeak").has("feather"));
  assert.ok(set("webskitter").has("silk"));
  assert.ok(set("shellbug").has("shell"));
  assert.ok(set("stingtail").has("stinger"));
  assert.ok(set("tuskrump").has("tusk"));
  assert.ok(set("hisslet").has("scale"));
  assert.ok(set("gulpblob").has("jelly"));
  const guts = ["shambler", "snapvine", "webskitter", "rattlebones"].some((sp) => set(sp).has("guts"));
  assert.ok(guts, "some wild foes leave guts");
  for (const sp of ["whirlgust", "blastbloom", "cairntitan", "hexrobe"]) assert.equal(L.wildPart(sp, 0.5), null, sp + " leaves no creature part");
  const marsh = new Set(STEPS.map((u) => L.hopperDrop("marsh", u)));
  assert.ok(marsh.has("guts") && marsh.has("scale"));
  assert.equal(L.hopperDrop("ember", 0.5), "meat");
});

test("NUM-124: the game wires the new drops in (soldiers, hoppers, wild foes, ground models, icons)", () => {
  const soldiers = readFileSync("src/game/world3d/soldiers/Soldiers.tsx", "utf8");
  assert.match(soldiers, /kind: soldierPart\(s\.kind, Math\.random\(\)\)/);
  assert.doesNotMatch(soldiers, /kind: "tooth", x: s\.x \+ 0\.4/);
  assert.match(readFileSync("src/game/world3d/island/regionFoes.tsx", "utf8"), /hopperDrop\(spot\.kind, Math\.random\(\)\)/);
  assert.match(readFileSync("src/game/world3d/compendium/CompendiumFoes.tsx", "utf8"), /wildPart\(f\.sp, Math\.random\(\)\)/);
  const mesh = readFileSync("src/game/world3d/lootMesh.tsx", "utf8");
  const icons = readFileSync("src/game/components/itemIcons76.ts", "utf8");
  for (const id of NEW) {
    assert.ok(mesh.includes('kind === "' + id + '"'), id + " has a ground model");
    assert.ok(icons.includes('add("' + id + '"'), id + " has a backpack icon");
  }
});
