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


const indoor = await load("indoorMusic");
test("NUM-237: each building type crossfades to its own indoor song and back outside", async () => {
 const cases = [
  ["shop","indoor-shop"],["smith","indoor-shop"],["eatery","indoor-shop"],
  ["home","indoor-home"],["oak0","indoor-home"],["village0","indoor-home"],
  ["ash","indoor-ash-training"],["inn","indoor-special"],["keep-hall","indoor-special"],
  ["magic0","indoor-special"],["haunt0","indoor-special"],
 ];
 const spot={x:140,z:-352,place:"meadow"};
 for (const [house,file] of cases) {
   await reset();
   live.x=spot.x; live.z=spot.z; live.realm="surface"; live.day=.25; live.house=null;
   music.setScene({bed:"field",world:"meadow",combat:0,now:true});
   await flush();
   const outside=playing().map(s=>s.buffer.name);
   assert.ok(outside.length>0,"outside village music plays");
   live.house=house;
   music.setScene({bed:"field",world:"meadow",combat:0,now:true});
   await flush();
   const song=playing().find(s=>s.buffer.name===file);
   assert.ok(song,house+" plays "+file+"; got "+JSON.stringify(songs()));
   assert.equal(song.loop,true);
   finishFades();
   assert.deepEqual(songs(),[file],house);
   const count=loads.length;
   music.setScene({bed:"field",world:"meadow",combat:0,now:true});
   await flush();
   assert.equal(loads.length,count,"same interior does not restart");
   live.house=null;
   music.setScene({bed:"field",world:"meadow",combat:0,now:true});
   await flush();
   finishFades();
   assert.deepEqual(songs(),outside,"leaving "+house+" restores outdoor music");
 }
 live.house=null;
 music.setScene({bed:"field",world:"keep",combat:0,now:true});
 await flush(); finishFades();
 assert.deepEqual(songs(),["indoor-special"]);
 assert.equal(indoor.indoorMusicFor(null,"meadow"),null);

 live.house="ash";
 music.setScene({bed:"field",world:"meadow",combat:0,now:true});
 await flush(); finishFades();
 assert.deepEqual(songs(),["indoor-ash-training"]);
 clip.clipMusicTick({combat:0,boss:true,village:0,shop:false,house:true});
 await flush(); finishFades();
 assert.deepEqual(songs(),["music-boss"]);
 clip.clipMusicTick({combat:0,boss:false,village:0,shop:false,house:true});
 await flush(); finishFades();
 assert.deepEqual(songs(),["indoor-ash-training"]);
});

test("NUM-237: indoor songs and discovery jingle are committed assets", () => {
 const tracked=new Set(execFileSync("git",["ls-files","public/game/sfx"],{encoding:"utf8"}).trim().split("\n"));
 for(const name of ["indoor-shop","indoor-home","indoor-ash-training","indoor-special","discovery-jingle"]) {
   const f="public/game/sfx/"+name+".mp3";
   assert.ok(tracked.has(f),f+" is tracked");
 }
});

test("NUM-237: discovery jingle replaces secret sounds and suppresses duplicate chimes", () => {
 const sf=ts.createSourceFile("audio.ts",readFileSync("src/game/audio.ts","utf8"),ts.ScriptTarget.Latest,true);
 const wanted=new Set();
 const pieces=[];
 for(const node of sf.statements) {
   if(ts.isVariableStatement(node)) {
     for(const d of node.declarationList.declarations) {
       if(d.name.getText(sf)==="lastDiscoveryJingle") pieces.push(node.getText(sf));
       if(d.name.getText(sf)==="sfx") {
         const props=d.initializer.properties.filter(p=>p.name && ["ok","chime","sparkle","secret","secretFound"].includes(p.name.getText(sf)));
         pieces.push("const sfx={"+props.map(p=>p.getText(sf)).join(",")+"};");
       }
     }
   }
   if(ts.isFunctionDeclaration(node)&&node.name&&["discoveryJingleActive","playDiscoveryJingle"].includes(node.name.text)) pieces.push(node.getText(sf));
 }
 let now=10000;
 const events=[];
 const timers=[];
 const body=ts.transpileModule(["const muted=false;",...pieces].join("\n"),{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
 const sounds=new Function("playClip","tone","sting","count","window","performance",body+"\nreturn sfx;")(
   name=>events.push(name),f=>events.push("tone"),k=>events.push("sting"),()=>{},
   {setTimeout:f=>timers.push(f)}, {now:()=>now}
 );
 sounds.chime(); sounds.secret(); sounds.secretFound(); sounds.ok(); sounds.sparkle();
 return Promise.resolve().then(()=>{
   for(const f of timers.splice(0)) f();
   assert.deepEqual(events,["discovery-jingle"]);
   now+=3000;
   sounds.secretFound();
   assert.deepEqual(events,["discovery-jingle","discovery-jingle"]);
   now+=3000;
   sounds.chime();
   return Promise.resolve().then(()=>{
     for(const f of timers.splice(0)) f();
     assert.equal(events.filter(e=>e==="tone").length,3);
   });
 });
});
