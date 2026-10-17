// Run 71: villager talking gestures follow the line's mood, ease in, and stay small.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "talkg-"));
writeFileSync(join(dir, "t.mjs"), ts.transpileModule(readFileSync("src/game/world3d/talkGesture.ts", "utf8").replace(/^import type .*$/m, ""), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { gestureFor, talkPose, isYes } = await import(pathToFileURL(join(dir, "t.mjs")).href);

test("gesture follows the line", () => {
  assert.equal(gestureFor("I miss her.", "sad"), "chest");
  assert.equal(gestureFor("Wolves! I am scared.", "worried"), "clasp");
  assert.equal(gestureFor("Hooray!!", "excited"), "open");
  assert.equal(gestureFor("The cave is north of the pond.", null), "point");
  assert.equal(gestureFor("Bread is two coins.", null), "explain");
  assert.ok(isYes("Yes, that is right.") && !isYes("Maybe."));
});

test("eases in from rest and stays subtle", () => {
  for (const k of ["explain", "open", "chest", "point", "clasp", "shake"]) {
    const a = talkPose(k, 0, 0);
    assert.ok(Math.abs(a.rArm[0] - 0.08) < 1e-9 && Math.abs(a.head[0]) < 0.17, k + " starts at rest");
    for (let t = 0.4; t < 6; t += 0.13) {
      const p = talkPose(k, t, 1.3, true);
      assert.ok(p.rArm[0] < 1.35 && p.rArm[0] > -0.3, k + " arm stays below the shoulder " + p.rArm[0]);
      assert.ok(Math.abs(p.head[0]) < 0.2 && Math.abs(p.head[1]) < 0.25, k + " small head moves");
    }
  }
  // it actually moves on beats
  const xs = Array.from({ length: 40 }, (_, i) => talkPose("explain", 0.5 + i * 0.05).rFore[0]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.1, "beats");
});

// Run 87: the rig faces -z (nose, toes and belt buckle are on -z). Forward kinematics of the arm chain (shoulder ->
// elbow 0.28 down -> hand 0.262 down, three.js Euler XYZ) must put each gesturing hand in FRONT of the shoulder.
const rot = ([x, y, z], [a, b, c]) => {
  // R = Rx(a) * Ry(b) * Rz(c), applied to v.
  let [vx, vy, vz] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c), z];
  [vx, vz] = [vx * Math.cos(b) + vz * Math.sin(b), -vx * Math.sin(b) + vz * Math.cos(b)];
  [vy, vz] = [vy * Math.cos(a) - vz * Math.sin(a), vy * Math.sin(a) + vz * Math.cos(a)];
  return [vx, vy, vz];
};
const hand = (arm, fore) => { const f = rot([0, -0.262, 0], fore); return rot([f[0], f[1] - 0.28, f[2]], arm); };

test("gesturing hands come forward toward the listener, not behind the body", () => {
  const both = new Set(["open", "clasp"]);
  for (const k of ["explain", "open", "chest", "point", "clasp", "shake"]) {
    for (let t = 0.6; t < 4; t += 0.17) {
      const p = talkPose(k, t, 0.7);
      const r = hand(p.rArm, p.rFore);
      assert.ok(r[2] < -0.08, `${k} right hand in front (z ${r[2].toFixed(2)})`);
      if (both.has(k)) { const l = hand(p.lArm, p.lFore); assert.ok(l[2] < -0.08, `${k} left hand in front (z ${l[2].toFixed(2)})`); }
      // and never swung behind the back
      assert.ok(hand(p.lArm, p.lFore)[2] < 0.12, `${k} left hand not behind`);
    }
  }
});
