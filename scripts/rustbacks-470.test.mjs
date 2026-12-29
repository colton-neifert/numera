// Run 470 RUSTBACKS (pure): soldier brain + data. Awareness front vs behind, crouch, sleepers, campmates join in,
// two attackers at a time, 5-6 heart hits, shield stops a swing, blocks, leash home, fall -> char -> crumble -> gone.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "rb470-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { FOE_WEAPONS, rarityOf } = await import(pathToFileURL(join(dir, "foeWeapons.mjs")).href);
const { CAMPS, SOLDIER_KINDS, FT, LEASH_R } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);
const dt = 1 / 30;
const hero = (x, z, o = {}) => ({ x, z, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true, ...o });
const camp = CAMPS[0];
function lone(st = "sit") {
  const s = B.makeSoldier(camp, 0, 1.3);
  s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.seatYaw = 0; s.campX = 0; s.campZ = 0; s.st = st; s.sleeper = st === "sleep";
  s.archer = false; // NUM-165: rb1-0 is now an archer; these tests check ordinary melee soldiers
  return s;
}
function timeToAlert(s, h, max = 20) {
  for (let t = 0; t < max; t += dt) { B.stepSoldier(s, dt, h, { canAttack: true, solid: null }); if (s.alerted) return t; }
  return Infinity;
}

test("no golden-triangle relic anywhere in the roster", () => {
  for (const w of Object.values(FOE_WEAPONS)) assert.ok(!/triforce|relic gear/i.test(w.name), w.name);
});

test("data: rustback weapons are Payton's six, in rarity order; tiers tint the armour", () => {
  const rb = Object.values(FOE_WEAPONS).filter((w) => w.owner === "rustback").map((w) => w.name);
  assert.deepEqual(rb, ["Rusty Cleaver", "Scrap Hammer", "Tusk Club", "Iron Spiked Ram", "Gear Axe", "Bone Harpoon"]);
  assert.equal(rarityOf([100, 100]), "mythical");
  assert.equal(rarityOf([1, 15]), "common");
  assert.equal(SOLDIER_KINDS.rustback.tiers.length, 3);
  // NUM-165 stage 2: the small vp1 pair by the village is deliberately only two weak soldiers
  for (const c of CAMPS) assert.ok(c.id === "vp1" ? c.tiers.length === 2 : c.tiers.length >= 3 && c.tiers.length <= 5, "groups of about 4");
});

test("hits for about 5-6 hearts (20-24 quarters) by tier", () => {
  for (const t of [0, 1, 2]) {
    const c = { ...camp, tiers: [t] , sleeper: -1 };
    const n = B.soldierDmg(B.makeSoldier(c, 0, 2));
    assert.ok(n >= 20 && n <= 24, String(n));
  }
});

test("sees about 20 ft ahead, not behind; front notices much faster", () => {
  const front = timeToAlert(lone(), hero(0, 5));
  const behind = timeToAlert(lone(), hero(0, -5));
  assert.ok(front < 1.5, "front " + front);
  assert.ok(behind > front * 2.5, "behind " + behind);
  // Run 515 HUMAN_EYES (Kal t1438u): sight now reaches about 15 m (was 20 ft); 30 m away is still unseen
  assert.equal(timeToAlert(lone(), hero(0, 30, { noise: 0 })), Infinity, "still at 30 m: unseen");
});

test("crouched behind = unnoticed; loud in front = noticed", () => {
  assert.equal(timeToAlert(lone(), hero(0, -2.5, { crouch: true, noise: 0.3 }), 10), Infinity);
  assert.ok(timeToAlert(lone(), hero(0, 4, { noise: 1 })) < 1);
});

test("sleepers are much harder to wake, a bit easier from the front", () => {
  const awakeBehind = timeToAlert(lone(), hero(0, -2, { noise: 0.8 }));
  const sleepBehind = timeToAlert(lone("sleep"), hero(0, -2, { noise: 0.8 }), 60);
  const sleepFront = timeToAlert(lone("sleep"), hero(0, 2, { noise: 0.8 }), 60);
  assert.ok(sleepBehind > awakeBehind * 2, sleepBehind + " vs " + awakeBehind);
  assert.ok(sleepFront < sleepBehind, sleepFront + " vs " + sleepBehind);
});

test("the meter drains when you back off before it fills", () => {
  const s = lone();
  for (let t = 0; t < 0.25; t += dt) B.stepSoldier(s, dt, hero(0, 5), { canAttack: true, solid: null });
  const m = s.meter;
  assert.ok(m > 0 && m < 1);
  for (let t = 0; t < 2; t += dt) B.stepSoldier(s, dt, hero(0, 40, { noise: 0 }), { canAttack: true, solid: null });
  assert.ok(s.meter < m);
  assert.equal(s.alerted, false);
});

