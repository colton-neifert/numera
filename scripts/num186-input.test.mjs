// NUM-186: keyboard, touch and controller input during knee ball.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const { kneeLive } = E.L;
after(() => E.close());
beforeEach(() => { E.start(); });

const down = (code, extra) => E.key("keydown", code, extra);
const up = (code) => E.key("keyup", code);
const moving = () => Math.hypot(kneeLive.move.dx, kneeLive.move.dz);
const throws = () => E.m.events.filter((e) => e === "throw").length;

test("keyboard movement held before a match survives entering and leaving it", () => {
  down("KeyW");
  assert.equal(E.I.moveAxes().throttle, 1);
  E.join();
  E.tick();
  assert.equal(E.I.isHeld("KeyW"), true);
  assert.ok(moving() > 0.9);
  E.A.endKneeBall("quit");
  assert.equal(E.I.moveAxes().throttle, 1);
  up("KeyW");
  assert.equal(E.I.moveAxes().throttle, 0);

  E.start(); E.join();
  for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
    down(code);
    down(code, { repeat: true });
    E.tick();
    assert.ok(moving() > 0.9, code + " moves on knees");
    up(code); E.tick();
    assert.equal(moving(), 0, code + " release stops movement");
  }
});

test("ordinary action keys are blocked during a match and until released afterwards", () => {
  E.join();
  for (const code of ["Space", "KeyE", "KeyF", "KeyQ", "KeyC", "KeyB", "Digit1", "ShiftLeft"]) {
    const e = down(code);
    assert.equal(e.stopped, true, code + " is consumed by knee ball");
    assert.equal(E.I.isHeld(code), false, code);
  }
  E.I.queueJump(); E.I.queueTalk(); E.I.queueSwing(); E.I.queueSit();
  assert.equal(E.I.consumeJump(), false);
  assert.equal(E.I.consumeTalk(), false);
  assert.equal(E.I.consumeSwing(), false);
  assert.equal(E.I.consumeSit(), false);

  E.A.endKneeBall("quit");
  down("Space", { repeat: true });
  assert.equal(E.I.consumeJump(), false, "held action key does not jump after the match");
  up("Space");
  // The game ignores a jump for a moment after flushing input.
  E.I.queueJump();
  assert.equal(E.I.consumeJump(), true, "ordinary actions work again after leaving");
  for (const code of ["KeyE", "KeyF", "KeyQ", "KeyC", "KeyB", "Digit1", "ShiftLeft"]) up(code);
});

const devices = [
  {
    name: "keyboard",
    enable() {},
    move(on) { if (on) down("KeyW"); else up("KeyW"); },
    press() { down("KeyV"); },
    hold() { down("KeyV", { repeat: true }); },
    aim() {
      E.C.kneeDrag(0.5, 0.1);
      down("KeyT"); E.tick(3); up("KeyT");
    },
    release() { up("KeyV"); },
    cancel() { down("KeyR"); E.tick(); up("KeyR"); },
  },
  {
    name: "touch",
    enable() {},
    move(on) { E.I.touchState.stickY = on ? -1 : 0; },
    press() { assert.equal(E.T.touchAimStart(1, 100, 100), true); },
    hold() {},
    aim() { E.T.touchAimMove(1, 200, 40); },
    release() { E.T.touchAimEnd(1); },
    cancel() { E.T.touchAimCancel(); E.tick(); },
  },
  {
    name: "controller",
    enable() { E.controller.connected = true; E.A.endKneeBall("quit"); E.m = E.S.makeMatch(E.R.kneeBallHome()); E.A.attachKneeMatch(E.m, 0); E.h = E.S.heroOf(E.m); E.join(); },
    move(on) { E.controller.pad.axes[1] = on ? -1 : 0; },
    press() { E.pad("X", true); },
    hold() {},
    aim() { E.controller.pad.axes[2] = 1; E.tick(12); E.controller.pad.axes[2] = 0; },
    release() { E.pad("X", false); },
    cancel() { E.pad("B", true); E.tick(); E.pad("B", false); E.tick(); },
  },
];

