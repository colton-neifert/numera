// Run 291 REAL_FOLK: villagers on natural proportions (Payton: realistic painterly fantasy, not chibi / anime).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("villager heads are natural size and legs are longer; the hero rig is untouched", () => {
  const a = read("src/game/world3d/actors.tsx");
  const k = Number(a.match(/const NPC_HEAD_K = (?:NEW_FACES \? [\d.]+ : )?([\d.]+);/)[1]);
  assert.ok(k <= 0.8, `adult head ${k} (was 1.02; Run 293 friendly faces: a touch larger than real)`);
  assert.ok(Number(a.match(/const NPC_KID_HEAD_K = (?:NEW_FACES \? [\d.]+ : )?([\d.]+);/)[1]) < 1.1);
  assert.ok(Number(a.match(/const NPC_LEG = ([\d.]+);/)[1]) > 1);
  assert.match(a, /const HERO_HEAD_K = 0\.62;/);
  assert.match(a, /if \(hero\) return <AuthoredHeroPart/);
  assert.match(a, /kind === "cloth" && !opts\.map[^]*fabricTex\(\)/);
});

test("villager faces: almond eyes and human ears; the hero keeps his own", () => {
  const h = read("src/game/world3d/heroes.tsx");
  // Run 547 CUSTOMIZER: the hero's eye design comes from the picked shape; the default stays HERO_EYES.
  assert.match(h, /heroFace \? heroEye\.style : realEyes\(/);
  assert.match(h, /const heroEye = heroEyeFor\(look\.eyeShape\);/);
  assert.match(h, /sharp: \{ wide: 1\.1, style: HERO_EYES \},/);
  assert.match(h, /return HERO_EYE_SET\[shape \?\? "sharp"\] \?\? HERO_EYE_SET\.sharp!;/);
  assert.match(h, /human=\{!heroFace\}/);
  const f = read("src/game/world3d/lush/face.tsx");
  assert.match(f, /function HumanEars/);
  assert.match(f, /\{human \? <HumanEars/);
});

test("the realistic hero is a CharLab proposal only", () => {
  const c = read("src/game/screens/CharLab.tsx");
  assert.match(c, /key: "heroreal"/);
  assert.ok(!/HERO_REAL/.test(read("src/game/world3d/actors.tsx")));
});
