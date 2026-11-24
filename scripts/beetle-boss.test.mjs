import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const beetle = readFileSync("src/game/world3d/beetle.tsx", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const companion = readFileSync("src/game/companion.ts", "utf8");

test("Green Forest's boss is the Giant Mossy Beetle (bloodless bug, Payton's plan)", () => {
  assert.match(beetle, /BEETLE_WORLD = "grove"/);
  assert.match(beetle, /BEETLE_NAME = "Giant Mossy Beetle"/);
  assert.match(beetle, /worldId === BEETLE_WORLD && kind === "warden"/);
  assert.match(beetle, /forked horn/);
});

test("the beetle has six legs, a pop-open shell for the tell, and a tired pose", () => {
  assert.equal((beetle.match(/\{ z: -?\d/g) ?? []).length, 6);
  assert.match(beetle, /warn = now === "tell"/);
  assert.match(beetle, /tired = now === "sit"/);
  assert.match(beetle, /rotation=\{\[0, Math\.PI, 0\]\}/); // foes face -z
});

test("only the grove warden is swapped; the fight rules and other temples are untouched", () => {
  assert.match(canvas, /isTempleBoss\(worldId, spot\.kind\) \? \(\s*<TempleBossBody/);
  assert.match(canvas, /<N64Foe kind=\{spot\.kind\}/);
  assert.match(canvas, /templeBossName\(worldId\) : "The Hollow Warden"/);
  assert.match(canvas, /noteFoe\(`boss-\$\{worldId\}`/);
  assert.match(companion, /noteFoe\(kind: string, tipOverride\?: string\)/);
});

const reg = readFileSync("src/game/world3d/templeBoss.tsx", "utf8");
const crab = readFileSync("src/game/world3d/crab.tsx", "utf8");
const skel = readFileSync("src/game/world3d/skeletonKing.tsx", "utf8");

test("temple boss registry: grove beetle, lake crab, grave skeleton king; other temples keep their own bosses", () => {
  assert.match(reg, /grove: \{ name: BEETLE_NAME/);
  assert.match(reg, /lake: \{ name: CRAB_NAME/);
  assert.match(reg, /grave: \{ name: SKELETON_NAME/);
  assert.doesNotMatch(reg, /cavern: \{/);
  assert.match(crab, /CRAB_NAME = "Giant Crab"/);
  assert.match(skel, /SKELETON_NAME = "Silly Skeleton King"/);
});

test("crab has eight legs; skeleton king is bloodless and silly (crown, jaw, scepter, flops when tired)", () => {
  assert.match(crab, /LEG_Z = \[0\.5, 0\.17, -0\.17, -0\.5\]/);
  assert.match(crab, /rotation=\{\[0, Math\.PI, 0\]\}/);
  assert.match(skel, /too-small gold crown/);
  assert.match(skel, /tired = now === "sit"/);
  assert.match(skel, /rotation=\{\[0, Math\.PI, 0\]\}/);
});

const yeti = readFileSync("src/game/world3d/yeti.tsx", "utf8");
test("High Ridge's boss is the Mountain Yeti (bloodless, roars for the tell, plops down when tired)", () => {
  assert.match(reg, /ridge: \{ name: YETI_NAME/);
  assert.match(yeti, /YETI_NAME = "Mountain Yeti"/);
  assert.match(yeti, /tired = now === "sit"/);
  assert.match(yeti, /rotation=\{\[0, Math\.PI, 0\]\}/);
  assert.match(yeti, /horn/i);
});

const owl = readFileSync("src/game/world3d/clockOwl.tsx", "utf8");
test("Clock Tower's boss is the Giant Robot Owl (clockwork, clock-face eyes, winds down when tired)", () => {
  assert.match(reg, /spire: \{ name: OWL_NAME/);
  assert.match(owl, /OWL_NAME = "Giant Robot Owl"/);
  assert.match(owl, /clock-face eyes/);
  assert.match(owl, /tired = now === "sit"/);
  assert.match(owl, /rotation=\{\[0, Math\.PI, 0\]\}/);
});

const frog = readFileSync("src/game/world3d/frog.tsx", "utf8");
test("Reed Crypt's boss is the Giant Frog (bloodless, puffs its throat for the tell, flops when tired)", () => {
  assert.match(reg, /marsh: \{ name: FROG_NAME/);
  assert.match(frog, /FROG_NAME = "Giant Frog"/);
  assert.match(frog, /tired = now === "sit"/);
  assert.match(frog, /rotation=\{\[0, Math\.PI, 0\]\}/);
  assert.match(frog, /throat/);
});

test("the Giant Frog is a scary swamp monster (no ball/box primitives, brow, fangs, spines, veined throat)", () => {
  assert.doesNotMatch(frog, /sphereGeometry/);
  assert.doesNotMatch(frog, /boxGeometry/);
  assert.match(frog, /brow/);
  assert.match(frog, /fang/i);
  assert.match(frog, /spine/i);
  assert.match(frog, /VEIN/);
  assert.match(frog, /latheGeometry/);
  assert.match(frog, /octahedronGeometry/);
  assert.match(frog, /swamp/);
});

test("the Giant Frog is 1.6–2× bigger, and marsh hitboxes / tongue reach / hop / intro cam scale with him", () => {
  const m = frog.match(/export const FROG_SCALE = ([0-9.]+)/);
  assert.ok(m, "FROG_SCALE is exported");
  const s = Number(m[1]);
  assert.ok(s >= 1.6 && s <= 2, `FROG_SCALE ${s} should be about 1.6 to 2`);
  assert.match(frog, /scale=\{FROG_SCALE\}/);
  assert.match(frog, /shotCam/);
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  const temple = readFileSync("src/game/world3d/templeBoss.tsx", "utf8");
  assert.match(temple, /templeBossScale/);
  assert.match(temple, /templeBossSwipe/);
  assert.match(canvas, /templeBossScale\(worldId\)/);
  assert.match(canvas, /templeBossSwipe\(worldId\)/);
  assert.match(canvas, /foeBodyR\(spot\.kind, worldId\)/);
  assert.match(canvas, /worldId === "marsh" && live\.bossTitle === "Giant Frog"/);
  // Rock Giant and other wardens must stay at scale 1.
  assert.match(temple, /worldId === "marsh" \? FROG_SCALE : 1/);
});

const rockg = readFileSync("src/game/world3d/rockGiant.tsx", "utf8");
test("Cinder Pit's boss is the Rock Giant (bloodless stone brute, glowing chest for the tell, sits when tired)", () => {
  assert.match(reg, /crater: \{ name: ROCKGIANT_NAME/);
  assert.match(rockg, /ROCKGIANT_NAME = "Rock Giant"/);
  assert.match(rockg, /tired = now === "sit"/);
  assert.match(rockg, /rotation=\{\[0, Math\.PI, 0\]\}/);
});

test("the Rock Giant is a jagged lava golem (no ball/box primitives, magma veins, brow, ember-core crystal)", () => {
  assert.doesNotMatch(rockg, /sphereGeometry/);
  assert.doesNotMatch(rockg, /boxGeometry/);
  assert.match(rockg, /brow/);
  assert.match(rockg, /ember-core/);
  assert.match(rockg, /magma/i);
  assert.match(rockg, /obsidian/i);
  assert.match(rockg, /octahedronGeometry/);
  assert.match(rockg, /tetrahedronGeometry/);
  assert.match(rockg, /lava golem/);
});
