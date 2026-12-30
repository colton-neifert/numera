// NUM-146: checkpoint math pacing + dungeon Seal Trials.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkpointChance, CHECK_QUIET_MS, CHECK_SURE_MS } from "../src/game/checkpointRules.ts";
import { SEAL_TRIALS, trialsFor, stepTrial, trialDone } from "../src/game/world3d/dungeonTrials.ts";

const KINDS = ["door", "map", "pack", "sit", "cook", "sleep", "chest", "mail", "leave", "temple", "mount", "menu", "pause"];

test("no checkpoint problem in the first 2.5 minutes after a problem", () => {
  for (const k of KINDS) assert.equal(checkpointChance(k, CHECK_QUIET_MS - 1, 50), 0);
});

test("by 5.5 minutes the next checkpoint always asks", () => {
  for (const k of KINDS) assert.equal(checkpointChance(k, CHECK_SURE_MS, 0), 1);
});

test("between, a checkpoint sometimes asks and sometimes does not, and the chance grows", () => {
  const a = checkpointChance("door", CHECK_QUIET_MS + 1000, 0);
  const b = checkpointChance("door", (CHECK_QUIET_MS + CHECK_SURE_MS) / 2, 0);
  assert.ok(a > 0 && a < 0.2, "starts low: " + a);
  assert.ok(b > a && b < 1, "grows: " + b);
});

test("simulated pace is about one problem every 4 to 5 minutes, never every checkpoint", () => {
  let seed = 7;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (const gapS of [15, 30, 45]) {
    const gaps = []; let cp = 0, asked = 0;
    for (let s = 0; s < 30; s++) {
      let t = 0, last = 0, passed = 0, prev = 0;
      while (t < 3 * 3600) {
        t += -Math.log(1 - rnd()) * gapS;
        const since = (t - last) * 1000;
        if (since >= CHECK_QUIET_MS) passed++;
        cp++;
        if (rnd() < checkpointChance(KINDS[Math.floor(rnd() * KINDS.length)], since, passed - 1)) {
          asked++; gaps.push((t - prev) / 60); prev = t; last = t + 20; passed = 0;
        }
      }
    }
    const mean = gaps.reduce((x, y) => x + y, 0) / gaps.length;
    assert.ok(mean >= 3.8 && mean <= 5.3, "gap " + gapS + "s mean " + mean.toFixed(2));
    assert.ok(asked / cp < 0.25, "asks only sometimes: " + (asked / cp).toFixed(3));
    assert.ok(Math.min(...gaps) >= 2.5, "never sooner than 2.5 min");
  }
});

test("each jewel temple has Seal Trials, each solvable in its tablet order", () => {
  for (const w of ["cavern", "marsh", "crater"]) assert.ok(trialsFor(w).length >= 7, w);
  for (const t of SEAL_TRIALS) {
    const ns = t.runes.map((r) => r.n);
    assert.equal(new Set(ns).size, ns.length, t.id + " duplicate numbers");
    for (const o of t.order) assert.ok(ns.includes(o), t.id + " order " + o);
    for (const r of t.runes) assert.ok(r.z > t.z + 1.5, t.id + " rune behind its gate");
    const opened = new Set();
    let res = "";
    for (const n of t.order) res = stepTrial(opened, t, n);
    assert.equal(res, "done", t.id);
    assert.ok(trialDone(opened, t));
  }
});

test("a wrong stone resets only that trial", () => {
  const t = SEAL_TRIALS.find((q) => q.order.length >= 3);
  const opened = new Set();
  stepTrial(opened, t, t.order[0]);
  const wrong = t.runes.map((r) => r.n).find((n) => n !== t.order[0] && n !== t.order[1]);
  assert.equal(stepTrial(opened, t, wrong), "reset");
  assert.ok(!trialDone(opened, t));
  let res = "";
  for (const n of t.order) res = stepTrial(opened, t, n);
  assert.equal(res, "done");
});
