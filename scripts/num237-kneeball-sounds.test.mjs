// NUM-237: new knee ball sound effects and match music.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, statSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { kneeTestEnv } from "./num186-test-env.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const E = await kneeTestEnv();
const dir = mkdtempSync(join(tmpdir(), "num237-"));
const CM = await E.load("clipMusic.ts");
const K = await E.load("kneeSounds.ts");
const T = await E.load("world3d/kneeTournament.ts");
const PU = await E.load("world3d/kneePickup.ts");
const PR = await E.load("world3d/kneePractice.ts");
const { kneeLive } = E.L;
const { live } = E.W;

let sources = [];
const param = () => ({
  value: 1,
  calls: [],
  setValueAtTime(v, t) { this.value = v; this.calls.push(["set", v, t]); },
  linearRampToValueAtTime(v, t) { this.value = v; this.calls.push(["linear", v, t]); },
  setTargetAtTime(v, t) { this.value = v; this.calls.push(["target", v, t]); },
  cancelScheduledValues() {},
});
const ctx = {
  currentTime: 0,
  destination: {},
  createGain() { return { gain: param(), connect(n) { return n; }, disconnect() {} }; },
  createBufferSource() {
    const s = { connect(n) { s.out = n; return n; }, disconnect() {}, start() { s.started = true; }, stop() { s.stopped = true; } };
    sources.push(s);
    return s;
  },
};
CM.setClipMusicHost({
  ctx: () => ctx,
  load: async (name) => ({ name, duration: 64.05 }),
  music: () => 0.5,
  amb: () => 1,
});

const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const phonk = () => sources.filter((s) => s.buffer?.name === "kneeball-tournament-phonk");

function reset() {
  if (kneeLive.playing) E.A.endKneeBall("load");
  PR.kneePractice.active = false;
  E.start();
  T.resetTournament();
  live.house = null;
  live.paused = false;
  live.talking = false;
  CM.clipMusicScene({ shop: false, combat: 0, boss: false, village: 1, villageTrack: "music-newtown" });
  return E.m;
}

after(async () => {
  CM.setKneeMatchMusic(false);
  CM.stopClipMusic();
  await E.close();
  rmSync(dir, { recursive: true, force: true });
});

test("NUM-237: every new knee ball sound is a real mp3 and is used", () => {
  const files = readdirSync(join(root, "public/game/sfx")).filter((f) => f.startsWith("kneeball-") && f.endsWith(".mp3"));
  assert.equal(files.length, 17);
  const used = new Set(K.kneeClipNames());
  for (const f of files) {
    const p = join(root, "public/game/sfx", f);
    assert.ok(statSync(p).size > 5000, f);
    const name = f.replace(/\.mp3$/, "");
    assert.ok(used.has(name) || name === "kneeball-tournament-phonk", f + " is used");
  }
  for (const n of used) assert.ok(statSync(join(root, "public/game/sfx", n + ".mp3")).size > 0, n);
  assert.deepEqual(K.KNEE_SOUNDS.tackle, [1, 2, 3, 4, 5].map((i) => "kneeball-tackle-" + i));
  assert.equal(K.KNEE_SOUNDS["ball-catch"], "kneeball-catch-slap");
  assert.equal(K.KNEE_SOUNDS["ball-bounce"], "kneeball-bounce-grass");
  assert.equal(K.KNEE_SOUNDS.whistle, "kneeball-ref-whistle");
  assert.equal(K.KNEE_SOUNDS["whistle-double"], "kneeball-ref-whistle-stop");
  assert.equal(K.KNEE_SOUNDS["crowd-aww"], "kneeball-crowd-groan");
});

