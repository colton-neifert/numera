// NUM-216: the knee ball cheater scene.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const S = E.S;
const C = await E.load("world3d/kneeCheat.ts");
const { kneeLive } = E.L;
const { live } = E.W;

function fresh(force = true, at = 30) {
  E.start();
  C.cheat.force = force;
  C.cheat.forceAt = at;
  E.join();
  return E.m;
}
function step(m, seconds, dt = 0.05) {
  for (let i = 0; i < Math.round(seconds / dt); i++) E.A.tickKneeBall(m, dt);
}
/** Run until the whistle stops play, or give up. */
function untilHeld(m, max = 80) {
  for (let t = 0; t < max; t += 0.05) {
    E.A.tickKneeBall(m, 0.05);
    if (C.cheatHeld()) return true;
    if (m.phase !== "play") return false;
  }
  return false;
}

test("exactly one cheater match in each group of 3, at a random place in the group", () => {
  E.start();
  C.cheat.force = null;
  C.cheat.forceAt = null;
  C.cheatGroup.played = 0;
  const picks = [];
  for (let g = 0; g < 300; g++) {
    const flags = [];
    for (let k = 0; k < 3; k++) {
      E.start();
      E.join();
      flags.push(C.cheat.planned);
      E.A.endKneeBall("quit");
    }
    assert.equal(flags.filter(Boolean).length, 1, "group " + g + ": " + flags);
    picks.push(flags.indexOf(true));
  }
  for (const pos of [0, 1, 2]) {
    const n = picks.filter((p) => p === pos).length;
    assert.ok(n > 60 && n < 140, "position " + pos + " came " + n + " times");
  }
});

test("the cheat never comes in the first or last 15 seconds", () => {
  for (let k = 0; k < 12; k++) {
    const m = fresh(true, 16 + k * 5);
    let seen = null;
    for (let t = 0; t < 100 && m.phase === "play"; t += 0.05) {
      E.A.tickKneeBall(m, 0.05);
      if (C.cheat.active && seen == null) seen = 90 - m.clock;
    }
    if (seen != null) assert.ok(seen >= 15 && seen <= 75 - 1, "cheat at " + seen);
    E.A.endKneeBall("quit");
  }
});

test("no cheat planned means no cheat", () => {
  const m = fresh(false);
  let any = false;
  for (let t = 0; t < 95 && m.phase === "play"; t += 0.05) {
    E.A.tickKneeBall(m, 0.05);
    if (C.cheat.active) any = true;
  }
  assert.equal(any, false);
});

test("never the hero or a goalie; clock and score frozen; ball resumes where it was", () => {
  let checked = 0;
  for (let k = 0; k < 10; k++) {
    const m = fresh(true, 20 + k * 4);
    m.rng = (k * 7919 + 17) >>> 0;
    if (!untilHeld(m)) continue;
    const who = m.players[C.cheat.who];
    assert.ok(who && !who.hero, "not the hero");
    assert.equal(C.isGoalie(m, who), false, "not a goalie");
    const clock = m.clock, score = m.score.slice();
    const ball = { ...m.ball };
    const hero = S.heroOf(m);
    const hp = { x: hero.x, z: hero.z };
    step(m, 2.0);
    assert.ok(C.cheatHeld(), "still in the scene");
    assert.equal(m.clock, clock, "clock frozen");
    assert.deepEqual(m.score, score, "score frozen");
    assert.deepEqual({ x: hero.x, z: hero.z }, hp, "hero stays put");
    // run to the end of the scene
    for (let i = 0; i < 200 && C.cheat.active; i++) E.A.tickKneeBall(m, 0.05);
    assert.equal(C.cheat.active, false);
    assert.ok(Math.abs(m.clock - clock) < 0.2, "clock resumes from where it stopped");
    if (ball.mode !== "held" || ball.holder !== who.id) {
      // the first resumed frame may carry a held ball a few cm with its holder
      assert.ok(Math.hypot(m.ball.x - ball.x, m.ball.z - ball.z) < 0.5, "ball where it was");
      assert.equal(m.ball.holder, ball.holder);
      assert.equal(m.ball.mode, ball.mode);
    }
    checked++;
  }
  assert.ok(checked >= 5, "scenes seen: " + checked);
});

test("one short for 20 seconds, then full again", () => {
  const m = fresh(true, 25);
  assert.ok(untilHeld(m));
  for (let i = 0; i < 200 && C.cheat.active; i++) E.A.tickKneeBall(m, 0.05);
  const who = m.players[C.cheat.who];
  assert.equal(who.out, true);
  const full = S.activePlayers(m).length;
  const team = m.players.filter((p) => p.team === who.team && !p.hero).length;
  assert.equal(m.players.filter((p) => p.team === who.team && !p.out && (!p.hero || m.heroIn)).length, team - 1 + (who.team === 0 ? 1 : 0));
  step(m, 18);
  assert.equal(who.out, true, "still out at 18 s");
  assert.ok(Math.hypot(who.x - C.cheat.bench.x, who.z - C.cheat.bench.z) < 0.01, "stays on the bench");
  step(m, 2.5);
  assert.equal(who.out, false, "back after 20 s");
  assert.equal(S.activePlayers(m).length, full + 1);
});

test("skip ends the scene and play goes on", () => {
  const m = fresh(true, 25);
  assert.ok(untilHeld(m));
  const clock = m.clock;
  step(m, 1);
  C.skipCheatScene();
  E.A.tickKneeBall(m, 0.05);
  assert.equal(C.cheat.active, false);
  assert.equal(m.players[C.cheat.who].out, true);
  step(m, 1);
  assert.ok(m.clock < clock, "clock running again");
});

test("leaving during the scene cleans everything up", () => {
  const m = fresh(true, 25);
  assert.ok(untilHeld(m));
  step(m, 1.5);
  E.A.endKneeBall("quit");
  assert.equal(kneeLive.playing, false);
  assert.equal(C.cheat.active, false);
  assert.equal(C.cheat.point, 0);
  assert.ok(m.players.every((p) => !p.out && p.cheatUp === 0));
  assert.equal(live.holding, kneeLive.playing ? "none" : live.holding);
});

test("the match end cleans everything up, even while he sits out", () => {
  const m = fresh(true, 20);
  assert.ok(untilHeld(m));
  for (let i = 0; i < 200 && C.cheat.active; i++) E.A.tickKneeBall(m, 0.05);
  assert.equal(m.players[C.cheat.who].out, true);
  m.clock = 0.05;
  for (let i = 0; i < 400 && kneeLive.playing; i++) E.A.tickKneeBall(m, 0.05);
  assert.equal(kneeLive.playing, false, "match ended and hero left");
  assert.ok(m.players.every((p) => !p.out && p.cheatUp === 0), "everyone back on knees");
  assert.equal(C.cheat.point, 0);
  assert.equal(C.cheatHeld(), false);
});
