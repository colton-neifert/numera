// NUM-165 stage 2: villager fight-or-flee rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`
const V = await import("./src/game/world3d/villagerReact.ts");
const mk = (id, o = {}) => ({ id, kid: false, armed: V.isArmedVillager(id), exempt: V.isExemptVillager(id), ...o });
const out = {};
out.unarmed = V.chooseVillagerAct(mk("tallow"), 10, 1, 0, false, 0);
out.kid = V.chooseVillagerAct(mk("kid1", { kid: true, armed: true }), 10, 1, 0, false, 0);
out.exempt = V.chooseVillagerAct(mk("nora"), 5, 1, 0, false, 0);
const armedActs = [];
for (let scare = 0; scare < 40; scare++) armedActs.push(V.chooseVillagerAct(mk("flint"), 10, scare, 0, false, 0));
out.armedFight = armedActs.filter((a) => a === "fight").length;
out.armedFlee = armedActs.filter((a) => a === "flee").length;
out.capped = V.chooseVillagerAct(mk("flint"), 10, armedActs.indexOf("fight"), V.MAX_FIGHTERS, false, 0);
out.back = V.chooseVillagerAct(mk("tallow"), 99, 1, 0, true, 8);
out.done = V.chooseVillagerAct(mk("tallow"), 99, 1, 0, true, 0.5);
out.calm = V.chooseVillagerAct(mk("tallow"), 99, 1, 0, false, 0);
out.canDie = V.VILLAGERS_CAN_DIE;
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const out = JSON.parse(raw.trim().split("\n").pop());

test("NUM-165: unarmed villagers and children run away from a nearby enemy", () => {
  assert.equal(out.unarmed, "flee");
  assert.equal(out.kid, "flee");
});
test("NUM-165: story and quest people stay put", () => {
  assert.equal(out.exempt, "normal");
});
test("NUM-165: armed villagers sometimes fight and sometimes run", () => {
  assert.ok(out.armedFight > 5, "fights sometimes: " + out.armedFight);
  assert.ok(out.armedFlee > 5, "runs sometimes: " + out.armedFlee);
  assert.equal(out.capped, "flee");
});
test("NUM-165: everyone walks back once the danger is gone, then carries on", () => {
  assert.equal(out.back, "return");
  assert.equal(out.done, "normal");
  assert.equal(out.calm, "normal");
});
test("NUM-165: villagers never die", () => {
  assert.equal(out.canDie, false);
});

const probe2 = String.raw`
const V = await import("./src/game/world3d/villagerReact.ts");
const p = V.makePatrol(1);
const log = [];
let t = 0;
const run = (secs, blocked, arrived) => { for (let i = 0; i < secs * 10; i++) { V.stepPatrol(p, 0.1, blocked, arrived ? arrived() : false, false); t += 0.1; } };
run(100, false); log.push(["at100", p.phase]);
run(60, true); log.push(["blocked", p.phase]);
run(90, false); log.push(["afterGap", p.phase]);
V.stepPatrol(p, 0.1, false, true, false); log.push(["arrived", p.phase]);
run(10, false); log.push(["stay10", p.phase]);
run(11, false); log.push(["stay21", p.phase]);
V.stepPatrol(p, 0.1, false, true, false); log.push(["backHome", p.phase]);
const tBack = p.gap;
run(p.gap - 1, false); log.push(["gapAgain", p.phase]);
const q = V.makePatrol(1); V.patrolStartNow(q); V.stepPatrol(q, 0.1, false, false, false);
console.log(JSON.stringify({ log, gap: tBack, now: q.phase }));
`;
const raw2 = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe2], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const o2 = JSON.parse(raw2.trim().split("\n").pop());
const ph = Object.fromEntries(o2.log);
test("NUM-165: vp1 patrol waits a long quiet gap, visits, stays a short while, walks back, then waits again", () => {
  assert.equal(ph.at100, "wait");
  assert.equal(ph.blocked, "wait");
  assert.equal(ph.afterGap, "out");
  assert.equal(ph.arrived, "stay");
  assert.equal(ph.stay10, "stay");
  assert.equal(ph.stay21, "back");
  assert.equal(ph.backHome, "wait");
  assert.equal(ph.gapAgain, "wait");
  assert.ok(o2.gap >= 150, "gap " + o2.gap);
  assert.equal(o2.now, "out");
});

