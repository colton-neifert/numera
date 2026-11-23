import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dialogue = readFileSync("src/game/dialogue.ts", "utf8");
const heroes = readFileSync("src/game/world3d/heroes.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const face = readFileSync("src/game/world3d/lush/face.tsx", "utf8");

const moss = dialogue.slice(dialogue.indexOf('id: "mossbeard"'), dialogue.indexOf('id: "mossbeard"') + 2200);
const beard = heroes.slice(heroes.indexOf("{look.beardLong"), heroes.indexOf(') : style === "beard" || look.beard'));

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
  // Long beard is a sculpted volume plus tapered locks, not a cluster of puffs.
  assert.match(heroes, /function wizardBeardVolumeGeo/);
  assert.match(heroes, /function taperedStrandGeo/);
  assert.doesNotMatch(beard, /icosahedronGeometry|sphereGeometry/i);
  assert.doesNotMatch(heroes.slice(heroes.indexOf("function wizardHatGeo"), heroes.indexOf("function wizardHatGeo") + 900), /boxGeometry|sphereGeometry/i);
});

test("Mossbeard look text stays original and faith-friendly", () => {
  assert.doesNotMatch(moss, /link|zelda|nintendo|ganon|navi|veyr/i);
});


test("wizard hat sits on the head with a plum band, and the beard is long and full", () => {
  const hatAt = heroes.indexOf("{wizard ?");
  const hat = heroes.slice(hatAt, hatAt + 2400);
  // Seated on the skull, just above the brows — not floating over a bald crown.
  assert.match(hat, /position=\{\[0, 0\.97, 0\.02\]\}/);
  assert.match(hat, /rotation=\{\[0\.04, 0\.04, 0\]\}/);
  // Thin dark-plum band hugging the cone; no gold ring.
  assert.match(hat, /#3a1848/);
  assert.doesNotMatch(hat, /#c9a227/);
  assert.doesNotMatch(hat, /torusGeometry/);
  assert.match(hat, /tuft/);
  // Hollow opening so the crown goes inside the hat (no closed floor at r 0).
  const geo = heroes.slice(heroes.indexOf("function wizardHatGeo"), heroes.indexOf("function wizardHatGeo") + 1200);
  assert.doesNotMatch(geo, /\[0\.00, 0\.00\]/);
  // Hair on him is tapered locks, not puffs: beard, hat tufts and bushy brows.
  assert.doesNotMatch(beard, /icosahedronGeometry|sphereGeometry/i);
  assert.doesNotMatch(hat, /tuft[\s\S]{0,400}icosahedronGeometry/);
  const browsAt = heroes.indexOf("look.bushyBrows && !asleep");
  const brows = heroes.slice(browsAt, browsAt + 1800);
  assert.match(brows, /HairStrand/);
  assert.doesNotMatch(brows, /icosahedronGeometry|sphereGeometry/i);
  // Mustache under the nose, a small chin cup, and locks that start on the face and hug the robe.
  assert.match(beard, /mustache-l/);
  assert.match(beard, /wizardBeardVolumeGeo/);
  const lockCount = (beard.match(/id: "lock-/g) || []).length;
  assert.ok(lockCount >= 8 && lockCount <= 14, "lock count " + lockCount);
  assert.match(beard, /cheek-l/);
  assert.match(beard, /jaw-l/);
  assert.match(beard, /burn-l/);
  assert.match(beard, /chin-l/);
  // Ridged hugging under-fill behind the locks, not a full lathe or a floating bib at z -0.78.
  const volAt = heroes.indexOf("function wizardBeardVolumeGeo");
  const vol = heroes.slice(volAt, volAt + 3600);
  assert.match(vol, /hugging under-fill/i);
  assert.doesNotMatch(vol, /LatheGeometry/);
  assert.match(vol, /y: -0\.20/); // fill follows the robe down to mid-belly, staying close
  assert.doesNotMatch(vol, /zF: -0\.78/);
  assert.match(beard, /0\.642/); // mustache under the nose
  assert.match(beard, /mustache-lb/);
  assert.match(beard, /r0=\{0\.034\}/);
  // Locks root on the chin / jaw and hug the robe (no floating scoop out at z -0.78).
  assert.match(beard, /0\.575/);
  assert.doesNotMatch(beard, /rotation=\{\[0\.28, 0, 0\]\}/);
  assert.doesNotMatch(beard, /-0\.78/);
  // Starry robe stays chubby in width, not a bowling-ball poke that forces the beard to float.
  assert.match(heroes, /scale=\{\[1\.62, 1\.38, 1\.05\]\}/);
});
