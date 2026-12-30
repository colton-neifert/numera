// NUM-8 RAFT_SAIL (Run 532): wooden log rafts with a mast and a billowing sail on the big meadow lakes, boarded by
// jumping on or Interact, sailed with the Gale Leaf (swing = a gust into the sail along the bow), steered gently,
// and stopped dead by shallow banks so he can hop off. Pure rules (raftSail.ts) + the play glue (raftPlay.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`
const R = await import("./src/game/world3d/raftSail.ts");
const P = await import("./src/game/world3d/raftPlay.ts");
const D = await import("./src/game/world3d/bigLakeData.ts");
const { live } = await import("./src/game/world3d/live.ts");
const out = {};
const W = R.lakeWater;
const fresh = () => R.makeRafts();
out.place = fresh().map((r) => { const L = D.BIG_LAKES.find((l) => l.id === r.lake); const f = R.fwdOf(r.yaw);
  const toC = [L.x - r.x, L.z - r.z]; const n = Math.hypot(...toC);
  return { id: r.id, lake: r.lake, q: D.bigLakeQ(L, r.x, r.z), floats: R.hullFloats(W, r.x, r.z, r.yaw), bowDot: (f.x * toC[0] + f.z * toC[1]) / n }; });
// one fan along the bow, cooldown, cap
{ const r = fresh()[0]; const f = R.fwdOf(r.yaw);
  const a = R.fanGust(r); const v1 = r.vx * f.x + r.vz * f.z; const spam = R.fanGust(r);
  let travelled = 0; for (let i = 0; i < 60; i++) travelled += R.stepRaftPhysics(r, 1 / 30, W).moved;
  const fill1 = R.sailPuff(r);
  const c = fresh()[1]; let maxSp = 0; for (let i = 0; i < 40; i++) { c.fanCd = 0; R.fanGust(c); maxSp = Math.max(maxSp, Math.hypot(c.vx, c.vz)); }
  out.fan = { a, v1, spam, travelled, fillAfter: fill1, fillNow: 1, maxSp, side: Math.abs(r.vx * -f.z + r.vz * f.x) }; }
// steering: tilt right turns right (yaw down) and the glide turns with the bow (keel)
{ const r = fresh()[0]; R.fanGust(r); const y0 = r.yaw; for (let i = 0; i < 30; i++) R.stepRaftPhysics(r, 1 / 30, W, 1, 0);
  const f = R.fwdOf(r.yaw); const sp = Math.hypot(r.vx, r.vz);
  out.steer = { dyaw: r.yaw - y0, align: (r.vx * f.x + r.vz * f.z) / sp }; }
// drag: a glide fades to a stop
{ const synth = () => ({ surf: 0, depth: 5 }); const r = { ...fresh()[0] }; R.fanGust(r); const v0 = Math.hypot(r.vx, r.vz);
  let d = 0; for (let i = 0; i < 30 * 25; i++) d += R.stepRaftPhysics(r, 1 / 30, synth).moved; out.drag = { v0, vEnd: Math.hypot(r.vx, r.vz), d }; }
// pole: stick forward alone drifts slowly
{ const r = fresh()[0]; for (let i = 0; i < 90; i++) R.stepRaftPhysics(r, 1 / 30, W, 0, 1); out.pole = Math.hypot(r.vx, r.vz); }
// banks: sail each raft straight at its own near shore (turned round), fanning all the way: it never leaves deep water
out.bank = fresh().map((r) => { r.yaw += Math.PI; let bumped = false, bad = 0, minDepth = 9;
  for (let i = 0; i < 30 * 20; i++) { if (i % 12 === 0) { r.fanCd = 0; R.fanGust(r); } const s = R.stepRaftPhysics(r, 1 / 30, W); bumped ||= s.bumped;
    for (const p of R.hullPoints(r.x, r.z, r.yaw)) { const w = W(p.x, p.z); if (!w) bad++; else minDepth = Math.min(minDepth, w.depth); } }
  const L = D.BIG_LAKES.find((l) => l.id === r.lake); const hop = R.hopDir(r, W);
  const hx = r.x + hop.x * 3.2, hz = r.z + hop.z * 3.2; const hw = W(hx, hz);
  return { id: r.id, bumped, bad, minDepth, q: D.bigLakeQ(L, r.x, r.z), speed: Math.hypot(r.vx, r.vz), hopDepth: hw ? hw.depth : -1 }; });
