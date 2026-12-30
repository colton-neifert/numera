// NUM-215: every village has its own lazily loaded song, stable edges and smooth transitions.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "num215-"));
const js = (p) =>
  ts.transpileModule(readFileSync(p, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;

function emit(name, path, rewrite = true) {
  let code = js(path);
  if (rewrite)
    code = code.replace(
      /from ["']\.\/([\w/]+)["']/g,
      (_, dep) => 'from "./' + dep.replaceAll("/", "_") + '.mjs"',
    );
  writeFileSync(join(dir, name + ".mjs"), code);
}
emit("musicMix", "src/game/musicMix.ts");
emit("villageMusic", "src/game/villageMusic.ts");
emit("ambienceSched", "src/game/ambienceSched.ts");
emit("clipMusic", "src/game/clipMusic.ts");
emit("indoorMusic", "src/game/indoorMusic.ts");
emit("live", "src/game/world3d/live.ts");
emit("soldiers", "src/game/world3d/soldiers/soldierAlert.ts");
emit("score_score", "src/game/score/score.ts");
emit("score_engine", "src/game/score/engine.ts");
// Stub unrelated music systems; the actual music.ts scene selection is exercised below.
writeFileSync(
  join(dir, "storeStub.mjs"),
  'export const useGame = { getState: () => ({ combat: null, doorQuiz: null, screen: "overworld" }) };',
);
writeFileSync(join(dir, "ambienceStub.mjs"), "export function ambienceScene() {}");

writeFileSync(join(dir, "areaMusicStub.mjs"), "export function areaMusicHere() { return null; } export function villageTimeMusic() { return null; }");
let musicCode = js("src/game/music.ts");
const deps = {
  "./world3d/live": "live",
  "./score/engine": "score_engine",
  "./score/score": "score_score",
  "./clipMusic": "clipMusic",
  "./indoorMusic": "indoorMusic",
  "./areaMusic": "areaMusicStub",
  "./musicMix": "musicMix",
  "./villageMusic": "villageMusic",
  "./world3d/soldiers/soldierAlert": "soldiers",
  "./store": "storeStub",
  "./ambience": "ambienceStub",
};
musicCode = musicCode.replace(/from ["'](\.\/[^"']+)["']/g, (all, dep) =>
  deps[dep] ? 'from "./' + deps[dep] + '.mjs"' : all,
);
writeFileSync(join(dir, "music.mjs"), musicCode);
// The score engine imports ./score, which is stored above under a flattened name.
writeFileSync(join(dir, "score.mjs"), js("src/game/score/score.ts"));

const load = (n) => import(pathToFileURL(join(dir, n + ".mjs")).href);
let timerId = 0;
const timers = new Map();
const intervals = new Map();
const realWindow = globalThis.window;
const realSetInterval = globalThis.setInterval;
const realClearInterval = globalThis.clearInterval;
globalThis.window = {
  setTimeout(fn, ms) {
    const id = ++timerId;
    timers.set(id, { fn, ms });
    return id;
  },
  clearTimeout(id) {
    timers.delete(id);
  },
};
globalThis.setInterval = (fn) => {
  const id = ++timerId;
  intervals.set(id, fn);
  return id;
};
globalThis.clearInterval = (id) => {
  intervals.delete(id);
};

const vm = await load("villageMusic");
const mix = await load("musicMix");
const clip = await load("clipMusic");
const music = await load("music");
const { live } = await load("live");

function param(v = 0) {
  return {
    value: v,
    events: [],
    setValueAtTime(x) {
      this.events.push(["set", x]);
      this.value = x;
    },
    linearRampToValueAtTime(x, t) {
      this.events.push(["ramp", x, t]);
      this.value = x;
    },
    setTargetAtTime(x) {
      this.events.push(["target", x]);
      this.value = x;
    },
    cancelScheduledValues() {},
  };
}
const ctx = {
  currentTime: 0,
  destination: {},
  sources: [],
  createGain: () => ({ gain: param(1), connect() {}, disconnect() {} }),
  createBufferSource() {
    const s = {
      buffer: null,
      loop: false,
      loopStart: 0,
      loopEnd: 0,
      stopped: false,
      onended: null,
      gain: null,
      connect(g) {
        s.gain = g;
        return { connect() {} };
      },
      start() {
        ctx.sources.push(s);
      },
      stop() {
        s.stopped = true;
      },
    };
    return s;
  },
};
let loads = [],
  released = [],
  deferred = false,
  pending = [];
clip.setClipMusicHost({
  ctx: () => ctx,
  load(name) {
    loads.push(name);
    const buf = { name, duration: 80 };
    if (!deferred) return Promise.resolve(buf);
    return new Promise((resolve) => pending.push(() => resolve(buf)));
  },
  release(name) {
    released.push(name);
  },
  music: () => 1,
  amb: () => 1,
});
const flush = () => new Promise((r) => setImmediate(r));
const playing = () => ctx.sources.filter((s) => !s.stopped);
const songs = () => playing().map((s) => s.buffer.name);
function finishFades() {
  ctx.currentTime += 3;
  const all = [...timers.values()];
  timers.clear();
  for (const t of all) t.fn();
}
async function reset() {
  clip.setClipMuted(false);
  clip.stopClipMusic();
  finishFades();
  deferred = false;
  const old = pending;
  pending = [];
  for (const r of old) r();
  await flush();
  ctx.sources = [];
  loads = [];
  released = [];
}

const A = Object.fromEntries(vm.VILLAGE_MUSIC.map((v) => [v.id, v]));
const expected = {
  oakstead: "music-village",
  newtown: "music-newtown",
  alderhaven: "music-alderhaven",
  ringhold: "music-ringhold",
  hearth: "music-hearth",
  oddwick: "music-oddwick",
  market: "music-market",
};
function where(v, d = 0, extra = {}) {
  return { x: v.x + d, z: v.z, place: v.place, house: false, ...extra };
}
function scene(v, opts = {}) {
  live.x = opts.x ?? v.x + (opts.d ?? 0);
  live.z = opts.z ?? v.z;
  live.realm = opts.realm ?? (v.place === "market" ? "market" : "surface");
  live.house = opts.house ?? null;
  const hour = opts.hour ?? 12;
  live.day = ((hour - 6 + 24) % 24) / 24;
  music.setScene({
    bed: opts.bed ?? "field",
    world: opts.world ?? "meadow",
    combat: opts.combat ?? 0,
    now: true,
  });
}
const wilderness = { x: -2000, z: 2000, place: "meadow" };

after(async () => {
  await reset();
  globalThis.window = realWindow;
  globalThis.setInterval = realSetInterval;
  globalThis.clearInterval = realClearInterval;
  rmSync(dir, { recursive: true, force: true });
});

test("each village plays its own committed track, loaded only when entered", async () => {
  await reset();
  assert.deepEqual(vm.VILLAGE_MUSIC.map((v) => v.id).sort(), Object.keys(expected).sort());
  assert.equal(new Set(vm.VILLAGE_MUSIC.map((v) => v.file)).size, 7);
  assert.deepEqual(
    mix.VILLAGE_SPOTS.map((v) => v.id),
    ["oakstead", "hearth", "oddwick"],
  );
  scene(wilderness);
  await flush();
  assert.deepEqual(loads, []);
  for (const v of vm.VILLAGE_MUSIC) {
    loads = [];
    scene(v);
    await flush();
    finishFades();
    assert.deepEqual(loads, [expected[v.id]], v.id + " loads only its song");
    assert.deepEqual(songs(), [expected[v.id]], v.id);
    assert.equal(playing()[0].loop, true);
    assert.equal(playing()[0].loopEnd, v.len);
    scene(v);
    await flush();
    assert.deepEqual(loads, [expected[v.id]], "same village does not reload or restart");
    const size = Number(
      execFileSync("git", ["cat-file", "-s", ":public/game/sfx/" + v.file + ".mp3"], {
        encoding: "utf8",
      }),
    );
    assert.ok(size > 1000, v.file + " is in Git");
  }
});

test("music areas use the real village centres", () => {
  const src = (p) => readFileSync("src/game/world3d/" + p, "utf8");
  assert.match(src("oakHill.ts"), /OAK_HILL = \{ x: 140, z: -352/);
  assert.match(src("newTownRules.ts"), /NEW_TOWN = \{ x: 300, z: 460/);
  assert.match(src("island/islandShape.ts"), /ALDERHAVEN_SITE = \{ x: 2680, z: -420/);
  assert.match(src("cityShape.ts"), /CITY = \{ x: 500, z: 30/);
  assert.match(src("marketShape.ts"), /MARKET = \{ x: 5400, z: 5300/);
  assert.match(src("siteHill.ts"), /village: \{ x: 66\.57353272576444, z: 535\.8805508137159 \}/);
  assert.match(src("siteHill.ts"), /magic: \{ x: -497\.37293676155804, z: -210\.28590484667117 \}/);
  assert.deepEqual(
    vm.VILLAGE_MUSIC.map((v) => [v.x, v.z]),
    [
      [140, -352],
      [300, 460],
      [2680, -420],
      [500, 30],
      [66.57353272576444, 535.8805508137159],
      [-497.37293676155804, -210.28590484667117],
      [5400, 5300],
    ],
  );
});

test("edges have hysteresis and village areas do not overlap", () => {
  const meadow = vm.VILLAGE_MUSIC.filter((v) => v.place === "meadow");
  for (const v of meadow) {
    assert.ok(v.full < v.enter && v.enter < v.exit, v.id);
    const st = { area: null };
    const at = (d) => vm.selectVillageMusic(st, where(v, d), 1);
    assert.equal(at(v.enter + 1).level, 0, v.id + " outside entry");
    for (let i = 0; i < 4; i++) {
      assert.equal(at(v.enter + 0.5).track, null);
    }
    assert.equal(at(v.enter).track, v.file, v.id + " enters");
    for (let i = 0; i < 4; i++) {
      assert.equal(at(v.enter + 1).track, v.file, "stays beyond entry");
      assert.equal(at(v.enter - 1).track, v.file);
    }
    assert.equal(at(0).level, 1);
    assert.ok(at(v.exit - 0.5).level > 0);
    assert.equal(at(v.exit).track, null, v.id + " exits");
    assert.equal(at(v.exit - 0.5).track, null, "does not reenter until entry edge");
    for (const o of meadow) {
      if (o === v) continue;
      assert.ok(Math.hypot(v.x - o.x, v.z - o.z) > v.exit + o.exit, v.id + " overlaps " + o.id);
    }
  }
  const st = { area: null };
  assert.equal(
    vm.selectVillageMusic(st, { x: 3, z: -92, place: "meadow", house: false }, 1).track,
    null,
  );
  assert.equal(
    vm.selectVillageMusic(st, { x: -478.13, z: -511.27, place: "meadow", house: false }, 1).track,
    null,
  );
  assert.equal(
    vm.selectVillageMusic(st, { x: NaN, z: 0, place: "meadow", house: false }, 1).track,
    null,
  );
  assert.equal(
    vm.selectVillageMusic(st, { x: 5400, z: 5300, place: "meadow", house: false }, 1).track,
    null,
  );
});

test("night, houses, temples, battles and cutscenes keep every village silent and unloaded", async () => {
  for (const v of vm.VILLAGE_MUSIC) {
    for (const hour of [20.5, 23, 0, 3, 5.5]) {
      await reset();
      scene(v, { hour });
      await flush();
      assert.deepEqual(loads, [], v.id + " night " + hour);
      assert.deepEqual(songs(), []);
    }
    await reset();
    scene(v, { hour: 20 });
    await flush();
    assert.ok(
      clip.clipMusicState().village > 0 && clip.clipMusicState().village < 1,
      v.id + " dusk",
    );
    scene(v, { hour: 21 });
    await flush();
    finishFades();
    assert.deepEqual(songs(), []);
    scene(v, { hour: 6.5 });
    await flush();
    assert.deepEqual(songs(), [v.file], v.id + " morning");

    await reset();
    // Preserve the existing realm rule: the Market realm itself always selects the Market.
    scene(v, { world: "grove", bed: "dungeon", realm: v.place === "market" ? "grove" : "surface" });
    await flush();
    assert.deepEqual(loads, [], v.id + " temple");
    scene(v, { realm: "oldroot" });
    await flush();
    assert.deepEqual(loads, [], v.id + " cave");
    scene(v, { house: "home" });
    await flush();
    assert.ok(!loads.some((n) => n === v.file), v.id + " house");

    await reset();
    scene(v, { bed: "battle", combat: 1 });
    await flush();
    assert.ok(!loads.includes(v.file), v.id + " battle");
    assert.equal(clip.clipMusicState().bed, "battle");
    // stop resets the battle hold
    await reset();
    scene(v, { bed: "boss" });
    await flush();
    assert.ok(!loads.includes(v.file), v.id + " boss");

    await reset();
    scene(v);
    await flush();
    music.playTheme("none");
    finishFades();
    clip.clipMusicTick({ combat: 0, boss: false, village: 1, villageTrack: v.file });
    await flush();
    assert.deepEqual(songs(), [], v.id + " cutscene");
    assert.equal(clip.clipMusicState().stopped, true);
  }
});

test("entering fades in, leaving fades out, and a direct transfer crossfades", async () => {
  await reset();
  scene(A.oakstead);
  await flush();
  const oak = playing()[0];
  assert.deepEqual(oak.gain.gain.events[0], ["set", 0]);
  assert.ok(oak.gain.gain.value > 0);

  scene(A.newtown);
  await flush();
  assert.deepEqual(songs(), ["music-village", "music-newtown"]);
  const town = playing()[1];
  assert.equal(oak.gain.gain.events.at(-1)[0], "ramp");
  assert.equal(oak.gain.gain.value, 0);
  assert.deepEqual(town.gain.gain.events[0], ["set", 0]);
  assert.equal(town.gain.gain.events[1][0], "ramp");
  assert.ok(released.includes("music-village"));
  finishFades();
  assert.deepEqual(songs(), ["music-newtown"]);

  scene(A.newtown, { d: A.newtown.exit });
  await flush();
  assert.equal(town.gain.gain.events.at(-1)[0], "ramp");
  assert.equal(town.gain.gain.value, 0);
  assert.equal(town.stopped, false, "fades before stopping");
  finishFades();
  assert.deepEqual(songs(), []);
});

test("slow and stale loads never start the wrong song or pile up voices", async () => {
  await reset();
  deferred = true;
  scene(A.hearth);
  await flush();
  scene(A.hearth);
  await flush();
  assert.deepEqual(loads, ["music-hearth"]);
  scene(A.oddwick);
  await flush();
  scene(A.ringhold);
  await flush();
  // Resolve out of order: only the latest village may start.
  pending[2]();
  await flush();
  pending[0]();
  pending[1]();
  await flush();
  pending = [];
  assert.deepEqual(songs(), ["music-ringhold"]);

  scene(A.alderhaven);
  await flush();
  assert.deepEqual(songs(), ["music-ringhold"], "old song continues until the new one loads");
  scene(A.ringhold);
  await flush();
  pending.shift()();
  await flush();
  assert.deepEqual(songs(), ["music-ringhold"], "returning cancels the pending switch");

  for (const v of [A.market, A.newtown, A.hearth, A.oakstead]) {
    scene(v);
    const resolve = pending.shift();
    resolve?.();
    await flush();
    assert.ok(playing().length <= 2, "at most two during a crossfade: " + songs());
    assert.equal(new Set(songs()).size, songs().length, "no duplicate song");
  }
  finishFades();
  assert.deepEqual(songs(), ["music-village"]);

  for (const interrupt of [
    () => music.playTheme("none"),
    () => scene(A.hearth, { hour: 23 }),
    () => clip.clipMusicTick({ combat: 0, boss: true, village: 1, villageTrack: "music-hearth" }),
    () => clip.setClipMuted(true),
    () => scene(A.hearth, { world: "grove", bed: "dungeon" }),
  ]) {
    await reset();
    deferred = true;
    scene(A.hearth);
    interrupt();
    const resolve = pending.shift();
    resolve?.();
    const rest = pending;
    pending = [];
    for (const r of rest) r();
    await flush();
    finishFades();
    assert.ok(!songs().includes("music-hearth"), interrupt.toString());
  }

  // Battle during an active crossfade silences both village songs.
  await reset();
  scene(A.oakstead);
  await flush();
  scene(A.market);
  await flush();
  clip.clipMusicTick({ combat: 0, boss: true, village: 1, villageTrack: "music-market" });
  await flush();
  finishFades();
  assert.deepEqual(songs(), ["music-boss"]);
});

test("the 250 ms music check switches villages and holds during cutscenes", async () => {
  await reset();
  scene(A.oakstead);
  await flush();
  assert.equal(intervals.size, 1);
  const tick = [...intervals.values()][0];
  live.x = A.alderhaven.x;
  live.z = A.alderhaven.z;
  live.realm = "surface";
  live.story = "test";
  tick();
  await flush();
  assert.deepEqual(songs(), ["music-village"], "held while a story is playing");
  live.story = null;
  tick();
  await flush();
  finishFades();
  assert.deepEqual(songs(), ["music-alderhaven"]);
});
