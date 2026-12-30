import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  freshBombBall, applyBombCmd, stepBombBall, cancelHeld,
  BOMB_COOLDOWN, BOMB_HALF, BOMB_BLAST_DMG,
} from "../src/game/bombBall.ts";
import {
  PAD, emptySample, freshHolds, mapPadFrame,
} from "../src/game/padMap.ts";

const flat = () => 0;
// a hill sloping down toward +x: height = 20 - 0.3 x
const slopeX = (x) => 20 - 0.3 * x;
const hero = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 }; // yaw 0 faces -z

function sample(buttons = {}, axes = [0, 0, 0, 0]) {
  const pressed = [];
  for (const [k, v] of Object.entries(buttons)) pressed[PAD[k]] = v;
  return { connected: true, buttons: pressed, axes };
}
const types = (t) => t.actions.map((a) => a.type);

describe("bomb ball state machine", () => {
  it("LB spawn/hold -> RB throw -> LB detonate -> cooldown -> respawn", () => {
    const s = freshBombBall();
    assert.equal(applyBombCmd(s, "lb", hero, flat).event, "spawn");
    assert.equal(s.phase, "held");
    assert.equal(applyBombCmd(s, "lb", hero, flat).event, "none");
    assert.equal(s.phase, "held");
    assert.equal(applyBombCmd(s, "throw", hero, flat).event, "throw");
    assert.equal(s.phase, "world");
    assert.ok(s.bomb.vz < -5, "thrown forward (-z)");
    const r = applyBombCmd(s, "lb", hero, flat);
    assert.equal(r.event, "detonate");
    assert.ok(r.blast);
    assert.equal(s.phase, "cooldown");
    assert.equal(s.bomb, null);
    assert.equal(applyBombCmd(s, "lb", hero, flat).event, "cooldown");
    stepBombBall(s, BOMB_COOLDOWN / 2, flat);
    assert.equal(s.phase, "cooldown");
    stepBombBall(s, BOMB_COOLDOWN / 2 + 0.01, flat);
    assert.equal(s.phase, "idle");
    assert.equal(applyBombCmd(s, "lb", hero, flat).event, "spawn");
  });

  it("B drops the held bomb gently at his feet; throw/drop do nothing when not holding", () => {
    const s = freshBombBall();
    assert.equal(applyBombCmd(s, "throw", hero, flat).event, "none");
    assert.equal(applyBombCmd(s, "drop", hero, flat).event, "none");
    applyBombCmd(s, "lb", hero, flat);
    assert.equal(applyBombCmd(s, "drop", hero, flat).event, "drop");
    assert.equal(s.phase, "world");
    assert.ok(Math.hypot(s.bomb.x - hero.x, s.bomb.z - hero.z) < 1.2);
    assert.ok(Math.hypot(s.bomb.vx, s.bomb.vz) < 1);
    assert.ok(Math.abs(s.bomb.y - BOMB_HALF) < 1e-6);
  });

  it("infinite bombs: many cycles never run out", () => {
    const s = freshBombBall();
    for (let i = 0; i < 50; i++) {
      assert.equal(applyBombCmd(s, "lb", hero, flat).event, "spawn");
      applyBombCmd(s, i % 2 ? "drop" : "throw", hero, flat);
      assert.equal(applyBombCmd(s, "lb", hero, flat).event, "detonate");
      stepBombBall(s, BOMB_COOLDOWN + 0.01, flat);
    }
  });

  it("a held bomb can be put away without throwing", () => {
    const s = freshBombBall();
    applyBombCmd(s, "lb", hero, flat);
    cancelHeld(s);
    assert.equal(s.phase, "idle");
  });

  it("blast damage is one sword hit", () => {
    assert.equal(BOMB_BLAST_DMG, 1);
  });
});

