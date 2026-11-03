// Sheep flock (pure): mostly grazing, slow ambles, stays together, shies from fast movement only.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "sheep-"));
const tsOut = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/"\.\/animalCalm"/g, '"./animalCalm.mjs"');
writeFileSync(join(dir, "animalCalm.mjs"), tsOut("src/game/world3d/animalCalm.ts"));
writeFileSync(join(dir, "s.mjs"), tsOut("src/game/world3d/sheepBrain.ts"));
const { makeSheep, stepFlock, SHEEP } = await import(pathToFileURL(join(dir, "s.mjs")).href);
const flock = () => Array.from({ length: 6 }, (_, i) => makeSheep(Math.cos(i) * 3, Math.sin(i) * 3, 0, 0, 5.5, i + 1.3));

test("calm flock grazes most of the time, slow, stays home and apart", () => {
  const f = flock(); let graze = 0, n = 0, vmax = 0;
  for (let t = 0; t < 120; t += 1 / 30) { const p = f.map((s) => [s.x, s.z]); stepFlock(f, 1 / 30, null, null); f.forEach((s, i) => { vmax = Math.max(vmax, Math.hypot(s.x - p[i][0], s.z - p[i][1]) * 30); if (s.st === "graze") graze++; n++; }); }
  assert.ok(graze / n > 0.45, `graze ${graze / n}`);
  assert.ok(vmax < 1.2, `vmax ${vmax}`);
  for (const s of f) assert.ok(Math.hypot(s.x, s.z) <= 5.5 + 1e-6);
});

test("walking hero is ignored; only a long run at the flock makes them shy away", () => {
  const f = flock();
  for (let t = 0; t < 3; t += 1 / 30) stepFlock(f, 1 / 30, { x: 6, z: 0, speed: 3, mounted: false }, null);
  assert.ok(f.every((s) => s.st !== "shy"));
  // Run 177 ANIMAL_CALM: a sprint that starts right beside them is not a chase.
  for (let t = 0; t < 1.5; t += 1 / 30) stepFlock(f, 1 / 30, { x: f[0].x + 2, z: f[0].z, speed: 14, mounted: false }, null);
  assert.ok(f.every((s) => s.st !== "shy"), "close sprint ignored");
  // Unbroken run at 10 m/s from 24 m away.
  let hx = f[0].x + 24;
  const hz = f[0].z;
  let shy = false;
  for (let t = 0; t < 2.2 && !shy; t += 1 / 30) { hx -= 10 / 30; stepFlock(f, 1 / 30, { x: hx, z: hz, speed: 10, mounted: false }, null); shy = f[0].st === "shy"; }
  assert.equal(f[0].st, "shy");
  for (let t = 0; t < 1; t += 1 / 30) stepFlock(f, 1 / 30, { x: hx, z: hz, speed: 0, mounted: false }, null);
  assert.ok(f[0].speed > 0.8 && f[0].speed <= SHEEP.shySpeed + 1e-6);
});
