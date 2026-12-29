// NUM-165 stage 1: archer arrows hit a hero who stands still and miss a hero who keeps walking.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`
const A = await import("./src/game/world3d/soldiers/archerRules.ts");
const B = await import("./src/game/world3d/soldiers/soldierBrain.ts");
const D = await import("./src/game/world3d/soldiers/soldierDefs.ts");
// fly one arrow at a hero who moves sideways at speed v (m/s), starting at (hx, hz)
function shot(dist, v) {
  const a = A.makeArcherArrow(0, 1.35, 0, 0, 1.0, dist);
  const hero = { x: 0, y: 0, z: dist };
  const dt = 1 / 60;
  for (let i = 0; i < 600; i++) {
    a.t += dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    hero.x += v * dt;
    if (A.arrowHitsHero(a, hero)) return "hit";
    if (a.t >= a.T + 0.05) return "miss";
  }
  return "miss";
}
const out = { still8: shot(8, 0), still14: shot(14, 0), walk8: shot(8, 3.2), walk14: shot(14, 3.2), run10: shot(10, 5) };
// brain: an archer in its lane stands, draws, and releases an arrow aimed at the hero's spot at release
const camp = D.CAMPS.find((c) => c.id === "rb1");
const s = B.makeSoldier(camp, 0, 1);
out.archer = s.archer;
out.notArcher = B.makeSoldier(camp, 1, 1).archer;
console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const out = JSON.parse(raw.trim().split("\n").pop());

test("NUM-165: archer arrow hits a standing hero", () => {
  assert.equal(out.still8, "hit");
  assert.equal(out.still14, "hit");
});

test("NUM-165: archer arrow misses a hero who keeps walking or running", () => {
  assert.equal(out.walk8, "miss");
  assert.equal(out.walk14, "miss");
  assert.equal(out.run10, "miss");
});

test("NUM-165: some field soldiers are archers", () => {
  assert.equal(out.archer, true);
  assert.equal(out.notArcher, false);
});
