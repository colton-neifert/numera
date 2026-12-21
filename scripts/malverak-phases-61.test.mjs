// NUM-61: King Malverak's fight phases (pure rules in malverakPhases.ts + wiring checks).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "malv61-"));
writeFileSync(join(dir, "p.mjs"), ts.transpileModule(readFileSync("src/game/world3d/malverakPhases.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const P = await import(pathToFileURL(join(dir, "p.mjs")).href);
const read = (f) => readFileSync(f, "utf8");
const DT = 1 / 30;
/** Run the clock until pred(fight, events) or the time runs out; returns all events seen. */
function run(f, secs, inp, pred) {
  const seen = [];
  for (let t = 0; t < secs; t += DT) {
    const ev = P.stepFight(f, DT, inp);
    seen.push(...ev);
    if (pred && pred(f, ev)) break;
  }
  return seen;
}
const full = { near: true, hpFrac: 1 };

test("pre-fight talk: waits for the hero, says every line once, then the fight starts", () => {
  const f = P.newFight();
  assert.equal(f.state, "intro");
  run(f, 3, { near: false, hpFrac: 1 });
  assert.equal(f.state, "intro");
  assert.equal(f.introI, -1, "no words until the hero walks in");
  const ev = run(f, P.MALV_INTRO_S + 1, full, (x) => x.state !== "intro");
  const talks = ev.filter((e) => e.e === "talk").map((e) => e.i);
  assert.deepEqual(talks, P.MALV_INTRO.map((_, i) => i));
  assert.ok(ev.some((e) => e.e === "talkDone"));
  assert.equal(f.state, "person");
  assert.ok(P.MALV_INTRO.length >= 3 && P.MALV_INTRO.every((l) => l.text.length > 8 && l.dur >= 2));
  assert.equal(P.damageMult("intro"), 0);
  assert.equal(P.hittable("intro"), false);
  assert.ok(P.MALV_VOICE.pitch < 0.9, "a low king voice");
  // a second visit skips the talk
  assert.equal(P.newFight(true).state, "person");
});

test("he turns into a giant ghost / dust form and you can still hit him in it", () => {
  const f = P.newFight(true);
  const ev = run(f, 20, full, (x) => x.state === "ghost");
  assert.ok(ev.some((e) => e.e === "rise"));
  assert.ok(ev.some((e) => e.e === "ghost"));
  assert.equal(f.state, "ghost");
  assert.equal(f.morph, 1);
  assert.equal(P.hittable("ghost"), true);
  assert.equal(P.damageMult("ghost"), 1);
  assert.ok(P.damageMult("ghost", true) > 1, "a reeling ghost takes extra");
  const art = read("src/game/world3d/malverakBoss.tsx");
  assert.match(art, /export function MalverakGhostFx/);
  assert.match(art, /about 8 m tall/);
  assert.match(art, /<points ref=\{dust\}/);
  assert.match(art, /MALV\.now - MALV\.hitT < 0\.14/, "the ghost flashes when hit");
});

test("ghost powers: volleys, dust wave, slam and heavy strikes, more of them each phase", () => {
  for (const ph of [1, 2, 3]) {
    const s = P.ghostScript(ph);
    assert.ok(s.includes("volley") && s.includes("sweep") && s.includes("heavy"), "phase " + ph);
    assert.equal(s.filter((m) => m === "heavy").length, P.heavyCount(ph));
  }
  assert.ok(P.ghostScript(2).includes("slam"));
  assert.ok(P.ghostScript(3).length > P.ghostScript(2).length && P.ghostScript(2).length > P.ghostScript(1).length);
  assert.ok(P.volleyCount(3) > P.volleyCount(1));
  assert.ok(P.sweepSpeed(3) > P.sweepSpeed(1));
  // the wave hits once its edge crosses you
  assert.equal(P.ringCrosses(3, 3.4, 3.2), true);
  assert.equal(P.ringCrosses(1, 1.4, 6), false);
  // every move winds up before it strikes
  const f = P.newFight(true);
  const ev = run(f, 20, full, (x) => x.state === "ghost");
  ev.push(...run(f, 30, full, (x) => x.state !== "ghost"));
  const winds = ev.filter((e) => e.e === "wind").map((e) => e.move);
  const strikes = ev.filter((e) => e.e === "strike").map((e) => e.move);
  assert.deepEqual(strikes, winds.slice(0, strikes.length));
  assert.ok(strikes.includes("sweep") && strikes.includes("volley"));
});

test("heavy strikes are telegraphed and must be blocked; a block makes him reel", () => {
  assert.ok(P.heavyWind(1) >= 1, "first phase wind-up is easy to read");
  assert.ok(P.heavyWind(3) < P.heavyWind(1), "faster later");
  assert.ok(P.HEAVY_REACH > 6, "too wide to just step out of: block it");
  const f = P.newFight(true);
  run(f, 20, full, (x) => x.state === "ghost");
  const ev = run(f, 20, full, (_, e) => e.some((x) => x.e === "strike" && x.move === "heavy"));
  assert.ok(ev.some((e) => e.e === "wind" && e.move === "heavy"), "glint wind-up first");
  P.heavyBlocked(f);
  assert.equal(f.chainBlocked, 1);
  assert.equal(f.staggerT, P.STAGGER_S);
  const before = f.stageT;
  P.stepFight(f, DT, full);
  assert.equal(f.stageT, before, "his clock waits while he reels");
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /e\.move === "heavy"\) \{\s*MALV\.glint = 1;\s*sfx\.tell\(\);\s*rumbleKind\("tick"\);/);
  assert.match(wc, /if \(shieldCovers\(p\.x, p\.z\)\) \{\s*sfx\.block\(\);\s*playClip\("sword-clang"/);
  assert.match(wc, /heavyBlocked\(f\);/);
  assert.match(wc, /rumbleKind\("bigImpact"\)/);
});

test("blocking the whole heavy chain knocks him out of the ghost early", () => {
  const f = P.newFight(true);
  run(f, 20, full, (x) => x.state === "ghost");
  const ev = run(f, 40, full, (x, e) => {
    for (const z of e) if (z.e === "strike" && z.move === "heavy") P.heavyBlocked(x);
    return x.state === "fall";
  });
  assert.equal(f.state, "fall");
  // in phase 1 the script is volley, heavy, sweep: an all-blocked chain skips the sweep
  assert.ok(!ev.some((e) => e.e === "strike" && e.move === "sweep"));
});

test("breather: back to a person, hands on knees, double damage, then he gets up", () => {
  const f = P.newFight(true);
  const ev = run(f, 60, full, (x) => x.state === "breather");
  assert.ok(ev.some((e) => e.e === "fall"));
  assert.equal(f.state, "breather");
  assert.equal(f.morph, 0, "a man again");
  assert.equal(P.damageMult("breather"), 2);
  const ev2 = run(f, 10, full, (x) => x.state !== "breather");
  assert.ok(ev2.some((e) => e.e === "recover"));
  assert.equal(f.state, "person");
  assert.equal(f.cycles, 1);
  const art = read("src/game/world3d/malverakBoss.tsx");
  assert.match(art, /hands rest on the knees/);
  assert.match(art, /fight\?\.state === "breather"/);
  assert.match(art, /ref=\{breath\}/);
});

test("cycles escalate: phase goes up, breathers shorten, wind-ups quicken, never easier than hp says", () => {
  const f = P.newFight(true);
  const phases = [];
  run(f, 240, full, (x, e) => {
    if (e.some((z) => z.e === "ghost")) phases.push(x.phase);
    return phases.length >= 4;
  });
  assert.deepEqual(phases, [1, 2, 3, 3]);
  assert.ok(P.breatherDur(3) < P.breatherDur(1));
  assert.ok(P.personDur(3) < P.personDur(1));
  assert.equal(P.phaseFor(0, 0.3), 3);
  assert.equal(P.phaseFor(0, 0.5), 2);
  assert.equal(P.phaseFor(5, 1), 3);
});

test("wired into the keep fight without touching the story cutscene files", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /worldId === "keep" && spot\.id === MALV_ID \? stepMalverakFight\(/);
  assert.match(wc, /if \(id === MALV_ID && MALV\.fight && !hittable\(MALV\.fight\.state\)\) return false;/);
  assert.match(wc, /mult \*= damageMult\(MALV\.fight\.state/);
  assert.match(wc, /live\.malverakTalk \|\| \/\/ NUM-61/);
  assert.match(wc, /playCutsceneVoice\(clip, \{ vol: 0\.95, rate: 0\.92 \}\)/);
  assert.match(wc, /\{malvFx \? <MalverakGhostFx \/> : null\}/);
  assert.match(read("src/game/world3d/live.ts"), /malverakTalk: false/);
  assert.match(read("src/game/world3d/malverakBoss.tsx"), /setThinWords\(words\.current, MALV\.words/);
  assert.doesNotMatch(read("src/game/world3d/storyCines.ts"), /malverakPhases/);
  assert.equal(P.MALV_ID, "keep-malverak");
});
