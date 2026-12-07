// Run 416 ALIVE_FOLK: villager chores, scare + flee, rescue prize once, meal speed timer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const R = () => import("../src/game/world3d/folkRules.ts");

test("416: chores cycle with a short stand between", async () => {
  const { choreAt } = await R();
  const list = ["dig", "sitGround", "sweep"];
  const seen = new Set();
  for (let t = 0; t < 200; t += 1) seen.add(choreAt(list, t, 0));
  for (const a of [...list, "idle"]) assert.ok(seen.has(a), a);
  assert.equal(choreAt([], 3, 0), "idle");
});

test("416: nearest threat inside the scare ring only", async () => {
  const { nearestThreat, SCARE_R } = await R();
  assert.equal(nearestThreat(0, 0, [{ x: SCARE_R + 1, z: 0 }]), null);
  const t = nearestThreat(0, 0, [{ x: 6, z: 0 }, { x: 3, z: 0 }]);
  assert.equal(t.x, 3);
});

test("416: flee runs away from the foe, and bends round home near the ring edge", async () => {
  const { fleeDir, FLEE_RING } = await R();
  const a = fleeDir(0, 0, { x: 2, z: 0 }, { x: 0, z: 0 });
  assert.ok(a.x < -0.99);
  const b = fleeDir(-FLEE_RING, 0, { x: -FLEE_RING + 2, z: 0 }, { x: 0, z: 0 });
  assert.ok(b.x > -0.5, "turned off the straight run-away line at the ring edge");
  assert.ok(Math.abs(Math.hypot(b.x, b.z) - 1) < 1e-6);
});

test("416: rescue phase: danger until the attackers fall, prize once", async () => {
  const { rescuePhase } = await R();
  assert.equal(rescuePhase("calm", 2, false, false), "calm");
  assert.equal(rescuePhase("calm", 2, true, false), "danger");
  assert.equal(rescuePhase("danger", 2, false, false), "danger");
  assert.equal(rescuePhase("danger", 0, false, false), "saved");
  assert.equal(rescuePhase("saved", 0, false, true), "thanked");
});

test("416: meal timer counts play seconds and labels m:ss", async () => {
  const { tickFast, fastLabel, MEAL } = await R();
  assert.equal(MEAL.fastS, 300);
  assert.ok(MEAL.hp >= 32);
  assert.equal(tickFast(1, 2), 0);
  assert.equal(tickFast(10, -1), 10);
  assert.equal(fastLabel(300), "5:00");
  assert.equal(fastLabel(59.2), "1:00");
  assert.equal(fastLabel(9), "0:09");
});
