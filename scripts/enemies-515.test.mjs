// Run 515 ENEMY_AI (Kal t1438u): human-like spotting with hill stealth, the confused "?" search, no robot lockstep
// (own timers, flank arcs, step back / jump back, rare dodge rolls one at a time), a long chase, and the taunt.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "enemies515-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { CAMPS, LEASH_R } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const dt = 1 / 30;
const hero = (x, z, o = {}) => ({ x, z, y: 0, noise: 0.2, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true, ...o });
const camp = CAMPS[0];
function lone(st = "sit", seed = 1.3) {
  const s = B.makeSoldier(camp, 0, seed);
  s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.seatYaw = 0; s.campX = 0; s.campZ = 0; s.st = st; s.sleeper = st === "sleep";
  s.archer = false; // NUM-165: rb1-0 is now an archer; these tests check ordinary melee soldiers
  return s;
}
const step = (s, h, extra = {}) => B.stepSoldier(s, dt, h, { canAttack: true, solid: null, ...extra });
function timeToAlert(s, h, max = 20) {
  for (let t = 0; t < max; t += dt) { step(s, h); if (s.alerted) return t; }
  return Infinity;
}

test("spots you fast and far like a person (10 m ahead in about a second), wider to the sides", () => {
  assert.ok(timeToAlert(lone(), hero(0, 10)) < 1.2);
  assert.ok(timeToAlert(lone(), hero(0, 6)) < 0.7);
  // off to the side (about 70 degrees) at 5 m still gets noticed
  assert.ok(timeToAlert(lone(), hero(Math.sin(1.2) * 5, Math.cos(1.2) * 5)) < 3);
  // instant "!" inside 4.5 m is kept
  const s = lone(); step(s, hero(0, 3.5)); assert.ok(s.alerted);
});

test("a hill in the way (los false) hides you: no sight at all, only a little muffled hearing up close", () => {
  assert.equal(timeToAlert(lone(), hero(0, 8, { los: false, noise: 0.2 }), 15), Infinity);
  assert.equal(timeToAlert(lone(), hero(0, 3, { los: false, crouch: true, noise: 0.1 }), 15), Infinity);
});

test("the '?' makes a sitter stand up, walk toward the spot and look around, then wander home", () => {
  const s = lone();
  s.st = "sit";
  // seen for a moment at 12 m, then he ducks behind a hill
  for (let t = 0; t < 0.25; t += dt) step(s, hero(0, 12));
  assert.ok(!s.alerted);
  assert.equal(s.st, "search");
  const z0 = s.z;
  let maxZ = z0;
  for (let t = 0; t < 20 && s.st === "search"; t += dt) { step(s, hero(0, 12, { los: false, noise: 0 })); maxZ = Math.max(maxZ, s.z); }
  assert.ok(maxZ > z0 + 3, "walked toward the spot " + maxZ);
  assert.equal(s.st, "home", "gave up searching");
  for (let t = 0; t < 30 && s.st !== "sit"; t += dt) step(s, hero(0, 60, { los: false, noise: 0 }));
  assert.equal(s.st, "sit");
});

test("seeing him clearly while searching turns the '?' into '!'", () => {
  const s = lone();
  for (let t = 0; t < 0.25; t += dt) step(s, hero(0, 12));
  assert.equal(s.st, "search");
  assert.ok(timeToAlert(s, hero(0, 9)) < 1.5);
});

test("no lockstep: each soldier has its own pace, arc, rhythm and boredom", () => {
  const list = camp.tiers.map((_, i) => B.makeSoldier(camp, i, i + 1));
  for (const k of ["pace", "flank", "aggro", "bored"]) assert.ok(new Set(list.map((s) => s[k].toFixed(3))).size === list.length, k);
  // alerted on the same frame, they don't swing on the same frame
  const h = hero(camp.x, camp.z + 3, { noise: 1 });
  const first = new Map();
  for (let t = 0; t < 8; t += dt) {
    const evs = B.stepCamp(list, dt, h, null);
    evs.forEach((ev, i) => { if (ev.some((e) => e.k === "windup") && !first.has(i)) first.set(i, Math.round(t * 30)); });
  }
  const frames = [...first.values()];
  assert.ok(frames.length >= 2);
  assert.equal(new Set(frames).size, frames.length, "first swings on different frames " + frames);
});