// play glue: Interact boards, the hero rides the deck, swing fans, steer turns, jump hops him off toward the bank
{ const r = P.RAFTS[0]; const press = { swing: false, jump: false, steer: 0, throttle: 0 };
  P.raftInput.swing = () => { const v = press.swing; press.swing = false; return v; };
  P.raftInput.jump = () => { const v = press.jump; press.jump = false; return v; };
  P.raftInput.axes = () => ({ steer: press.steer, throttle: press.throttle });
  const ev = []; P.raftSfx.board = () => ev.push("board"); P.raftSfx.fan = () => ev.push("fan"); P.raftSfx.hop = () => ev.push("hop"); P.raftSfx.bump = () => ev.push("bump");
  live.x = r.x + 2.4; live.z = r.z; live.y = 0; live.playT = 1;
  const near0 = P.stepRaft(1 / 30, false, false); const nearIdx = live.nearRaft;
  const took = P.stepRaft(1 / 30, true, false); const boarded = live.raft;
  const sp = R.riderSpot(r); const onSpot = Math.hypot(live.x - sp.x, live.z - sp.z); const deckY = live.y - R.lakeWater(r.x, r.z).surf;
  const x0 = r.x, z0 = r.z; press.swing = true; P.stepRaft(1 / 30, false, false);
  for (let i = 0; i < 45; i++) P.stepRaft(1 / 30, false, false);
  const sailed = Math.hypot(r.x - x0, r.z - z0); const rides = Math.hypot(live.x - R.riderSpot(r).x, live.z - R.riderSpot(r).z);
  const y0 = r.yaw; press.steer = -1; for (let i = 0; i < 20; i++) P.stepRaft(1 / 30, false, false); press.steer = 0; const turned = r.yaw - y0;
  const heroYaw = live.yaw - r.yaw;
  press.jump = true; P.stepRaft(1 / 30, false, false); const after = live.raft; const hopV = live.raftHop;
  live.raftHop = 0; for (let i = 0; i < 20; i++) P.stepRaft(1 / 30, false, false);
  const clear = !R.onDeck(r, live.x, live.z, 0);
  // jumping onto the deck from the water boards too (no Interact)
  for (let i = 0; i < 40; i++) P.stepRaft(1 / 30, false, false);
  live.x = r.x; live.z = r.z + 0.3; live.y = R.lakeWater(r.x, r.z).surf + 0.6; P.stepRaft(1 / 30, false, false); const jumpBoard = live.raft;
  // a warp away lets go of the raft
  live.x += 200; const pinned = P.pinHeroToRaft(); const afterWarp = live.raft;
  out.play = { near0, nearIdx, took, boarded, onSpot, deckY, sailed, rides, turned, heroYaw, after, hopV, clear, jumpBoard, pinned, afterWarp, ev }; }
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const R = JSON.parse(raw.trim().split("\n").pop());

test("Run 532: one raft on each big lake, parked afloat off the near shore, bow out across the lake", () => {
  assert.equal(R.place.length, 3);
  assert.deepEqual(R.place.map((p) => p.lake).sort(), ["bluemere", "northmere", "willowmere"]);
  for (const p of R.place) {
    assert.ok(p.floats, p.id + " floats with every hull point in deep enough water");
    assert.ok(p.q > 0.6 && p.q < 0.86, p.id + " sits a few metres off the shore (q " + p.q.toFixed(2) + ")");
    assert.ok(p.bowDot > 0.95, p.id + " bow points out across the lake");
  }
});

test("Run 532: a Gale Leaf fan is a gust along the bow into the sail; the leaf must swing back first; speed is capped", () => {
  assert.equal(R.fan.a, true);
  assert.ok(Math.abs(R.fan.v1 - 2.7) < 1e-6, "one gust adds 2.7 m/s along the bow");
  assert.equal(R.fan.spam, false, "a second fan inside the cooldown does nothing");
  assert.ok(R.fan.travelled > 3, "one gust glides the raft a few metres (" + R.fan.travelled.toFixed(2) + ")");
  assert.ok(R.fan.maxSp <= 6.5 + 1e-9, "top speed capped at 6.5 m/s");
  assert.ok(R.fan.side < 1e-6, "a gust along the bow has no sideways slip");
});

test("Run 532: steering turns the raft gently and the glide follows the bow; drag brings it to a stop; the stick poles slowly", () => {
  assert.ok(R.steer.dyaw < -0.4 && R.steer.dyaw > -1.0, "tilt right for 1 s turns ~0.4-1 rad right (" + R.steer.dyaw.toFixed(2) + ")");
  assert.ok(R.steer.align > 0.95, "keel: the glide turns with the bow");
  assert.equal(R.drag.vEnd, 0, "after 25 s the glide has stopped");
  assert.ok(R.drag.d > 5 && R.drag.d < 12, "one gust coasts " + R.drag.d.toFixed(1) + " m");
  assert.ok(R.pole > 0.8 && R.pole <= 1.2 + 1e-9, "stick forward poles along slowly (" + R.pole.toFixed(2) + " m/s)");
});

