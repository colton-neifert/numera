import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

/**
 * Exercises the real src/game/saveRules.ts (and the looks.ts it imports): transpile both to ESM in a
 * temp dir and import them, so these tests track the source instead of a hand-kept mirror.
 */
const dir = mkdtempSync(join(tmpdir(), "save-rules-"));
for (const name of ["looks", "saveRules"]) {
  const src = readFileSync(new URL(`../src/game/${name}.ts`, import.meta.url), "utf8");
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  writeFileSync(join(dir, `${name}.mjs`), out.replace(/from "\.\/looks"/g, 'from "./looks.mjs"'));
}
const rules = await import(pathToFileURL(join(dir, "saveRules.mjs")).href);
const looks = await import(pathToFileURL(join(dir, "looks.mjs")).href);

test("normalizeLook keeps every custom pick (hair, pants, eye shape used to be forced back)", () => {
  const custom = {
    ...looks.BOY_LOOK,
    hair: "#1a1410",
    pants: "#5a3a22",
    eyeShape: "sharp",
    hairStyle: "spiky",
    tunic: "#8a2a2a",
    lashes: "curly",
    blush: "",
    blushAmt: 0,
  };
  const out = rules.normalizeLook(custom, "boy");
  for (const k of ["hair", "pants", "eyeShape", "hairStyle", "tunic", "lashes", "blush", "blushAmt"]) {
    assert.equal(out[k], custom[k], k);
  }
});

test("normalizeLook round-trips through JSON (save → continue → reload)", () => {
  const custom = { ...looks.GIRL_LOOK, hair: "#5c3a22", eyeShape: "narrow", boots: "#1a1410" };
  const saved = JSON.parse(JSON.stringify(rules.normalizeLook(custom, "girl")));
  assert.deepEqual(rules.normalizeLook(saved, "girl"), rules.normalizeLook(custom, "girl"));
});

test("normalizeLook fills gaps from the right gender and rejects junk", () => {
  const girl = rules.normalizeLook({ hair: "not-a-colour", eyeShape: "triangle", tunic: "#2f8aa0" }, "girl");
  assert.equal(girl.hair, looks.GIRL_LOOK.hair);
  assert.equal(girl.eyeShape, looks.GIRL_LOOK.eyeShape);
  assert.equal(girl.hairStyle, looks.GIRL_LOOK.hairStyle);
  assert.equal(rules.normalizeLook(null, "boy").hairStyle, looks.BOY_LOOK.hairStyle);
  assert.equal(rules.normalizeLook({ cap: "#ff0000" }, "boy").cap, "");
  assert.equal(rules.normalizeLook({ blushAmt: 7 }, "boy").blushAmt, 1);
});

test("placeIsSafe rejects the live default (0,12) on the meadow and junk positions", () => {
  assert.equal(rules.placeIsSafe({ world: "meadow", x: 0, z: 12, house: null }), false);
  assert.equal(rules.placeIsSafe(null), false);
  assert.equal(rules.placeIsSafe({ world: "meadow", x: NaN, z: 3, house: null }), false);
  assert.equal(rules.placeIsSafe({ world: "meadow", x: 1e9, z: 3, house: null }), false);
  assert.equal(rules.placeIsSafe({ world: "", x: 1, z: 3, house: null }), false);
});

test("placeIsSafe keeps real spots, dungeon entries and houses, and honours a ground check", () => {
  assert.equal(rules.placeIsSafe({ world: "meadow", x: 60, z: -30, house: null }), true);
  // (0,12) is a legitimate spot inside a dungeon's entry hall.
  assert.equal(rules.placeIsSafe({ world: "grave", x: 0, z: 12, house: null }), true);
  assert.equal(rules.placeIsSafe({ world: "meadow", x: 0, z: 12, house: "inn" }), true);
  const wet = () => false;
  assert.equal(rules.placeIsSafe({ world: "meadow", x: 60, z: -30, house: null }, wet), false);
  assert.equal(rules.placeIsSafe({ world: "meadow", x: 60, z: -30, house: "inn" }, wet), true);
});

const complete = () => ({ hasSword: true, hasHorse: true, hp: 88, coins: 680, arrows: 30, arrowsMax: 30, songs: ["a"], holding: "sword" });
const gear = () => ({ hasSword: true, hasBow: true, arrows: 30, arrowsMax: 30, holding: "sword" });

test("entryKit grants the finished-game kit once, then never refills hearts/rupees/ammo", () => {
  const first = rules.entryKit({ kitGiven: false }, { complete: true, testGear: true }, complete, gear);
  assert.equal(first.first, true);
  assert.equal(first.patch.kitGiven, true);
  assert.equal(first.patch.coins, 680);
  const again = rules.entryKit({ kitGiven: true }, { complete: true, testGear: true }, complete, gear);
  assert.equal(again.first, false);
  assert.deepEqual(again.patch, { hasSword: true, hasBow: true });
  assert.equal(rules.entryKit({ kitGiven: true }, { complete: true, testGear: false }, complete, gear), null);
});

test("entryKit keeps TEST_ALL_GEAR meaning 'every tool in hand' on each entry", () => {
  const first = rules.entryKit({}, { complete: false, testGear: true }, complete, gear);
  assert.equal(first.first, true);
  assert.equal(first.patch.arrows, 30);
  const later = rules.entryKit({ kitGiven: true }, { complete: false, testGear: true }, complete, gear);
  assert.deepEqual(later.patch, { hasSword: true, hasBow: true });
  assert.equal(rules.entryKit({}, { complete: false, testGear: false }, complete, gear), null);
});

test("horseSpotIsSafe keeps a real dry spot and sends junk or wet spots back to the paddock", () => {
  assert.equal(rules.horseSpotIsSafe({ x: 40, z: -60 }), true);
  assert.equal(rules.horseSpotIsSafe(null), false);
  assert.equal(rules.horseSpotIsSafe(undefined), false);
  assert.equal(rules.horseSpotIsSafe({ x: NaN, z: 1 }), false);
  assert.equal(rules.horseSpotIsSafe({ x: 1, z: Infinity }), false);
  assert.equal(rules.horseSpotIsSafe({ x: 5e6, z: 1 }), false);
  assert.equal(rules.horseSpotIsSafe({ x: "4", z: 1 }), false);
  // The caller's ground check (water, moat, outside the field) has the final say.
  assert.equal(rules.horseSpotIsSafe({ x: 40, z: -60 }, () => false), false);
  assert.equal(rules.horseSpotIsSafe({ x: 40, z: -60 }, (x, z) => x === 40 && z === -60), true);
});
