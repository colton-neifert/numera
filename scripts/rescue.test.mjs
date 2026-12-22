import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
// Run 234: rescue.ts imports the 8-temple plan, so transpile both into a temp dir (node can't resolve "./templePlan").
const dir = mkdtempSync(join(tmpdir(), "rescue-"));
const tp = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "templePlan.mjs"), tp("src/game/templePlan.ts"));
writeFileSync(join(dir, "rescue.mjs"), tp("src/game/rescue.ts").replace(/from "\.\/templePlan"/g, 'from "./templePlan.mjs"'));
const R = await import(pathToFileURL(join(dir, "rescue.mjs")).href);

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
  assert.match(R.rescueGoal(["grove"]), /1 of 8/);
  // Run 234: Crown Cave no longer finds Pip; the ending is quests.foundPip (Far Tower).
  assert.doesNotMatch(R.rescueGoal(["vault"]), /rescued/);
  assert.match(R.rescueGoal(["vault"], { foundPip: 1 }), /reached the top of the Far Tower/);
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
  assert.match(R.rescueGoal([], { [R.pickupKey("crater")]: 1 }), /1 of 8/);
  assert.match(R.pickupLine("cavern"), /Sun Key/);
  assert.equal(R.pickupLine("meadow"), "");
});
test("door tease names the kind of thing inside, only until it is found", () => {
  assert.match(R.gateTease("marsh", []), /clue on the jewel trail/);
  assert.match(R.gateTease("cavern", []), /key on the jewel trail/);
  assert.equal(R.gateTease("marsh", ["marsh"]), null);
  assert.equal(R.gateTease("marsh", [], { [R.pickupKey("marsh")]: 1 }), null);
  assert.equal(R.gateTease("meadow", []), null);
});

test("opening and end name the Three Jewels, the trap door and the Far Tower (NUM-128: no Pip, no dragon)", () => {
  assert.match(R.OPENING_GOAL, /Three Jewels/);
  assert.match(R.OPENING_GOAL, /trap door/);
  assert.match(R.OPENING_GOAL, /Book of True Names/);
  assert.match(R.OPENING_GOAL, /Malverak/);
  assert.doesNotMatch(R.OPENING_GOAL, /\bPip\b|dragon|Onyx/i);
  assert.match(R.foundLine("marsh"), /jewels/i);
  assert.match(R.foundLine("keep"), /trap door/);
  assert.match(R.rescueGoal([], { foundPip: 1 }), /reached the top of the Far Tower/);
  assert.match(R.rescueGoal([], { foundPip: 1 }), /Far Tower/);
  assert.match(R.FAR_TOWER_STEP.found, /Far Tower/);
  assert.match(R.foundLine("vault"), /trap door/);
  assert.doesNotMatch(R.entranceLine("vault", []) ?? "", /\bPip\b/);
});
test("clues include old notes, drawings and map scraps (NUM-128: none of Pip's things)", () => {
  const items = [...R.RESCUE_STEPS, ...R.EXTRA_STEPS].map((s) => s.item).join(" | ");
  assert.match(items, /Map/);
  assert.match(items, /Lantern/);
  assert.doesNotMatch(items, /\bPip\b/);
  assert.match(items, /Note/);
  assert.match(items, /Drawing/);
});
test("no temple line says Pip was taken or captured", () => {
  const blob = [R.OPENING_GOAL, ...[...R.RESCUE_STEPS, ...R.EXTRA_STEPS].flatMap((s) => [s.found, s.why, s.item])].join("\n");
  assert.equal(/\b(taken|captured|caged|kidnapped)\b/i.test(blob), false);
});

test("run 234: the 8 temples in Payton's order, the 6 dropped ones are extras", () => {
  assert.deepEqual(R.RESCUE_STEPS.map((s) => s.world), ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"]);
  assert.deepEqual(R.EXTRA_STEPS.map((s) => s.world).sort(), ["echo", "fen", "hollow", "keep", "vault", "waste"]);
  for (const s of R.EXTRA_STEPS) {
    assert.ok(R.isExtraStep(s.world));
    assert.match(R.gateTease(s.world, []), /not needed/);
    assert.ok(R.pickupLine(s.world).includes(s.item));
  }
  // No step (main or extra) says Pip was found except the Far Tower ending.
  for (const s of [...R.RESCUE_STEPS, ...R.EXTRA_STEPS]) assert.doesNotMatch(s.found, /You found Pip/);
  assert.equal(R.rescueDone(["vault"]), false);
  assert.equal(R.rescueDone([], { foundPip: 1 }), true);
});
test("run 234: found line names the next temple; all 8 points to the Far Tower", () => {
  assert.match(R.foundLine("grove", []), /Next: Sun Hollow/);
  assert.match(R.foundLine("cavern", ["grove"]), /Next: Blue Lake/);
  const seven = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge"];
  assert.match(R.foundLine("spire", seven), /All 8 temples are done/);
  assert.match(R.rescueGoal([...seven, "spire"]), /All 8 temples are done/);
  assert.match(R.rescueGoal(["grove"]), /Next: Sun Hollow/);
  // Extras never claim a next step.
  assert.doesNotMatch(R.foundLine("waste", []), /Next:/);
});
