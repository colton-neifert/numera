import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import ts from "typescript";
import { VAULT_AMBUSH_BEATS, newVaultAmbush, stepVaultAmbush } from "../src/game/castleVault.ts";
import { vaultRecordedFrame } from "../src/game/castleVault.ts";

const root = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

test("new Malverak vault recordings replace the old opening and challenge audio", () => {
  const opening = VAULT_AMBUSH_BEATS.find((b) => b.phase === "footsteps");
  const challenge = VAULT_AMBUSH_BEATS.find((b) => b.phase === "challenge");
  assert.equal(opening.say, "Well done, little hero. I knew you would open the trap door for me.");
  assert.equal(challenge.say, "Your time is short, young man. Let me send you back to your... MAKER!");
  for (const [beat, old] of [[opening, "vault-1"], [challenge, "vault-6"]]) {
    assert.ok(beat.syncedVoice);
    const file = fileURLToPath(new URL("public/game/sfx/" + beat.syncedVoice.clip + ".mp3", root));
    assert.ok(existsSync(file));
    assert.equal(existsSync(new URL("public/game/sfx/cutscenes/" + old + ".mp3", root)), false);
    const duration = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file], { encoding: "utf8" }));
    assert.ok(Math.abs(duration - beat.syncedVoice.duration) < 0.03);
    assert.ok(beat.dur >= duration);
  }
});

test("captions and mouth follow the recording, including silent pauses", () => {
  const v = VAULT_AMBUSH_BEATS.find((b) => b.phase === "challenge").syncedVoice;
  assert.equal(vaultRecordedFrame(v, 0.5).caption, "Your time is short, young man.");
  assert.equal(vaultRecordedFrame(v, 3.2).caption, "Let me send you back to your...");
  assert.equal(vaultRecordedFrame(v, 5.3).caption, "...MAKER!");
  assert.ok(vaultRecordedFrame(v, 0.5).mouth > 0);
  assert.ok(vaultRecordedFrame(v, 5.3).mouth > 0);
  assert.equal(vaultRecordedFrame(v, 2.5).mouth, 0);
  assert.deepEqual(vaultRecordedFrame(v, v.duration), { caption: "", mouth: 0 });
  assert.deepEqual(vaultRecordedFrame(v, -1), { caption: "", mouth: 0 });
});

test("the vault scene waits for loading and actual audio completion", () => {
  for (const index of [1, VAULT_AMBUSH_BEATS.length - 1]) {
    const st = newVaultAmbush();
    st.beatIndex = index;
    st.totalT = 20;
    const v = VAULT_AMBUSH_BEATS[index].syncedVoice;
    let f = stepVaultAmbush(st, 2, { state: "loading", time: 0 });
    assert.equal(f.beatIndex, index);
    assert.equal(st.beatT, 0);
    f = stepVaultAmbush(st, 10, { state: "playing", time: 2 });
    assert.equal(f.beatIndex, index);
    assert.equal(st.beatT, 2);
    f = stepVaultAmbush(st, 10, { state: "playing", time: v.duration + 1 });
    assert.equal(f.beatIndex, index);
    assert.equal(f.done, false);
    f = stepVaultAmbush(st, 0.1, { state: "ended", time: 0 });
    assert.equal(f.beatIndex, index);
    assert.equal(f.done, false);
    f = stepVaultAmbush(st, 0.3, { state: "ended", time: 0 });
    if (index === VAULT_AMBUSH_BEATS.length - 1) assert.equal(f.done, true);
    else assert.equal(f.beatIndex, index + 1);

    const muted = newVaultAmbush();
    muted.beatIndex = index;
    muted.totalT = 20;
    f = stepVaultAmbush(muted, VAULT_AMBUSH_BEATS[index].dur, { state: "fallback", time: 0 });
    if (index === VAULT_AMBUSH_BEATS.length - 1) assert.equal(f.done, true);
    else assert.equal(f.beatIndex, index + 1);
  }
});

test("dialogue player ducks music and restores it on completion and interruption", async () => {
  const dir = mkdtempSync(join(tmpdir(), "num199-"));
  try {
    const transpile = (s) => ts.transpileModule(s, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    writeFileSync(join(dir, "audio.mjs"), [
      'export let duck = false;',
      'export const handles = [];',
      'export const loadClip = async () => null;',
      'export function setVoiceMusicDuck(on) { duck = on; }',
      'export function playClipHandle(clip, vol, rate, loop, onEnd) {',
      '  const h = { state: "playing", time: 0, clip, rate,',
      '    progress() { return { state: h.state, time: h.time }; },',
      '    stop() { h.state = "fallback"; },',
      '    end() { h.state = "ended"; onEnd?.(); } };',
      '  handles.push(h); return h;',
      '}',
    ].join("\n"));
    writeFileSync(join(dir, "speech.mjs"), transpile(read("src/game/malverakSpeechState.ts")));
    writeFileSync(join(dir, "player.mjs"), transpile(read("src/game/world3d/cutsceneVoicePlayer.ts"))
      .replaceAll('"../audio"', '"./audio.mjs"')
      .replaceAll('"../malverakSpeechState"', '"./speech.mjs"'));
    const audio = await import(join(dir, "audio.mjs"));
    const player = await import(join(dir, "player.mjs"));
    const speech = await import(join(dir, "speech.mjs"));
    const voice = VAULT_AMBUSH_BEATS[6].syncedVoice;

    player.playVaultSyncedVoice(6, voice);
    assert.equal(audio.duck, true);
    assert.equal(audio.handles[0].rate, 1);
    audio.handles[0].time = 1.25;
    assert.deepEqual(player.vaultSyncedProgress(6, 0.1), { state: "playing", time: 1.25 });
    audio.handles[0].end();
    assert.equal(audio.duck, false);

    player.playVaultSyncedVoice(6, voice);
    speech.setMalverakSpeech(true, 0.8);
    player.clearVaultSyncedVoice();
    assert.equal(audio.duck, false);
    assert.equal(speech.malverakSpeech.mouth, 0);
    assert.equal(audio.handles[1].state, "fallback");

    player.playVaultSyncedVoice(6, voice);
    audio.handles[2].state = "loading";
    assert.equal(player.vaultSyncedProgress(6, 3).state, "fallback");
    assert.equal(audio.duck, false);
    player.clearVaultSyncedVoice();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("vault captions, Malverak mouth and recorded music are connected", () => {
  const world = read("src/game/world3d/WorldCanvas.tsx");
  assert.ok(world.includes("vaultRecordedFrame("));
  assert.ok(world.includes("playVaultSyncedVoice("));
  assert.ok(read("src/game/world3d/malverakBoss.tsx").includes('name="malverak-mouth"'));
  const music = read("src/game/clipMusic.ts");
  assert.equal((music.match(/connect\(dialogueMusicOut\(a\)\)/g) ?? []).length, 4);
  assert.equal(music.includes("src.connect(g).connect(a.destination)"), false);
});
