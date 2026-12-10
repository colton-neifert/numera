// Run 445 SHOP_DOOR_CINE: the stall's door cutscene timeline (3.8 s, two shots, door swings open then shuts by hand).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const src = readFileSync(new URL("../src/game/world3d/shopDoorCine.ts", import.meta.url), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const dir = mkdtempSync(join(tmpdir(), "shopdoor-"));
writeFileSync(join(dir, "m.mjs"), js);
const C = await import(pathToFileURL(join(dir, "m.mjs")).href);

test("about 3-4 s in all, two shots", () => {
  assert.ok(C.SHOP_END >= 3 && C.SHOP_END <= 4);
  assert.equal(C.shopShot(0.5), "out");
  assert.equal(C.shopShot(C.SHOP_OUT_END + 0.1), "in");
});

test("outside: he walks through the door between 0.7 s and the cut", () => {
  assert.equal(C.shopWalkU(0.2), 0);
  assert.ok(C.shopWalkU(1.2) > 0.2 && C.shopWalkU(1.2) < 0.9);
  assert.equal(C.shopWalkU(C.SHOP_OUT_END), 1);
});

test("inside: steps in, turns round to the door, then the leaf swings shut", () => {
  assert.ok(C.shopInsideZ(C.SHOP_OUT_END) > C.shopInsideZ(C.SHOP_IN_STEP[1]), "walks in (z falls)");
  assert.ok(Math.abs(C.shopInsideYaw(C.SHOP_TURN[0] - 0.01)) < 1e-9);
  assert.ok(Math.abs(C.shopInsideYaw(C.SHOP_TURN[1]) - C.SHOP_TURN_YAW) < 1e-9, "turned to face the door");
  assert.ok(Math.abs(C.shopLeafAngle(C.SHOP_OUT_END) - C.SHOP_LEAF_OPEN) < 1e-9, "door open as he steps in");
  assert.ok(C.shopLeafAngle(C.SHOP_CLOSE[0]) > 1.4, "still open when he reaches for it");
  assert.equal(C.shopLeafAngle(C.SHOP_CLOSE[1]), 0, "shut when the push ends");
  assert.equal(C.shopOuterAngle(0.3), 0, "street door still shut before the hand has the knob");
  assert.ok(C.shopOuterAngle(C.SHOP_PULL[1]) > 0.35 && C.shopOuterAngle(C.SHOP_PULL[1]) < 0.45, "the hand pulls it to ~0.4 rad");
  assert.ok(C.shopOuterAngle(C.SHOP_OUT_END) > 1.4, "swung open as he walks in");
  assert.ok(C.shopLeftHand(0.3).reach > 0);
  assert.equal(C.shopLeafAngle(C.SHOP_END), 0);
});

test("the pushing hand reaches out after the turn and comes back by the end", () => {
  assert.equal(C.shopPush(C.SHOP_TURN[0]), 0);
  assert.ok(C.shopPush(C.SHOP_CLOSE[0] + 0.2) > 0.9);
  assert.ok(C.shopPush(C.SHOP_END) < 0.01);
});
