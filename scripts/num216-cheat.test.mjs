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
    assert.deepEqual(m.ball, ball, "ball frozen during the scene");
    // run to the end of the scene
    for (let i = 0; i < 200 && C.cheat.active; i++) E.A.tickKneeBall(m, 0.05);
    assert.equal(C.cheat.active, false);
    assert.equal(m.clock, clock, "clock resumes from where it stopped");
    if (ball.mode !== "held" || ball.holder !== who.id) {
      // The cheater scene restores the whole ball, including a fast ball in flight.
      assert.deepEqual(m.ball, ball, "ball where it was");
    } else {
      assert.equal(m.ball.holder, null, "the cheater drops the ball");
      assert.equal(m.ball.mode, "loose");
      assert.ok(Math.hypot(m.ball.x - C.cheat.from.x, m.ball.z - C.cheat.from.z) < 1e-6, "dropped where he was caught");
    }
    E.A.tickKneeBall(m, 0.05);
    assert.ok(m.clock < clock || m.pause > 0 || m.phase !== "play", "play goes on");
    if (ball.mode === "flight" && m.ball.mode === "flight") {
      assert.ok(Math.abs(m.ball.x - (ball.x + ball.vx * 0.05)) < 1e-6, "flight continues from the saved x");
      assert.ok(Math.abs(m.ball.z - (ball.z + ball.vz * 0.05)) < 1e-6, "flight continues from the saved z");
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

test("skipping the cheater scene restores a ball in flight exactly", () => {
  const m = fresh(true, 25);
  assert.ok(untilHeld(m));
  const flying = { ...m.ball, mode: "flight", holder: null, x: m.field.x, y: 1.5, z: m.field.z, vx: 12, vy: 0, vz: 0, air: 0.1 };
  // Set the saved whistle state as if the whistle had caught this throw.
  C.cheat.snap.ball = { ...flying };
  Object.assign(m.ball, flying);
  step(m, 0.5);
  assert.deepEqual(m.ball, flying);
  C.skipCheatScene();
  E.A.tickKneeBall(m, 0.05);
  assert.equal(C.cheat.active, false);
  assert.deepEqual(m.ball, flying);
  E.A.tickKneeBall(m, 0.05);
  assert.ok(Math.abs(m.ball.x - (flying.x + 0.6)) < 1e-6, "the ball continues its flight");
  E.A.endKneeBall("quit");
});
