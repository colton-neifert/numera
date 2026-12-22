// NUM-115: walk / action lock, shield & held-tool stow while playing (NUM-116: the Reed Flute is now the hero's Harp,
// held at the chest with a left-hand frame hold and a right-hand pluck; see num116-pluckable-harp.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const input = read("src/game/input.ts");
const world = read("src/game/world3d/WorldCanvas.tsx");
const actors = read("src/game/world3d/actors.tsx");
const hero = read("src/game/world3d/AuthoredHero.tsx");
const rig = read("src/game/world3d/people/heroProposal.tsx");

const fnBody = (src, name) => {
  const i = src.indexOf("export function " + name + "(");
  assert.ok(i >= 0, "missing " + name);
  const j = src.indexOf("\n}", i);
  return src.slice(i, j);
};

test("NUM-115: moveAxes() reads zero while the Harp is out", () => {
  const body = fnBody(input, "moveAxes");
  assert.match(body, /if \(live\.ocarina\) return \{ steer: 0, throttle: 0 \};/);
  assert.ok(body.indexOf("live.ocarina") > body.indexOf("tick.move.throttle"));
});

test("NUM-115: opening the Harp plants the hero (speed, vx and knock slide cleared)", () => {
  assert.match(world, /if \(live\.ocarina && !live\.mounted\) \{\s*live\.speed = 0;\s*live\.vx = 0;\s*if \(live\.knock\) live\.knock = null;/);
});

test("NUM-115: jump, attack and shield guard are blocked while playing the Harp", () => {
  assert.match(fnBody(input, "consumeJump"), /if \(live\.ocarina\) return false;/);
  assert.match(fnBody(input, "consumeSwing"), /if \(live\.ocarina\) return false;/);
  assert.match(fnBody(input, "isSwingHeld"), /if \(live\.ocarina\) return false;/);
  assert.match(fnBody(input, "isShieldHeld"), /if \(live\.ocarina\) return false;/);
  assert.match(world, /const shieldWant = Boolean\(!live\.sled && !live\.ocarina && live\.hasShield/);
});

test("NUM-115: Harp note keys and putting the Harp away still work", () => {
  assert.match(input, /if \(live\.ocarina && NOTE_LETTER\[e\.code\]\)/);
  assert.match(input, /if \(e\.code === "KeyO" && useGame\.getState\(\)\.hasOcarina\) \{\s*live\.ocarina = !live\.ocarina;/);
});

test("NUM-115: arm shield and held tools are stowed while playing the Harp", () => {
  assert.match(actors, /shieldUpG\.current\.visible = Boolean\([^;]*&& !live\.ocarina\);/);
  assert.match(actors, /shield\.current\.visible = Boolean\([^;]*\|\| \(live\.ocarina && !riding\)\)\);/);
  assert.match(actors, /const stow = Boolean\([^;]*\(hero && live\.ocarina\)/);
  assert.match(actors, /blade\.current\.visible = Boolean\(hero\)[^;]*!live\.ocarina/);
});

test("NUM-115/116: HeroProposalRig skips the idle arm roll while playing and IKs the hands onto the chest Harp", () => {
  assert.match(rig, /!ridingHorse && !playingHarp/);
  const i = rig.indexOf('mChest.current?.getObjectByName("heroHarp")');
  assert.ok(i > 0, "harp lookup on the chest mount");
  const block = rig.slice(i, i + 2200);
  assert.match(block, /for \(let i = 0; i < 2; i\+\+\)/);
  assert.match(block, /solveTwoBone\(a, f, _flT/);
  assert.match(block, /HARP_HOLD_L/);
  assert.match(block, /HARP_PLUCK_R/);
  assert.match(rig, /\|\| \(playingHarp && !puppet\)/);
  assert.doesNotMatch(rig, /heroFlute/);
});
