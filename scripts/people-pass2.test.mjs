// Run 292 PEOPLE_PASS2 (Payton: painterly-real villagers): soft eyes, soft skin, sculpted hair, real hands,
// cloth folds; the sculpted new hero is the default in the game (?oldhero=1 restores the previous mesh);
// no lizard-guard story card while enemies are off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("villager faces use soft eyes, lids, brows and lips; the hero keeps his ink face", () => {
  const h = read("src/game/world3d/heroes.tsx");
  assert.match(h, /<SoftEyes /);
  assert.match(h, /<SoftShut /);
  assert.match(h, /<SoftBrows /);
  assert.match(h, /heroFace \? <LushMouth kind=\{mood\.mouth\} skin=\{look\.skin\} \/> : <SoftMouth/);
  assert.match(h, /<LushEyes color=\{look\.eyes \?\? "#4a2e18"\}/);
  const f = read("src/game/world3d/lush/face.tsx");
  for (const fn of ["SoftEyes", "SoftShut", "SoftBrows", "SoftMouth"]) assert.match(f, new RegExp(`export function ${fn}\\(`));
  // No near-black ink in the villager eye: lash lines are mixed warm browns.
  const soft = f.slice(f.indexOf("export function SoftEyes"), f.indexOf("export function SoftBrows"));
  assert.doesNotMatch(soft, /#1c100b/);
});

test("villager skin is the shared soft-skin material (wrap light, warm rim)", () => {
  const s = read("src/game/world3d/people/softSkin.ts");
  assert.match(s, /wrapT/);
  assert.match(s, /customProgramCacheKey/);
  const f = read("src/game/world3d/lush/face.tsx");
  assert.match(f, /human \? \([^]*material=\{softSkinMat\(skin\)\}/);
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /kind === "skin" && !opts\.flat[^]*softSkinMat\(color\)/);
});

test("villager hair is sculpted volumes, not strand planks or balls", () => {
  const h = read("src/game/world3d/heroes.tsx");
  const npcHair = h.slice(h.indexOf("export function NpcHair"), h.indexOf("{look.beardLong ?", h.indexOf("export function NpcHair")));
  assert.match(npcHair, /<SoftHair/);
  assert.doesNotMatch(npcHair, /<HeroHair /);
  assert.doesNotMatch(npcHair, /sphereGeometry|icosahedronGeometry|coneGeometry/);
  const s = read("src/game/world3d/people/softHair.tsx");
  assert.match(s, /export function softHairGeo/);
  assert.match(s, /getQuality\(\) === "high"/);
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /<group scale=\{npcFace\(moodId, look\.nose, look\.face\)\.head\}>/);
});

test("villagers have fingered hands and folded cloth", () => {
  const a = read("src/game/world3d/actors.tsx");
  assert.equal((a.match(/<SoftHand skin=\{look\.skin\} side=\{-?1\}/g) || []).length, 2);
  assert.match(a, /drapeGeo\(SHIRT_GEO/);
  assert.match(a, /drapeGeo\(DRESS_GEO/);
  assert.match(a, /sleeveFolds\(UPPER_ARM_GEO/);
  const b = read("src/game/world3d/people/softBody.tsx");
  assert.match(b, /export function handGeo/);
  assert.match(b, /export function thickPanelGeo/);
  const h = read("src/game/world3d/heroes.tsx");
  assert.match(h, /geometry=\{thickPanelGeo\(rTop/);
});

test("the new hero is the default, with ?oldhero=1 to see the previous mesh", () => {
  assert.ok(existsSync(new URL("../src/game/world3d/people/heroProposal.tsx", import.meta.url)));
  const c = read("src/game/screens/CharLab.tsx");
  assert.match(c, /key: "heropro"/);
  assert.match(c, /who === "heroproduo"/);
  for (const f of ["src/game/world3d/actors.tsx", "src/game/world3d/WorldCanvas.tsx"]) {
    assert.doesNotMatch(read(f), /HeroProposal/);
  }
  // Payton approved the new hero as the default (2026-11-25). ?oldhero=1 shows the previous skinned mesh.
  const ah = read("src/game/world3d/AuthoredHero.tsx");
  assert.match(ah, /const NEW_HERO = typeof window === "undefined" || new URLSearchParams\(window.location.search\).get\("oldhero"\) !== "1"/);
  assert.equal((ah.match(/<HeroProposalRig /g) || []).length, 1);
  assert.match(ah, /\{NEW_HERO \? \([^]*<HeroProposalRig refs=\{refs\} gear=\{heroGear\} \/>[^]*\) : null\}/);
  assert.match(ah, /<primitive object=\{skinnedRoot\} visible=\{!NEW_HERO\} \/>/);
});

test("hero eye and brow textures use static import.meta.url so Vite ships them", () => {
  const s = read("src/game/world3d/people/heroProposal.tsx");
  assert.match(s, /new URL\("\.\/heroEye\.png", import\.meta\.url\)/);
  assert.match(s, /new URL\("\.\/heroEyeL\.png", import\.meta\.url\)/);
  assert.match(s, /new URL\("\.\/heroBrow\.png", import\.meta\.url\)/);
  assert.doesNotMatch(s, /TextureLoader\(\)\.load\(\s*new URL\(\s*file\s*,/);
  for (const f of ["src/game/world3d/people/heroEye.png", "src/game/world3d/people/heroEyeL.png", "src/game/world3d/people/heroBrow.png"]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  }
});

test("no lizard-guard story card while enemies are off", () => {
  const s = read("src/game/intro/StoryShot.tsx");
  assert.match(s, /return enemiesOn\(\) \? "lizards" : "vale";/);
});
