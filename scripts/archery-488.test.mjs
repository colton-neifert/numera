// Run 488 ARCHERY (Kal's weapons wishlist): targets near villages; arrows stick in targets, trees and soft ground,
// break on rock, bounce off metal; walk over them to pick them back up.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "arch488-"));
const js = ts.transpileModule(readFileSync("src/game/world3d/archery.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "archery.mjs"), js);
const A = await import(pathToFileURL(join(dir, "archery.mjs")).href);
const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const sol = readFileSync("src/game/world3d/soldiers/Soldiers.tsx", "utf8");
const range = readFileSync("src/game/world3d/ArcheryRange.tsx", "utf8");

test("targets stand near Oakstead and Old Green, far from the castle", () => {
  assert.ok(A.ARCHERY_TARGETS.length >= 4);
  const near = (x, z, r) => A.ARCHERY_TARGETS.filter((t) => Math.hypot(t.x - x, t.z - z) < r).length;
  assert.ok(near(100, -300, 30) >= 2, "Oakstead (bottom road)");
  assert.ok(near(2, -96, 62) >= 2, "Old Green");
  for (const t of A.ARCHERY_TARGETS) assert.ok(Math.hypot(t.x, t.z - 96) > 180, t.id + " too near the castle");
});

test("stick in targets, wood and soft ground; break on stone and water; bounce off metal", () => {
  assert.equal(A.arrowLanding("target"), "stick");
  assert.equal(A.arrowLanding("wood"), "stick");
  assert.equal(A.arrowLanding("soft"), "stick");
  assert.equal(A.arrowLanding("stone"), "break");
  assert.equal(A.arrowLanding("water"), "break");
  assert.equal(A.arrowLanding("metal"), "bounce");
  assert.equal(A.groundSurface(0.1, "grass", false), "soft");
  assert.equal(A.groundSurface(0.1, "dirt", false), "soft");
  assert.equal(A.groundSurface(0.9, "grass", false), "stone", "steep cliff is rock");
  assert.equal(A.groundSurface(0.1, "grass", true), "stone", "boulder");
  assert.equal(A.groundSurface(0.1, "stone", false), "stone");
});

test("the straw face catches arrows inside its rings only", () => {
  const t = { id: "t", x: 0, z: 0, yaw: 0 };
  assert.ok(A.inTargetFace(t, 0, A.TARGET_Y, 0, 0) === 0, "bullseye");
  assert.ok(A.inTargetFace(t, 0.4, A.TARGET_Y, 0.05, 0) > 0.6);
  assert.equal(A.inTargetFace(t, 0.7, A.TARGET_Y, 0, 0), -1, "beside it");
  assert.equal(A.inTargetFace(t, 0, A.TARGET_Y, 0.5, 0), -1, "in front of it");
  const w = { id: "w", x: 5, z: 5, yaw: -Math.PI / 2 };
  assert.ok(A.inTargetFace(w, 5.05, A.TARGET_Y + 1, 5.3, 1) > 0, "turned target, raised ground");
});

test("walk-over pickup and a cap on arrows left lying around", () => {
  const l = [];
  for (let i = 0; i < A.STUCK_MAX + 5; i++) A.addStuck(l, { x: i, y: 0, z: 0, dx: 0, dy: -1, dz: 0, on: "ground", t: i });
  assert.equal(l.length, A.STUCK_MAX);
  assert.equal(l[0].x, 5, "oldest go first");
  const pick = A.arrowsInReach([{ x: 0.5, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }, { x: 0.2, y: 1.2, z: 0 }, { x: 0, y: 5, z: 0 }], 0, 0, 0);
  assert.deepEqual(pick, [2, 0], "nearest first; target-height arrows count; not ones far above");
});

test("a bounce turns the arrow back, slows it and pops it up", () => {
  const v = A.bounceVel(10, 0, 0, -1, 0);
  assert.ok(v.vx < 0 && Math.abs(v.vx) < 5 && v.vy > 1);
});

test("wired: flight checks targets and trees, landings settle, metal shields bounce, one instanced mesh", () => {
  assert.ok(wc.includes("arrowMeetsProp(a, px, py, pz)"));
  assert.ok(wc.includes("settleArrow(a, px, py, pz"));
  assert.ok(wc.includes("<ArcheryRange />"));
  assert.ok(sol.includes("metalShieldStops(s, a.vx, a.vz)") && sol.includes("bounceArrow("));
  assert.ok(range.includes("<instancedMesh"));
  assert.ok(range.includes("addArrows(1)"));
});