test("one alert wakes the camp; at most two swing at once; a landed swing hurts", () => {
  const list = camp.tiers.map((_, i) => B.makeSoldier(camp, i, i + 1));
  const h = hero(camp.x, camp.z + 3.2, { noise: 1 });
  let hurt = 0, maxBusy = 0;
  for (let t = 0; t < 8; t += dt) {
    const evs = B.stepCamp(list, dt, h, null);
    for (const e of evs.flat()) if (e.k === "hurtHero") { hurt++; assert.ok(e.n >= 20); }
    maxBusy = Math.max(maxBusy, list.filter((s) => s.st === "windup" || s.st === "swing").length);
  }
  assert.ok(list.every((s) => s.alerted), "all joined");
  assert.ok(maxBusy <= 2, "busy " + maxBusy);
  assert.ok(hurt > 0);
});

test("a raised shield stops the swing and leaves it open", () => {
  const s = lone("chase"); s.alerted = true; s.meter = 1;
  const h = hero(0, 1.6, { shieldBlocks: true });
  let blocked = false, hurt = false;
  for (let t = 0; t < 3; t += dt) for (const e of B.stepSoldier(s, dt, h, { canAttack: true, solid: null })) { if (e.k === "blockedByHero") blocked = true; if (e.k === "hurtHero") hurt = true; }
  assert.ok(blocked && !hurt);
});

test("blocks some front cuts, never more than two in a row, never from behind", () => {
  const s = lone("chase"); s.alerted = true; s.meter = 1; s.maxHp = s.hp = 999; s.atkCd = 99;
  let guards = 0, streak = 0, maxStreak = 0, struck = 0;
  for (let i = 0; i < 300; i++) {
    s.st = "chase"; s.hitCool = 0; s.yaw = 0; s.x = 0; s.z = 0; s.kx = s.kz = 0;
    const ev = B.stepSoldier(s, dt, hero(0, 1.5, { slash: { x: 0, z: 1, r: 1.2 } }), { canAttack: false, solid: null });
    if (ev.some((e) => e.k === "guard")) { guards++; streak++; maxStreak = Math.max(maxStreak, streak); }
    if (ev.some((e) => e.k === "struck")) { struck++; streak = 0; }
  }
  assert.ok(guards > 30 && struck > 100, guards + "/" + struck);
  assert.ok(maxStreak <= 2);
  const b = lone("chase"); b.alerted = true; b.maxHp = b.hp = 999;
  for (let i = 0; i < 100; i++) {
    b.st = "chase"; b.hitCool = 0; b.yaw = Math.PI; b.x = 0; b.z = 0;
    const ev = B.stepSoldier(b, dt, hero(0, 1.5, { slash: { x: 0, z: 1, r: 1.2 } }), { canAttack: false, solid: null });
    assert.ok(!ev.some((e) => e.k === "guard"));
    b.yaw = Math.PI;
  }
});

test("leash: led far from camp it gives up, walks home, heals and sits back down", () => {
  const s = lone("chase"); s.alerted = true; s.meter = 1; s.hp = 3;
  let gave = false, home = false;
  for (let t = 0; t < 200 && !home; t += dt) {
    const hz = Math.min(LEASH_R + 30, 3 + t * 5);
    for (const e of B.stepSoldier(s, dt, hero(0, hz, { noise: 0 }), { canAttack: true, solid: null })) { if (e.k === "gaveUp") gave = true; if (e.k === "homeAgain") home = true; }
  }
  assert.ok(gave && home);
  assert.equal(s.st, "sit");
  assert.equal(s.hp, s.maxHp);
});

test("defeat: fall -> char -> crumble -> gone, and drops are real", () => {
  const s = lone("chase"); s.alerted = true; s.hp = 1;
  const seen = []; const evk = [];
  for (let t = 0; t < 6; t += dt) {
    const ev = B.stepSoldier(s, dt, hero(0, -1.4, { slash: t < dt * 2 ? { x: 0, z: -1, r: 1.2 } : null }), { canAttack: false, solid: null });
    if (seen[seen.length - 1] !== s.st) seen.push(s.st);
    evk.push(...ev.map((e) => e.k));
  }
  assert.deepEqual(seen.slice(-4), ["fall", "char", "crumble", "gone"]);
  for (const k of ["died", "crumble", "gone"]) assert.ok(evk.includes(k), k);
  const d = B.rollSoldierDrop(s, 0, 0.5);
  assert.equal(d.weapon, s.weapon);
  assert.ok(FOE_WEAPONS[d.weapon]);
  assert.equal(B.rollSoldierDrop(s, 0.99, 0.99).weapon, null);
});
