import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LABEL_MAX, LABEL_MS, countsOf, labelAlpha, labelText, pickupChanges } from "../src/game/pickupLabels.ts";

test("picking up apples shows 'Apple x' with how many he has; using them shows nothing", () => {
  const a = countsOf({ apples: 2 });
  const b = countsOf({ apples: 3 });
  const l = pickupChanges(a, b, 1000, []);
  assert.equal(l.length, 1);
  assert.equal(labelText(l[0]), "Apple x3");
  assert.equal(pickupChanges(b, a, 1100, l).length, 1, "eating does not add a label");
});

test("labels stack, the same item updates instead of doubling, and the stack is capped", () => {
  let l = pickupChanges(countsOf({}), countsOf({ apples: 1 }), 0, []);
  l = pickupChanges(countsOf({ apples: 1 }), countsOf({ apples: 1, rocks: 2 }), 100, l);
  assert.deepEqual(l.map(labelText), ["Apple x1", "Rock x2"]);
  l = pickupChanges(countsOf({ apples: 1, rocks: 2 }), countsOf({ apples: 2, rocks: 2 }), 200, l);
  assert.deepEqual(l.map(labelText), ["Rock x2", "Apple x2"]);
  let prev = countsOf({ apples: 2, rocks: 2 });
  for (const k of ["mushrooms", "wood", "arrows", "bombs"]) {
    const next = { ...prev, [k]: 1 };
    l = pickupChanges(prev, next, 300, l);
    prev = next;
  }
  assert.ok(l.length <= LABEL_MAX);
});

test("a label stays a moment, then fades out", () => {
  const l = { id: 1, key: "apples", name: "Apple", count: 3, at: 0 };
  assert.equal(labelAlpha(l, 500), 1);
  const mid = labelAlpha(l, LABEL_MS - 300);
  assert.ok(mid > 0 && mid < 1);
  assert.equal(labelAlpha(l, LABEL_MS), 0);
});

test("the labels are mounted on the play screen", () => {
  const src = readFileSync(new URL("../src/game/screens/OverworldScreen.tsx", import.meta.url), "utf8");
  assert.ok(src.includes("<PickupLabels />"));
});