test("Run 532: shallow banks stop the raft dead (it never runs aground or leaves the lake) and the hop-off faces the bank", () => {
  for (const b of R.bank) {
    assert.equal(b.bad, 0, b.id + " hull never leaves the lake water");
    assert.ok(b.minDepth >= 0.45 - 1e-9, b.id + " every hull point keeps 0.45 m of water (" + b.minDepth.toFixed(2) + ")");
    assert.ok(b.bumped, b.id + " bumps the bank");
    assert.equal(b.speed, 0, b.id + " stopped at the bank");
    assert.ok(b.q > 0.75, b.id + " stopped up at the shallow edge (q " + b.q.toFixed(2) + ")");
    assert.ok(b.hopDepth < 0.45, b.id + " hops off toward the shallows / bank (depth " + b.hopDepth.toFixed(2) + ")");
  }
});

test("Run 532: Interact boards, he rides the deck, swing fans, tilt steers, Jump hops him clear; jumping on boards; a warp lets go", () => {
  const p = R.play;
  assert.equal(p.near0, false);
  assert.equal(p.nearIdx, 0, "in reach the A button offers Board");
  assert.equal(p.took, true, "Interact is used to board");
  assert.equal(p.boarded, 0);
  assert.ok(p.onSpot < 1e-6, "he stands on the deck behind the mast");
  assert.ok(p.deckY > 0.15 && p.deckY < 0.35, "on the deck, just over the water");
  assert.ok(p.sailed > 3, "one fan sails the raft " + p.sailed.toFixed(2) + " m");
  assert.ok(p.rides < 1e-6, "he moves with the raft");
  assert.ok(p.turned > 0.2, "tilt left turns the raft left");
  assert.ok(Math.abs(p.heroYaw) < 1e-9, "he faces the sail (raft bow)");
  assert.equal(p.after, -1, "Jump hops him off");
  assert.ok(p.hopV > 5, "with a real hop");
  assert.ok(p.clear, "carried clear of the deck");
  assert.equal(p.jumpBoard, 0, "jumping down onto the deck boards it");
  assert.equal(p.pinned, false);
  assert.equal(p.afterWarp, -1, "a warp away lets go of the raft");
  for (const e of ["board", "fan", "hop"]) assert.ok(p.ev.includes(e), "plays the " + e + " sound");
});

test("Run 532: wired into the game: meadow art, WorldCanvas ride/fan/jump/swim guards, A label, recorded sounds only", () => {
  const wc = readFileSync(root + "src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /stepRaft\(dt,/);
  assert.match(wc, /live\.raft >= 0 && !live\.house && pinHeroToRaft\(\)/);
  assert.match(wc, /let wantSwing = live\.raft >= 0 \? false : consumeSwing\(\)/);
  // Evaluate the actual swimming assignment: riding a raft never counts as swimming, including in the new river.
  const swimLine = wc.match(/live\.swim = ([\s\S]*?); \/\/ NUM-8: on a raft is not swimming/);
  assert.ok(swimLine);
  const swimNow = new Function("live", "inMainLake", "mainSwim", "wet", "inMoat", "poolSwim", "onGorgeSlab", "useGame", "gorgeSlabDeckY", "return (" + swimLine[1] + ");");
  for (let bits = 0; bits < 128; bits++) {
    const b = (i) => Boolean(bits & (1 << i));
    const live = { x: -40, y: 1, z: -289, house: b(4), mounted: b(5), raft: -1 };
    const slab = b(6);
    const game = { getState: () => ({ quests: { canyonSlab: slab } }) };
    const args = [live, true, b(0) ? 1 : null, 0, b(1), b(2), () => slab, game, () => 1];
    const water = (b(0) || b(1) || b(2)) && !b(4) && !b(5) && !slab;
    assert.equal(Boolean(swimNow(...args)), water, "on foot: " + bits);
    live.raft = 0;
    assert.equal(Boolean(swimNow(...args)), false, "on a raft: " + bits);
  }
  assert.match(wc, /talk && !raftTook &&/);
  assert.match(readFileSync(root + "src/game/world3d/meadowArt.tsx", "utf8"), /<RaftFleet \/>/);
  const al = readFileSync(root + "src/game/actionLabel.ts", "utf8");
  assert.match(al, /"Hop off"/);
  assert.match(al, /"Board"/);
  const au = readFileSync(root + "src/game/audio.ts", "utf8");
  const block = au.slice(au.indexOf("raftFan:"), au.indexOf("sparkle:"));
  assert.match(block, /playClip\("sword-swing"/);
  assert.doesNotMatch(block, /tone\(|noise\(/, "no synthesized beeps");
  const art = readFileSync(root + "src/game/world3d/raft.tsx", "utf8");
  assert.match(art, /mergeGeometries/);
  assert.match(art, /instancedMesh/);
});
