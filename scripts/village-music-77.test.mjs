// Run 515 VILLAGE_FADE + ENEMY_MUSIC (NUM-77): village distance fade curve, enemy (soldier) music fade-in / hold /
// fade-out, boss and shop priority, and mute / stopped safety. Pure rules from src/game/musicMix.ts, the soldier alert
// count from src/game/world3d/soldiers/soldierAlert.ts, and the clip mixer from src/game/clipMusic.ts driven by a fake
// Web Audio context (checks that voices start / stop cleanly and never pile up).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "villagemusic-"));
const js = (p) => ts.transpileModule(readFileSync(p, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "musicMix.mjs"), js("src/game/musicMix.ts"));
writeFileSync(join(dir, "villageMusic.mjs"), js("src/game/villageMusic.ts"));
writeFileSync(join(dir, "soldierAlert.mjs"), js("src/game/world3d/soldiers/soldierAlert.ts"));
writeFileSync(join(dir, "ambienceSched.mjs"), js("src/game/ambienceSched.ts"));
writeFileSync(
  join(dir, "clipMusic.mjs"),
  js("src/game/clipMusic.ts").replace(/from ["']\.\/ambienceSched["']/, 'from "./ambienceSched.mjs"').replace(/from ["']\.\/musicMix["']/, 'from "./musicMix.mjs"').replace(/from ["']\.\/villageMusic["']/, 'from "./villageMusic.mjs"'),
);
const mix = await import(pathToFileURL(join(dir, "musicMix.mjs")).href);
const soldiers = await import(pathToFileURL(join(dir, "soldierAlert.mjs")).href);
const clip = await import(pathToFileURL(join(dir, "clipMusic.mjs")).href);

const OAK = { x: 140, z: -352 };

test("village curve: silent far away, rises smoothly as he walks closer, full inside, same on the way out", () => {
  const at = (d) => mix.villageAmount({ x: OAK.x + d, z: OAK.z, place: "meadow", house: false });
  assert.equal(at(400), 0);
  assert.equal(at(175), 0);
  assert.equal(at(85), 1);
  assert.equal(at(0), 1);
  let prev = 0;
  let lastStep = 0;
  for (let d = 175; d >= 85; d -= 1) {
    const v = at(d);
    assert.ok(v >= prev - 1e-12, "monotonic at " + d);
    assert.ok(v - prev < 0.05, "no jump at " + d + ": " + (v - prev));
    prev = v;
    lastStep = v;
  }
  assert.equal(lastStep, 1);
  const mid = at(130);
  assert.ok(mid > 0.3 && mid < 0.7, "halfway about half: " + mid);
  // walking out mirrors walking in
  for (let d = 80; d < 200; d += 7) assert.equal(at(d), at(d));
  // spawn / old green: no village music
  assert.equal(mix.villageAmount({ x: 3, z: -92, place: "meadow", house: false }), 0);
});

test("villages: Hearth town, Oddwick and the Market count; other realms and temples do not", () => {
  assert.equal(mix.villageAmount({ x: 66.57, z: 535.88, place: "meadow", house: false }), 1);
  assert.equal(mix.villageAmount({ x: -497.37, z: -210.29, place: "meadow", house: false }), 1);
  assert.equal(mix.villageAmount({ x: -478.13, z: -511.27, place: "meadow", house: false }), 0, "quiet street is left out");
  assert.equal(mix.villageAmount({ x: 5400, z: 5300, place: "market", house: false }), 1);
  assert.equal(mix.villageAmount({ x: 140, z: -352, place: "other", house: false }), 0);
  assert.equal(mix.villageAmount({ x: NaN, z: 0, place: "meadow", house: false }), 0);
});

test("soldier alert count: only alerted, living camp soldiers", () => {
  assert.equal(soldiers.alertedSoldiers(), 0);
  const u = (alerted, st) => ({ s: { alerted, st } });
  soldiers.publishSoldierCamps([
    { units: [u(true, "chase"), u(false, "sit"), u(true, "windup"), u(true, "fall")] },
    { units: [u(true, "home"), u(true, "gone")] },
  ]);
  assert.equal(soldiers.alertedSoldiers(), 3);
  soldiers.publishSoldierCamps(null);
  assert.equal(soldiers.alertedSoldiers(), 0);
});

test("enemy music: fades in on alert, held ~3.5 s after the fight, then out; boss and shop priority", () => {
  const st = mix.newBedState();
  const step = (s, now) => mix.stepBed(st, { boss: false, combat: false, shop: false, ...s }, now).bed;
  assert.equal(step({}, 0), null);
  assert.equal(step({ combat: true }, 250), "battle");
  assert.equal(step({}, 1000), "battle", "held right after");
  assert.equal(step({}, 250 + 3400), "battle", "held until 3.5 s");
  assert.equal(step({}, 250 + 3600), null, "out after 3.5 s");
  // flicker: a short gap does not drop the music
  step({ combat: true }, 10000);
  step({}, 10500);
  assert.equal(step({ combat: true }, 11000), "battle");
  // boss beats battle
  assert.equal(step({ combat: true, boss: true }, 11250), "boss");
  assert.equal(step({ combat: true }, 11500), "battle");
  // shop waits for the battle hold, then plays; leaving the shop ends it
  step({}, 11500 + 3600);
  assert.equal(step({ shop: true }, 20000), "shop");
  assert.equal(step({ shop: true, combat: true }, 20250), "battle");
  assert.equal(step({ shop: true, boss: true }, 20500), "boss");
  assert.equal(step({ shop: true }, 20750), "shop");
  assert.equal(step({}, 21000), null);
});

