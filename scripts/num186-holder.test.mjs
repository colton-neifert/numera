// NUM-186: ball holders stay kneeling in place; the hero's movement controls aim.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const C = await E.load("world3d/kneeCheat.ts");
const L = E.L.kneeLive;
const S = E.S;
after(() => E.close());

beforeEach(() => {
  E.start();
  C.cheat.force = false;
  C.cheat.forceAt = null;
  E.join();
  E.m.pause = 0;
  E.C.kneeDevices.view = 0;
  E.C.kneeDevices.viewSet = true;
});

const frame = () => {
  E.C.updateKneeInput(1 / 60);
  E.A.tickKneeBall(E.m, 1 / 60);
  E.P.tickPad("field", performance.now());
};
const spot = () => ({
  x: E.h.x - Math.sin(L.aim.yaw) * L.aim.dist,
  z: E.h.z - Math.cos(L.aim.yaw) * L.aim.dist,
});

function isolate() {
  const far = [[-20, -9], [-20, 9], [20, -9], [20, 9], [-8, -10], [-8, 10], [8, -10], [8, 10]];
  let n = 0;
  for (const p of E.m.players) {
    p.stun = 0;
    if (p.hero) continue;
    const [u, v] = far[n++];
    Object.assign(p, E.R.toWorld(E.m.field, u, v));
  }
  E.h.x = E.m.field.x;
  E.h.z = E.m.field.z;
  E.h.yaw = 0;
}

const devices = [
  ["WASD", (on) => E.key(on ? "keydown" : "keyup", "KeyD"), 1, 0],
  ["arrows", (on) => E.key(on ? "keydown" : "keyup", "ArrowUp"), 0, -1],
  ["touch", (on) => { E.I.touchState.stickX = on ? 1 : 0; }, 1, 0],
  ["gamepad", (on) => { E.controller.connected = true; E.controller.pad.axes[1] = on ? -1 : 0; }, 0, -1],
];

for (const [name, move, dx, dz] of devices) {
  test(name + ": movement aims while holding the ball and walks after throwing", () => {
    isolate();
    S.giveBall(E.m, E.h);
    frame();
    assert.ok(L.aim, "the aiming circle is visible while holding the ball");
    const x = E.h.x, z = E.h.z;
    const initial = spot();
    move(true);
    for (let i = 0; i < 12; i++) frame();
    assert.equal(S.holderOf(E.m), E.h);
    assert.equal(E.h.x, x);
    assert.equal(E.h.z, z);
    assert.equal(E.h.speed, 0);
    const moved = spot();
    assert.ok((moved.x - initial.x) * dx + (moved.z - initial.z) * dz > 0.5, name + " moves the circle: " + JSON.stringify({ initial, moved }));
    assert.ok(Math.abs(E.h.yaw - L.aim.yaw) < 1e-6, "hero turns toward the aim");

    // Existing dedicated aim controls still add to the same circle.
    if (name === "gamepad") E.controller.pad.axes[2] = -1;
    else if (name === "touch") E.C.kneeTouchAim.x = -1;
    else E.key("keydown", "KeyQ");
    E.key("keydown", "KeyV");
    for (let i = 0; i < 6; i++) frame();
    const combined = spot();
    assert.ok(L.aim);
    if (name === "gamepad") E.controller.pad.axes[2] = 0;
    else if (name === "touch") E.C.kneeTouchAim.x = 0;
    else E.key("keyup", "KeyQ");

    const aimed = { ...L.aim };
    E.key("keyup", "KeyV");
    E.C.updateKneeInput(1 / 60);
    assert.ok(L.passRequest, "releasing throws");
    E.L.applyKneeRequests();
    assert.equal(E.m.ball.mode, "flight");
    assert.ok(Math.abs(E.h.yaw - aimed.yaw) < 0.2);

    for (let i = 0; i < 12; i++) frame();
    assert.ok(Math.hypot(E.h.x - x, E.h.z - z) > 0.1, "movement walks again after the throw");
    move(false);
  });
}

test("movement aiming stays within the existing throwing reach", () => {
  isolate();
  S.giveBall(E.m, E.h);
  E.key("keydown", "KeyW");
  for (let i = 0; i < 150; i++) E.C.updateKneeInput(1 / 60);
  assert.ok(Math.abs(L.aim.dist - E.R.THROW_MAX) < 1e-6);
  E.key("keyup", "KeyW");
  E.key("keydown", "KeyS");
  for (let i = 0; i < 180; i++) {
    E.C.updateKneeInput(1 / 60);
    assert.ok(L.aim.dist >= E.R.THROW_MIN - 1e-6 && L.aim.dist <= E.R.THROW_MAX + 1e-6);
  }
  E.key("keyup", "KeyS");
});

for (const team of [0, 1]) {
  test("team " + team + ": villager stays still while holding the ball, then throws and moves", () => {
    isolate();
    const p = E.m.players.find((q) => !q.hero && q.team === team);
    Object.assign(p, E.R.toWorld(E.m.field, team === 0 ? -12 : 12, 0));
    S.giveBall(E.m, p);
    const x = p.x, z = p.z, gait = p.gait;
    // Another player touching the holder must not push him away.
    const mate = E.m.players.find((q) => !q.hero && q.team === team && q !== p);
    mate.x = p.x + 0.3;
    mate.z = p.z;
    for (let i = 0; i < 30; i++) {
      S.stepMatch(E.m, 1 / 60);
      assert.equal(S.holderOf(E.m), p);
      assert.equal(p.x, x);
      assert.equal(p.z, z);
      assert.equal(p.speed, 0);
      assert.equal(p.gait, gait);
      assert.equal(p.cheatUp, 0);
    }
    let threw = false;
    let moved = false;
    for (let i = 0; i < 300 && S.holderOf(E.m) === p; i++) {
      S.stepMatch(E.m, 1 / 60);
      if (S.holderOf(E.m) === p) {
        assert.equal(p.x, x);
        assert.equal(p.z, z);
      }
    }
    threw = E.m.events.includes("throw");
    assert.ok(threw, "villager passes or shoots");
    for (let i = 0; i < 20; i++) {
      S.stepMatch(E.m, 1 / 60);
      if (Math.hypot(p.x - x, p.z - z) > 0.05) moved = true;
    }
    assert.ok(moved, "villager moves after releasing the ball");
  });
}

test("losing the ball in a tackle lets the hero walk again", () => {
  isolate();
  S.giveBall(E.m, E.h);
  frame();
  const opp = E.m.players.find((p) => p.team === 1);
  opp.x = E.h.x + 0.5;
  opp.z = E.h.z;
  opp.tackleCd = 0;
  assert.equal(S.tryTackle(E.m, opp), true);
  opp.x = E.m.field.x + 20;
  E.m.ball.x = E.m.field.x - 24;
  E.m.ball.z = E.m.field.z;
  E.h.stun = 0;
  const x = E.h.x, z = E.h.z;
  E.key("keydown", "KeyD");
  for (let i = 0; i < 10; i++) frame();
  E.key("keyup", "KeyD");
  assert.equal(L.aim, null);
  assert.ok(Math.hypot(E.h.x - x, E.h.z - z) > 0.1);
});
