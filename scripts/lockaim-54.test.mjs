import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lockKeepsNormalCam, lockAimMiss, lockAimLead, lockAimPoint, LOCK_AIM_MISS_MAX } from "../src/game/lockAim.ts";
import { PAD, QUICK_HOLD_MS, emptySample, freshHolds, mapPadFrame } from "../src/game/padMap.ts";

function sample(buttons = {}, axes = [0, 0, 0, 0]) {
  const pressed = [];
  for (const [k, v] of Object.entries(buttons)) pressed[PAD[k]] = v;
  return { connected: true, buttons: pressed, axes };
}

describe("NUM-54 lock-on + RT", () => {
  it("locked on keeps the normal camera; unlocked or focus does not", () => {
    assert.equal(lockKeepsNormalCam({ locked: true, lockKind: "foe" }), true);
    assert.equal(lockKeepsNormalCam({ locked: true, lockKind: "boss" }), true);
    assert.equal(lockKeepsNormalCam({ locked: true, lockKind: "focus" }), false);
    assert.equal(lockKeepsNormalCam({ locked: false }), false);
  });

  it("auto-aim is exact on a still or slow target and misses a little more as it moves faster", () => {
    assert.equal(lockAimMiss(0), 0);
    assert.equal(lockAimMiss(2), 0);
    const a = lockAimMiss(5);
    const b = lockAimMiss(8);
    assert.ok(a > 0 && b > a, a + " " + b);
    assert.ok(lockAimMiss(100) <= LOCK_AIM_MISS_MAX);
    assert.equal(lockAimLead(1), 1);
    assert.ok(lockAimLead(9) < 1);
    const still = lockAimPoint({ x: 3, y: 1, z: 4 }, { x: 0, z: 0 }, 0.5, 0.3, 0.7);
    assert.deepEqual(still, { x: 3, y: 1, z: 4 });
    const fast = lockAimPoint({ x: 0, y: 1, z: 0 }, { x: 8, z: 0 }, 0.5, 0.25, 1);
    assert.ok(Math.hypot(fast.x - 8 * 0.5 * lockAimLead(8), fast.z) <= LOCK_AIM_MISS_MAX + 1e-9);
  });
});

describe("NUM-54b quick-select short flicks", () => {
  function openUp(h) {
    mapPadFrame(emptySample(), sample({ UP: true }), "field", 0, h, false);
    mapPadFrame(sample({ UP: true }), sample({ UP: true }), "field", QUICK_HOLD_MS + 5, h, false);
  }
  const scrolls = (t) => t.actions.filter((a) => a.type === "quickScroll").map((a) => a.dir);

  it("a short flick sampled on one poll moves exactly one square", () => {
    const h = freshHolds();
    openUp(h);
    const a = mapPadFrame(sample({ UP: true }), sample({ UP: true }, [0.9, 0, 0, 0]), "menu", 1000, h, false, true);
    assert.deepEqual(scrolls(a), [1]);
    const b = mapPadFrame(sample({ UP: true }, [0.9, 0, 0, 0]), sample({ UP: true }), "menu", 1150, h, false, true);
    assert.deepEqual(scrolls(b), []);
    const c = mapPadFrame(sample({ UP: true }), sample({ UP: true }, [-0.9, 0, 0, 0]), "menu", 1400, h, false, true);
    assert.deepEqual(scrolls(c), [-1]);
  });

  it("a wobbling stick around the threshold does not double-step", () => {
    const h = freshHolds();
    openUp(h);
    let n = 0;
    let t = 1000;
    for (const x of [0.9, 0.5, 0.6, 0.45, 0.58, 0.7]) {
      n += scrolls(mapPadFrame(sample({ UP: true }), sample({ UP: true }, [x, 0, 0, 0]), "menu", t, h, false, true)).length;
      t += 30;
    }
    assert.equal(n, 1);
  });

  it("holding the stick repeats steadily, one step at a time", () => {
    const h = freshHolds();
    openUp(h);
    let n = 0;
    for (let t = 1000; t <= 2000; t += 16) {
      n += scrolls(mapPadFrame(sample({ UP: true }, [0.9, 0, 0, 0]), sample({ UP: true }, [0.9, 0, 0, 0]), "menu", t, h, false, true)).length;
    }
    // first step + repeats after 420 ms every 240 ms over 1 s: 1 + 3 = 4
    assert.equal(n, 4);
  });

  it("a latched flick seen between polls still moves one square", () => {
    const h = freshHolds();
    openUp(h);
    h.qsLatch = 1;
    h.qsLatchAt = 1000;
    const a = mapPadFrame(sample({ UP: true }), sample({ UP: true }), "menu", 1100, h, false, true);
    assert.deepEqual(scrolls(a), [1]);
  });
});
