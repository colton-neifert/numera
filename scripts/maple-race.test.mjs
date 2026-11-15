import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BUCK_LINES,
  BUCK_NAME,
  BUCK_WIN,
  CLOCK_START,
  HEART_ID,
  MAPLE_AT,
  MAPLE_LOGS,
  MAPLE_WIN,
  PAY_KEY,
  RACE_GATES,
  RACE_PAR,
  RACE_RUPEES,
  VS_START,
  clockPrize,
  insideGate,
  trackLength,
  versusPrize,
} from "../src/game/world3d/mapleRaceData.ts";

test("Maple's win line and Buck's brag are the lines Payton picked", () => {
  assert.equal(MAPLE_WIN, "Yeehaw! Nice ridin'!");
  assert.equal(BUCK_WIN, "Nobody beats me!");
  assert.equal(BUCK_NAME, "Buck");
  assert.ok(BUCK_LINES.length >= 3);
  for (const line of BUCK_LINES) {
    assert.ok(!/stupid|hate|loser|idiot/i.test(line));
  }
});

test("the track is a loop through the flower Field with a stream jump", () => {
  assert.equal(RACE_GATES.length, 8);
  assert.ok(trackLength() > 140 && trackLength() < 240);
  assert.ok(insideGate(CLOCK_START.x, CLOCK_START.z, CLOCK_START));
  assert.ok(!insideGate(MAPLE_AT.x, MAPLE_AT.z, CLOCK_START, 2.5));
  const stream = MAPLE_LOGS.find((h) => h.x === 84 && h.z === -80);
  assert.ok(stream, "a jump sits on the stream crossing");
  assert.ok(MAPLE_LOGS.length >= 3);
  assert.ok(Math.hypot(VS_START.x - CLOCK_START.x, VS_START.z - CLOCK_START.z) > 6);
});

test("a good clock time pays rupees and a heart piece once", () => {
  const first = clockPrize(22, RACE_PAR, false, false);
  assert.equal(first.rupees, RACE_RUPEES);
  assert.equal(first.heart, true);
  assert.equal(first.line, MAPLE_WIN);
  const again = clockPrize(22, RACE_PAR, true, true);
  assert.equal(again.rupees, 0);
  assert.equal(again.heart, false);
  const slow = clockPrize(RACE_PAR + 5, RACE_PAR, false, false);
  assert.equal(slow.heart, false);
  assert.ok(slow.rupees > 0);
  assert.notEqual(slow.line, MAPLE_WIN);
  assert.equal(HEART_ID, "maple-race");
  assert.equal(PAY_KEY, "maple-race-rupees");
});

test("versus prizes: player win uses Maple's line, Buck win uses his brag", () => {
  const win = versusPrize(true, false);
  assert.equal(win.line, MAPLE_WIN);
  assert.ok(win.rupees > 0);
  const paid = versusPrize(true, true);
  assert.equal(paid.rupees, 0);
  const lose = versusPrize(false, false);
  assert.equal(lose.line, BUCK_WIN);
  assert.equal(lose.rupees, 0);
});
