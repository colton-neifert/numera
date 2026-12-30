// NUM-230: knee ball practice ("Get on your knees" / "Stand up").
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const PR = await E.load("world3d/kneePractice.ts");
const FB = await E.load("world3d/kneeFieldButtons.ts");
const T = await E.load("world3d/kneeTournament.ts");
const { kneeLive } = E.L;
const { live } = E.W;
let m;

function run(seconds, dt = 0.05) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    T.stepTournament(m, live.day, dt, kneeLive.playing || m.heroIn, true);
    E.A.tickKneeBall(m, dt);
    E.tick();
  }
}

beforeEach(() => {
  E.start();
  if (kneeLive.playing) E.A.endKneeBall("load");
  PR.kneePractice.active = false;
  localStorage.removeItem("numera.kit");
  T.resetTournament();
  m = E.m;
  live.day = T.dayAt(14.5); // mid-afternoon: between the tournament windows (morning window runs 9:00-13:30)
  live.house = null;
  live.paused = false;
  live.talking = false;
  Object.assign(live, { x: m.field.x - 4, z: m.field.z + 2 });
  run(0.5);
});
after(async () => {
  await E.close();
});

test("the practice button only shows on the field, and not during a match or tournament", () => {
  assert.equal(PR.practiceButton(), "kneel");
  live.x = m.field.x;
  live.z = m.field.z + m.field.d / 2 + 12;
  assert.equal(PR.practiceButton(), null, "off the field");
  live.x = 300;
  live.z = 460;
  assert.equal(PR.practiceButton(), null, "town centre");
  Object.assign(live, { x: m.field.x, z: m.field.z });
  assert.equal(PR.practiceButton(), "kneel");
  live.day = T.dayAt(9.01);
  run(0.2);
  assert.equal(PR.practiceButton(), null, "tournament window");
});

test("Get on your knees: hero kneels where he stands with the ball, alone", () => {
  const at = { x: live.x, z: live.z };
  assert.equal(PR.startKneePractice(), true);
  assert.equal(kneeLive.playing, true);
  assert.equal(PR.kneePractice.active, true);
  assert.equal(PR.practiceButton(), "stand");
  run(0.3);
  const h = E.S.heroOf(m);
  assert.ok(Math.hypot(h.x - at.x, h.z - at.z) < 0.01, "stays where he stood");
  assert.ok(Math.hypot(live.x - at.x, live.z - at.z) < 0.01);
  assert.equal(m.ball.mode, "held");
  assert.equal(m.ball.holder, h.id);
  assert.ok(m.players.filter((p) => !p.hero).every((p) => p.out), "no other players in practice");
  const clock = m.clock;
  run(3);
  assert.equal(m.clock, clock, "no clock in practice");
  assert.equal(kneeLive.playing, true);
});

test("the practice ball comes back near the hero when it goes far away", () => {
  PR.startKneePractice();
  run(0.2);
  const h = E.S.heroOf(m);
  Object.assign(m.ball, { mode: "loose", holder: null, x: h.x + 22, z: h.z + 1, vx: 0, vz: 0 });
  run(0.2);
  const d = Math.hypot(m.ball.x - h.x, m.ball.z - h.z);
  assert.ok(d < 3, "ball respawned near hero, d=" + d);
  assert.ok(PR.kneePractice.respawns >= 1);
  // still ball far away? also a ball left lying still comes back after a while
  Object.assign(m.ball, { mode: "loose", holder: null, x: h.x + 6, z: h.z, vx: 0, vz: 0 });
  run(PR.PRACTICE_STILL_S + 0.5);
  assert.ok(Math.hypot(m.ball.x - h.x, m.ball.z - h.z) < 3, "still ball came back");
});

test("Stand up ends practice and leaves the hero where he is", () => {
  PR.startKneePractice();
  run(0.5);
  kneeLive.move.dx = 1;
  run(1);
  kneeLive.move.dx = 0;
  const at = { x: live.x, z: live.z };
  assert.equal(PR.practiceButton(), "stand");
  PR.toggleKneePractice();
  assert.equal(kneeLive.playing, false);
  assert.equal(PR.kneePractice.active, false);
  assert.ok(Math.hypot(live.x - at.x, live.z - at.z) < 0.01, "not moved to the flag man");
  run(0.5);
  assert.ok(m.players.filter((p) => !p.hero).every((p) => !p.out), "villagers back");
  assert.equal(PR.practiceButton(), "kneel");
});

test("keyboard K starts and ends practice", () => {
  FB.registerKneeFieldButton({ id: "practice", show: () => PR.practiceButton() !== null, press: () => PR.toggleKneePractice() });
  E.key("keydown", "KeyK");
  E.key("keyup", "KeyK");
  assert.equal(PR.kneePractice.active, true, "K starts practice");
  run(0.2);
  E.key("keydown", "KeyK");
  E.key("keyup", "KeyK");
  assert.equal(PR.kneePractice.active, false, "K stands up");
  assert.equal(kneeLive.playing, false);
});

test("gamepad D-pad down starts and ends practice", () => {
  FB.registerKneeFieldButton({ id: "practice", show: () => PR.practiceButton() !== null, press: () => PR.toggleKneePractice() });
  E.controller.connected = true;
  FB.pollKneeFieldPad();
  E.pad("DOWN", true);
  FB.pollKneeFieldPad();
  assert.equal(PR.kneePractice.active, true, "pad starts practice");
  E.pad("DOWN", false);
  FB.pollKneeFieldPad();
  run(0.2);
  E.pad("DOWN", true);
  FB.pollKneeFieldPad();
  assert.equal(PR.kneePractice.active, false, "pad stands up");
  E.pad("DOWN", false);
  E.controller.connected = false;
});

test("a tournament starting ends practice", () => {
  PR.startKneePractice();
  run(0.3);
  live.day = T.dayAt(16.5) + 0.0001;
  run(0.3);
  assert.equal(PR.kneePractice.active, false);
  assert.equal(kneeLive.playing, false);
});
