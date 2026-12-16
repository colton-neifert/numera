import test from "node:test";
import assert from "node:assert/strict";
import { CAM_FOLLOW_DELAY, camFollowActive, camFollowStep, wrapAngle } from "../src/game/world3d/cameraFollow.ts";

const run = (over = {}) => ({ sinceManual: 5, throttle: 1, steer: 0, speed: 8, lockOn: false, climbing: false, gliding: false, blocked: false, ...over });

test("auto-follow waits about 0.6 s after manual camera input", () => {
  assert.equal(CAM_FOLLOW_DELAY, 0.6);
  assert.equal(camFollowActive(run({ sinceManual: 0.59 })), false);
  assert.equal(camFollowStep(1.0, 1 / 60, run({ sinceManual: 0.3 })), 1.0);
  assert.equal(camFollowActive(run({ sinceManual: 0.61 })), true);
});

test("easing moves orbit toward behind the hero and settles there", () => {
  let o = 1.4;
  for (let i = 0; i < 60 * 6; i++) {
    const n = camFollowStep(o, 1 / 60, run());
    assert.ok(Math.abs(n) <= Math.abs(o) + 1e-12);
    o = n;
  }
  assert.equal(o, 0);
  let o2 = -2.0;
  for (let i = 0; i < 60 * 6; i++) o2 = camFollowStep(o2, 1 / 60, run());
  assert.equal(o2, 0);
});

test("damping is framerate independent and gentle (not too fast)", () => {
  const sim = (fps, secs) => {
    let o = 1.0;
    for (let i = 0; i < fps * secs; i++) o = camFollowStep(o, 1 / fps, run({ sinceManual: 5 + i / fps }));
    return o;
  };
  const a = sim(30, 1), b = sim(120, 1);
  assert.ok(Math.abs(a - b) < 0.02, `30fps ${a} vs 120fps ${b}`);
  // After 1 s a 1 rad offset is still well on its way but not snapped (no motion sickness).
  assert.ok(a < 0.9 && a > 0.25, "after 1 s: " + a);
  // Swing speed is capped.
  const big = camFollowStep(Math.PI - 0.01, 1 / 30, run());
  assert.ok(Math.PI - 0.01 - big <= 1.3 / 30 + 1e-9);
});

test("takes the short way round", () => {
  const o = wrapAngle(Math.PI * 2 - 0.5);
  const n = camFollowStep(Math.PI * 2 - 0.5, 1 / 60, run());
  assert.ok(o < 0 && n > o && n < 0);
});

test("pauses while strafing, backpedalling, locked on, climbing or gliding, or standing", () => {
  assert.equal(camFollowStep(1, 1 / 60, run({ steer: 1, throttle: 0 })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ steer: 0.8, throttle: 0.6 })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ throttle: -1 })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ lockOn: true })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ climbing: true })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ gliding: true })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ blocked: true })), 1);
  assert.equal(camFollowStep(1, 1 / 60, run({ speed: 0 })), 1);
  assert.notEqual(camFollowStep(1, 1 / 60, run({ steer: 0.2, throttle: 1 })), 1);
});
