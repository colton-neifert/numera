import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PAD,
  DEADZONE_MOVE,
  WHEEL_HOLD_MS,
  NAV_FIRST_MS,
  NAV_REPEAT_MS,
  radialDeadzone,
  padMoveFromStick,
  padLookFromStick,
  emptySample,
  freshHolds,
  mapPadFrame,
  xboxHint,
  QUICK_HOLD_MS,
} from "../src/game/padMap.ts";

function sample(buttons = {}, axes = [0, 0, 0, 0]) {
  const pressed = [];
  for (const [k, v] of Object.entries(buttons)) pressed[PAD[k]] = v;
  return { connected: true, buttons: pressed, axes };
}

function types(tick) {
  return tick.actions.map((a) => (a.dir ? `${a.type}:${a.dir}` : a.open != null ? `${a.type}:${a.open}` : a.type));
}

describe("xbox pad mapping", () => {
  it("deadzone kills stick noise", () => {
    const s = radialDeadzone(0.05, 0.04, 0.18);
    assert.equal(s.x, 0);
    assert.equal(s.y, 0);
  });

  it("full left stick still reaches 1 after remap", () => {
    const s = radialDeadzone(-1, 0, 0.18);
    assert.ok(Math.abs(s.x + 1) < 1e-6);
  });

  it("stick left is player-visible left (+steer, same as A)", () => {
    const m = padMoveFromStick(-1, 0);
    assert.ok(m.steer > 0.9, `steer ${m.steer}`);
  });

  it("stick up is forward (+throttle, same as W)", () => {
    const m = padMoveFromStick(0, -1);
    assert.ok(m.throttle > 0.9, `throttle ${m.throttle}`);
  });

  it("right stick right looks right (negative lookX, same as T)", () => {
    const look = padLookFromStick(1, 0);
    assert.ok(look.lookX < -0.7, `lookX ${look.lookX}`);
  });

  it("right stick up looks up (positive lookY)", () => {
    const look = padLookFromStick(0, -1);
    assert.ok(look.lookY > 0.7, `lookY ${look.lookY}`);
  });

  it("right stick noise is deadzoned", () => {
    const look = padLookFromStick(0.05, 0.05);
    assert.equal(look.lookX, 0);
    assert.equal(look.lookY, 0);
  });

  it("standard xbox button indices", () => {
    assert.equal(PAD.A, 0);
    assert.equal(PAD.B, 1);
    assert.equal(PAD.X, 2);
    assert.equal(PAD.Y, 3);
    assert.equal(PAD.LB, 4);
    assert.equal(PAD.RB, 5);
    assert.equal(PAD.LT, 6);
    assert.equal(PAD.RT, 7);
    assert.equal(PAD.MENU, 9);
    assert.equal(PAD.UP, 12);
    assert.equal(PAD.DOWN, 13);
    assert.equal(PAD.LEFT, 14);
    assert.equal(PAD.RIGHT, 15);
  });

  it("run 430 remap: A interacts, Y jumps, X attacks, B bursts on a ride / uses the item", () => {
    const holds = freshHolds();
    const prev = emptySample();
    const curr = sample({ A: true, X: true, B: true, Y: true });
    const tick = mapPadFrame(prev, curr, "field", 0, holds, false);
    assert.deepEqual(new Set(types(tick)), new Set(["aHold", "jump", "attack", "mountBurst"]));
    const up = mapPadFrame(curr, sample({}), "field", 16, holds, false);
    assert.ok(up.actions.some((a) => a.type === "aHold" && !a.held));
  });

  it("run 430 remap: LT held locks on and let go unlocks; Start opens the menu", () => {
    const down = mapPadFrame(emptySample(), sample({ LT: true, MENU: true }), "field", 0, freshHolds(), false);
    assert.ok(down.actions.some((a) => a.type === "lock" && a.held));
    assert.ok(types(down).includes("menu"));
    const up = mapPadFrame(sample({ LT: true }), sample({}), "field", 16, freshHolds(), false);
    assert.ok(up.actions.some((a) => a.type === "lock" && !a.held));
  });

  it("run 430 remap: RT is the bow, a right-stick click holds the shield, LS edges sprint", () => {
    const holds = freshHolds();
    const down = mapPadFrame(emptySample(), sample({ RT: true, RS: true, LS: true }), "field", 0, holds, false);
    assert.ok(down.actions.some((a) => a.type === "bow" && a.held));
    assert.ok(down.actions.some((a) => a.type === "shield" && a.held));
    assert.ok(down.actions.some((a) => a.type === "sprint" && a.held));
    const up = mapPadFrame(sample({ RT: true, RS: true, LS: true }), sample({}), "field", 16, holds, false);
    assert.ok(up.actions.some((a) => a.type === "bow" && !a.held));
    assert.ok(up.actions.some((a) => a.type === "shield" && !a.held));
    assert.ok(up.actions.some((a) => a.type === "sprint" && !a.held));
  });

  it("LB/RB tap cycles items, hold opens the wheel", () => {
    const holds = freshHolds();
    const t0 = mapPadFrame(emptySample(), sample({ RB: true }), "field", 0, holds, false);
    assert.equal(t0.actions.length, 0);
    const tTap = mapPadFrame(sample({ RB: true }), sample({}), "field", 120, holds, false);
    assert.deepEqual(types(tTap), ["cycleItem:1"]);
    assert.equal(tTap.actions[0].dir, 1);

    const h2 = freshHolds();
    mapPadFrame(emptySample(), sample({ RB: true }), "field", 0, h2, false);
    const held = mapPadFrame(sample({ RB: true }), sample({ RB: true }), "field", WHEEL_HOLD_MS + 10, h2, false);
    assert.deepEqual(types(held), ["wheel:true"]);
  });

  it("NUM-245: LB holds the shield (no sprint, no wheel); a left-stick click sprints; D-pad left/right cycle items", () => {
    const h = freshHolds();
    const down = mapPadFrame(emptySample(), sample({ LB: true }), "field", 0, h, false);
    assert.deepEqual(down.actions, [{ type: "shieldBtn", held: true }]);
    const still = mapPadFrame(sample({ LB: true }), sample({ LB: true }), "field", WHEEL_HOLD_MS + 50, h, false);
    assert.deepEqual(types(still), []);
    const up = mapPadFrame(sample({ LB: true }), sample({}), "field", WHEEL_HOLD_MS + 80, h, false);
    assert.deepEqual(up.actions, [{ type: "shieldBtn", held: false }]);
    const lsDown = mapPadFrame(emptySample(), sample({ LS: true }), "field", 0, freshHolds(), false);
    assert.deepEqual(types(lsDown), ["sprint"]);
    // LB + LS together: the bomb press plus the sprint
    const both = mapPadFrame(sample({ LB: true }), sample({ LB: true, LS: true }), "field", 0, freshHolds(), false);
    assert.deepEqual(types(both), ["sprint"]);
    // NUM-54: D-pad taps now act on release (a hold opens the quick-select).
    const hl = freshHolds();
    assert.deepEqual(types(mapPadFrame(emptySample(), sample({ LEFT: true }), "field", 0, hl, false)), []);
    const dl = mapPadFrame(sample({ LEFT: true }), sample({}), "field", 100, hl, false);
    assert.deepEqual(types(dl), ["cycleItem:-1"]);
    const hr = freshHolds();
    mapPadFrame(emptySample(), sample({ RIGHT: true }), "field", 0, hr, false);
    const dr = mapPadFrame(sample({ RIGHT: true }), sample({}), "field", 100, hr, false);
    assert.deepEqual(types(dr), ["cycleItem:1"]);
  });

  it("menu: D-pad and left stick navigate, A confirms, B goes back, Start closes", () => {
    const holds = freshHolds();
    const dpad = mapPadFrame(emptySample(), sample({ DOWN: true, A: true, B: true, MENU: true }), "menu", 0, holds, false);
    const set = new Set(types(dpad));
    assert.ok(set.has("nav:down"));
    assert.ok(set.has("confirm"));
    assert.ok(set.has("back"));
    assert.ok(set.has("menu"));

    const h2 = freshHolds();
    const stick = mapPadFrame(emptySample(), sample({}, [0.9, 0, 0, 0]), "menu", 0, h2, false);
    // +steer is left (stick right is negative steer... wait: padMoveFromStick(0.9, 0) is steer: -0.9, so right)
    // navDirFrom: steer > 0.55 is left, steer < -0.55 is right.
    assert.deepEqual(types(stick), ["nav:right"]);
  });

  it("menu: held D-pad repeats after a delay, not every frame", () => {
    const holds = freshHolds();
    const down = sample({ DOWN: true });
    const first = mapPadFrame(emptySample(), down, "menu", 0, holds, false);
    assert.deepEqual(types(first), ["nav:down"]);
    const mid = mapPadFrame(down, down, "menu", 100, holds, false);
    assert.deepEqual(types(mid), []);
    const again = mapPadFrame(down, down, "menu", NAV_FIRST_MS + NAV_REPEAT_MS, holds, false);
    assert.deepEqual(types(again), ["nav:down"]);
    const tooSoon = mapPadFrame(down, down, "menu", NAV_FIRST_MS + NAV_REPEAT_MS + 20, holds, false);
    assert.deepEqual(types(tooSoon), []);
  });

  it("menu mode does not fire jump, attack, or burst", () => {
    const tick = mapPadFrame(emptySample(), sample({ A: true, X: true, B: true, Y: true }), "menu", 0, freshHolds(), false);
    const t = types(tick);
    assert.ok(!t.includes("interact"));
    assert.ok(!t.includes("attack"));
    assert.ok(!t.includes("mountBurst"));
    assert.ok(!t.includes("useItem"));
    assert.ok(t.includes("confirm"));
    assert.ok(t.includes("back"));
  });

  it("a disconnected pad yields no movement", () => {
    const tick = mapPadFrame(emptySample(), emptySample(), "field", 0, freshHolds(), false);
    assert.equal(tick.move.steer, 0);
    assert.equal(tick.move.throttle, 0);
    assert.equal(tick.used, false);
  });

  it("xboxHint rewrites keyboard prompts", () => {
    assert.equal(xboxHint("Hit F to talk"), "Press A to talk");
    assert.equal(xboxHint("press V"), "press X");
    assert.match(xboxHint("W / S or up / down · A or Space to pick"), /D-pad/);
    assert.match(xboxHint("Hold R"), /RS/);
  });

  it("DEADZONE_MOVE is the documented 0.18", () => {
    assert.equal(DEADZONE_MOVE, 0.18);
  });
});

