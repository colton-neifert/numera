import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { freshVary, stepVary, idleEnv, IDLE_KINDS } from "../src/game/world3d/heroVary.ts";

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

describe("run 294 hero motion variation", () => {
  it("strides differ step to step but stay within a few percent, without pops", () => {
    const r = rng(1);
    const v = freshVary(r);
    const seen = [];
    let phase = 0;
    let prev = v.stride;
    for (let i = 0; i < 600; i++) {
      phase += 0.15;
      stepVary(v, 1 / 60, phase, true, true, false, 0, r);
      assert.ok(Math.abs(v.stride - prev) < 0.02, "no pop");
      prev = v.stride;
      if (i % 21 === 0) seen.push(v.stride.toFixed(3));
      assert.ok(v.stride > 0.9 && v.stride < 1.1);
      assert.ok(v.arm > 0.8 && v.arm < 1.2);
      assert.ok(Math.abs(v.lean) < 0.06);
    }
    assert.ok(new Set(seen).size > seen.length * 0.8, "never the same twice");
  });

  it("standing still brings varied idle gestures, never the same twice in a row", () => {
    const r = rng(7);
    const v = freshVary(r);
    const kinds = [];
    for (let i = 0; i < 60 * 120; i++) {
      const before = v.idle;
      stepVary(v, 1 / 60, 0, false, true, true, 0, r);
      if (v.idle && v.idle !== before) kinds.push(v.idle);
      if (v.idle) assert.ok(idleEnv(v) >= 0 && idleEnv(v) <= 1);
    }
    assert.ok(kinds.length >= 6, `got ${kinds.length}`);
    for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
    assert.ok(new Set(kinds).size >= 4, "uses most of the gestures");
    kinds.forEach((k) => assert.ok(IDLE_KINDS.includes(k)));
  });

  it("moving cancels an idle gesture", () => {
    const r = rng(3);
    const v = freshVary(r);
    for (let i = 0; i < 60 * 12 && !v.idle; i++) stepVary(v, 1 / 60, 0, false, true, true, 0, r);
    assert.ok(v.idle);
    stepVary(v, 1 / 60, 0, true, true, false, 0, r);
    assert.equal(v.idle, null);
    assert.equal(idleEnv(v), 0);
  });

  it("each jump picks an air pose and each landing a depth", () => {
    const r = rng(11);
    const v = freshVary(r);
    const poses = new Set();
    const lands = new Set();
    for (let j = 0; j < 30; j++) {
      stepVary(v, 1 / 60, 0, false, false, false, 0, r); // take off
      poses.add(`${v.jumpPose}${v.jumpSide}`);
      stepVary(v, 1 / 60, 0, false, true, false, 1, r); // land
      lands.add(v.landK.toFixed(3));
      stepVary(v, 1 / 60, 0, false, true, false, 0, r);
      assert.ok(v.landK >= 0.8 && v.landK <= 1.2);
    }
    assert.ok(poses.size >= 4);
    assert.ok(lands.size >= 20);
  });
});
