// NUM-115: Reed Flute walk / action lock, shield & held-tool stow, lip-level flute and two-bone IK hand grip.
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

test("NUM-115: moveAxes() reads zero while the Reed Flute is out", () => {
  const body = fnBody(input, "moveAxes");
  assert.match(body, /if \(live\.ocarina\) return \{ steer: 0, throttle: 0 \};/);
  assert.ok(body.indexOf("live.ocarina") > body.indexOf("tick.move.throttle"));
});

test("NUM-115: opening the flute plants the hero (speed, vx and knock slide cleared)", () => {
  assert.match(world, /if \(live\.ocarina && !live\.mounted\) \{\s*live\.speed = 0;\s*live\.vx = 0;\s*if \(live\.knock\) live\.knock = null;/);
});

test("NUM-115: jump, attack and shield guard are blocked while playing the flute", () => {
  assert.match(fnBody(input, "consumeJump"), /if \(live\.ocarina\) return false;/);
  assert.match(fnBody(input, "consumeSwing"), /if \(live\.ocarina\) return false;/);
  assert.match(fnBody(input, "isSwingHeld"), /if \(live\.ocarina\) return false;/);
  assert.match(fnBody(input, "isShieldHeld"), /if \(live\.ocarina\) return false;/);
  assert.match(world, /const shieldWant = Boolean\(!live\.sled && !live\.ocarina && live\.hasShield/);
});

test("NUM-115: flute note keys and putting the flute away still work", () => {
  assert.match(input, /if \(live\.ocarina && NOTE_LETTER\[e\.code\]\)/);
  assert.match(input, /if \(e\.code === "KeyO" && useGame\.getState\(\)\.hasOcarina\) \{\s*live\.ocarina = !live\.ocarina;/);
});

test("NUM-115: arm shield and held tools are stowed while playing the flute", () => {
  assert.match(actors, /shieldUpG\.current\.visible = Boolean\([^;]*&& !live\.ocarina\);/);
  assert.match(actors, /shield\.current\.visible = Boolean\([^;]*\|\| \(live\.ocarina && !riding\)\)\);/);
  assert.match(actors, /const stow = Boolean\([^;]*\(hero && live\.ocarina\)/);
  assert.match(actors, /blade\.current\.visible = Boolean\(hero\)[^;]*!live\.ocarina/);
});

// Evaluate the exported flute placement helper straight from AuthoredHero.tsx.
const helperSrc = hero.slice(hero.indexOf("export const FLUTE_RIG_K"), hero.indexOf("function HeroFlute("));
const js = ts.transpileModule(helperSrc, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const H = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

// Map a live-head point onto the proposal head joint, then to proposal head space (HEAD_K 1.2 x age head scale).
const RIG_K = 1.2 / 1.1;
const MHEAD_Y = (0.58 - (-0.04 - 0.165 / 1.1)) / RIG_K - (1.3 + 0.84 * (0.932 - 1.013));
const MOUTH_Y = 1.392 - 0.6 * 0.099; // lip line, proposal head space
const EYE_Y = 1.396;

test("NUM-115: fluteMouthPos(headK) puts the flute on the lip line for young and older heroes", () => {
  for (const headK of [1, 0.94]) {
    const [, y, z] = H.fluteMouthPos(headK);
    const jointY = MHEAD_Y + y / RIG_K;
    const propY = 1.3 + jointY / (1.2 * headK);
    assert.ok(Math.abs(propY - MOUTH_Y) < 0.002, "headK " + headK + ": flute at " + propY + ", lips at " + MOUTH_Y);
    assert.ok(propY < EYE_Y - 0.05, "flute must sit well below the eyes");
    const propZ = z / RIG_K / (1.2 * headK);
    // just in front of the lips (lip surface z ~ -0.061), not floating far out
    assert.ok(propZ < -0.061 && propZ > -0.1, "headK " + headK + ": flute z " + propZ);
  }
  assert.match(hero, /position=\{fluteMouthPos\(headK\)\}/);
  assert.doesNotMatch(hero, /position=\{\[0\.03, 0\.68 \/ 0\.95, -0\.27 \/ 0\.82\]\}/);
});

test("NUM-115: HeroProposalRig skips the idle arm roll and IKs both hands onto the flute", () => {
  assert.match(rig, /!ridingHorse && !playingFlute/);
  const i = rig.indexOf('mHead.current?.getObjectByName("heroFlute")');
  assert.ok(i > 0, "flute lookup");
  const block = rig.slice(i, i + 1800);
  assert.match(block, /for \(let i = 0; i < 2; i\+\+\)/);
  assert.match(block, /solveTwoBone\(a, f, _flT/);
  assert.match(block, /FLUTE_GRIP_L : FLUTE_GRIP_R/);
  assert.match(rig, /const FLUTE_GRIP_L = -0\.\d+;/);
  assert.match(rig, /const FLUTE_GRIP_R = 0\.\d+;/);
  assert.match(rig, /Boolean\(mHand[^;]*\|\| \(playingFlute && !puppet\)/);
});
