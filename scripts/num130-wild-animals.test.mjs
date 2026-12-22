// NUM-130: huntable wild animals drop meat; village pets and farm animals cannot be hunted.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "num130-"));
writeFileSync(join(dir, "rules.mjs"), ts.transpileModule(readFileSync("src/game/world3d/wildHuntRules.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const R = await import(pathToFileURL(join(dir, "rules.mjs")).href);
const hunt = readFileSync("src/game/world3d/wildHunt.tsx", "utf8");
const meadow = readFileSync("src/game/world3d/meadowArt.tsx", "utf8");

test("wild animals are huntable; village pets and farm animals are not", () => {
  for (const k of ["rabbit", "deer", "fox", "squirrel", "boar"]) assert.equal(R.isHuntable(k), true, k);
  for (const k of ["dog", "cat", "chicken", "hen", "sheep", "cow", "pig", "goat", "horse", "villager", ""]) assert.equal(R.isHuntable(k), false, k);
});

test("the existing field rabbits and deer are treated as wild", () => {
  assert.equal(R.EXISTING_WILD_NAMES.fieldRabbit, "rabbit");
  assert.equal(R.EXISTING_WILD_NAMES.fieldDeer, "deer");
});

test("several kinds of wild animals live in the grassy places", () => {
  const kinds = new Set(R.EXTRA_WILD_SEEDS.map((s) => s.kind));
  assert.ok(kinds.has("rabbit"));
  assert.ok(kinds.size >= 4, "rabbits plus other kinds");
  assert.ok(R.EXTRA_WILD_SEEDS.filter((s) => s.kind === "rabbit").length >= 5);
  for (const s of R.EXTRA_WILD_SEEDS) assert.ok(R.isHuntable(s.kind));
});

test("hits defeat animals; bigger animals take more hits; defeated animals drop meat", () => {
  const rab = R.makeHuntAnimal("r", "rabbit");
  assert.equal(R.hitAnimal(rab), "defeated");
  assert.equal(rab.alive, false);
  assert.equal(R.hitAnimal(rab), "none");
  const deer = R.makeHuntAnimal("d", "deer");
  assert.equal(R.hitAnimal(deer), "hurt");
  assert.equal(R.hitAnimal(deer), "defeated");
  for (const k of Object.keys(R.WILD)) assert.ok(R.WILD[k].meat >= 1, k);
  const dog = { ...R.makeHuntAnimal("p", "rabbit"), kind: "dog" };
  dog.hp = 1;
  assert.equal(R.hitAnimal(dog), "none");
  assert.equal(dog.alive, true);
});

test("defeated animals come back only after a while and only when the hero is far", () => {
  const a = R.makeHuntAnimal("r", "rabbit");
  R.hitAnimal(a);
  assert.equal(R.respawnStep(a, 10, 200), false);
  assert.equal(R.respawnStep(a, 1000, 5), false, "not right next to the hero");
  assert.equal(R.respawnStep(a, 0.1, 200), true);
  assert.equal(a.alive, true);
  assert.equal(a.hp, R.WILD.rabbit.hp);
});

test("sword reach", () => {
  assert.equal(R.swordReaches(null, 0, 0, 1, 0, 0.5), false);
  assert.equal(R.swordReaches({ x: 1.5, z: 0 }, 0, 0, 2.5, 0, 0.5), true);
  assert.equal(R.swordReaches({ x: 1.5, z: 0 }, 0, 0, 9, 0, 0.5), false);
});

test("the hunt is wired into the meadow, drops Raw Meat through the normal drops, and stays cartoony", () => {
  assert.match(meadow, /<WildHunt \/>/);
  assert.match(hunt, /kind: "meat"/);
  assert.match(hunt, /live\.drops\.push/);
  assert.match(hunt, /hopperPoof/);
  assert.match(hunt, /live\.arrows/);
  assert.match(hunt, /live\.blast/);
  assert.doesNotMatch(hunt, /blood|gore/i);
});
