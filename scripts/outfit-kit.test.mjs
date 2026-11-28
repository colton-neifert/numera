// Run 333 OUTFITS_333: every alternate outfit (ten backpack outfits + the Water and Heat temple suits) is dressed on the
// new hero rig: a palette, gear for each joint it touches, and the game still saves/loads the choice.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "outfits-"));
const opts = { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } };
writeFileSync(join(dir, "heroOutfits.mjs"), ts.transpileModule(readFileSync("src/game/heroOutfits.ts", "utf8"), opts).outputText);
const { HERO_OUTFITS, normHeroOutfit, outfitSafe } = await import(pathToFileURL(join(dir, "heroOutfits.mjs")).href);
const kit = readFileSync("src/game/world3d/people/heroOutfitKit.tsx", "utf8");
const proposal = readFileSync("src/game/world3d/people/heroProposal.tsx", "utf8");
const IDS = [...HERO_OUTFITS.map((o) => o.id), "water", "heat"];

test("every outfit and temple suit has a palette in the hero kit", () => {
  assert.equal(HERO_OUTFITS.length, 10);
  const pal = kit.slice(kit.indexOf("const PAL"), kit.indexOf("/** Which outfit the hero shows"));
  for (const id of IDS) assert.match(pal, new RegExp(`\\n  ${id}: \\{`), `palette for ${id}`);
});
test("every outfit has torso gear and at least one limb piece; each builder switch knows it", () => {
  for (const id of IDS) {
    const n = kit.split(`case "${id}"`).length - 1;
    assert.ok(n >= 4, `${id} appears in ${n} slot builders (want torso + arm/fore/shin pieces)`);
  }
});
test("the hero rig mounts the kit on head, torso, arms, forearms, thighs, shins and feet and re-colours his parts", () => {
  for (const slot of ["head", "torso", "arm", "fore", "thigh", "shin", "foot"]) assert.match(proposal, new RegExp(`<KitSlot slot="${slot}"`), slot);
  assert.match(proposal, /usePal\(\)/);
  assert.match(proposal, /cloth\(pal\.overalls\)/);
  // default overalls colour is unchanged
  assert.match(kit, /overalls: "#4a443c"/);
});
test("the kit never touches heroProposal exports while its module loads (circular import)", () => {
  const top = kit.split("\n").filter((l) => /^(void |const [A-Za-z_]+ = (sweep|lath|cloth|leather|mat|patch)\()/.test(l));
  assert.deepEqual(top, []);
});
test("outfit ids survive the save round trip and gameplay protection is unchanged", () => {
  for (const o of HERO_OUTFITS) assert.equal(normHeroOutfit(o.id), o.id);
  assert.equal(normHeroOutfit("nope"), "");
  assert.equal(outfitSafe("fire", "", "heat"), true);
  assert.equal(outfitSafe("iron", "", "water"), true);
  assert.equal(outfitSafe("snow", "fire", ""), false);
  assert.equal(outfitSafe("snow", "snow", ""), true);
});
