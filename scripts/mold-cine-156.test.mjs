// NUM-156: mold cutscene trigger, old-save migration and skipping.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import vm from "node:vm";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "mold-"));
const compile = (s) => ts.transpileModule(s, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "mold.mjs"), compile(readFileSync("src/game/world3d/moldCine.ts", "utf8")));
const m = await import(pathToFileURL(join(dir, "mold.mjs")).href);
const cine = readFileSync("src/game/world3d/MoldCine.tsx", "utf8");
const story = readFileSync("src/game/world3d/StoryCine.tsx", "utf8");
const between = (s, a, b) => {
  const i = s.indexOf(a), j = s.indexOf(b, i + a.length);
  assert.ok(i >= 0 && j > i, "found " + a);
  return s.slice(i, j);
};
const base = (o = {}) => ({ quests: { sc_intro: 1 }, cleared: [], met: [], defeated: 0, metPurple: true, introSeen: true, ...o });

function game(state = { quests: { sc_intro: 1 } }) {
  const live = { cine: null, shotCam: null, speed: 0, x: 0, z: 0, aggroIds: new Set(), foeTrack: {}, bossHp: 0, grounded: true, sleepPhase: "" };
  const set = (v) => Object.assign(state, v);
  const get = () => state;
  state.setQuest = (id, n) => set({ quests: { ...state.quests, [id]: n } });
  const useGame = Object.assign(() => {}, { getState: get, setState: set });
  state.screen = "overworld";
  state.hp ??= 40;
  const sounds = [];
  const ctx = vm.createContext({
    ...m, live, useGame, onSurface: () => true, CAMPS: [{ x: 100, z: 0 }],
    moldScene: null, restoreMoldFog: () => {},
    kneeMatchBusy: () => false,
    playClipHandle: (name) => { const h = { name, stopped: false, stop() { this.stopped = true; } }; sounds.push(h); return h; },
  });
  const code =
    between(cine, "function defeatedCount()", "export function startMoldCine()") +
    between(cine, "export function startMoldCine()", "// ------------------------------------------------------------------ shapes") +
    between(story, "export function heroFree()", "/** NUM-87 OPENING");
  vm.runInContext(compile(code.replaceAll("export function", "function")) +
    "\nthis.api = { moldSave, startMoldCine, endMoldCine, cue, heroFree };", ctx);
  return { ...ctx.api, live, state, sounds };
}

test("plays once and stays seen after loading the save", () => {
  const g = game();
  g.live.x = 100;
  assert.equal(m.moldShouldStart(g.moldSave()), true);
  assert.equal(g.startMoldCine(), true);
  assert.equal(g.live.cine.kind, "mold");
  g.endMoldCine();
  assert.equal(m.moldShouldStart(g.moldSave()), false);
  const loaded = game({ quests: JSON.parse(JSON.stringify(g.state.quests)) });
  loaded.live.x = 100;
  assert.equal(m.moldShouldStart(loaded.moldSave()), false);
});

test("starts only after the intro and only near purple enemies", () => {
  const g = game();
  assert.equal(m.moldShouldStart(g.moldSave()), false);
  g.state.defeated = { meadow: ["a"] };
  assert.equal(m.moldShouldStart(g.moldSave()), false);
  g.live.x = 80;
  assert.equal(m.moldShouldStart(g.moldSave()), true);
  g.state.quests = {};
  assert.equal(m.moldShouldStart(g.moldSave()), false);
  g.state.quests = { sc_intro: 1 };
  g.live.x = 0;
  g.live.foeTrack.wolf = { x: 10, z: 0 };
  assert.equal(m.moldShouldStart(g.moldSave()), true);
  g.live.foeTrack.wolf = { x: 50, z: 0 };
  assert.equal(m.moldShouldStart(g.moldSave()), false);
});

test("never starts in the middle of a fight", () => {
  for (const set of [
    (l) => { l.engaged = true; },
    (l) => { l.aggroIds.add("wolf"); },
    (l) => { l.bossHp = 10; },
    (l) => { l.rookFight = true; },
  ]) {
    const g = game();
    g.live.x = 100;
    set(g.live);
    assert.equal(g.heroFree(), false);
    assert.equal(m.moldShouldStart(g.moldSave()), false);
  }
  const g = game();
  g.live.x = 100;
  assert.equal(g.heroFree(), true);
  assert.match(cine, /!heroFree\(\)/);
});

test("saves past a temple or the castle count as having seen it", () => {
  for (const s of [base({ cleared: ["crater"] }), base({ quests: { sc_intro: 1, sc_castle: 1 } })]) {
    assert.equal(m.moldShouldStart(s), false);
    const keys = m.moldMigrate(s);
    assert.ok(keys.includes(m.MOLD_QUEST));
    for (const k of keys) s.quests[k] = 1;
    assert.deepEqual(m.moldMigrate(s), []);
  }
  assert.deepEqual(m.moldMigrate(base()), [m.MOLD_MIGRATED]);
});

test("skipping marks it seen and stops the scene sounds", () => {
  const g = game();
  g.live.x = 100;
  g.startMoldCine();
  g.cue(5, "pour", m.MOLD_T.pourStart, m.MOLD_SFX.pour, 0.9);
  g.live.cine.skip = true;
  // Even an externally started scene is recorded as seen when it is skipped.
  delete g.state.quests[m.MOLD_QUEST];
  g.endMoldCine();
  assert.equal(g.state.quests[m.MOLD_QUEST], 1);
  assert.equal(g.live.cine, null);
  assert.equal(g.sounds[0].stopped, true);
  assert.equal(m.moldShouldStart(g.moldSave()), false);
  assert.match(cine, /if \(c\.skip \|\| c\.t >= MOLD_T\.end\) \{\s*active\.current = false;\s*setOn\(false\);\s*endMoldCine\(\);/);
  for (const clip of Object.values(m.MOLD_SFX)) assert.ok(existsSync("public/game/sfx/" + clip + ".mp3"), clip);
});
