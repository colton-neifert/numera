// NUM-196: the returning purple mold event - schedule, build-up, busy checks, replay button, save flags,
// clean restore after a cut-off scene, and camp soldiers coming back.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import vm from "node:vm";
import { register } from "node:module";
import { readFileSync, existsSync } from "node:fs";

// ---- stubs for the modules moldEvent.ts imports (the real live object and a tiny store) ----
const stubs = {
  "./live": "export const live = globalThis.__moldLive;",
  "../store": "export const useGame = globalThis.__moldStore;",
  "../audio": "export const playClipHandle = (...a) => globalThis.__moldSound(...a); export const loadClip = () => {};",
  "./StoryCine": "export const heroFree = () => globalThis.__moldHeroFree();",
  "./realms": "export const onSurface = () => !globalThis.__moldLive.realm || globalThis.__moldLive.realm === 'surface';",
  "./VillagerReact": "export const soldierRegistry = globalThis.__moldRegistry;",
  "./soldiers/soldierBrain": "export const makeSoldier = (camp, i, seed) => ({ id: camp.id + '-' + i, st: 'sit', seatX: camp.x + i, seatZ: camp.z, knockY: 0, ky: 0, seed });",
  "./soldiers/Soldiers": "export const soldiersOn = () => globalThis.__moldSoldiersOn;",
};
const hook = `
const stubs = ${JSON.stringify(stubs)};
export function resolve(spec, ctx, next) {
  if (ctx.parentURL && ctx.parentURL.includes("moldEvent") && stubs[spec]) return { url: "moldstub:" + spec, shortCircuit: true };
  if (spec.startsWith(".") && !spec.endsWith(".ts") && ctx.parentURL?.startsWith("file:")) {
    return next(spec + ".ts", ctx);
  }
  return next(spec, ctx);
}
export function load(url, ctx, next) {
  if (url.startsWith("moldstub:")) return { format: "module", source: stubs[url.slice(9)], shortCircuit: true };
  return next(url, ctx);
}`;
register("data:text/javascript," + encodeURIComponent(hook));

const live = (globalThis.__moldLive = {});
const registry = (globalThis.__moldRegistry = { camps: null });
globalThis.__moldSoldiersOn = true;
const sounds = [];
globalThis.__moldSound = (name) => { const h = { name, stopped: false, stop() { this.stopped = true; } }; sounds.push(h); return h; };

let state = {};
const store = (globalThis.__moldStore = {
  getState: () => state,
  setState: (v) => Object.assign(state, v),
});

