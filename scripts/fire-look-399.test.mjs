// Run 399 FIRE_LOOK: the Fire Ring reads as real fire (soft shader flame cards, glow band, embers, smoke, scorch), iPad-safe.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cards = readFileSync("src/game/world3d/flameCards.ts", "utf8");
const ring = readFileSync("src/game/world3d/fireRing.tsx", "utf8");
const fire = readFileSync("src/game/world3d/grassFire.tsx", "utf8");

test("Run 399: flames are soft shader cards (no mesh silhouette), core white-yellow, tips red and fading, per-flame noise", () => {
  assert.match(cards, /ShaderMaterial/);
  assert.match(cards, /vSeed/, "per-flame seed");
  assert.match(cards, /uTime/, "flicker over time");
  assert.match(cards, /vec3\(1\.0, 0\.9, 0\.45\)/, "hot core");
  assert.match(cards, /vec3\(0\.78, 0\.07, 0\.02\)/, "red tips");
  assert.match(cards, /smoothstep\(0\.0, 0\.16, y\)/, "soft foot");
  assert.doesNotMatch(cards, /LatheGeometry/);
});

test("Run 399: ring has a glow band, embers, smoke/steam, a scorched ring and a warm light, all capped and instanced", () => {
  assert.match(ring, /const GLOW: Row\[\]/);
  assert.match(ring, /const CHAR: Row\[\]/);
  assert.match(ring, /EMBER_N = \{ low: 20, high: 44 \}/);
  assert.match(ring, /SMOKE_N = \{ low: 10, high: 22 \}/);
  assert.match(ring, /rain \? 1 : 0/, "steam when it rains");
  assert.match(ring, /<pointLight ref=\{light\}/);
  assert.match(ring, /intensity = 0;/, "light mounted always, off by intensity (no recompiles)");
  assert.match(ring, /fireArrowLanded/);
  assert.doesNotMatch(ring, /EffectComposer|Bloom/);
});

test("Run 399: grass fires use the same soft cards", () => {
  assert.match(fire, /makeFlameMaterial/);
  assert.doesNotMatch(fire, /LatheGeometry/);
});
