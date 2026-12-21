// Run 454 HERO_VOICE: hero voice clips exist, and jumps/swings call heroVoice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
const root = new URL("../", import.meta.url);
test("hero voice clips shipped", () => {
  for (const k of ["jump", "swing"]) for (const i of [1, 2, 3]) {
    const p = new URL(`public/game/sfx/hero-${k}-${i}.mp3`, root);
    assert.ok(existsSync(p), `missing hero-${k}-${i}.mp3`);
    assert.ok(statSync(p).size > 2000);
  }
});
test("heroVoice: random, no repeat, 0.25 s throttle, silent on failure", () => {
  const a = readFileSync(new URL("src/game/audio.ts", root), "utf8");
  // NUM-99: the 0.25 s throttle lives in playHeroVocal (default gap 250 ms), shared by every hero vocal action.
  const fn = a.slice(a.indexOf("export function heroVoice("));
  const pv = a.slice(a.indexOf("export function playHeroVocal"), a.indexOf("export function isHeroBabble"));
  assert.match(pv, /gapMs = 250/);
  assert.match(pv, /< gapMs\) return/);
  assert.match(fn, /playHeroVocal\(kind, player, i, vol\)/);
  assert.match(fn, /i === last/);
  assert.match(fn, /catch/);
});
test("hero jump and sword swing trigger the voice", () => {
  const w = readFileSync(new URL("src/game/world3d/WorldCanvas.tsx", root), "utf8");
  assert.equal((w.match(/heroVoice\("jump"\)/g) || []).length, 3);
  assert.equal((w.match(/heroVoice\("swing"\)/g) || []).length, 2);
});
