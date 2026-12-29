// NUM-138 (Kal): the hero's shadow should look like in real life, not a circle under him.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const hero = read("../src/game/world3d/AuthoredHero.tsx");
const shadow = read("../src/game/world3d/heroCastShadow.tsx");
const actors = read("../src/game/world3d/actors.tsx");

const start = shadow.indexOf("function clamp01");
const end = shadow.indexOf("const MASK_VERT");
assert.ok(start >= 0 && end > start, "pure shadow helpers are present");
const js = ts.transpileModule(shadow.slice(start, end), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const out = {};
const num = (name) => Number(shadow.match(new RegExp("const " + name + " = ([0-9.]+)"))?.[1]);
new Function("exports", "BASE_OPACITY", "HERO_SHADOW_MAX_RATIO", js)(out, num("BASE_OPACITY"), num("HERO_SHADOW_MAX_RATIO"));
const { heroCastOpacity, heroShadowRatio, heroShadowPlacement, heroHasRealShadow } = out;
const MAX = num("HERO_SHADOW_MAX_RATIO");

test("the old round disc is hidden for the player hero only", () => {
  assert.match(hero, /<group visible=\{false\}>\s*<GroundBlob radius=\{0\.5\}/);
  assert.equal((hero.match(/<GroundBlob/g) ?? []).length, 1);
  assert.match(hero, /createPortal\(<HeroCastShadow blob=\{refs\.blob\} \/>, worldScene\)/);
  assert.match(actors, /<group ref=\{blob\} userData=\{\{ folkSkip: true \}\}>\s*<GroundBlob radius=\{hero \? 0\.5 : 0\.4\}/);
  assert.doesNotMatch(actors, /HeroCastShadow/);
});

test("the shadow fades at night and with height, and stays soft indoors", () => {
  const day = heroCastOpacity(0, 0, false);
  assert.ok(day > 0.3 && day < 0.6);
  assert.ok(heroCastOpacity(0.65, 0, false) < day);
  assert.equal(heroCastOpacity(1, 0, false), 0);
  assert.ok(heroCastOpacity(0, 2, false) < day);
  assert.ok(heroCastOpacity(0, 5, false) < heroCastOpacity(0, 2, false));
  assert.equal(heroCastOpacity(0, 12, false), 0);
  const indoor = heroCastOpacity(0, 0, true);
  assert.ok(indoor > 0 && indoor < day);
  assert.equal(heroCastOpacity(1, 0, true), indoor);
});

test("shadow length follows the sun and is capped at sunrise and sunset", () => {
  assert.equal(heroShadowRatio(0, 1, 0), 0);
  assert.ok(Math.abs(heroShadowRatio(1, 1, 0) - 1) < 1e-9);
  assert.equal(heroShadowRatio(1, 0.1, 0), MAX);
  assert.equal(heroShadowRatio(-1, 0.05, 0), MAX);
  assert.equal(heroShadowRatio(-1, -0.2, 0), MAX);
  assert.ok(heroShadowRatio(1, 0.1, 0, true) < heroShadowRatio(1, 0.1, 0, false));
});

test("the ground patch shifts away from the sun, reusing its output", () => {
  const p = { x: 0, z: 0, dirX: 0, dirZ: 0, ratio: 0 };
  assert.equal(heroShadowPlacement(p, 10, 20, 1, 1, 1, 0), p);
  assert.ok(Math.abs(p.x - 9) < 1e-9 && Math.abs(p.z - 20) < 1e-9);
  heroShadowPlacement(p, 10, 20, 1, -1, 0.1, 0);
  assert.ok(Math.abs(p.x - (10 + MAX)) < 1e-9);
  heroShadowPlacement(p, 10, 20, 1, 0, 1, 1);
  assert.ok(Math.abs(p.z - 19) < 1e-9);
  heroShadowPlacement(p, 10, 20, 1, 0, 1, 0);
  assert.equal(p.x, 10);
  assert.equal(p.z, 20);
});

test("the silhouette is only needed when the real sun shadow is absent", () => {
  assert.equal(heroHasRealShadow(true, true, true, true), true);
  assert.equal(heroHasRealShadow(false, true, true, true), false);
  assert.equal(heroHasRealShadow(true, false, true, true), false);
  assert.equal(heroHasRealShadow(true, true, false, true), false);
  assert.equal(heroHasRealShadow(true, true, true, false), false);
  assert.doesNotMatch(shadow, /\.castShadow\s*=\s*false/);
});

test("the silhouette uses the hero's posed meshes in a separate scene", () => {
  assert.match(shadow, /#include <skinning_vertex>/);
  assert.match(shadow, /maskScene\.overrideMaterial = maskMat/);
  assert.match(shadow, /gl\.render\(res\.maskScene, lc\)/);
  assert.doesNotMatch(shadow, /gl\.render\(scene/);
  assert.match(shadow, /polygonOffset: true/);
  assert.doesNotMatch(shadow, /__heroShadow/);
});