describe("NUM-54 D-pad quick-select", () => {
  it("holding up / right / down / left opens melee / shields / arrows / bows", () => {
    for (const [btn, cat] of [["UP", "melee"], ["RIGHT", "shield"], ["DOWN", "arrow"], ["LEFT", "bow"]]) {
      const h = freshHolds();
      mapPadFrame(emptySample(), sample({ [btn]: true }), "field", 0, h, false);
      const mid = mapPadFrame(sample({ [btn]: true }), sample({ [btn]: true }), "field", 150, h, false);
      assert.deepEqual(types(mid), []);
      const held = mapPadFrame(sample({ [btn]: true }), sample({ [btn]: true }), "field", QUICK_HOLD_MS + 5, h, false);
      assert.equal(held.actions.length, 1);
      assert.equal(held.actions[0].type, "quick");
      assert.equal(held.actions[0].open, true);
      assert.equal(held.actions[0].cat, cat);
      // letting go equips (paused = menu mode)
      const up = mapPadFrame(sample({ [btn]: true }), sample({}), "menu", QUICK_HOLD_MS + 200, h, false, true);
      assert.deepEqual(up.actions, [{ type: "quick", open: false, pick: true }]);
    }
  });

  it("a short D-pad down tap still sits on release; a hold does not sit", () => {
    const h = freshHolds();
    mapPadFrame(emptySample(), sample({ DOWN: true }), "field", 0, h, false);
    assert.deepEqual(types(mapPadFrame(sample({ DOWN: true }), sample({}), "field", 120, h, false)), ["sit"]);
    const h2 = freshHolds();
    mapPadFrame(emptySample(), sample({ DOWN: true }), "field", 0, h2, false);
    mapPadFrame(sample({ DOWN: true }), sample({ DOWN: true }), "field", QUICK_HOLD_MS + 5, h2, false);
    mapPadFrame(sample({ DOWN: true }), sample({}), "menu", QUICK_HOLD_MS + 100, h2, false, true);
    assert.deepEqual(types(mapPadFrame(sample({}), sample({}), "field", QUICK_HOLD_MS + 120, h2, false)), []);
  });

  it("while open: stick right scrolls, B closes without picking", () => {
    const h = freshHolds();
    mapPadFrame(emptySample(), sample({ UP: true }), "field", 0, h, false);
    mapPadFrame(sample({ UP: true }), sample({ UP: true }), "field", QUICK_HOLD_MS + 5, h, false);
    const sc = mapPadFrame(sample({ UP: true }), sample({ UP: true }, [0.9, 0, 0, 0]), "menu", QUICK_HOLD_MS + 20, h, false, true);
    assert.deepEqual(sc.actions, [{ type: "quickScroll", dir: 1 }]);
    const b = mapPadFrame(sample({ UP: true }), sample({ UP: true, B: true }), "menu", QUICK_HOLD_MS + 40, h, false, true);
    assert.deepEqual(b.actions, [{ type: "quick", open: false, pick: false }]);
  });

  it("the hold-RB wheel still opens", () => {
    const h = freshHolds();
    mapPadFrame(emptySample(), sample({ RB: true }), "field", 0, h, false);
    assert.deepEqual(types(mapPadFrame(sample({ RB: true }), sample({ RB: true }), "field", WHEEL_HOLD_MS + 10, h, false)), ["wheel:true"]);
  });
});
