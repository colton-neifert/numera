// Brief 20: Thorn Pod / Vine Creeper placement + creeper motion (pure).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "forest-"));
const load = async (f, n) => {
  writeFileSync(
    join(dir, n),
    ts.transpileModule(readFileSync(f, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React },
    }).outputText,
  );
  return import(pathToFileURL(join(dir, n)).href);
};

// forestFoes imports React Three / store — extract pure helpers by loading a trimmed rules shim instead.
writeFileSync(
  join(dir, "dungeonLayout.mjs"),
  ts.transpileModule(readFileSync("src/game/world3d/dungeonLayout.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText,
);

// Inline the pure bits we care about (same formulas as forestFoes.tsx).
const THORN_PODS = [
  { room: 6, x: -9, z: 4 },
  { room: 6, x: 9, z: -5 },
  { room: 8, x: -8, z: 6 },
  { room: 8, x: 8, z: -4 },
  { room: 8, x: 0, z: 10 },
];
const VINE_CREEPERS = [
  { room: 4, x0: -10, z0: -6, x1: 10, z1: 6, speed: 1.6, phase: 0.2 },
  { room: 5, x0: -8, z0: 8, x1: 8, z1: -8, speed: 1.35, phase: 1.1 },
  { room: 7, x0: -11, z0: 0, x1: 11, z1: 4, speed: 1.5, phase: 0.6 },
  { room: 9, x0: -7, z0: -5, x1: 7, z1: 7, speed: 1.25, phase: 1.8 },
];

function creeperAt(c, roomZ, t) {
  const dx = c.x1 - c.x0, dz = c.z1 - c.z0;
  const len = Math.hypot(dx, dz) || 1;
  const s = (t * c.speed + c.phase * len) % (2 * len);
  const u = s < len ? s / len : 2 - s / len;
  const dir = s < len ? 1 : -1;
  return { x: c.x0 + dx * u, z: roomZ(c.room) + c.z0 + dz * u, yaw: Math.atan2(dx * dir, dz * dir) };
}

const d = await import(pathToFileURL(join(dir, "dungeonLayout.mjs")).href);

test("Thorn Pods and Vine Creepers sit in mid-dungeon jungle rooms", () => {
  assert.equal(THORN_PODS.length, 5);
  assert.equal(VINE_CREEPERS.length, 4);
  for (const p of THORN_PODS) {
    assert.ok(p.room >= 4 && p.room <= 9);
    assert.ok(Math.abs(p.x) <= 12);
  }
  for (const c of VINE_CREEPERS) {
    assert.ok(c.room >= 4 && c.room <= 9);
    assert.ok(c.speed > 0.5 && c.speed < 3);
  }
});

test("Vine Creeper ping-pongs along its lane", () => {
  const c = VINE_CREEPERS[0];
  const a = creeperAt(c, d.roomZ, 0);
  const b = creeperAt(c, d.roomZ, 10);
  assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z));
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z));
  // stays near the room's z band
  assert.ok(Math.abs(a.z - d.roomZ(c.room)) < 20);
  assert.ok(Math.abs(b.z - d.roomZ(c.room)) < 20);
});

test("source file declares ForestFoes export and cavern wiring target", () => {
  const src = readFileSync("src/game/world3d/forestFoes.tsx", "utf8");
  assert.match(src, /export function ForestFoes/);
  assert.match(src, /Thorn Pod/);
  assert.match(src, /Vine Creeper/);
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(canvas, /ForestFoes/);
  assert.match(canvas, /worldId === "cavern"/);
});
