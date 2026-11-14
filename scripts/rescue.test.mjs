import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/game/rescue.ts";

test("every temple gives exactly one clue, key or tool", () => {
  const worlds = R.RESCUE_STEPS.map((s) => s.world);
  assert.equal(new Set(worlds).size, worlds.length);
  for (const s of R.RESCUE_STEPS) {
    assert.ok(["clue", "key", "tool"].includes(s.kind));
    assert.ok(s.item && s.found && s.why);
    assert.ok(s.found.length < 140 && s.why.length < 140, s.world);
  }
});
test("goal starts with the opening and moves forward", () => {
  assert.equal(R.rescueGoal([]), R.OPENING_GOAL);
  assert.match(R.rescueGoal(["crater"]), /1 of 14/);
  assert.match(R.rescueGoal(["vault"]), /rescued/);
});
test("entrance hint only before the place is cleared", () => {
  assert.ok(R.entranceLine("marsh", []));
  assert.equal(R.entranceLine("marsh", ["marsh"]), null);
  assert.equal(R.entranceLine("meadow", []), null);
});
test("found line names the item", () => {
  assert.match(R.foundLine("lake"), /Blue Key/);
});
test("touching a temple pickup counts the step before the temple is cleared", () => {
  assert.equal(R.foundSteps([]).length, 0);
  assert.equal(R.foundSteps([], { [R.pickupKey("marsh")]: 1 }).length, 1);
  assert.equal(R.foundSteps(["marsh"], { [R.pickupKey("marsh")]: 1 }).length, 1);
  assert.match(R.rescueGoal([], { [R.pickupKey("crater")]: 1 }), /1 of 14/);
  assert.match(R.pickupLine("cavern"), /Sun Key/);
  assert.equal(R.pickupLine("meadow"), "");
});
test("door tease names the kind of thing inside, only until it is found", () => {
  assert.match(R.gateTease("marsh", []), /clue for Pip/);
  assert.match(R.gateTease("cavern", []), /key for Pip/);
  assert.equal(R.gateTease("marsh", ["marsh"]), null);
  assert.equal(R.gateTease("marsh", [], { [R.pickupKey("marsh")]: 1 }), null);
  assert.equal(R.gateTease("meadow", []), null);
});

test("opening and end name the Far Tower and the shadow dragon", () => {
  assert.match(R.OPENING_GOAL, /exploring alone/);
  assert.match(R.OPENING_GOAL, /shadow dragon/);
  assert.match(R.OPENING_GOAL, /big tower/);
  assert.match(R.OPENING_GOAL, /middle of Numera Field/);
  assert.match(R.OPENING_GOAL, /red hair/);
  assert.match(R.OPENING_GOAL, /freckles/);
  assert.match(R.OPENING_GOAL, /red scarf/);
  assert.match(R.foundLine("marsh"), /middle of the Field/);
  assert.match(R.foundLine("keep"), /middle of the Field/);
  assert.match(R.rescueGoal(["vault"]), /rescued/);
  assert.match(R.rescueGoal(["vault"]), /Far Tower/);
  assert.match(R.foundLine("vault"), /Far Tower/);
  assert.match(R.entranceLine("vault", []), /shadow dragon/);
});
test("clues include Pip's notes, drawings, hat and scarf", () => {
  const items = R.RESCUE_STEPS.map((s) => s.item).join(" | ");
  assert.match(items, /Scarf/);
  assert.match(items, /Hat/);
  assert.match(items, /Note/);
  assert.match(items, /Drawing/);
});
test("no temple line says Pip was taken or captured", () => {
  const blob = [R.OPENING_GOAL, ...R.RESCUE_STEPS.flatMap((s) => [s.found, s.why, s.item])].join("\n");
  assert.equal(/\b(taken|captured|caged|kidnapped)\b/i.test(blob), false);
});