// A visitor hurt by villagers must not heal while it sits or walks home at the village, and ~7 hits beat it.
const probe3 = String.raw`
const B = await import("./src/game/world3d/soldiers/soldierBrain.ts");
const D = await import("./src/game/world3d/soldiers/soldierDefs.ts");
const V = await import("./src/game/world3d/villagerReact.ts");
const F = await import("./src/game/world3d/field.ts");
const camp = D.CAMPS.find((c) => c.id === "vp1");
const dt = 1 / 30;
const hero = { x: 112, z: -250, y: 0, noise: 0, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true };
function visitor(hold) {
  const s = B.makeSoldier(camp, 0, 1.3);
  s.x = s.seatX = 112; s.z = s.seatZ = -292; s.st = "sit"; s.archer = false;
  s.villagerHold = hold;
  return s;
}
// sitting at its seat, hurt to 3: stays hurt while held
const held = visitor(true); held.hp = 3;
for (let t = 0; t < 10; t += dt) B.stepSoldier(held, dt, hero, { canAttack: true, solid: null });
// walking home while hurt: no regen while held
const walk = visitor(true); walk.hp = 3; walk.st = "home"; walk.seatX = 120; walk.seatZ = -225;
let walkMin = 3;
for (let t = 0; t < 6; t += dt) { B.stepSoldier(walk, dt, hero, { canAttack: true, solid: null }); walkMin = Math.min(walkMin, walk.hp); }
const walkHeld = walk.hp;
// unheld soldier arriving home still heals as before
const free = visitor(false); free.hp = 3; free.st = "home";
for (let t = 0; t < 3; t += dt) B.stepSoldier(free, dt, hero, { canAttack: true, solid: null });
// seven villager hits of 1 while held, stepping the brain between hits
const fight = visitor(true);
let hits = 0; const hpLog = [];
while (fight.hp > 0 && hits < 12) {
  fight.hp -= 1; hits++;
  fight.villagerHold = true; fight.alerted = true;
  if (fight.st === "sit") { fight.st = "rise"; fight.t = 0.5; }
  if (fight.hp <= 0) { fight.hp = 0; fight.st = "fall"; fight.t = B.FALL_S; }
  hpLog.push(fight.hp);
  for (let t = 0; t < 1.1; t += dt) B.stepSoldier(fight, dt, hero, { canAttack: true, solid: null });
  hpLog.push("after:" + fight.hp + ":" + fight.st);
}
// dry spots
const rookDry = V.drySpot(60, -299, F.standingInWater);
const drySame = V.drySpot(112, -292, F.standingInWater);
console.log(JSON.stringify({ heldHp: held.hp, heldSt: held.st, walkHeld, freeHp: free.hp, hits, hpLog, endSt: fight.st, rookWet: F.standingInWater(60, -299), rookDry, rookDryWet: F.standingInWater(rookDry.x, rookDry.z), drySame }));
`;
const raw3 = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe3], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const o3 = JSON.parse(raw3.trim().split("\n").pop());
test("NUM-165: a visitor hurt by villagers does not heal while held, and heals normally otherwise", () => {
  assert.equal(o3.heldHp, 3, "held sitter stays hurt: " + o3.heldSt);
  assert.ok(o3.walkHeld <= 3, "held walker does not regen: " + o3.walkHeld);
  assert.equal(o3.freeHp, 7, "normal soldier heals at its seat");
});
test("NUM-165: seven villager hits beat a 7-health visitor through the normal fall", () => {
  assert.equal(o3.hits, 7, JSON.stringify(o3.hpLog));
  assert.ok(["fall", "char", "crumble", "gone"].includes(o3.endSt), o3.endSt);
});
test("NUM-165: flee, fight and return spots are pushed out of water", () => {
  assert.equal(o3.rookWet, true);
  assert.equal(o3.rookDryWet, false);
  assert.deepEqual(o3.drySame, { x: 112, z: -292 });
});

// Hysteresis: an enemy standing still near the edge must not make a villager flip between flee and return.
const probe4 = String.raw`
const V = await import("./src/game/world3d/villagerReact.ts");
const v = { id: "brant", kid: false, armed: false, exempt: false };
let prev = "normal", was = false;
const seq = [];
// enemy walks in to 10 m, then the villager runs out and the gap sits at 21-22 m, then enemy leaves past 30
const dists = [10, 14, 18, 21, 21.9, 22.1, 21.5, 22.2, 21.8, 23, 26, 29, 30.5, 31];
for (const d of dists) {
  const a = V.chooseVillagerAct(v, d, 1, 0, was, 8, prev);
  seq.push([d, a]);
  was = a === "flee" || a === "fight" || a === "return";
  prev = a;
}
// someone not yet scared, enemy at 20 m: does not start
const idle = V.chooseVillagerAct(v, 20, 1, 0, false, 0, "normal");
const start = V.chooseVillagerAct(v, 15, 1, 0, false, 0, "normal");
console.log(JSON.stringify({ seq, idle, start, threat: V.THREAT_R }));
`;
const raw4 = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe4], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const o4 = JSON.parse(raw4.trim().split("\n").pop());
test("NUM-165: an enemy standing near the edge causes no flee/return flipping", () => {
  const acts = o4.seq.map((q) => q[1]);
  assert.deepEqual(acts, ["flee", "flee", "flee", "flee", "flee", "flee", "flee", "flee", "flee", "flee", "flee", "flee", "return", "return"], JSON.stringify(o4.seq));
  assert.equal(o4.idle, "normal");
  assert.equal(o4.start, "flee");
});
