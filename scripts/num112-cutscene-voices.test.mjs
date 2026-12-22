import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const dir = mkdtempSync(join(tmpdir(), "num112-"));
const emit = (rel, outName) => {
  const src = read(rel)
    .replaceAll('from "./storyCines"', 'from "./storyCines.mjs"')
    .replaceAll('from "./malverakPhases"', 'from "./malverakPhases.mjs"')
    .replaceAll('from "../castleVault"', 'from "./castleVault.mjs"');
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  writeFileSync(join(dir, outName), js);
};
emit("src/game/world3d/storyCines.ts", "storyCines.mjs");
emit("src/game/world3d/malverakPhases.ts", "malverakPhases.mjs");
emit("src/game/castleVault.ts", "castleVault.mjs");
emit("src/game/world3d/cutsceneVoices.ts", "cutsceneVoices.mjs");

const sc = await import(join(dir, "storyCines.mjs"));
const mp = await import(join(dir, "malverakPhases.mjs"));
const cv = await import(join(dir, "cutsceneVoices.mjs"));

test.after(() => rmSync(dir, { recursive: true, force: true }));

test("NUM-112: every cutscene spoken line maps to a real existing MP3 file in public/game/sfx/", () => {
  assert.ok(cv.ALL_CUTSCENE_CLIPS.length >= 200, "expected >= 200 spoken cutscene clips, got " + cv.ALL_CUTSCENE_CLIPS.length);
  const seen = new Set();
  for (const clip of cv.ALL_CUTSCENE_CLIPS) {
    assert.ok(!seen.has(clip), "duplicate clip id: " + clip);
    seen.add(clip);
    assert.ok(clip.startsWith("cutscenes/"), "clip must live under cutscenes/: " + clip);
    assert.ok(!cv.isBabbleClip(clip), "cutscene clip must never be babble/mumble: " + clip);
    const fullPath = new URL("../public/game/sfx/" + clip + ".mp3", import.meta.url);
    assert.ok(existsSync(fullPath), "missing MP3 file: public/game/sfx/" + clip + ".mp3");
    const size = statSync(fullPath).size;
    assert.ok(size > 1500 && size < 400_000, "MP3 size out of expected range for " + clip + ": " + size);
  }
});

test("NUM-112: every STORY_CINES spoken shot resolves for both boy and girl hero profiles and teen pitch", () => {
  let spokenShots = 0;
  for (const c of sc.STORY_CINES) {
    for (let i = 0; i < c.shots.length; i++) {
      const s = c.shots[i];
      if (!s.say) continue;
      spokenShots++;
      const boy = cv.storyCineVoiceFor(c.id, i, s, "boy", "young");
      const girl = cv.storyCineVoiceFor(c.id, i, s, "girl", "young");
      assert.ok(boy && girl, c.id + "[" + i + "] must resolve");
      assert.ok(!cv.isBabbleClip(boy.clip) && !cv.isBabbleClip(girl.clip));
      if (s.who === "{name}") {
        assert.notEqual(boy.clip, girl.clip, "hero cutscene line should have distinct boy & girl clips");
        const teenBoy = cv.storyCineVoiceFor(c.id, i, s, "boy", "teen");
        const teenGirl = cv.storyCineVoiceFor(c.id, i, s, "girl", "teen");
        assert.ok(teenBoy.rate < 1 && teenGirl.rate < 1, "teen hero uses slightly lower playback rate");
      } else {
        assert.equal(boy.clip, girl.clip, "non-hero speaker shares clip regardless of hero gender");
      }
    }
  }
  assert.ok(spokenShots >= 150, "expected >= 150 spoken story cutscene shots");
  assert.equal(cv.MALV_INTRO_CLIPS.length, mp.MALV_INTRO.length, "every Malverak intro line has a spoken clip");
});

test("NUM-112: StoryCine, Malverak intro, and all 7 mini-cutscenes play real spoken clips and stop cleanly on skip/advance/end", () => {
  const storyCine = read("src/game/world3d/StoryCine.tsx");
  assert.ok(storyCine.includes("playCutsceneVoice("), "StoryCine plays spoken cutscene lines");
  assert.ok(storyCine.includes("stopCutsceneVoice("), "StoryCine stops spoken lines on advance/skip/finish");
  assert.ok(storyCine.includes("preloadCutsceneVoice("), "StoryCine preloads next shot voice");
  assert.doesNotMatch(storyCine, /playBabble|playOnyxMumble/);

  const storybookCine = read("src/game/world3d/storybookCine.ts");
  assert.doesNotMatch(storybookCine, /hero-babble|flint-babble|villager-mumble-/);

  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.ok(wc.includes("MALV_INTRO_CLIPS"), "WorldCanvas wires Malverak spoken intro clips");
  assert.ok(wc.includes("stopCutsceneVoice("), "WorldCanvas stops Malverak voice on talkDone/reset");
  assert.doesNotMatch(wc, /playBabble\(MALV_BABBLE/);

  const miniFiles = [
    "src/game/world3d/pipCrystalCine.tsx",
    "src/game/world3d/pipHideoutCine.tsx",
    "src/game/world3d/mossMeetCine.tsx",
    "src/game/world3d/onyxFieldCine.tsx",
    "src/game/world3d/lakeLeverArt.tsx",
    "src/game/world3d/farDoorArt.tsx",
  ];
  // NUM-128: Pip is gone from the top of the Far Tower, so farTowerTopArt no longer speaks his lines (text hint only).
  for (const f of [...miniFiles, "src/game/world3d/farTowerTopArt.tsx"]) {
    const src = read(f);
    if (miniFiles.includes(f)) assert.ok(src.includes("playCutsceneVoice("), f + " plays spoken cutscene line");
    assert.doesNotMatch(src, /playOnyxMumble/, f + " has no procedural mumble/babble left");
  }
});

test("NUM-112: cutsceneVoicePlayer stops previous clip on advance/skip", () => {
  const player = read("src/game/world3d/cutsceneVoicePlayer.ts");
  assert.ok(player.includes("activeVoice.stop(fade)"), "stopCutsceneVoice fades/stops active voice");
  assert.ok(player.includes("stopCutsceneVoice(0.05)"), "playCutsceneVoice stops previous line before starting next");
  assert.ok(player.includes("playClipHandle("), "uses playClipHandle so mute & sfxMix are respected");
});
