// NUM-84 (Kal t1447u/t1448u: "I need to see a picture for every single weapon and bow and they need to be different"):
// every bow has its own silhouette, colours and signature detail (not one curved stick recoloured), and the tusk blade
// and knight sword are clearly different shapes.
// Quick-Select entry resolves to its own upgraded illustrated picture (never the rock fallback), and gear pictures differ.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "bows84-"));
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
const ICONS = icons.ITEM_ICONS_76;


function svgOk(draw) {
  assert.ok(typeof draw === "string" && draw.length > 200, "has a real drawing");
  for (const m of draw.matchAll(/url\(#([^)]+)\)/g)) assert.ok(draw.includes('id="' + m[1] + '"'), "gradient " + m[1] + " is defined in the same picture");
  assert.ok(!/NaN|undefined/.test(draw), "no broken numbers");
}
const BOWS = ["bow", "gear-hunter_bow", "gear-ranger_bow", "gear-longbow", "gear-eagle_bow", "gear-swift_bow", "gear-sky_bow", "gear-starforged_bow", "gear-inferno_bow", "gear-desert_bow"];
const strip = (d) => d.replace(/i76_[a-zA-Z0-9_]+_/g, "");
const colours = (d) => new Set([...d.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));

test("NUM-84: all 10 bows exist and no two share the same picture", () => {
  const seen = new Map();
  for (const id of BOWS) {
    const art = ICONS[id];
    assert.ok(art, id + " has a picture");
    svgOk(art.draw);
    const key = strip(art.draw);
    for (const [other, k] of seen) assert.notEqual(key, k, id + " differs from " + other);
    seen.set(id, key);
  }
  assert.equal(seen.size, 10);
});

test("NUM-84: no bow is the old shared bowShape stick (each has its own limb path)", () => {
  // the old shared limb curves used by every bow before NUM-84
  const OLD = ["M40 8 Q30 14 30 24 Q14 46 30 72 Q30 82 40 88", "M40 4 Q10 48 40 92", "M38 10 Q14 48 38 86"];
  const limbs = new Map();
  for (const id of BOWS) {
    const d = ICONS[id].draw;
    for (const o of OLD) assert.ok(!d.includes(o), id + " no longer uses the shared bow stick");
    const paths = [...d.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).sort((a, b) => b.length - a.length);
    limbs.set(id, paths[0]);
  }
  assert.equal(new Set(limbs.values()).size, BOWS.length, "every bow's main limb outline is unique: " + JSON.stringify([...limbs]));
});

test("NUM-84: each bow carries its own signature colours and details", () => {
  const has = (id, ...cs) => { const c = colours(ICONS[id].draw); for (const x of cs) assert.ok(c.has(x), id + " uses " + x); };
  has("bow", "#d8a464", "#8a5a34");                 // light wood + leather wrap
  has("gear-hunter_bow", "#4e2e16", "#efe4c8", "#b8302a"); // dark wood, bone antlers, red wrap
  has("gear-ranger_bow", "#5aa03a", "#b8ec70");     // leaf green + leaf sprouts
  has("gear-longbow", "#c08848", "#d8a83a");        // yew + brass caps
  has("gear-eagle_bow", "#b8762e", "#fffaf0");      // golden brown + white wing feathers
  has("gear-swift_bow", "#22b89a", "#b8f4e0");      // teal wind bow + ribbons
  has("gear-sky_bow", "#5ab8f0", "#e8eef6");        // sky blue + silver
  has("gear-starforged_bow", "#4a2e8a");            // cosmic indigo
  has("gear-inferno_bow", "#e04a1a", "#ff7a1e");    // flame orange
  has("gear-desert_bow", "#e0c080", "#2ab0c8");     // sandy bone + turquoise
  // swift is teal, never the starforged purple
  assert.ok(!colours(ICONS["gear-swift_bow"].draw).has("#5a4a9a"), "swift bow is not purple");
  // starforged is a filled crescent moon, ranger uses filled leaf limbs, desert uses horn shapes
  assert.ok(ICONS["gear-starforged_bow"].draw.includes("M50 6 Q4 48 50 90"), "starforged crescent");
  assert.ok(ICONS["gear-ranger_bow"].draw.includes("Q14 40 22 22"), "ranger leaf limbs");
  assert.ok(ICONS["gear-desert_bow"].draw.includes("Q18 44 18 28"), "desert horn limbs");
});

test("NUM-84: tusk blade and knight sword are different shapes", () => {
  const t = ICONS["gear-tusk_blade"].draw, k = ICONS["gear-knight_sword"].draw;
  assert.ok(t.includes("M34 64 Q28 40 40 22"), "tusk blade is a broad curved tusk");
  assert.ok(k.includes("M40 62 L40 20 L48 8 L56 20 L56 62 Z"), "knight sword is a straight broadsword");
  const kc = colours(k);
  assert.ok(kc.has("#2448a8"), "knight sword has the royal blue crossguard");
  assert.ok(colours(t).has("#ece0c0"), "tusk blade is ivory");
  assert.ok(!k.includes("M34 64 Q28 40"), "knight sword is not a tusk");
});

test("NUM-84: every gear weapon picture is still unique", () => {
  const draws = gear.ALL_GEAR.map((g) => strip(ICONS[icons.gearIconId(g.id)].draw));
  assert.equal(new Set(draws).size, draws.length);
});