test("NUM-237: each tackle plays a random new tackle clip", async () => {
  const played = [];
  globalThis.__num237Played = played;
  writeFileSync(join(dir, "audio.mjs"), "export function playClip(n) { globalThis.__num237Played.push(n); }\nexport function playClipHandle() { return null; }\n");
  writeFileSync(join(dir, "clipMusic.mjs"), "export function setKneeMatchMusic() {}\n");
  let code = ts.transpileModule(readFileSync(join(root, "src/game/kneeSounds.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  code = code.replace('"./audio"', '"./audio.mjs"').replace('"./clipMusic"', '"./clipMusic.mjs"');
  writeFileSync(join(dir, "kneeSounds.mjs"), code);
  const mod = await import(pathToFileURL(join(dir, "kneeSounds.mjs")).href);
  const random = Math.random;
  try {
    for (let i = 0; i < 5; i++) {
      Math.random = () => (i + 0.1) / 5;
      mod.playKneeSound("tackle");
      mod.playKneeSound("knee-shuffle");
    }
  } finally {
    Math.random = random;
    delete globalThis.__num237Played;
  }
  assert.deepEqual(played.filter((n) => n.startsWith("kneeball-tackle-")), [1, 2, 3, 4, 5].map((i) => "kneeball-tackle-" + i));
});

test("NUM-237: tournament music fades in, overrides other music, and fades out after quitting", async () => {
  const m = reset();
  E.join();
  await flush();
  assert.equal(CM.clipMusicState().bed, "knee");
  assert.equal(CM.clipMusicState().village, 0);
  const s = phonk().at(-1);
  assert.ok(s?.started);
  assert.equal(s.loop, true);
  assert.equal(s.out.gain.calls[0][0], "set");
  assert.equal(s.out.gain.calls[0][1], 0);
  assert.ok(s.out.gain.calls.some((c) => c[0] === "linear" && c[1] > 0 && c[2] > 0));
  const count = phonk().length;
  CM.clipMusicTick({ combat: 1, boss: false, village: 1, villageTrack: "music-newtown" });
  E.A.tickKneeBall(m, 0.05);
  await flush();
  assert.equal(CM.clipMusicState().bed, "knee");
  assert.equal(phonk().length, count, "the loop does not restart during the match");
  CM.setClipMuted(true);
  assert.equal(CM.clipMusicState().bed, null);
  CM.setClipMuted(false);
  await flush();
  assert.equal(CM.clipMusicState().bed, "knee");
  const resumed = phonk().at(-1);
  E.A.endKneeBall("quit");
  assert.equal(CM.clipMusicState().bed, "battle");
  assert.ok(resumed.out.gain.calls.at(-1)[0] === "linear" && resumed.out.gain.calls.at(-1)[1] === 0);
  CM.clipMusicTick({ combat: 0, boss: false, village: 1 });
});

test("NUM-237: pickup matches use the phonk music and stop it when the match ends", async () => {
  const m = reset();
  live.day = T.dayAt(14.5);
  for (let i = 0; i < 10; i++) {
    T.stepTournament(m, live.day, 0.05, false, true);
    E.A.tickKneeBall(m, 0.05);
  }
  PU.kneePickup.friends = ["newtown-folk-toby"];
  PU.kneePickup.pos["newtown-folk-toby"] = { x: 306, z: 402, yaw: 0, moving: false };
  Object.assign(live, { x: m.field.x, z: m.field.z });
  assert.equal(PU.startPickupGame(true), true);
  E.A.tickKneeBall(m, 0.05);
  await flush();
  assert.equal(CM.clipMusicState().bed, "knee");
  for (let i = 0; i < 20; i++) E.A.tickKneeBall(m, 0.05);
  m.clock = 0.01;
  m.pause = 0;
  E.A.tickKneeBall(m, 0.05);
  assert.equal(m.phase, "over");
  assert.notEqual(CM.clipMusicState().bed, "knee");
  E.A.endKneeBall("load");
});

test("NUM-237: solo practice and watching do not start the match music", () => {
  const m = reset();
  live.day = T.dayAt(14.5);
  Object.assign(live, { x: m.field.x - 4, z: m.field.z + 2 });
  E.A.tickKneeBall(m, 0.05);
  assert.notEqual(CM.clipMusicState().bed, "knee");
  assert.equal(PR.startKneePractice(), true);
  E.A.tickKneeBall(m, 0.05);
  assert.notEqual(CM.clipMusicState().bed, "knee");
  E.A.endKneeBall("load");
});
