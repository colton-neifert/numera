// NUM-163: world-edge waterfalls. The rim follows the coast's general shape ~330-450 m beyond the outer coasts and is
// entirely water; rafts and the kite stop at the rim; a wall 30 ft past the rim stops everyone; falling off respawns
// at the last safe spot with a half-heart bump.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const E = await import("./src/game/world3d/worldEdgeRules.ts");
const F = await import("./src/game/world3d/field.ts");
const R = await import("./src/game/world3d/raftSail.ts");
const out = {};
// rim is entirely water; measure distance from rim to nearest land
let rimLand = 0, rimN = 0, minD = Infinity, maxD = 0; const ds = [];
for (const [x0, z0, x1, z1] of E.edgeRimSegments()) {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  rimN++;
  if (F.fieldHeight(x, z) > E.SEA_Y + 0.3) rimLand++;
  let best = Infinity;
  for (let a = 0; a < 360; a += 12) for (let d = 20; d <= 800; d += 20) {
    const px = x + Math.cos(a * Math.PI / 180) * d, pz = z + Math.sin(a * Math.PI / 180) * d;
    if (F.fieldHeight(px, pz) > E.SEA_Y + 0.3) { best = Math.min(best, d); break; }
  }
  ds.push(best);
}
ds.sort((a, b) => a - b);
out.rimN = rimN; out.rimLand = rimLand;
out.dMin = ds[0]; out.dMed = ds[Math.floor(ds.length / 2)]; out.dP95 = ds[Math.floor(ds.length * 0.95)];
// Middle Sound stays inside the world
out.sound = [E.edgeSD(1930, 320), E.edgeSD(1930, -760), E.edgeSD(2320, 1780)];
out.wall = E.EDGE_WALL_M;
// movement limits
let rz = -1700; while (E.edgeSD(0, rz - 1) < 0) rz -= 1;
out.rimZ = rz;
out.heroWalk = E.edgeMoveLimit(0, rz - 3, { raft: false, kite: false });
out.heroPastWall = E.edgeMoveLimit(0, rz - 14, { raft: false, kite: false });
out.raftAtRim = E.edgeMoveLimit(0, rz - 1, { raft: true, kite: false });
out.kiteAtRim = E.edgeMoveLimit(0, rz - 1, { raft: false, kite: true });
out.raftWater = R.seaWater(0, rz - 3);
out.raftWaterIn = R.seaWater(0, rz + 30);
// respawn
const safe = { x: -40, y: 1, z: -1560, set: true };
out.noFallInside = E.edgeFallRespawn({ x: 0, y: -40, z: rz + 20 }, safe, F.fieldHeight);
out.notYet = E.edgeFallRespawn({ x: 0, y: E.SEA_Y - 5, z: rz - 4 }, safe, F.fieldHeight);
out.fell = E.edgeFallRespawn({ x: 0, y: E.SEA_Y - 20, z: rz - 4 }, safe, F.fieldHeight);
out.fellNoSafe = E.edgeFallRespawn({ x: 0, y: E.SEA_Y - 20, z: rz - 4 }, { x: 0, y: 0, z: 0, set: false }, F.fieldHeight);
out.loud = [E.edgeFallLoudness(0, rz + 5), E.edgeFallLoudness(0, rz + 150), E.edgeFallLoudness(0, -1500)];
console.log(JSON.stringify(out));
`;
const R = JSON.parse(execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8" }).trim().split("\n").pop());

test("NUM-163: the world rim is entirely water, ~250-450 m beyond the outer coasts, and the Middle Sound stays inside", () => {
  assert.ok(R.rimN > 300, "rim segments " + R.rimN);
  assert.equal(R.rimLand, 0, "no land on the rim");
  assert.ok(R.dMin >= 80, "closest rim-to-land " + R.dMin);
  assert.ok(R.dMed >= 250 && R.dMed <= 450, "median rim-to-land " + R.dMed);
  assert.ok(R.dP95 <= 650, "p95 rim-to-land " + R.dP95);
  for (const s of R.sound) assert.ok(s < -100, "Middle Sound inside, sd " + s);
});

test("NUM-163: rafts and the kite stop at the rim; the wall 30 ft past the rim stops the hero; the hero may go over the rim", () => {
  assert.ok(Math.abs(R.wall - 9.144) < 1e-6);
  assert.equal(R.heroWalk, null, "hero on foot can cross the rim to fall");
  assert.ok(R.heroPastWall && R.heroPastWall.z > R.rimZ - 14, "wall pulls him back");
  assert.ok(R.raftAtRim && R.raftAtRim.z > R.rimZ, "raft pulled back inside the rim");
  assert.ok(R.kiteAtRim && R.kiteAtRim.z > R.rimZ, "kite pulled back inside the rim");
  assert.equal(R.raftWater?.edge, true);
  assert.ok(R.raftWaterIn && !R.raftWaterIn.edge);
});

test("NUM-163: falling off the edge respawns at the last safe spot with a half-heart bump", () => {
  assert.equal(R.noFallInside, null);
  assert.equal(R.notYet, null, "still falling for a little bit");
  assert.ok(R.fell);
  assert.equal(R.fell.x, -40);
  assert.equal(R.fell.z, -1560);
  assert.equal(R.fell.hpLoss, 2);
  assert.ok(R.fellNoSafe && R.fellNoSafe.z > R.rimZ - 0 && Number.isFinite(R.fellNoSafe.y));
});

test("NUM-163: the waterfall sound is loud at the rim and quiet far inland", () => {
  assert.ok(R.loud[0] > 0.95);
  assert.ok(R.loud[1] > 0.2 && R.loud[1] < 0.95);
  assert.equal(R.loud[2], 0);
});