for (const d of devices) {
  test(d.name + ": movement works during knee ball", () => {
    E.join(); d.enable();
    d.move(true); E.tick(2);
    assert.ok(moving() > 0.9);
    d.move(false); E.tick(2);
    assert.equal(moving(), 0);
  });

  test(d.name + ": hold to aim, aim and release throws exactly once", () => {
    E.join(); d.enable(); E.ball(true);
    d.press(); E.tick();
    assert.ok(kneeLive.aim, "holding aims");
    const initial = { ...kneeLive.aim };
    d.aim(); d.hold(); E.tick(5);
    assert.ok(kneeLive.aim);
    assert.notDeepEqual({ ...kneeLive.aim }, initial, "aim changes while held");
    assert.equal(throws(), 0, "holding does not throw");
    assert.equal(E.S.holderOf(E.m), E.h);
    d.release(); E.tick();
    assert.equal(throws(), 1);
    assert.equal(E.m.ball.mode, "flight");
    assert.equal(E.m.ball.thrownBy, E.h.id);
    assert.equal(kneeLive.aim, null);
    // Catching the ball again must not turn a duplicate release into another throw.
    E.ball(true);
    d.release(); E.tick(3);
    assert.equal(throws(), 0);
  });

  test(d.name + ": cancelling an aim keeps the ball", () => {
    E.join(); d.enable(); E.ball(true);
    d.press(); E.tick();
    assert.ok(kneeLive.aim);
    d.cancel();
    assert.equal(kneeLive.aim, null);
    d.release(); E.tick(3);
    assert.equal(throws(), 0);
    assert.equal(E.S.holderOf(E.m), E.h);
  });

  test(d.name + ": pressing without the ball tackles an opponent once", () => {
    E.join(); d.enable(); E.ball(false);
    const opp = E.S.holderOf(E.m);
    d.press(); E.tick();
    assert.equal(kneeLive.aim, null);
    assert.equal(E.m.ball.mode, "loose");
    assert.ok(opp.stun > 0);
    assert.equal(E.m.events.filter((e) => e === "tackle").length, 1);
    d.hold(); E.tick(2);
    d.release(); E.tick();
    assert.equal(throws(), 0);
    assert.equal(E.m.events.filter((e) => e === "tackle").length, 1);
  });
}

test("touch stick held before starting and controller movement carry across match boundaries", () => {
  E.I.touchState.stickY = -1;
  E.join(); E.tick();
  assert.ok(moving() > 0.9);
  E.A.endKneeBall("quit");
  assert.equal(E.I.touchState.stickY, -1);
  assert.ok(E.I.moveAxes().throttle > 0.9);

  E.start();
  E.controller.connected = true;
  E.controller.pad.axes[1] = -1;
  assert.ok(E.I.moveAxes().throttle > 0.9);
  E.join(); E.tick();
  assert.ok(moving() > 0.9);
  E.A.endKneeBall("quit");
  E.tick();
  assert.ok(E.I.moveAxes().throttle > 0.9);
});

test("controller and touch cannot trigger ordinary actions during a match", () => {
  E.join();
  E.controller.connected = true;
  for (const b of ["A", "B", "X", "Y", "LB", "RB", "LT", "RT"]) E.pad(b, true);
  const tick = E.P.tickPad("field", 100000);
  E.I.applyFieldPad(tick, 100000);
  assert.deepEqual(tick.actions, []);
  for (const b of ["attack", "jump", "interact", "useItem", "bombLb", "sit"]) {
    E.I.applyFieldPad({ actions: [{ type: b, held: true }], look: { lookX: 0, lookY: 0 } }, 100001 + b.length);
    assert.equal(E.I.consumeJump(), false);
    assert.equal(E.I.consumeSwing(), false);
  }
  E.I.queueDrop(); E.I.queueBomb(); E.I.queueThrow(); E.I.queueTalk();
  assert.equal(E.I.consumeDrop(), false);
  assert.equal(E.I.consumeBomb(), false);
  assert.equal(E.I.consumeThrow(), false);
  assert.equal(E.I.consumeTalk(), false);
});

test("mouse throws once and an interrupted touch cancels without throwing", () => {
  E.join(); E.ball(true);
  const c = new globalThis.HTMLCanvasElement();
  const p = { pointerType: "mouse", button: 0, target: c, clientX: 0, clientY: 0 };
  E.dispatch("pointerdown", p); E.tick();
  assert.ok(kneeLive.aim);
  E.dispatch("pointerup", p); E.dispatch("pointerup", p); E.tick();
  assert.equal(throws(), 1);

  E.ball(true);
  E.T.touchAimStart(2, 10, 10); E.tick();
  assert.ok(kneeLive.aim);
  E.T.touchAimAbort(2); E.tick();
  E.T.touchAimEnd(2); E.tick();
  assert.equal(throws(), 0);
  assert.equal(E.S.holderOf(E.m), E.h);
});