describe("bomb ball physics", () => {
  it("a dropped bomb stays put on flat ground", () => {
    const s = freshBombBall();
    applyBombCmd(s, "lb", hero, flat);
    applyBombCmd(s, "drop", hero, flat);
    for (let i = 0; i < 300; i++) stepBombBall(s, 1 / 60, flat);
    assert.ok(s.bomb.resting);
    assert.ok(Math.hypot(s.bomb.vx, s.bomb.vz) < 1e-6);
    assert.ok(Math.abs(s.bomb.y - BOMB_HALF) < 1e-6);
  });

  it("a thrown bomb lands and rests on flat ground", () => {
    const s = freshBombBall();
    applyBombCmd(s, "lb", hero, flat);
    applyBombCmd(s, "throw", hero, flat);
    let maxY = 0;
    for (let i = 0; i < 600; i++) { stepBombBall(s, 1 / 60, flat); maxY = Math.max(maxY, s.bomb.y); }
    assert.ok(maxY > 1.9, "arcs up");
    assert.ok(s.bomb.z < -3, "travelled forward");
    assert.ok(s.bomb.resting, "came to rest");
    assert.ok(s.bomb.y >= BOMB_HALF - 1e-6);
  });

  it("rolls downhill on a slope and tumbles", () => {
    const s = freshBombBall();
    applyBombCmd(s, "lb", { ...hero, yaw: Math.PI }, slopeX); // faces +z, drop beside
    applyBombCmd(s, "drop", { ...hero, yaw: Math.PI }, slopeX);
    const x0 = s.bomb.x;
    const r0 = s.bomb.rz;
    for (let i = 0; i < 120; i++) stepBombBall(s, 1 / 60, slopeX);
    assert.ok(s.bomb.x > x0 + 1.5, `rolled downhill: ${s.bomb.x - x0}`);
    assert.ok(Math.abs(s.bomb.rz - r0) > 0.5, "tumbled");
    assert.ok(!s.bomb.resting);
    assert.ok(Math.abs(s.bomb.y - (slopeX(s.bomb.x) + 0.3)) < 0.3, "stays on the slope surface");
  });

  it("rolls the other way on the opposite slope, then stops on the flat below", () => {
    const hill = (x) => (x < 0 ? 20 + 0.3 * x : x < 12 ? 20 - 0.3 * x : 20 - 0.3 * 12);
    const s = freshBombBall();
    const h = { x: -3, y: hill(-3), z: 0, yaw: 0 };
    applyBombCmd(s, "lb", h, hill);
    applyBombCmd(s, "drop", h, hill);
    for (let i = 0; i < 60; i++) stepBombBall(s, 1 / 60, hill);
    assert.ok(s.bomb.x < -3 - 0.5, "rolled toward -x");
    const s2 = freshBombBall();
    applyBombCmd(s2, "lb", { x: 1, y: hill(1), z: 0, yaw: 0 }, hill);
    applyBombCmd(s2, "drop", { x: 1, y: hill(1), z: 0, yaw: 0 }, hill);
    for (let i = 0; i < 60 * 12; i++) stepBombBall(s2, 1 / 60, hill);
    assert.ok(s2.bomb.x > 12, `reached the flat: ${s2.bomb.x}`);
    assert.ok(s2.bomb.resting, "stopped on the flat");
  });
});

describe("xbox bomb buttons", () => {
  it("LB (old bomb button) holds the shield, not a sprint; LS still sprints", () => {
    const h = freshHolds();
    const down = mapPadFrame(emptySample(), sample({ LB: true }), "field", 0, h, false);
    assert.deepEqual(down.actions, [{ type: "shieldBtn", held: true }]);
    const up = mapPadFrame(sample({ LB: true }), sample({}), "field", 50, h, false);
    assert.ok(!types(up).includes("sprint"));
    const ls = mapPadFrame(emptySample(), sample({ LS: true }), "field", 0, freshHolds(), false);
    assert.ok(ls.actions.some((a) => a.type === "sprint" && a.held));
  });

  it("while holding a bomb, RB throws and B drops; otherwise RB / B keep their jobs", () => {
    const held = mapPadFrame(emptySample(), sample({ RB: true }), "field", 0, freshHolds(), false, false, false, true);
    assert.deepEqual(types(held), ["bombThrow"]);
    const b = mapPadFrame(emptySample(), sample({ B: true }), "field", 0, freshHolds(), false, false, false, true);
    assert.deepEqual(types(b), ["bombDrop"]);
    const b2 = mapPadFrame(emptySample(), sample({ B: true }), "field", 0, freshHolds(), false);
    assert.deepEqual(types(b2), ["mountBurst"]);
    const h = freshHolds();
    mapPadFrame(emptySample(), sample({ RB: true }), "field", 0, h, false);
    const tap = mapPadFrame(sample({ RB: true }), sample({}), "field", 100, h, false);
    assert.deepEqual(types(tap), ["cycleItem"]);
  });
});
