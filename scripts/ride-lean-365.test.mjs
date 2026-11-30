import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const live = readFileSync("src/game/world3d/live.ts", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const audio = readFileSync("src/game/audio.ts", "utf8");
const hero = readFileSync("src/game/world3d/AuthoredHero.tsx", "utf8");
const rig = readFileSync("src/game/world3d/people/heroProposal.tsx", "utf8");
const title = readFileSync("src/game/intro/RideCanvas.tsx", "utf8");

test("Run 365: rider leans forward more at a gallop, a little at a walk, head up", () => {
  assert.match(actors, /const gallop = live\.horseGallop \? 1 : Math\.min\(1, Math\.max\(0, \(Math\.abs\(live\.speed\) - 6\) \/ 8\)\)/);
  assert.match(actors, /const fwd = settle \* \(0\.14 \+ trot \* 0\.08 \+ gallop \* 0\.2\)/);
  assert.match(actors, /0\.22 - settle \* 0\.1 - fwd/);
  assert.match(actors, /settle \* \(0\.32 \+ gallop \* 0\.14\)/);
  // Seat height is unchanged (TITLE_RIDE_362 saddle sit); sit a little toward the cantle so a lean doesn't empty the pad.
  assert.match(actors, /root\.current\.position\.y = rise \* 0\.54 \+ settle \* 0\.21 \+ bob/);
  assert.match(actors, /root\.current\.position\.z = settle \* 0\.48/);
});

test("Run 365: left hand stays on the reins; the right is held out crop-ready and taps on a carrot boost", () => {
  assert.match(actors, /export const RIDE_WHIP = 0\.35/);
  assert.match(actors, /0\.15 - tap \* 0\.15/);
  assert.match(actors, /if \(hero && live\.mounted && live\.horseWhip > 0\) live\.horseWhip = Math\.max\(0, live\.horseWhip - dt\)/);
  assert.match(live, /horseWhip: 0/);
  assert.match(canvas, /l\.horseWhip = 0\.35/);
  assert.match(canvas, /sfx\.whipCrack\(\)/);
});

test("Run 365: a synthesized whip-crack plays on the boost and respects SFX volume", () => {
  assert.match(audio, /whipCrack: \(\) => \{/);
  assert.match(audio, /count\("whip"\)/);
  assert.match(audio, /const v = Math\.max\(0\.0002, sfxMix\)/);
  const whip = audio.slice(audio.indexOf("whipCrack:"), audio.indexOf("ok: ()"));
  assert.doesNotMatch(whip, /playTheme|playScore|playClip/);
});

test("Run 365: a custom leather riding crop is in the right fist while on the horse, and idle arm-in is skipped", () => {
  assert.match(hero, /function ridingCropGeo\(\)/);
  assert.match(hero, /<RidingCrop \/>/);
  assert.match(hero, /live\.rideKind !== "bike"/);
  assert.match(hero, /2\.25 \+ tap \* 0\.85/);
  const crop = hero.slice(hero.indexOf("function ridingCropGeo"), hero.indexOf("function HeldEquipment"));
  assert.doesNotMatch(crop, /boxGeometry|sphereGeometry|dodecahedronGeometry/);
  assert.match(rig, /const ridingHorse = Boolean\(live\.mounted && live\.rideKind !== "bike"\)/);
  assert.match(rig, /!aimingBow && !ridingHorse/);
});

test("Run 365: the title ride still uses the same mounted hero pose (N64Hero + live.mounted)", () => {
  assert.match(title, /live\.mounted = true/);
  assert.match(title, /<N64Hero \/>/);
});
