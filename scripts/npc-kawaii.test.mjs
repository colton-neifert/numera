// Run NUM-3: NPCs share the hero's cute anime/kawaii face language, stay distinct, and the hero mesh is untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "kawaii-"));
const tr = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "npcBody.mjs"), tr("src/game/world3d/npcBody.ts"));
writeFileSync(join(dir, "e.mjs"), tr("src/game/world3d/expression.ts").replace('"./npcBody"', '"./npcBody.mjs"'));
const e = await import(pathToFileURL(join(dir, "e.mjs")).href);

const heroes = readFileSync("src/game/world3d/heroes.tsx", "utf8");
const face = readFileSync("src/game/world3d/lush/face.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const dialogue = readFileSync("src/game/dialogue.ts", "utf8");

test("the hero's eye design and head scale stay exactly as they were", () => {
  assert.deepEqual(e.HERO_EYES, { sx: 0.94, sy: 0.6, tilt: -0.15, pupil: 1.0, iris: 1.06, spark2: true, hl: 1.2 });
  assert.match(heroes, /export const HERO_HEAD_SCALE: \[number, number, number\] = \[0\.96, 0\.92, 0\.94\]/);
  assert.match(heroes, /export const HERO_HAIR_VOL: \[number, number, number\] = \[0\.96, 1\.02, 0\.98\]/);
  // Hero eye width is still the Run 177 value; villager scale is on the other branch.
  // Run 547 CUSTOMIZER: the hero's width/design now come from the picked eye shape; the default ("sharp", or
  // unset / unknown) is still exactly the Run 177 width 1.1 and HERO_EYES design.
  assert.match(heroes, /const wide = heroFace\s*\n\s*\? heroEye\.wide/);
  assert.match(heroes, /const heroEye = heroEyeFor\(look\.eyeShape\);/);
  assert.match(heroes, /sharp: \{ wide: 1\.1, style: HERO_EYES \},/);
  assert.match(heroes, /return HERO_EYE_SET\[shape \?\? "sharp"\] \?\? HERO_EYE_SET\.sharp!;/);
  // Run 291 REAL_FOLK: villagers now wrap npcEyes in realEyes (almond, natural size); the hero branch uses his own design.
  assert.match(heroes, /heroFace \? heroEye\.style : realEyes\(npcEyes\(/);
  assert.match(face, /gaze\s*\n\s*\? heroLash\(/);
});

test("named eye shapes are distinct, sparkly, and stay in the hero's almond-to-round family", () => {
  const names = ["round", "wide", "narrow", "keen", "sharp"];
  const styles = names.map((n) => e.npcEyes("x", n));
  assert.equal(new Set(styles.map((s) => JSON.stringify(s))).size, names.length);
  for (const s of styles) {
    assert.equal(s.spark2, true);
    assert.ok(s.sy >= 0.58 && s.sy <= 0.9, "sy should be almond-to-soft, not a tall doll circle: " + s.sy);
    assert.ok(s.sx >= 0.9 && s.sx <= 1.16, "sx " + s.sx);
    assert.ok((s.hl ?? 1) >= 1);
  }
  // A named shape wins over the id hash.
  assert.deepEqual(e.npcEyes("oak1", "narrow"), e.npcEyes("someone-else", "narrow"));
  assert.notDeepEqual(e.npcEyes("oak1", "wide"), e.npcEyes("oak1", "narrow"));
  // Fallback hash eyes stay stable and varied.
  assert.deepEqual(e.npcEyes("oak1"), e.npcEyes("oak1"));
  const ids = Array.from({ length: 20 }, (_, i) => "v" + i);
  assert.ok(new Set(ids.map((i) => JSON.stringify(e.npcEyes(i)))).size >= 3);
});

test("idle villagers keep their anime eyes open; laughing is not the default loop", () => {
  assert.match(heroes, /const cycle: Expression\[\] = \["neutral", "curious", "happy", "neutral", "happy"\]/);
  assert.match(heroes, /idHash\(id\)/);
  assert.doesNotMatch(
    heroes.slice(heroes.indexOf("Idle villagers"), heroes.indexOf("Idle villagers") + 400),
    /"laughing"/,
  );
});

test("Juniper keeps blond braids and overalls; Mossbeard keeps his chosen look", () => {
  const jAt = dialogue.indexOf('id: "juniper"');
  const j = dialogue.slice(jAt, jAt + 1800);
  assert.match(j, /hair: "#d4b05a"/);
  assert.match(j, /hairStyle: "braid"/);
  assert.match(j, /kit: "overalls"/);
  assert.match(j, /shirt: "#efe6d4"/);
  assert.match(j, /pants: "#3a5478"/);
  const mAt = dialogue.indexOf('id: "mossbeard"');
  const m = dialogue.slice(mAt, mAt + 1800);
  assert.match(m, /kit: "robe"/);
  assert.match(m, /hat: "wizard"/);
  assert.match(m, /beardLong: true/);
  assert.match(m, /stars: true/);
  assert.match(m, /nose: "bulb"/);
  assert.match(m, /bushyBrows: true/);
  assert.match(m, /eyes: "#5eb3f0"/);
  assert.match(m, /build: "heavy"/);
  assert.match(m, /wide: 1.26/);
  assert.match(m, /hair: "#f2f0e6"/);
});

test("face art stays original, faith-friendly, and not boxy", () => {
  assert.match(face, /function animeLash/);
  assert.doesNotMatch(face, /Zelda|Nintendo|\bLink\b|Ganon|\bVeyr\b/i);
  assert.doesNotMatch(heroes, /\bVeyr\b/);
  // New lash/brow code must not introduce box or raw ball noses.
  const animeAt = face.indexOf("function animeLash");
  const chunk = face.slice(animeAt, animeAt + 800);
  assert.doesNotMatch(chunk, /boxGeometry|sphereGeometry/);
});

test("Humanoid passes kid into the NPC face so children get slightly bigger eyes", () => {
  assert.match(actors, /npc=\{\{ talking, scare, mad, wave, sit: sitPose, moodId, sleep, kid \}\}/);
});
