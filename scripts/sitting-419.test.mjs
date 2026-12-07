import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AUTO_SIT_S, freshSit, stepSit } from "../src/game/world3d/groundSit.ts";

const base = { toggle: false, stick: 0, jump: false, canSit: true, seatSit: false };
const run = (s, secs, over = {}) => {
  let out = null;
  for (let t = 0; t < secs; t += 1 / 30) {
    const r = stepSit(s, 1 / 30, { ...base, ...over });
    if (r) out = r;
  }
  return out;
};

describe("run 419 SITTING", () => {
  it("the sit key sits him down, and the sit key stands him up", () => {
    const s = freshSit();
    assert.equal(stepSit(s, 1 / 30, { ...base, toggle: true }), "sit");
    assert.ok(s.seated);
    run(s, 1);
    assert.equal(stepSit(s, 1 / 30, { ...base, toggle: true }), "stand");
    assert.ok(!s.seated);
  });

  it("standing still long enough auto-sits; moving resets the clock", () => {
    const s = freshSit();
    assert.equal(run(s, AUTO_SIT_S - 2), null);
    run(s, 1, { stick: 1 });
    assert.equal(run(s, AUTO_SIT_S - 2), null);
    assert.equal(run(s, 3), "sit");
  });

  it("seated: the move stick or Jump stands him up", () => {
    const s = freshSit();
    stepSit(s, 1 / 30, { ...base, toggle: true });
    run(s, 1);
    run(s, 1);
    assert.equal(stepSit(s, 1 / 30, { ...base, stick: 0.8 }), "stand");
    run(s, 1);
    stepSit(s, 1 / 30, { ...base, toggle: true });
    run(s, 1);
    run(s, 1);
    assert.equal(stepSit(s, 1 / 30, { ...base, jump: true }), "stand");
  });

  it("no sitting while mounted / climbing / talking, and a chair seat is left alone", () => {
    const s = freshSit();
    assert.equal(run(s, 60, { canSit: false }), null);
    const c = freshSit();
    assert.equal(run(c, 60, { seatSit: true }), null);
    const g = freshSit();
    stepSit(g, 1 / 30, { ...base, toggle: true });
    assert.equal(stepSit(g, 1 / 30, { ...base, canSit: false }), null);
    assert.ok(!g.seated);
  });
});
