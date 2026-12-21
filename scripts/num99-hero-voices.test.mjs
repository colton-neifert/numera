// NUM-99: consistent hero voice SFX by gender & age.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import * as H from "../src/game/heroVoices.ts";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const PROFILES = ["boy-young", "boy-older", "girl-young", "girl-older"];
const ACTIONS = ["jump", "swing", "yell", "effort", "hurt", "gasp", "soothe"];

test("NUM-99: the four profiles are boy/girl x young/older", () => {
  assert.deepEqual([...H.HERO_VOICE_PROFILES].sort(), [...PROFILES].sort());
  assert.equal(H.heroVoiceProfile("boy", "young"), "boy-young");
  assert.equal(H.heroVoiceProfile("boy", "teen"), "boy-older");
  assert.equal(H.heroVoiceProfile("girl", "young"), "girl-young");
  assert.equal(H.heroVoiceProfile("girl", "teen"), "girl-older");
});

test("NUM-99: every profile's clips for every vocal action exist in public/game/sfx", () => {
  for (const p of PROFILES) {
    const files = H.heroProfileFiles(p);
    assert.ok(files.length >= 9, p);
    for (const f of files) {
      const path = new URL("public/game/sfx/" + f + ".mp3", root);
      assert.ok(existsSync(path), "missing " + f);
      assert.ok(statSync(path).size > 2000, f + " too small");
    }
    for (const a of ACTIONS) assert.ok(H.HERO_VOCAL_CLIPS[a].length >= 1, a);
    for (const a of ACTIONS) for (let v = 1; v <= H.HERO_VOCAL_CLIPS[a].length; v++) assert.ok(files.includes(H.heroVocalClip(a, v, p.split("-")[0], p.endsWith("older") ? "teen" : "young")));
  }
});

test("NUM-99: growing up switches young -> older and keeps the gender", () => {
  for (const g of ["boy", "girl"]) {
    const young = H.heroVocalClip("jump", 3, g, "young");
    const older = H.heroVocalClip("jump", 3, g, "teen");
    assert.equal(young, "hero-" + g + "-young-jump-3");
    assert.equal(older, "hero-" + g + "-older-jump-3");
    assert.notEqual(young, older);
  }
  assert.notEqual(H.heroVoiceProfile("boy", "young"), H.heroVoiceProfile("girl", "young"));
  assert.notEqual(H.heroVoiceProfile("boy", "teen"), H.heroVoiceProfile("girl", "teen"));
});

test("NUM-99: all hero vocal actions route through the unified gender+age selector", () => {
  const a = read("src/game/audio.ts");
  const sel = a.slice(a.indexOf("export function playHeroVocal"), a.indexOf("export function isHeroBabble"));
  assert.match(sel, /heroVocalClip\(action, variant, gender, heroAgeNow\.age\)/);
  assert.match(sel, /player === 2 \? heroVoiceWho\.p2Gender : heroVoiceWho\.gender/);
  const hv = a.slice(a.indexOf("export function heroVoice("), a.indexOf("/** Run 424"));
  assert.match(hv, /playHeroVocal\(kind, player, i, vol\)/);
  // spin / running swing / waystone yells: recorded voice, no synthesized kidYell
  assert.doesNotMatch(a, /V\.kidYell/);
  const yah = a.slice(a.indexOf("function yah("), a.indexOf("function shing("));
  assert.match(yah, /playHeroVocal\("yell"/);
  assert.match(a.slice(a.indexOf("function hyah("), a.indexOf("function hyah(") + 200), /playHeroVocal\("yell"/);
  const w = read("src/game/world3d/WorldCanvas.tsx");
  assert.equal((w.match(/sfx\.yah\(/g) || []).length, 2, "spin, running swing");
  assert.match(read("src/game/world3d/waystone.tsx"), /sfx\.yah\(\)/, "waystone yell");
  // roll / climb / ledge effort
  assert.match(a.slice(a.indexOf("  roll: () => {"), a.indexOf("  roll: () => {") + 160), /playHeroVocal\("effort"/);
  assert.match(a.slice(a.indexOf("  climb: (wood = true) => {"), a.indexOf("  climb: (wood = true) => {") + 200), /playHeroVocal\("effort"/);
  assert.match(w, /playHeroVocal\("effort", 1, 1, 0\.45, 600\); \/\/ NUM-99: ledge/);
  // hurt yelp
  assert.match(read("src/game/store.ts"), /playHeroVocal\("hurt", 1/);
  // wild-horse soothe "Whoa, whoa!"
  assert.match(read("src/game/world3d/wildHorse.tsx"), /playHeroVocal\("soothe", 1/);
  // surprised gasp in cutscenes -> profile gasp
  assert.match(a, /const name = heroGaspClip\(nameIn\) \?\? heroClipFor/);
  assert.match(a, /heroVocalClip\("gasp", 1, heroVoiceWho\.gender, heroAgeNow\.age\)/);
  // Player 2 jump + swing in Player 2's gender
  const p2 = read("src/game/world3d/coopBuddy.tsx");
  assert.match(p2, /heroVoice\("swing", 0\.55, 2\)/);
  assert.match(p2, /heroVoice\("jump", 0\.55, 2\)/);
  // genders kept in sync with the store
  const st = read("src/game/store.ts");
  assert.match(st, /heroVoiceWho\.gender = st\.heroGender/);
  assert.match(st, /heroVoiceWho\.p2Gender = st\.p2Gender/);
});

test("NUM-99: no gibberish babble clip is wired for the hero's cutscene talk (Kal: real words)", () => {
  const c = read("src/game/world3d/storybookCine.ts");
  const vf = c.slice(c.indexOf("export function voiceFor"));
  assert.match(vf.slice(0, 600), /if \(s\.who === HERO_WHO\) return null;/);
  assert.match(read("src/game/audio.ts"), /if \(isHeroBabble\(nameIn\)\) return;/);
  const shipped = readdirSync(new URL("public/game/sfx/", root));
  assert.equal(shipped.filter((f) => /^hero-(boy|girl)-.*babble/.test(f)).length, 0, "no new babble clips");
});
