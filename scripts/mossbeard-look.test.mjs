import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dialogue = readFileSync("src/game/dialogue.ts", "utf8");
const heroes = readFileSync("src/game/world3d/heroes.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");

const moss = dialogue.slice(dialogue.indexOf('id: "mossbeard"'), dialogue.indexOf('id: "mossbeard"') + 1800);

test("Mossbeard is an old chubby wizard in a purple starry robe and tall hat", () => {
  assert.match(moss, /kit: "robe"/);
  assert.match(moss, /hat: "wizard"/);
  assert.match(moss, /stars: true/);
  assert.match(moss, /beardLong: true/);
  assert.match(moss, /build: "heavy"/);
  assert.match(moss, /wide: 1\.22/);
  assert.match(moss, /elder: true/);
  assert.match(moss, /#5b2d8c/);
  assert.match(moss, /hair: "#f2f0e6"/);
});

test("wizard hat, star cloth, and a big hanging beard are in the character art", () => {
  assert.match(heroes, /function wizardHatGeo/);
  assert.match(heroes, /function starClothMap/);
  assert.match(heroes, /hat === "wizard"/);
  assert.match(heroes, /look\.beardLong/);
  assert.match(actors, /look\.wide \?\? 1/);
  assert.doesNotMatch(heroes.slice(heroes.indexOf("function wizardHatGeo"), heroes.indexOf("function wizardHatGeo") + 900), /boxGeometry|sphereGeometry/i);
});

test("Mossbeard look text stays original and faith-friendly", () => {
  assert.doesNotMatch(moss, /link|zelda|nintendo|ganon|navi|veyr/i);
});
