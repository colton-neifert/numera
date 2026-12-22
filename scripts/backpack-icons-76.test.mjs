// NUM-76 BACKPACK_ICONS (Kal: "Make the pictures in the backpack look better"): every Backpack item, gear weapon and
// Quick-Select entry resolves to its own upgraded illustrated picture (never the rock fallback), and gear pictures differ.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "icons76-"));
const files = {
  "src/game/components/iconPaint.ts": "iconPaint.mjs",
  "src/game/world3d/soldiers/foeWeapons.ts": "foeWeapons.mjs",
  "src/game/durability.ts": "durability.mjs",
  "src/game/heroGear.ts": "heroGear.mjs",
  "src/game/heroOutfits.ts": "heroOutfits.mjs",
  "src/game/mixes.ts": "mixes.mjs",
  "src/game/components/itemIcons76.ts": "itemIcons76.mjs",
};
const rename = { "./iconPaint": "./iconPaint.mjs", "./world3d/soldiers/foeWeapons": "./foeWeapons.mjs", "./durability": "./durability.mjs", "../heroGear": "./heroGear.mjs", "../heroOutfits": "./heroOutfits.mjs", "../mixes": "./mixes.mjs" };
for (const [src, out] of Object.entries(files)) {
  let js = ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  js = js.replace(/from "([^"]+)"/g, (m, p) => (rename[p] ? 'from "' + rename[p] + '"' : m));
  writeFileSync(join(dir, out), js);
}
const icons = await import(pathToFileURL(join(dir, "itemIcons76.mjs")).href);
const gear = await import(pathToFileURL(join(dir, "heroGear.mjs")).href);
const outfits = await import(pathToFileURL(join(dir, "heroOutfits.mjs")).href);
const mixes = await import(pathToFileURL(join(dir, "mixes.mjs")).href);
const ICONS = icons.ITEM_ICONS_76;

const PACK_IDS = [
  "sword", "fire", "ice", "knife", "shiny", "nightfall", "staff", "crown", "secretSkull", "secretMap", "shield", "axe",
  "bow", "arrows", "seeds", "boom", "bomb", "pole", "flute", "whistle", "compass", "key", "emerald", "ruby", "sapphire",
  "apple", "mushroom", "fish", "cooked", "wood", "rock", "rupee", "lantern", "flippers", "goggles", "freeze", "waterSuit",
  "heatSuit", "bottle", "tunic", "mixer", "drinkBottle",
  "banana", "flower", "heartfruit", "bakedApple", "roastBanana", "skewer", "flowerTea", "meat", "roastMeat", "stew", "egg", "friedEgg", "milk", "bottleTea",
  "bone", "horn", "tooth", "scale", "guts", "claw", "feather", "shell", "stinger", "jelly", "tusk", "silk",
];

function svgOk(draw) {
  assert.ok(typeof draw === "string" && draw.length > 200, "has a real drawing");
  for (const m of draw.matchAll(/url\(#([^)]+)\)/g)) assert.ok(draw.includes('id="' + m[1] + '"'), "gradient " + m[1] + " is defined in the same picture");
  assert.ok(!/NaN|undefined/.test(draw), "no broken numbers");
}

test("NUM-76: every Backpack item has its own upgraded picture (not the rock fallback)", () => {
  const ids = [...PACK_IDS, ...outfits.HERO_OUTFITS.map((o) => "outfit-" + o.id), ...mixes.MIX_DEFS.map((d) => d.id)];
  const seen = new Map();
  for (const raw of ids) {
    const id = icons.packArtId(raw, false);
    const art = ICONS[id];
    assert.ok(art, raw + " -> " + id + " has an upgraded picture");
    svgOk(art.draw);
    if (id !== "rock") assert.notEqual(art.draw, ICONS.rock.draw, raw + " is not the rock");
    seen.set(id, art.draw);
  }
  const draws = [...seen.values()];
  assert.equal(new Set(draws).size, draws.length, "no two Backpack items share a picture");
  assert.equal(icons.packArtId("shield", true), "shieldSteel");
  assert.notEqual(ICONS.shieldSteel.draw, ICONS.shield.draw);
});

test("NUM-76: every gear weapon (enemy, legendary, bow) has a distinct picture", () => {
  const draws = [];
  for (const g of gear.ALL_GEAR) {
    const art = ICONS[icons.gearIconId(g.id)];
    assert.ok(art, g.id + " has a picture");
    svgOk(art.draw);
    for (const plain of ["sword", "axe", "bow", "rock"]) assert.notEqual(art.draw, ICONS[plain].draw, g.id + " is not the plain " + plain);
    draws.push(art.draw);
  }
  assert.equal(new Set(draws).size, draws.length, "gear pictures are all different");
  assert.deepEqual(icons.GEAR_ICON_IDS, gear.ALL_GEAR.map((g) => "gear-" + g.id));
});

test("NUM-76: gradient ids never collide between pictures", () => {
  const owner = new Map();
  for (const [id, art] of Object.entries(ICONS)) for (const m of art.draw.matchAll(/id="([^"]+)"/g)) {
    assert.ok(!owner.has(m[1]) || owner.get(m[1]) === id, m[1] + " used by " + owner.get(m[1]) + " and " + id);
    owner.set(m[1], id);
  }
});

test("NUM-76: Quick-Select shows the same upgraded pictures", () => {
  const src = readFileSync("src/game/quickSelect.ts", "utf8");
  assert.match(src, /icon: bladeArtId\(b\)/);
  assert.match(src, /icon: gearIconId\(m\.id\)/);
  assert.match(src, /icon: gearIconId\(b\.id\)/);
  assert.match(src, /"shieldSteel" : "shield"/);
  assert.match(src, /"fireArrows" : "arrows"/);
  for (const b of ["steel", "fire", "ice", "shiny", "nightfall", "knife"]) assert.ok(ICONS[icons.bladeArtId(b)], b);
  for (const id of ["axe", "bow", "seeds", "arrows", "fireArrows", "shield", "shieldSteel"]) assert.ok(ICONS[id], id);
  const qs = readFileSync("src/game/components/QuickSelect.tsx", "utf8");
  assert.match(qs, /<ItemIcon id=\{e\.icon\}/);
  const bp = readFileSync("src/game/components/Backpack.tsx", "utf8");
  assert.match(bp, /<ItemArt id=\{packArtId\(it\.id, it\.id === "shield" && heroShield\(\) === "metal", it\.id === "shield" && heroShield\(\) === "dragon"\)\}/);
  const art = readFileSync("src/game/components/ItemArt.tsx", "utf8");
  assert.match(art, /Object\.assign\(ITEMS, ITEM_ICONS_76\)/);
});
