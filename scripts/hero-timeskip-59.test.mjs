// NUM-59: the hero grows from 8 to 15 in one time skip (pure rules + wiring checks).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "skip59-"));
const src = readFileSync("src/game/timeSkip.ts", "utf8");
writeFileSync(join(dir, "t.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const T = await import(pathToFileURL(join(dir, "t.mjs")).href);
const read = (f) => readFileSync(f, "utf8");

test("one time skip: 8 before, 15 after, seven years", () => {
  assert.equal(T.SKIP_YEARS, 7);
  assert.equal(T.ageYears("young"), 8);
  assert.equal(T.ageYears("teen"), 15);
  assert.equal(T.heroAgeOf({}), "young");
  assert.equal(T.heroAgeOf({ years: 2 }), "young");
  assert.equal(T.heroAgeOf({ years: 7 }), "teen");
  assert.equal(T.heroAgeOf({ years: 3 }), "teen", "an old three-year save counts as grown up");
  assert.ok(!/^import /m.test(src), "pure module, no imports");
});

test("the young hero has child proportions; the teen keeps his grown build", () => {
  const y = T.buildFor("young");
  assert.ok(y.tall > 0.9 && y.tall < 1, "young hero is a little shorter");
  assert.ok(y.head > 1.1 && y.head < 1.25, "bigger head for his body");
  assert.ok(y.legLen > 0.8 && y.legLen < 0.95, "shorter legs");
  for (const k of ["shoulder", "chest", "arm", "hip"]) assert.ok(y[k] < 1, "young " + k);
  const t = T.buildFor("teen");
  assert.deepEqual(
    [t.tall, t.shoulder, t.chest, t.chestDepth, t.arm, t.leg, t.hip, t.head, t.legLen],
    [1.08, 1.13, 1.12, 1.07, 1.12, 1.07, 1.05, 0.94, 1],
    "the 15-year-old keeps his previous absolute build",
  );
  assert.ok(t.head / t.tall < y.head / y.tall);
  assert.match(read("src/game/world3d/people/heroProposal.tsx"), /clampLegH\(lookCtx\?\.look\.legH\) \* AB\.legLen/);
  assert.equal(y.hair, "short");
  assert.equal(t.hair, "long");
  assert.equal(y.hairColor, "#6e4a2d", "the kid keeps his lighter short hair");
  assert.notEqual(t.hairColor, y.hairColor);
});

test("the teen's longer hair has locks in front of the ears down to the jaw", () => {
  const L = T.TEEN_HAIR_LOCKS;
  const front = L.filter((l) => l.front);
  assert.ok(front.length >= 4, "locks in front of the ears");
  for (const l of front) {
    assert.ok(Math.abs(l.a1) < 90 && Math.abs(l.a0) < 90, "in front of the ear (|a| < 90)");
    assert.ok(l.e1 <= -25, "down past the cheek");
  }
  assert.ok(front.some((l) => l.a0 < 0) && front.some((l) => l.a0 > 0), "both sides");
  assert.ok(L.some((l) => l.nape && l.e1 < -35), "longer at the back too");
  assert.ok(T.TEEN_SPIKE_K < 1 && T.TEEN_BANG_DROP > 0 && T.TEEN_BANG_DROP < 8);
  const hp = read("src/game/world3d/people/heroProposal.tsx");
  assert.match(hp, /hairTeen: hairGeos\(true\)/, "one cached teen hair set");
  assert.match(hp, /TEEN_HAIR_LOCKS\.forEach/);
  assert.match(hp, /G\.hairTeen : G\.hair/);
  assert.match(hp, /scale=\{RIG_K \* AB\.tall\}/, "the whole rig is taller (suits, expressions, gestures ride along)");
  assert.match(hp, /AB\.shoulder - 1/, "the shoulder joints move out (gesture IK uses the same points)");
  assert.match(hp, /heroLie\.k/, "lying-down pose");
});

test("the teen plays his own lower voice clips, and they exist", () => {
  assert.equal(T.heroClipFor("hero-jump-3", "young"), "hero-jump-3");
  assert.equal(T.heroClipFor("hero-jump-3", "teen"), "hero-teen-jump-3");
  assert.equal(T.heroClipFor("hero-babble", "teen"), "hero-teen-babble");
  assert.equal(T.heroClipFor("flint-babble", "teen"), "flint-babble", "other voices untouched");
  assert.ok(T.TEEN_VOICE_SEMITONES <= -3);
  for (const c of T.TEEN_VOICE_CLIPS) {
    const f = "public/game/sfx/" + T.heroClipFor(c, "teen") + ".mp3";
    assert.ok(existsSync(f) && statSync(f).size > 1500, f);
  }
  const au = read("src/game/audio.ts");
  assert.match(au, /export function playClip\(nameIn[^]*?heroClipFor\(nameIn, heroAgeNow\.age\)/);
  assert.match(au, /export function playClipHandle\(nameIn[^]*?heroClipFor\(nameIn, heroAgeNow\.age\)/);
});

test("knockout -> ringing heartbeat -> blurry half-blinks -> black -> bed -> seven years line -> teen stands", () => {
  const S = T.SKIP_T;
  const order = [S.hit, S.down, S.blinks, S.close, S.black, S.swap, S.wake, S.line, S.rise, S.stood, S.end];
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], "beat " + i + " in order");
  assert.ok(S.ring < 1 && T.HEARTBEATS.length >= 4, "the ears ring with a heartbeat right after the hit");
  for (let i = 1; i < T.HEARTBEATS.length; i++) assert.ok(T.HEARTBEATS[i] - T.HEARTBEATS[i - 1] >= T.HEARTBEATS[1] - T.HEARTBEATS[0] - 1e-9, "slowing heartbeat");
  const v0 = T.skipView(0.05);
  assert.equal(v0.phase, "hit");
  assert.ok(v0.shake > 0.8 && v0.lie < 0.2);
  const g = T.skipView(3);
  assert.equal(g.phase, "ground");
  assert.equal(g.where, "ground");
  assert.equal(g.lie, 1, "lying on the ground");
  assert.ok(g.blur > 2, "blurry");
  assert.equal(g.teen, false);
  let lo = 1, hi = 0;
  for (let t = S.blinks; t < S.close; t += 0.05) {
    const l = T.skipView(t).lid;
    lo = Math.min(lo, l);
    hi = Math.max(hi, l);
  }
  assert.ok(lo < 0.4 && hi > 0.6 && hi < 1, "slow half-blinks (never fully shut until the end)");
  assert.ok(T.skipView(S.close - 0.01).black < 0.05);
  const d = T.skipView((S.black + S.wake) / 2);
  assert.equal(d.phase, "dark");
  assert.equal(d.black, 1);
  const b = T.skipView(S.line + 0.5);
  assert.equal(b.where, "bed");
  assert.equal(b.lie, 1, "waking up lying in bed");
  assert.equal(b.teen, true);
  assert.equal(b.line, true);
  assert.equal(b.black, 0);
  assert.equal(T.SKIP_LINE, "You've been sleeping for seven years!");
  assert.equal(T.SKIP_SPEAKER, "Nana");
  const e = T.skipView(S.stood + 0.01);
  assert.ok(e.lie < 0.01 && e.teen, "he stands up as the 15-year-old");
  assert.equal(T.skipView(S.end + 0.1).phase, "done");
  assert.ok(existsSync("public/game/sfx/timeskip-ring.mp3") && existsSync("public/game/sfx/nana-seven-years.mp3"));
});

test("the knockout trigger is clean: armed fight + store.hurtField, no keep-boss files touched", () => {
  const st = read("src/game/store.ts");
  assert.match(st, /hp <= 0 && skipArm\.on && !yearsGone\(get\(\)\.quests\)[^]*?skipArm\.request = true/);
  const lv = read("src/game/world3d/timeSkipLive.ts");
  for (const f of ["export function armKnockoutSkip", "export function beginTimeSkip", "export function tickTimeSkip", 'get("timeskip") === "1"', "setQuest(\"years\", SKIP_YEARS)", "RING_CLIP", "LINE_CLIP"]) assert.ok(lv.includes(f), f);
  assert.ok(!/malverak/i.test(lv), "no keep-boss coupling");
  const ov = read("src/game/components/TimeSkipOverlay.tsx");
  assert.doesNotMatch(ov, /backdrop-?filter/i);
  assert.match(ov, /body\.timeskip/);
  assert.ok(!/<canvas|ShaderMaterial/.test(ov), "plain DOM, iPad-safe");
  assert.match(read("src/game/screens/OverworldScreen.tsx"), /<TimeSkipOverlay \/>/);
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.ok(!/setQuest\("years", 3\)/.test(wc), "sleeping no longer passes the years");
});

test("planting: seeds before the skip are sprouts, after the skip grown plants with rewards", () => {
  assert.ok(T.PLOTS.length >= 5);
  assert.equal(new Set(T.PLOTS.map((p) => p.kind)).size, T.PLOTS.length, "every patch grows something different");
  const q0 = {};
  assert.equal(T.plotStage(q0, 0), "empty");
  assert.ok(T.canPlant(q0, 0, 1));
  assert.ok(!T.canPlant(q0, 0, 0), "needs a seed");
  const q1 = { plot0: 1 };
  assert.equal(T.plotStage(q1, 0), "sprout");
  assert.ok(!T.canPlant(q1, 0, 3), "one seed per patch");
  const q2 = { plot0: 1, years: 7 };
  assert.equal(T.plotStage(q2, 0), "grown");
  assert.equal(T.plotStage(q2, 1), "empty", "not planted, nothing grows");
  assert.ok(!T.canPlant(q2, 1, 5), "planting is before the skip");
  assert.equal(T.plotStage({ ...q2, plotPick0: 1 }, 0), "picked");
  for (const p of T.PLOTS) {
    const r = T.PLANT_REWARD[p.kind];
    assert.ok(r.apples + r.coins > 0 || r.heal, p.kind + " gives something");
    assert.ok(T.GROWN_SCALE[p.kind] > T.SPROUT_SCALE * 2);
  }
  const g = read("src/game/world3d/timeSkipGarden.tsx");
  assert.match(g, /LushTree/);
  assert.match(read("src/game/world3d/years.tsx"), /<TimeSkipGarden \/>/);
});

test("the village after the skip: kids taller, new kids and grown-ups, villagers say seven years", () => {
  assert.equal(T.kidScale({}, true), 1);
  assert.ok(T.kidScale({ years: 7 }, true) > 1.1);
  assert.equal(T.kidScale({ years: 7 }, false), 1, "grown-ups stay their size");
  assert.ok(T.NEW_FOLK.filter((f) => f.kid).length >= 2 && T.NEW_FOLK.filter((f) => !f.kid).length >= 2);
  assert.equal(new Set(T.NEW_FOLK.map((f) => f.id)).size, T.NEW_FOLK.length);
  assert.match(read("src/game/world3d/actors.tsx"), /kidScale\(s\.quests, Boolean\(kid\)\)/);
  const talk = read("src/game/hearts.ts") + read("src/game/dialogue.ts");
  assert.ok(!/three years/i.test(talk), "no three-year lines left");
  assert.match(talk, /Seven years/);
});
