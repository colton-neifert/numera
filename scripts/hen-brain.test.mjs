// Chicken state machine (pure): calm loop, sidestep vs flee, cooldowns, home leash, obstacles.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "hen-"));
const tsOut = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/"\.\/animalCalm"/g, '"./animalCalm.mjs"');
writeFileSync(join(dir, "animalCalm.mjs"), tsOut("src/game/world3d/animalCalm.ts"));
writeFileSync(join(dir, "h.mjs"), tsOut("src/game/world3d/henBrain.ts"));
const { makeHen, stepHen, HEN } = await import(pathToFileURL(join(dir, "h.mjs")).href);
const run = (h, secs, hero, solid = null, dt = 1 / 30) => { const seen = new Set(); let bursts = 0; for (let t = 0; t < secs; t += dt) { stepHen(h, dt, typeof hero === "function" ? hero(t) : hero, solid); seen.add(h.st); bursts += h.burst; } return { seen, bursts }; };

test("calm hens cycle idle/peck/look/step/wander and stay home", () => {
  const h = makeHen(0, 0, 3, 4.2);
  const { seen } = run(h, 120, null);
  for (const s of ["idle", "peck", "look", "wander"]) assert.ok(seen.has(s), s);
  assert.ok(!seen.has("flee") && !seen.has("sidestep"));
  assert.ok(Math.hypot(h.x, h.z) <= 3 * 1.15 + 1e-6);
});

test("walking up never spooks a hen; a bump only shuffles it aside", () => {
  const h = makeHen(0, 0, 3, 1.3);
  // walk straight in from 8 m and stand beside it (Run 177 ANIMAL_CALM)
  let hx = 8, flee = 0, side = 0;
  for (let t = 0; t < 6; t += 1 / 30) { hx = Math.max(h.x + 0.9, hx - 3.5 / 30); stepHen(h, 1 / 30, { x: hx, z: h.z, speed: 3.5, mounted: false }, null); if (h.st === "flee") flee++; if (h.st === "sidestep") side++; }
  assert.equal(flee, 0, "walk-up flee frames");
  assert.equal(side, 0, "standing beside it");
  const h2 = makeHen(0, 0, 3, 2.2);
  for (let t = 0; t < 1; t += 1 / 30) { stepHen(h2, 1 / 30, { x: h2.x + 0.4, z: h2.z, speed: 2, mounted: false }, null); assert.notEqual(h2.st, "flee"); }
});

test("a close sprint is ignored; only an unbroken run from afar makes it flee, at a hen pace", () => {
  const h = makeHen(0, 0, 3, 2.7);
  const { seen } = run(h, 1.5, () => ({ x: h.x - 2.5, z: h.z, speed: 14, mounted: false }));
  assert.ok(!seen.has("flee"), "close sprint");
  const h2 = makeHen(0, 0, 3, 2.7);
  let hx = -24, bursts = 0, vmax = 0, fled = false;
  for (let t = 0; t < 3; t += 1 / 30) {
    hx = Math.min(hx + 11 / 30, h2.x - 1.2);
    const px = h2.x, pz = h2.z;
    stepHen(h2, 1 / 30, { x: hx, z: h2.z, speed: 11, mounted: false }, null);
    bursts += h2.burst; fled ||= h2.st === "flee";
    vmax = Math.max(vmax, Math.hypot(h2.x - px, h2.z - pz) * 30);
  }
  assert.ok(fled, "long run flees");
  assert.ok(bursts >= 3 && bursts <= 5, `feathers ${bursts}`);
  assert.ok(vmax <= HEN.fleeSpeed + 1e-6 && HEN.fleeSpeed <= 3, `pace ${vmax}`);
});

test("a forced scare (sword) still flees at once", () => {
  const h = makeHen(0, 0, 3, 5.5);
  stepHen(h, 0, { x: 1, z: 0, speed: 99, mounted: false }, null);
  assert.equal(h.st, "flee");
});

test("fleeing hen stays leashed and obstacles push it out", () => {
  const h = makeHen(0, 0, 3, 9.1);
  const wall = (x, z) => (x > 1 ? { x: 1, z } : null);
  run(h, 20, (t) => ({ x: -1, z: 0, speed: 99, mounted: false }), wall);
  assert.ok(h.x <= 1 + 1e-6);
  assert.ok(Math.hypot(h.x, h.z) <= 3 * 1.7 + 1e-6);
  assert.ok(Number.isFinite(h.x) && Number.isFinite(h.z) && h.hop >= 0);
});
