import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const dir = mkdtempSync(join(tmpdir(), "herogear-"));
const js = (p) => ts.transpileModule(read(p), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const fix = (s, from, to) => s.split('from "' + from + '"').join('from "' + to + '"').split("from '" + from + "'").join('from "' + to + '"');
writeFileSync(join(dir, "durability.mjs"), js("src/game/durability.ts"));
writeFileSync(join(dir, "foeWeapons.mjs"), js("src/game/world3d/soldiers/foeWeapons.ts"));
let hg = js("src/game/heroGear.ts");
hg = fix(hg, "./world3d/soldiers/foeWeapons", "./foeWeapons.mjs");
hg = fix(hg, "./durability", "./durability.mjs");
writeFileSync(join(dir, "heroGear.mjs"), hg);
const H = await import(pathToFileURL(join(dir, "heroGear.mjs")));

test("enemy weapons become player gear; no Ice Shard Bow, no shields, no Relic Gear", () => {
  const ids = H.FOE_GEAR.map((g) => g.id);
  assert.ok(ids.includes("rusty_cleaver") && ids.includes("bone_harpoon"));
  assert.ok(!H.ALL_GEAR.some((g) => /ice_shard|shield|relic|triforce/i.test(g.id + g.name)));
  for (const g of H.ALL_GEAR) assert.ok(g.attack > 0 && g.uses > 0);
});

test("gear wears, warns at 20%, breaks; the next copy starts fresh", () => {
  const q = {};
  H.addGear(q, "rusty_cleaver", 2);
  const uses = H.GEAR.rusty_cleaver.uses;
  let warns = 0, broke = null;
  for (let i = 0; i < uses; i++) {
    const r = H.wearGearOnce(q, "rusty_cleaver");
    if (r.warn) warns++;
    if (r.broke) broke = r;
  }
  assert.equal(warns, 1);
  assert.equal(broke.copiesLeft, 1);
  assert.equal(H.gearUsesLeft(q, "rusty_cleaver"), uses);
  H.setEquipped(q, "melee", "rusty_cleaver");
  assert.equal(H.equippedGear(q, "melee"), "rusty_cleaver");
});

test("triple bows: normal fire 3 use 3, legendary fire 3 use 1", () => {
  assert.deepEqual(H.bowShot("eagle_bow"), { shots: 3, cost: 3, dmg: H.GEAR.eagle_bow.attack });
  assert.equal(H.bowShot("swift_bow").cost, 3);
  assert.equal(H.bowShot("sky_bow").shots, 3);
  assert.equal(H.bowShot("sky_bow").cost, 1);
  assert.equal(H.bowShot("starforged_bow").cost, 1);
  assert.equal(H.bowShot(null).shots, 1);
});

test("legendaries have powers, and everything is wired in", () => {
  assert.ok(H.LEGENDARY.length >= 8 && H.LEGENDARY.every((g) => g.power && g.powerText));
  assert.ok(read("src/game/world3d/WorldCanvas.tsx").includes("mult *= swordHitMult() * gearAttackMult()"));
  assert.ok(read("src/game/world3d/soldiers/Soldiers.tsx").includes("swordHitMult() * gearAttackMult()"));
  assert.ok(read("src/game/weaponWear.ts").includes('wearGear("melee")'));
  assert.ok(read("src/game/components/Backpack.tsx").includes("data-rarity"));
  assert.ok(read("src/game/input.ts").includes('e.code === "KeyN"'));
});
