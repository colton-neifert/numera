// Footstep and hoof scheduling (pure): no steps at rest, cadence follows the gait.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "sfx-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/sfxSched.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const s = await import(pathToFileURL(join(dir, "s.mjs")).href);
const TAU = Math.PI * 2;

const run = (fn, cycles, steps = 400) => {
  let n = 0;
  for (let i = 0; i < steps; i++) n += fn((i / steps) * cycles * TAU, ((i + 1) / steps) * cycles * TAU);
  return n;
};

test("no footsteps when standing still or pushing a wall", () => {
  assert.equal(run((a, b) => s.footContacts(a, b, 0), 3), 0);
  assert.equal(run((a, b) => s.footContacts(a, b, 0.3), 3), 0);
  assert.equal(s.footContacts(1, 1, 5), 0);
  assert.equal(s.footContacts(NaN, 2, 5), 0);
});

test("two foot contacts per gait cycle (one per leg), at full forward swing", () => {
  assert.equal(run((a, b) => s.footContacts(a, b, 5), 5), 10);
  assert.equal(s.footContacts(Math.PI / 2 - 0.01, Math.PI / 2 + 0.01, 5), 1);
  assert.equal(s.footContacts(0.1, 1.0, 5), 0);
});

test("hoofbeats per stride match each gait (walk 4, trot 2, gallop 3)", () => {
  for (const [g, want] of [["walk", 4], ["trot", 2], ["gallop", 3]]) {
    const n = run((a, b) => s.hoofHits(a, b, g, 6).length, 6);
    assert.equal(n, want * 6, g);
  }
});

test("gallop is a 3-beat cluster then a suspension", () => {
  const p = s.HOOF_PATTERN.gallop.map((h) => h.at);
  assert.equal(p.length, 3);
  assert.ok(p[2] < 0.5, "suspension is the second half of the stride");
});

test("no hoofbeats standing, backwards or after a NaN; a hitch never bursts", () => {
  assert.equal(s.hoofHits(0, 10, "walk", 0).length, 0);
  assert.equal(s.hoofHits(5, 4, "walk", 6).length, 0);
  assert.equal(s.hoofHits(NaN, 4, "walk", 6).length, 0);
  assert.ok(s.hoofHits(0, 50 * TAU, "walk", 6).length <= 5);
});

test("gait from speed, landing scales with fall, steps vary but stay gentle", () => {
  assert.equal(s.gaitFor(2), "walk");
  assert.equal(s.gaitFor(8), "trot");
  assert.equal(s.gaitFor(16), "gallop");
  assert.ok(s.landIntensity(3) < s.landIntensity(15));
  assert.ok(s.landIntensity(100) <= 1.5);
  const a = s.stepVoice("grass", 1), b = s.stepVoice("grass", 1);
  assert.notDeepEqual(a, b);
  // Run 53: with the same random draw, the right foot is darker and softer than the left.
  const fixed = () => 0.5;
  const L = s.stepVoice("stone", 1, fixed, -1), R = s.stepVoice("stone", 1, fixed, 1);
  assert.ok(R.bp < L.bp && R.lp < L.lp && R.gain < L.gain);
  for (const k of ["grass", "dirt", "stone", "wood", "snow", "water", "dungeon"]) for (let i = 0; i < 50; i++) assert.ok(s.stepVoice(k, 1.6).gain <= 0.16, k);
});
