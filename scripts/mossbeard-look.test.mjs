import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dialogue = readFileSync("src/game/dialogue.ts", "utf8");
const heroes = readFileSync("src/game/world3d/heroes.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const face = readFileSync("src/game/world3d/lush/face.tsx", "utf8");

const moss = dialogue.slice(dialogue.indexOf('id: "mossbeard"'), dialogue.indexOf('id: "mossbeard"') + 2200);
const beard = heroes.slice(heroes.indexOf("{look.beardLong"), heroes.indexOf("{look.beardLong") + 2800);

test("Mossbeard is an old chubby wizard in a purple starry robe and tall hat", () => {
  assert.match(moss, /kit: "robe"/);
  assert.match(moss, /hat: "wizard"/);
  assert.match(moss, /stars: true/);
  assert.match(moss, /beardLong: true/);
  assert.match(moss, /build: "heavy"/);
  assert.match(moss, /wide: 1\.26/);
  assert.match(moss, /elder: true/);
  assert.match(moss, /#5b2d8c/);
  assert.match(moss, /hair: "#f2f0e6"/);
  assert.match(moss, /nose: "bulb"/);
  assert.match(moss, /bushyBrows: true/);
  assert.match(moss, /eyeShape: "wide"/);
  assert.match(moss, /#5eb3f0/);
});

test("wizard hat, star cloth, fluffy beard, bulb nose and bushy brows are in the art", () => {
  assert.match(heroes, /function wizardHatGeo/);
  assert.match(heroes, /function starClothMap/);
  assert.match(heroes, /hat === "wizard"/);
  assert.match(heroes, /look\.beardLong/);
  assert.match(heroes, /look\.bushyBrows/);
  assert.match(actors, /look\.wide \?\? 1/);
  assert.match(actors, /bushyBrows\?: boolean/);
  assert.match(face, /nose === "bulb"/);
  assert.match(heroes, /ctx\.arc/);
  // Beard lumps stay rounded: no needle-thin scales, high-detail icosahedrons.
  assert.match(beard, /icosahedronGeometry args=\{\[r, 2\]\}/);
  assert.doesNotMatch(beard, /scale=\{\[0\.42, 1\.25, 0\.36\]\}/);
  assert.doesNotMatch(heroes.slice(heroes.indexOf("function wizardHatGeo"), heroes.indexOf("function wizardHatGeo") + 900), /boxGeometry|sphereGeometry/i);
});

test("Mossbeard look text stays original and faith-friendly", () => {
  assert.doesNotMatch(moss, /link|zelda|nintendo|ganon|navi|veyr/i);
});


test("hat brim is raised and tilted back, and the long beard starts below the nose", () => {
  const hatAt = heroes.indexOf("{wizard ?");
  const hat = heroes.slice(hatAt, hatAt + 900);
  assert.match(hat, /position=\{\[0, 1\.28, 0\.02\]\}/);
  assert.match(hat, /rotation=\{\[0\.12, 0\.05, 0\]\}/);
  // Old mustache sat on the bulb nose (y 0.655, z -0.27). Every long-beard lump must start under it.
  const lumps = [...beard.matchAll(/\[-?[\d.]+, ([\d.]+), -?[\d.]+, /g)].map((m) => Number(m[1]));
  assert.ok(lumps.length >= 10, "beard lumps");
  assert.ok(Math.max(...lumps) <= 0.60, "top lump y " + Math.max(...lumps));
});