test("after a swing they sometimes step back, sometimes jump back, sometimes hold", () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const s = lone("chase", seed); s.alerted = true; s.meter = 1; s.atkCd = 0;
    for (let t = 0; t < 4; t += dt) { step(s, hero(0, 1.5)); if (["hop", "backoff", "recover"].includes(s.st)) { seen.add(s.st); break; } }
  }
  assert.deepEqual([...seen].sort(), ["backoff", "hop", "recover"]);
});

test("rolls are rare, dodge a swing, and two campmates never roll at once", () => {
  const list = camp.tiers.map((_, i) => B.makeSoldier(camp, i, i + 7));
  for (const s of list) { s.alerted = true; s.meter = 1; s.st = "chase"; s.maxHp = s.hp = 999; }
  const h = hero(camp.x, camp.z + 2, { swinging: true });
  let rolls = 0, maxAtOnce = 0;
  const T = 60;
  for (let t = 0; t < T; t += dt) {
    const evs = B.stepCamp(list, dt, h, null);
    rolls += evs.flat().filter((e) => e.k === "roll").length;
    maxAtOnce = Math.max(maxAtOnce, list.filter((s) => s.st === "roll").length);
  }
  assert.ok(rolls >= 3, "rolls " + rolls);
  assert.ok(rolls / T < 0.6, "not all the time: " + rolls);
  assert.equal(maxAtOnce, 1);
  // mid-roll the cut misses
  const s = lone("roll"); s.alerted = true; s.t = B.ROLL_S; s.age = 0.1; const hp = s.hp;
  step(s, hero(0, 1, { slash: { x: 0, z: 0.5, r: 1.2 } }));
  assert.equal(s.hp, hp);
});

test("long chase: still after you 50 m from camp while it can see you", () => {
  assert.ok(LEASH_R >= 60);
  const s = lone("chase"); s.alerted = true; s.meter = 1;
  let gave = false;
  for (let t = 0; t < 14; t += dt) {
    const hz = 3 + t * 4; // a bit faster than a jog, it keeps him in view
    for (const e of step(s, hero(0, hz))) if (e.k === "gaveUp") gave = true;
  }
  assert.ok(!gave);
  assert.ok(s.z > 40, "followed out to " + s.z.toFixed(1));
});

test("hidden behind a hill for a while, it gets bored and heads home", () => {
  const s = lone("chase"); s.alerted = true; s.meter = 1;
  let gaveAt = -1;
  for (let t = 0; t < 20 && gaveAt < 0; t += dt) for (const e of step(s, hero(0, 12, { los: false, noise: 0 }))) if (e.k === "gaveUp") gaveAt = t;
  assert.ok(gaveAt > 4 && gaveAt < 10, "bored after " + gaveAt);
  assert.equal(s.st, "home");
});

test("when the hero falls: one leans in and yells, the others react their own way, then they wander off", () => {
  const list = camp.tiers.map((_, i) => B.makeSoldier(camp, i, i + 3));
  for (const s of list) { s.alerted = true; s.meter = 1; s.st = "chase"; }
  const h = hero(camp.x, camp.z + 4, { alive: false });
  const evk = [];
  B.stepCamp(list, dt, h, null);
  const roles = list.map((s) => s.taunt);
  assert.equal(roles.filter((r) => r === 0).length, 1);
  assert.ok(roles.every((r) => r >= 0 && r <= 3));
  for (let t = 0; t < 10; t += dt) evk.push(...B.stepCamp(list, dt, h, null).flat().map((e) => e.k));
  assert.equal(evk.filter((k) => k === "taunt").length, 1);
  assert.ok(evk.includes("cheer"));
  assert.ok(list.every((s) => s.st === "home" || s.st === "sit" || s.st === "sleep"), list.map((s) => s.st).join());
  const lead = list.find((s) => s.taunt === -1); // reset after giving up
  assert.ok(lead);
});

test("every kind has its own sound hooks for the new moves, wired in Soldiers.tsx", () => {
  const src = readFileSync("src/game/world3d/soldiers/Soldiers.tsx", "utf8");
  for (const k of ["rustback", "thornkin", "cinderjaw", "dunejackal", "frostmaw", "hollowknight"]) assert.match(src, new RegExp(k + ": \\{[^\\n]*alert: \"[\\w-]+\", taunt: \"[\\w-]+\", cheer: \"[\\w-]+\""));
  for (const e of ["roll", "hop", "taunt", "cheer", "search"]) assert.ok(src.includes('e.k === "' + e + '"'), e);
  assert.ok(src.includes("swinging: Boolean(live.swinging)"));
  assert.ok(src.includes("unitSight(u, live.x, live.z, live.y, t)"));
});
