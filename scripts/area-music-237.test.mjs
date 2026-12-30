// NUM-237: area, battle and time-of-day village music through the real scene selector.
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

{
 const { rolldown } = await import("rolldown");
 const { resolve } = await import("node:path");
 const liveUrl = pathToFileURL(join(dir, "live.mjs")).href;
 const soldiersUrl = pathToFileURL(join(dir, "soldiers.mjs")).href;
 const built = await rolldown({
   input: resolve("src/game/areaMusic.ts"),
   platform: "node",
   external: [liveUrl, soldiersUrl],
   plugins: [{
     name: "shared-live",
     resolveId(id) {
       if (id.startsWith(".") && id.endsWith("/live")) return { id: liveUrl, external: true };
       if (id.startsWith(".") && id.endsWith("/soldierAlert")) return { id: soldiersUrl, external: true };
       return null;
     },
   }],
 });
 await built.write({ file: join(dir, "areaMusicStub.mjs"), format: "es", codeSplitting: false });
 await built.close();
}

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



test("new area songs are committed assets", () => {
 for (const n of ["forest-exploring","mountain-pass-adventure","snowy-lands","desert-hot-lands","enemy-camp-sneaking","enemy-battle-regular","sunset-village-evening","night-village-lullaby"]) {
   const entry=execFileSync("git",["ls-tree","HEAD","public/game/sfx/"+n+".mp3"],{encoding:"utf8"});
   assert.match(entry,/^100644 blob /,n);
 }
});

test("biomes, camps and battles crossfade to one song and preserve indoor and boss music", async () => {
 let clock=10000;
 const realNow=performance.now.bind(performance);
 Object.defineProperty(performance,"now",{value:()=>clock,configurable:true});
 try {
   const at={x:0,z:0};
   const go=async(x,z,opts={})=>{
      at.x=x; at.z=z;
      clock+=3000; scene(at,opts);
      clock+=3000; scene(at,opts);
      await flush(); finishFades();
      return songs();
   };
   const places=[
     ["forest-exploring",-1080,-80],
     ["mountain-pass-adventure",20,294],
     ["snowy-lands",120,1060],
     ["desert-hot-lands",1080,-520],
     ["enemy-camp-sneaking",104,-22],
   ];
   for(const [song,x,z] of places){
     await reset();
     assert.deepEqual(await go(x,z),[song],song);
   }
   await reset();
   assert.deepEqual(await go(-1080,-80,{combat:1,bed:"battle"}),["enemy-battle-regular"]);
   assert.deepEqual(await go(-1080,-80,{bed:"boss"}),["music-boss"]);
   assert.deepEqual(await go(140,-352,{bed:"field",house:"home",hour:23}),["indoor-home"]);

   for(const v of vm.VILLAGE_MUSIC){
     await reset();
     assert.deepEqual(await go(v.x,v.z,{hour:12,realm:v.place==="market"?"market":"surface"}),[v.file],v.id+" day");
     assert.deepEqual(await go(v.x,v.z,{hour:18,realm:v.place==="market"?"market":"surface"}),["sunset-village-evening"],v.id+" dusk");
     assert.deepEqual(await go(v.x,v.z,{hour:23,realm:v.place==="market"?"market":"surface"}),["night-village-lullaby"],v.id+" night");
   }
   assert.deepEqual(await go(-1080,-80,{world:"grove",bed:"dungeon"}),[],"temples do not play overworld area music");
   music.playTheme("none");
   await flush(); finishFades();
   assert.deepEqual(songs(),[]);
 } finally {
   Object.defineProperty(performance,"now",{value:realNow,configurable:true});
 }
});