const story = readFileSync("src/game/world3d/StoryCine.tsx", "utf8");
const cine = readFileSync("src/game/world3d/MoldCine.tsx", "utf8");
const settings = readFileSync("src/game/components/SettingsPanel.tsx", "utf8");
const between = (s, a, b) => {
  const i = s.indexOf(a), j = s.indexOf(b, i + a.length);
  assert.ok(i >= 0 && j > i, "found " + a);
  return s.slice(i, j);
};
const compile = (s) => ts.transpileModule(s, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
// The real heroFree rule.
const heroCtx = vm.createContext({ live, useGame: store });
vm.runInContext(compile(between(story, "export function heroFree()", "/** NUM-87 OPENING").replace("export function", "function")) + "\nthis.heroFree = heroFree;", heroCtx);
globalThis.__moldHeroFree = () => heroCtx.heroFree();

const m = await import("../src/game/world3d/moldCine.ts");
const ev = await import("../src/game/world3d/moldEvent.ts");

function freshLive() {
  for (const k of Object.keys(live)) delete live[k];
  Object.assign(live, {
    cine: null, shotCam: null, speed: 0, x: 0, z: 0, aggroIds: new Set(), bossHp: 0, grounded: true, sleepPhase: "",
    house: null, dungeon: null, realm: "surface", passedOut: false,
  });
}
function reset(quests = { sc_intro: 1 }, extra = {}) {
  freshLive();
  state = { quests: { ...quests }, screen: "overworld", hp: 40, ...extra };
  sounds.length = 0;
  registry.camps = null;
  globalThis.__moldSoldiersOn = true;
  ev.resetMoldEvent(true);
  E_phase_idle();
  ev.bindMoldScene(startScene, () => live.cine?.kind === "mold");
}
const E = () => ev.moldEventState();
function E_phase_idle() { ev.moldEventState().phase = "idle"; ev.moldEventState().aborted = false; }
const run = (seconds, dt = 0.05) => { for (let t = 0; t < seconds - 1e-9; t += dt) ev.stepMoldEvent(dt); };

// The scene starter, mirroring MoldCine.startMoldCine (checked against the source below).
let sceneStarts = [];
function startScene(short) {
  if (live.cine) return false;
  const q = state.quests ?? {};
  state.quests = { ...q, [m.MOLD_QUEST]: 1, [m.MOLD_WATCHED]: 1 };
  live.cine = { kind: "mold", phase: "pose", t: 0, short };
  live.speed = 0;
  sceneStarts.push(short);
  return true;
}
/** The scene ends by itself (or is skipped): MoldCine clears live.cine. */
function finishScene() { live.cine = null; live.shotCam = null; }

test("the test starter matches MoldCine.startMoldCine", () => {
  const s = between(cine, "export function startMoldCine(", "bindMoldScene(");
  assert.match(s, /if \(live\.cine\) return false;/);
  assert.match(s, /\[MOLD_QUEST\]: 1, \[MOLD_WATCHED\]: 1/);
  assert.match(s, /live\.cine = \{ kind: "mold", phase: "pose", t: 0, short \}/);
});

// ------------------------------------------------------------------ schedule rules

test("first showing: after the intro, on a save without moldWatched, after 60 s of free outdoor play", () => {
  const w = (o) => ({ quests: { sc_intro: 1 }, introSeen: true, sessionShown: false, firstFree: 60, ...o });
  assert.equal(m.MOLD_FIRST_FREE_S, 60);
  assert.equal(m.MOLD_BUILD_S, 20);
  assert.equal(m.moldEventDue(w({})), "first");
  assert.equal(m.moldEventDue(w({ firstFree: 59 })), null);
  assert.equal(m.moldEventDue(w({ introSeen: false })), null);
  // The old moldCine flag (set by the old migration) does not count as watched.
  assert.equal(m.moldEventDue(w({ quests: { sc_intro: 1, moldCine: 1, moldCineChecked: 1 } })), "first");
  assert.equal(m.moldEventDue(w({ quests: { sc_intro: 1, moldWatched: 1 } })), null);
  assert.deepEqual(m.moldMigrate({ quests: { sc_intro: 1 }, cleared: ["crater"], met: [], defeated: 0, metPurple: true, introSeen: true }), [m.MOLD_MIGRATED]);
});

test("repeats: every 25-40 min of outdoor play, at most once per session, never after Malverak is beaten", () => {
  assert.equal(m.MOLD_REPEAT_MIN_S, 25 * 60);
  assert.equal(m.MOLD_REPEAT_MAX_S, 40 * 60);
  assert.equal(m.moldNextDue(100, 0), 100 + 25 * 60);
  assert.equal(m.moldNextDue(100, 1), 100 + 40 * 60);
  const w = (q, o = {}) => ({ quests: { sc_intro: 1, moldWatched: 1, ...q }, introSeen: true, sessionShown: false, firstFree: 999, ...o });
  assert.equal(m.moldEventDue(w({ moldPlay: 1700, moldDue: 1600 })), "repeat");
  assert.equal(m.moldEventDue(w({ moldPlay: 1500, moldDue: 1600 })), null);
  assert.equal(m.moldEventDue(w({ moldPlay: 1700, moldDue: 1600 }, { sessionShown: true })), null);
  assert.equal(m.moldEventDue(w({ moldPlay: 9999 })), null, "no due time yet");
  assert.equal(m.moldEventDue(w({ moldPlay: 9999, moldDue: 1600, malverakBeaten: 1 })), null);
  assert.equal(m.moldEventDue(w({ moldPlay: 9999, moldDue: 1600, sc_ending: 1 })), null);
  assert.equal(m.moldEventDue({ quests: { sc_intro: 1, malverakBeaten: 1 }, introSeen: true, sessionShown: false, firstFree: 999 }), null);
  // A short repeat lasts about 10 s.
  assert.ok(Math.abs(m.MOLD_T.end / m.moldClockRate(true) - 10) < 0.01);
  assert.equal(m.moldClockRate(false), 1);
});

test("in the game loop: 60 s free play, 20 s build-up, then the full first scene; watched flags are saved", () => {
  reset();
  sceneStarts = [];
  run(59);
  assert.equal(E().phase, "idle");
  run(1.2);
  assert.equal(E().phase, "build");
  assert.equal(E().kind, "first");
  run(10);
  assert.ok(E().mood > 0.2 && E().mood < 0.9, "mood rises during the build-up");
  run(9.5);
  assert.equal(E().phase, "build");
  run(0.6);
  assert.equal(E().phase, "scene");
  assert.deepEqual(sceneStarts, [false]);
  assert.equal(state.quests.moldWatched, 1);
  assert.equal(E().mood, 1);
  finishScene();
  ev.stepMoldEvent(0.05);
  assert.equal(E().phase, "back");
  assert.equal(state.quests.moldWatched, 1);
  assert.ok(state.quests.moldDue >= (state.quests.moldPlay ?? 0) + 25 * 60 - 1);
  assert.ok(state.quests.moldDue <= (state.quests.moldPlay ?? 0) + 40 * 60 + 1);
  run(3.2);
  assert.equal(E().phase, "idle");
  assert.equal(E().mood, 0, "light fully back");
  // Same session: no repeat even when due.
  state.quests.moldPlay = 1e6;
  run(5);
  assert.equal(E().phase, "idle");
});

test("a repeat is a short cut, and only one scene per session", () => {
  reset({ sc_intro: 1, moldWatched: 1, moldPlay: 5000, moldDue: 4000 });
  sceneStarts = [];
  run(0.2);
  assert.equal(E().phase, "build");
  assert.equal(E().kind, "repeat");
  run(20.2);
  assert.equal(E().phase, "scene");
  assert.deepEqual(sceneStarts, [true]);
  finishScene();
  run(4);
  assert.equal(E().phase, "idle");
  state.quests.moldDue = 0;
  run(5);
  assert.equal(E().phase, "idle");
});

test("stops once Malverak is beaten", () => {
  reset({ sc_intro: 1, malverakBeaten: 1 });
  run(120);
  assert.equal(E().phase, "idle");
  reset({ sc_intro: 1, moldWatched: 1, moldPlay: 9000, moldDue: 100, sc_ending: 1 });
  run(5);
  assert.equal(E().phase, "idle");
});

// ------------------------------------------------------------------ busy checks

const busyCases = {
  fight: () => { live.engaged = true; },
  "enemy chasing": () => { live.aggroIds.add("wolf"); },
  boss: () => { live.bossHp = 5; },
  talking: () => { live.talking = true; },
  math: () => { live.doorMath = true; },
  menu: () => { live.menuOpen = true; },
  paused: () => { live.paused = true; },
  house: () => { live.house = "oak"; },
  temple: () => { live.dungeon = "crater"; },
  maze: () => { live.cornMazeActive = true; },
  swimming: () => { live.swim = true; },
  gliding: () => { live.gliding = true; },
  climbing: () => { live.climbing = true; },
  riding: () => { live.mounted = true; },
  cutscene: () => { live.cine = { kind: "story" }; },
  "in the air": () => { live.grounded = false; },
  underground: () => { live.realm = "deepwood"; },
};

test("never starts while busy", () => {
  for (const [name, set] of Object.entries(busyCases)) {
    reset();
    set();
    run(90);
    assert.equal(E().phase, "idle", name);
    assert.equal(E().firstFree, 0, name + ": busy time is not free play");
  }
  reset();
  run(90);
  assert.notEqual(E().phase, "idle", "free hero gets the build-up");
});

test("knee ball counts as busy", () => {
  reset();
  globalThis.document = { querySelector: (s) => (s === '[data-testid="knee-ball-hud"]' ? {} : null) };
  try {
    assert.equal(ev.moldBusy(), true);
    run(90);
    assert.equal(E().phase, "idle");
  } finally {
    delete globalThis.document;
  }
  assert.equal(ev.moldBusy(), false);
});

test("busy for over 3 s during the build-up fades it out and tries again later", () => {
  reset();
  run(66);
  assert.equal(E().phase, "build");
  run(6);
  const before = E().mood;
  live.talking = true;
  run(2.5);
  assert.equal(E().phase, "build", "short busy spell only pauses");
  assert.equal(E().mood, before);
  live.talking = false;
  run(1);
  assert.ok(E().mood > before, "build-up carries on");
  live.engaged = true;
  run(3.2);
  assert.equal(E().phase, "build");
  run(1.0);
  assert.ok(E().mood < E().buildT / 20 + 0.5);
  run(1.0);
  assert.equal(E().phase, "idle");
  assert.equal(E().mood, 0);
  assert.ok(sounds.every((h) => h.stopped), "build-up sounds stop");
  assert.equal(state.quests.moldWatched ?? 0, 0, "nothing marked watched");
  live.engaged = false;
  run(0.2);
  assert.equal(E().phase, "build", "tries again once free");
});

// ------------------------------------------------------------------ replay button

test("Settings has a Watch Malverak's scene button that asks for the full scene", () => {
  assert.match(settings, /data-testid="settings-watch-mold"/);
  assert.match(settings, /Watch Malverak’s scene/);
  assert.match(settings, /requestMoldReplay\(\)/);
  assert.match(settings, /CLOSE_SETTINGS_EVENT/);
  for (const f of ["src/game/components/Backpack.tsx", "src/game/components/PadFocusHost.tsx"]) {
    assert.match(readFileSync(f, "utf8"), /CLOSE_SETTINGS_EVENT/, f);
  }
});

test("replay: waits until the hero is free, then the build-up and the full scene, even after Malverak is beaten", () => {
  reset({ sc_intro: 1, moldWatched: 1, malverakBeaten: 1 });
  sceneStarts = [];
  ev.requestMoldReplay();
  live.menuOpen = true;
  run(1);
  assert.equal(E().phase, "idle");
  live.menuOpen = false;
  run(0.1);
  assert.equal(E().phase, "build");
  assert.equal(E().kind, "replay");
  run(20.2);
  assert.equal(E().phase, "scene");
  assert.deepEqual(sceneStarts, [false], "full-length scene");
});

// ------------------------------------------------------------------ cut off: load, death, leaving

test("death mid-scene: no soldier return, light comes back, nothing more written", () => {
  reset();
  run(81);
  assert.equal(E().phase, "scene");
  const camp = makeCamp();
  registry.camps = [camp];
  const questsBefore = JSON.stringify(state.quests);
  // MoldCine sees hp <= 0 and ends the scene as cut off.
  state.hp = 0;
  live.cine = null;
  ev.abortMoldScene();
  ev.stepMoldEvent(0.05);
  assert.equal(E().phase, "back");
  assert.equal(camp.units[0].s.st, "gone", "soldiers do not drop back in after a cut-off scene");
  assert.equal(JSON.stringify(state.quests), questsBefore);
  run(3.5);
  assert.equal(E().mood, 0);
  assert.equal(E().phase, "idle");
});

test("a cut-off scene writes nothing to the next save", () => {
  reset();
  run(81);
  assert.equal(E().phase, "scene");
  // Load: the world unmounts (cleanup ends the scene as cut off) and the loaded save replaces the quests.
  ev.abortMoldScene();
  ev.resetMoldEvent(false);
  live.cine = null;
  state = { quests: { sc_intro: 1, other: 3 }, screen: "title", hp: 40 };
  ev.stepMoldEvent(0.05);
  assert.deepEqual(state.quests, { sc_intro: 1, other: 3 });
  state.screen = "overworld";
  run(2);
  assert.deepEqual(state.quests, { sc_intro: 1, other: 3 }, "the loaded save still gets its own first showing");
  assert.match(cine, /if \(!aborted && /);
  assert.match(cine, /endMoldCine\(true\)/);
  assert.match(cine, /const cut = g\.hp <= 0 \|\| live\.passedOut \|\| g\.screen !== "overworld";/);
});

test("load or death mid-scene restores fog, camera and sounds", () => {
  const end = between(cine, "function endMoldCine(", "// ------------------------------------------------------------------ shapes");
  assert.match(end, /stopSceneSounds\(\)/);
  assert.match(end, /live\.shotCam = null/);
  assert.match(end, /restoreMoldFog\(moldScene\)/);
  const restore = between(cine, "function restoreMoldFog(", "export const MOLD_SET");
  assert.match(restore, /f\.fog\.near = f\.near/);
  assert.match(restore, /f\.fog\.far = f\.far/);
  assert.match(restore, /f\.fog\.color\.copy\(f\.color\)/);
  assert.match(restore, /scene\.background = f\.bg/);
  // Unmount during the scene ends it as cut off and resets the build-up.
  assert.match(cine, /if \(active\.current\) endMoldCine\(true\);\s*restoreMoldFog\(moldScene\);\s*resetMoldEvent\(\);/);
  // Build-up sounds are stopped by the reset.
  reset();
  run(70);
  assert.ok(sounds.length >= 1 && sounds.some((h) => !h.stopped));
  ev.resetMoldEvent(false);
  assert.ok(sounds.every((h) => h.stopped));
  assert.equal(E().mood, 0);
  for (const clip of Object.values(m.MOLD_SFX)) assert.ok(existsSync("public/game/sfx/" + clip + ".mp3"), clip);
});

test("skipping ends the scene normally: seen, soldiers return", () => {
  reset();
  run(81);
  const camp = makeCamp();
  registry.camps = [camp];
  live.x = 500;
  finishScene(); // skip clears live.cine the same way
  ev.stepMoldEvent(0.05);
  assert.equal(state.quests.moldWatched, 1);
  assert.notEqual(camp.units[0].s.st, "gone");
  assert.match(cine, /if \(c\.skip \|\| c\.t >= MOLD_T\.end \|\| cut\)/);
});

// ------------------------------------------------------------------ camps

function makeCamp(seats = [[100, 0], [104, 0]]) {
  return {
    camp: { id: "c1", x: 100, z: 0, kind: "rustback", tiers: [0, 0] },
    active: true,
    units: seats.map(([x, z], i) => ({ s: { id: "c1-" + i, st: i === 0 ? "gone" : "crumble", seatX: x, seatZ: z, knockY: 0, ky: 0 }, goneT: 9, seed: 3 })),
  };
}

test("after a scene, defeated camp soldiers drop back in, but not within 6 m of the hero", () => {
  reset({ sc_intro: 1, moldWatched: 1 });
  const camp = makeCamp([[100, 0], [104, 0], [130, 0]]);
  camp.units.push({ s: { id: "c1-3", st: "sit", seatX: 102, seatZ: 3, knockY: 0, ky: 0 }, goneT: 0, seed: 1 });
  registry.camps = [camp];
  live.x = 101;
  live.z = 0; // within 6 m of seats 0 and 1
  const n = ev.restoreCamps();
  assert.equal(n, 1);
  assert.equal(camp.units[0].s.st, "gone");
  assert.equal(camp.units[1].s.st, "crumble");
  assert.equal(camp.units[2].s.st, "sit", "far soldier is back");
  assert.equal(camp.units[2].s.knockY, 7, "drops in from above when the camp is in sight");
  assert.equal(camp.units[3].s.st, "sit", "living soldiers untouched");
  assert.equal(ev.moldPendingCount(), 2);
  live.x = 300; // hero walks away
  ev.stepPendingRestores();
  assert.equal(ev.moldPendingCount(), 0);
  assert.equal(camp.units[0].s.st, "sit");
  assert.equal(camp.units[1].s.st, "sit");
  assert.equal(camp.units[0].goneT, 0);
});

test("soldiers stay away when the camps are turned off", () => {
  reset();
  globalThis.__moldSoldiersOn = false;
  const camp = makeCamp();
  registry.camps = [camp];
  live.x = 500;
  assert.equal(ev.restoreCamps(), 0);
  assert.equal(camp.units[0].s.st, "gone");
});
