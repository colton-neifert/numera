// NUM-95 Wave 2 (Run 556): bigger solid raft + Horn Peak east-slope downhill whitewater stream,
// softer riverbanks & edge-only reeds, surface-only swimming (no diving / no air bar),
// and cuttable bushes with stumps + water-drifting clippings (zero coins/gems).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;

const probe = String.raw`
const B = await import("./src/game/world3d/num95bRules.ts");
const R = await import("./src/game/world3d/raftSail.ts");
const W = await import("./src/game/world3d/lush/waterRuns.ts");
const F = await import("./src/game/world3d/field.ts");
const out = {};

// 1. Bigger solid raft constants & Horn Peak whitewater downhill run
out.raftSize = { halfL: R.RAFT_HALF_L, halfW: R.RAFT_HALF_W, deck: R.RAFT_DECK };
out.slope = {
  hTop: F.fieldHeight(96, 222),
  hMid: F.fieldHeight(144, 222),
  hEast: F.fieldHeight(192, 222),
  hCove: F.fieldHeight(190, 198),
};
{
  const r = B.makeWhitewaterRaft();
  const s0 = B.hornStreamAt(r.x, r.z);
  const launched = B.fanWhitewaterGust(r);
  const spam = B.fanWhitewaterGust(r);
  const vAfterGust = Math.hypot(r.vx, r.vz);
  let maxSpeed = 0;
  let maxRoll = 0;
  let maxPitch = 0;
  let leftWater = 0;
  for (let i = 0; i < 30 * 28; i++) {
    if (i === 45) { r.fanCd = 0; B.fanWhitewaterGust(r); }
    const steer = Math.sin(i * 0.05) * 0.35;
    B.stepWhitewaterRaft(r, 1 / 30, steer, 0.5, true, i / 30);
    const sp = Math.hypot(r.vx, r.vz);
    maxSpeed = Math.max(maxSpeed, sp);
    maxRoll = Math.max(maxRoll, Math.abs(r.roll));
    maxPitch = Math.max(maxPitch, Math.abs(r.pitch));
    if (!B.hornStreamAt(r.x, r.z).inWater) leftWater++;
  }
  const distToCove = Math.hypot(r.x - B.HORN_COVE.x, r.z - B.HORN_COVE.z);
  out.ww = { s0In: s0.inStream, s0Current: s0.currentSpeed, s0Foam: s0.foam, launched, spam, vAfterGust, maxSpeed, maxRoll, maxPitch, leftWater, endX: r.x, endZ: r.z, distToCove };
}

// 2. Softer riverbanks & edge-only reeds
out.bank = {
  p0: B.smoothBankProfile(0),
  p15: B.smoothBankProfile(0.15),
  p50: B.smoothBankProfile(0.5),
  p100: B.smoothBankProfile(1),
  carveCenter: W.waterCarve(88, -62),
  carveEdge: W.waterCarve(88 + 5.2, -62),
};
{
  const reeds = [
    ...B.riverEdgeReeds(W.RIVER.slice(0, 12), 3.35, 5561, 11, W.WATER_RUNS),
    ...B.riverEdgeReeds(W.STREAM, 1.85, 5562, 12, W.WATER_RUNS),
    ...B.riverEdgeReeds(W.HORN_WHITEWATER, 3.4, 5563, 10, W.WATER_RUNS),
  ];
  let bad = 0;
  for (const rd of reeds) {
    for (const run of W.WATER_RUNS) {
      if (B.minDistToPolyline(run.pts, rd.x, rd.z) < run.half + 0.39) bad++;
    }
  }
  out.reeds = { count: reeds.length, bad };
}

// 3. Surface-only swimming
out.swim = { surfaceOnly: B.SURFACE_ONLY_SWIM, allowDive: B.allowUnderwaterDive(), showAir: B.showAirMeter() };

// 4. Cuttable bushes: zero coins, water-drifting clippings
{
  const flow = W.waterFlowAt(88, -62); // on RIVER
  const wwFlow = W.waterFlowAt(144, 224); // on HORN_WHITEWATER
  const dryC = { x: 0, y: 1.0, z: 0, vx: 1.2, vy: 1.0, vz: 0, t: 0, r: 0, floating: false };
  for (let i = 0; i < 40; i++) B.stepLeafClipping(dryC, 0.05, 0, null, null);
  const wetC = { x: 88, y: 0.5, z: -62, vx: 0.2, vy: -1.0, vz: 0, t: 0, r: 0, floating: false };
  const x0 = wetC.x, z0 = wetC.z;
  for (let i = 0; i < 60; i++) B.stepLeafClipping(wetC, 0.05, -0.8, 0.2, flow);
  const driftDist = Math.hypot(wetC.x - x0, wetC.z - z0);
  out.bush = {
    dropsCoins: B.bushDropsCoins(),
    flowSpeed: flow?.speed ?? 0,
    wwFlowSpeed: wwFlow?.speed ?? 0,
    dryFloating: dryC.floating,
    wetFloating: wetC.floating,
    wetY: wetC.y,
    driftDist,
  };
}

console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 1 << 24,
});
const D = JSON.parse(raw.trim().split("\n").pop());

test("Run 556: bigger solid raft + Horn Peak downhill whitewater stream with Gust Leaf boost & banked turns", () => {
  assert.ok(D.raftSize.halfL >= 2.0, "raft length visibly larger");
  assert.ok(D.raftSize.halfW >= 1.4, "raft width visibly larger");
  assert.ok(D.raftSize.deck >= 0.26, "raft deck higher & drier above water");
  assert.ok(D.slope.hTop > D.slope.hMid && D.slope.hMid > D.slope.hEast && D.slope.hEast > D.slope.hCove, "Horn Peak east slope runs continuously downhill to cove");

  assert.equal(D.ww.s0In, true, "whitewater raft starts in the Horn Peak launch stream");
  assert.ok(D.ww.s0Current > 4, "strong downhill whitewater current");
  assert.ok(D.ww.s0Foam > 0.5, "foamy whitewater at top");
  assert.equal(D.ww.launched, true, "Gust Leaf launches the raft");
  assert.equal(D.ww.spam, false, "Gust Leaf respects cooldown");
  assert.ok(D.ww.vAfterGust >= 4.0, "Gust Leaf adds strong smooth launch boost");
  assert.ok(D.ww.maxSpeed > 6 && D.ww.maxSpeed <= 13.01, "whitewater reaches exhilarating navigable speed");
  assert.ok(D.ww.maxRoll > 0.03, "banked turn roll reacts to stream turns");
  assert.ok(D.ww.maxPitch > 0.03, "wave pitch bobs over whitewater swells");
  assert.equal(D.ww.leftWater, 0, "raft stays cleanly inside the navigable channel & cove");
  assert.ok(D.ww.distToCove < 15, "downhill run carries the raft smoothly to the cove (dist " + D.ww.distToCove.toFixed(1) + ")");

  const raftArt = readFileSync(root + "src/game/world3d/raft.tsx", "utf8");
  assert.match(raftArt, /const logs = 8;/, "8-log sturdy hull");
  assert.match(raftArt, /Solid timber core under the logs/, "solid underside core prevents water clipping");
  const meadow = readFileSync(root + "src/game/world3d/meadowArt.tsx", "utf8");
  assert.match(meadow, /<WhitewaterStream \/>/);
});

test("Run 556: softer riverbanks & edge-only reeds (never floating mid-river or blocking raft lanes)", () => {
  assert.equal(D.bank.p0, 0);
  assert.equal(D.bank.p50, 0.5);
  assert.equal(D.bank.p100, 1);
  assert.ok(D.bank.p15 < 0.08, "Hermite bank profile eases gently out of the meadow");
  assert.ok(D.bank.carveCenter > 1.2 && D.bank.carveEdge < 0.4, "riverbank slopes smoothly from center to meadow");

  assert.ok(D.reeds.count > 40, "edge-only reeds generated along rivers & whitewater");
  assert.equal(D.reeds.bad, 0, "zero reeds inside any river/stream/whitewater channel");
  const wp = readFileSync(root + "src/game/world3d/wildPond.tsx", "utf8");
  assert.match(wp, /wildPondQ\(x, z\) < 0\.96/, "wildPond reeds stay strictly on shore edge");
});

test("Run 556: surface-only swimming (no diving underwater, no underwater air/oxygen bar)", () => {
  assert.equal(D.swim.surfaceOnly, true);
  assert.equal(D.swim.allowDive, false);
  assert.equal(D.swim.showAir, false);

  const wc = readFileSync(root + "src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /const wantDive = false && live.swim/);
  const rp = readFileSync(root + "src/game/world3d/relicPlay.tsx", "utf8");
  assert.match(rp, /const under = false;/);
  const am = readFileSync(root + "src/game/components/AirMeter.tsx", "utf8");
  assert.match(am, /!showAirMeter\(\) \|\| a >= 1/);
  assert.match(am, /!showAirMeter\(\) \|\| u <= 0/);
});

test("Run 556: cuttable bushes leave stumps, clippings drift downstream in water, ZERO coins/gems dropped", () => {
  assert.equal(D.bush.dropsCoins, false, "bushes never drop coins or gems");
  assert.ok(D.bush.flowSpeed > 1.5, "river has downstream water flow");
  assert.ok(D.bush.wwFlowSpeed > 1.5, "Horn Peak whitewater has downstream flow");
  assert.equal(D.bush.dryFloating, false, "dry-land clipping settles on ground");
  assert.equal(D.bush.wetFloating, true, "water clipping floats on the surface");
  assert.ok(Math.abs(D.bush.wetY - 0.235) < 0.04, "floating clipping rides right on the water surface");
  assert.ok(D.bush.driftDist > 3.5, "floating clipping drifts downstream (" + D.bush.driftDist.toFixed(2) + " m)");

  const brk = readFileSync(root + "src/game/world3d/breakables.tsx", "utf8");
  assert.match(brk, /s\.kind === "bush" && !bushDropsCoins\(\)/);
  assert.doesNotMatch(brk, /A coin in the bush./);
  assert.match(brk, /worldStumpMesh/);
  assert.match(brk, /stepLeafClipping/);
});
