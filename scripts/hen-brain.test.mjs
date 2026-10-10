// Chicken state machine (pure): calm loop, sidestep vs flee, cooldowns, home leash, obstacles.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "hen-"));
writeFileSync(join(dir, "h.mjs"), ts.transpileModule(readFileSync("src/game/world3d/henBrain.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { makeHen, stepHen, HEN } = await import(pathToFileURL(join(dir, "h.mjs")).href);
const run = (h, secs, hero, solid = null, dt = 1 / 30) => { const seen = new Set(); let bursts = 0; for (let t = 0; t < secs; t += dt) { stepHen(h, dt, typeof hero === "function" ? hero(t) : hero, solid); seen.add(h.st); bursts += h.burst; } return { seen, bursts }; };

test("calm hens cycle idle/peck/look/step/wander and stay home", () => {
  const h = makeHen(0, 0, 3, 4.2);
  const { seen } = run(h, 120, null);
  for (const s of ["idle", "peck", "look", "wander"]) assert.ok(seen.has(s), s);
  assert.ok(!seen.has("flee") && !seen.has("sidestep"));
  assert.ok(Math.hypot(h.x, h.z) <= 3 * 1.15 + 1e-6);
});

test("slow approach sidesteps, never flees, with a cooldown", () => {
  const h = makeHen(0, 0, 3, 1.3);
  let n = 0, prev = h.st;
  for (let t = 0; t < 4; t += 1 / 30) { stepHen(h, 1 / 30, { x: h.x + 1.2, z: h.z, speed: 2.5, mounted: false }, null); if (h.st === "sidestep" && prev !== "sidestep") n++; prev = h.st; assert.notEqual(h.st, "flee"); }
  assert.ok(n >= 1 && n <= Math.ceil(4 / HEN.sideCool) + 1, `sidesteps ${n}`);
});

test("sprint flees once with feathers; no per-frame retrigger", () => {
  const h = makeHen(0, 0, 3, 2.7);
  const { bursts } = run(h, 1.5, () => ({ x: h.x - 2.5, z: h.z, speed: 14, mounted: false }));
  assert.ok(bursts >= 3 && bursts <= 5, `feathers ${bursts}`);
});

test("fleeing hen stays leashed and obstacles push it out", () => {
  const h = makeHen(0, 0, 3, 9.1);
  const wall = (x, z) => (x > 1 ? { x: 1, z } : null);
  run(h, 20, (t) => ({ x: -1, z: 0, speed: 14, mounted: false }), wall);
  assert.ok(h.x <= 1 + 1e-6);
  assert.ok(Math.hypot(h.x, h.z) <= 3 * 1.7 + 1e-6);
  assert.ok(Number.isFinite(h.x) && Number.isFinite(h.z) && h.hop >= 0);
});