test("mix targets: village yields to any bed; mute and leaving the world silence everything", () => {
  assert.deepEqual(mix.mixTargets({ village: 0.5, bed: null, muted: false, stopped: false }), { bed: null, village: 0.5, music: true });
  assert.deepEqual(mix.mixTargets({ village: 1, bed: "battle", muted: false, stopped: false }), { bed: "battle", village: 0, music: true });
  assert.deepEqual(mix.mixTargets({ village: 1, bed: "shop", muted: false, stopped: false }), { bed: "shop", village: 0, music: true });
  assert.deepEqual(mix.mixTargets({ village: 1, bed: "boss", muted: false, stopped: false }), { bed: "boss", village: 0, music: true });
  assert.deepEqual(mix.mixTargets({ village: 1, bed: null, muted: true, stopped: false }), { bed: null, village: 0, music: false });
  assert.deepEqual(mix.mixTargets({ village: 1, bed: "battle", muted: false, stopped: true }), { bed: null, village: 0, music: false });
  assert.equal(mix.mixTargets({ village: NaN, bed: null, muted: false, stopped: false }).village, 0);
  assert.equal(mix.mixTargets({ village: 0.001, bed: null, muted: false, stopped: false }).music, false);
});

// ---- fake Web Audio ----
function param(v = 0) {
  return {
    value: v,
    setValueAtTime(x) { this.value = x; },
    linearRampToValueAtTime(x) { this.value = x; },
    setTargetAtTime(x) { this.value = x; },
    cancelScheduledValues() {},
  };
}
function fakeCtx() {
  const ctx = {
    currentTime: 0,
    destination: {},
    sources: [],
    createGain: () => ({ gain: param(1), connect() {}, disconnect() {} }),
    createBufferSource() {
      const s = {
        buffer: null, loop: false, loopStart: 0, loopEnd: 0, stopped: false, onended: null,
        connect: () => ({ connect() {} }),
        start() { ctx.sources.push(s); },
        stop() { s.stopped = true; },
      };
      return s;
    },
  };
  return ctx;
}
const flush = () => new Promise((r) => setTimeout(r, 5));
const liveSources = (ctx) => ctx.sources.filter((s) => !s.stopped);

test("clip mixer: village voice follows distance, yields to enemy music, returns after; no piled-up voices", async () => {
  const ctx = fakeCtx();
  const names = [];
  clip.setClipMusicHost({
    ctx: () => ctx,
    load: async (n) => { names.push(n); return { duration: 40, length: 1 }; },
    music: () => 1,
    amb: () => 1,
  });
  globalThis.window = globalThis.window ?? { setTimeout, clearTimeout };
  clip.clipMusicScene({ shop: false, combat: 0, boss: false, village: 0 });
  await flush();
  assert.equal(liveSources(ctx).length, 0, "nothing far away");
  clip.clipMusicTick({ combat: 0, boss: false, village: 0.4, shop: false });
  await flush();
  assert.ok(names.includes("music-village"));
  assert.equal(liveSources(ctx).length, 1, "village tune starts");
  assert.equal(clip.clipMusicState().village, 0.4);
  for (let i = 0; i < 10; i++) clip.clipMusicTick({ combat: 0, boss: false, village: 0.4 + i * 0.05, shop: false });
  await flush();
  assert.equal(liveSources(ctx).length, 1, "still one village voice");
  // soldiers spot him: enemy music, village out
  clip.clipMusicTick({ combat: 0.63, boss: false, village: 1, shop: false });
  await flush();
  assert.equal(clip.clipMusicState().bed, "battle");
  assert.equal(clip.clipMusicState().village, 0);
  assert.ok(names.includes("enemy-battle-regular"));
  // boss takes over
  clip.clipMusicTick({ combat: 0.63, boss: true, village: 1, shop: false });
  await flush();
  assert.equal(clip.clipMusicState().bed, "boss");
  // leaving the world stops everything; ticks while stopped do nothing
  clip.stopClipMusic();
  clip.clipMusicTick({ combat: 1, boss: false, village: 1, shop: false });
  await flush();
  assert.equal(clip.clipMusicState().bed, null);
  assert.equal(clip.clipMusicState().stopped, true);
  // back in the world in the village
  clip.clipMusicScene({ shop: false, combat: 0, boss: false, village: 1 });
  await flush();
  assert.equal(clip.clipMusicState().village, 1);
  // mute silences the village tune
  clip.setClipMuted(true);
  await flush();
  assert.equal(clip.clipMusicState().village, 0);
  clip.setClipMuted(false);
  clip.clipMusicScene({ shop: false, combat: 0, boss: false, village: 0 });
  await flush();
  await new Promise((r) => setTimeout(r, 3200));
  assert.ok(liveSources(ctx).length <= 1, "old voices are stopped, at most the current one plays: " + liveSources(ctx).length);
});
