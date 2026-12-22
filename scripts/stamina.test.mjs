import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  freshStamina,
  stepStamina,
  canSprint,
  normStaminaMax,
  grantedMax,
  setStaminaMax,
  drinkStaminaPotion,
  wheelRings,
  staminaSpeedMul,
  SPRINT_SECONDS_PER_WHEEL,
  POTION_SECONDS,
  SPRINT_SPEED_MUL,
  WINDED_SPEED_MUL,
} from "../src/game/stamina.ts";

const run = (s, secs, sprint, still = false) => {
  for (let t = 0; t < secs; t += 1 / 60) stepStamina(s, 1 / 60, sprint, still);
};

describe("run 294 stamina wheel", () => {
  it("old saves and junk load as one wheel; half steps, capped at 3", () => {
    assert.equal(normStaminaMax(undefined), 1);
    assert.equal(normStaminaMax("2"), 1);
    assert.equal(normStaminaMax(NaN), 1);
    assert.equal(normStaminaMax(0), 1);
    assert.equal(normStaminaMax(1.6), 1.5);
    assert.equal(normStaminaMax(9), 3);
  });

  it("grantStamina gifts go up half a wheel at a time to 3", () => {
    let m = 1;
    const seen = [];
    for (let i = 0; i < 6; i++) seen.push((m = grantedMax(m)));
    assert.deepEqual(seen, [1.5, 2, 2.5, 3, 3, 3]);
  });

  it("one wheel lasts about the sprint time, then winded", () => {
    const s = freshStamina(1);
    run(s, SPRINT_SECONDS_PER_WHEEL - 0.3, true);
    assert.ok(!s.winded && s.cur > 0);
    run(s, 0.6, true);
    assert.ok(s.winded);
    assert.ok(!canSprint(s));
    assert.equal(staminaSpeedMul(s, true), WINDED_SPEED_MUL);
  });

  it("refills pretty quick but not instantly; winded lasts until full", () => {
    const s = freshStamina(1);
    run(s, SPRINT_SECONDS_PER_WHEEL + 0.5, true);
    assert.ok(s.winded);
    run(s, 1.5, false);
    assert.ok(s.winded, "still winded after 1.5 s");
    assert.ok(s.cur > 0.1 && s.cur < 0.6);
    run(s, 4, false);
    assert.ok(!s.winded && s.cur === 1);
    // a short burst refills in a couple of seconds
    run(s, 2, true);
    run(s, 0.4, false);
    const mid = s.cur;
    assert.ok(mid < 0.88, "refill waits a beat"); // NUM-132: a 2 s sprint uses less stamina now
    run(s, 2, false);
    assert.equal(s.cur, 1);
  });

  it("sprint speeds you up while stamina lasts", () => {
    const s = freshStamina(1);
    assert.equal(staminaSpeedMul(s, true), SPRINT_SPEED_MUL);
    assert.equal(staminaSpeedMul(s, false), 1);
  });

  it("a bigger max lasts longer and draws partial outer rings", () => {
    const s = freshStamina(1);
    setStaminaMax(s, 2.5);
    assert.equal(s.cur, 2.5);
    const r = wheelRings(s);
    assert.deepEqual(r.map((x) => x.cap), [1, 1, 0.5]);
    run(s, SPRINT_SECONDS_PER_WHEEL * 2, true);
    assert.ok(!s.winded);
    const r2 = wheelRings(s);
    assert.ok(r2[0].fill > 0.4 && r2[1].fill === 0 && r2[2].fill === 0);
  });

  it("stamina potion adds a temporary outer ring that is spent first and fades", () => {
    const s = freshStamina(1);
    run(s, 3, true);
    drinkStaminaPotion(s);
    assert.equal(s.cur, 1);
    assert.equal(wheelRings(s).length, 2);
    assert.ok(wheelRings(s)[1].potion);
    run(s, 2, true);
    assert.equal(s.cur, 1, "potion ring drains first");
    assert.ok(s.bonus < 1);
    run(s, POTION_SECONDS, false);
    assert.equal(s.bonus, 0);
    assert.equal(wheelRings(s).length, 1);
  });

  it("the wheel hides a moment after it is full and shows while it changes", () => {
    const s = freshStamina(1);
    run(s, 2, false);
    assert.ok(s.show < 0.05);
    run(s, 0.5, true);
    assert.ok(s.show > 0.9);
  });
});
