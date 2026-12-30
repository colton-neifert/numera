// NUM-220: knee ball extras — chase balance, stuck-behind burst, tackle-win boost, saved boosts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./_tsresolve.mjs", import.meta.url);
const R = await import("../src/game/world3d/kneeBallRules.ts");
const S = await import("../src/game/world3d/kneeBallSim.ts");
const B = await import("../src/game/world3d/kneeBoosts.ts");
const L = await import("../src/game/world3d/kneeBallLive.ts");

const F = { x: 100, z: -50, w: 60, d: 36, rotation: 0.4 };

test("NUM-220: chase balance gives the team WITHOUT the ball ~8% more speed (both teams, including hero)", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m);
  m.pause = 0;
  const hero = S.heroOf(m);
  const red = m.players.find((p) => !p.hero && p.team === 1 && !p.out);
  const blueMate = m.players.find((p) => !p.hero && p.team === 0 && !p.out);

  // When ball is loose: nobody gets chase bonus
  assert.equal(S.chaseMult(m, hero), 1);
  assert.equal(S.chaseMult(m, red), 1);

  // When Red holds the ball: Blue (including hero) gets ~8% faster; Red stays 1x
  S.giveBall(m, red);
  assert.equal(S.chaseMult(m, hero), S.CHASE_SPEED_MULT);
  assert.equal(S.chaseMult(m, blueMate), S.CHASE_SPEED_MULT);
  assert.equal(S.chaseMult(m, red), 1);

  // Measure actual hero travel distance with vs without Red holding the ball
  const start = R.toWorld(F, -10, 0);
  hero.x = start.x;
  hero.z = start.z;
  const dir = R.dirToWorld(F, 1, 0);
  S.stepMatch(m, 0.05, { dx: dir.x, dz: dir.z });
  const distChase = Math.hypot(hero.x - start.x, hero.z - start.z);

  // Now Blue holds the ball -> hero is on the ball-owning team -> 1x speed
  S.giveBall(m, blueMate);
  hero.x = start.x;
  hero.z = start.z;
  S.stepMatch(m, 0.05, { dx: dir.x, dz: dir.z });
  const distNormal = Math.hypot(hero.x - start.x, hero.z - start.z);
  const ratio = distChase / distNormal;
  assert.ok(ratio > 1.07 && ratio < 1.09, `expected ~1.08 chase ratio, got ${ratio}`);
  assert.equal(S.chaseMult(m, red), S.CHASE_SPEED_MULT);
});

test("NUM-220: stuck-behind burst triggers after ~1.5 s close behind carrier, boosts speed, and ends once ahead", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m);
  m.pause = 0;
  const hero = S.heroOf(m);
  const red = m.players.find((p) => !p.hero && p.team === 1 && !p.out);
  // Park everyone else out of the way
  for (const p of m.players) {
    if (p !== hero && p !== red) {
      const far = R.toWorld(F, p.team === 0 ? -27 : 27, 15);
      p.x = far.x;
      p.z = far.z;
      p.stun = 99;
    }
  }
  S.giveBall(m, red);
  // Red attacks -u, so behind Red is +u relative to Red
  const redPos = R.toWorld(F, 0, 0);
  red.x = redPos.x;
  red.z = redPos.z;
  red.throwCd = 99; // keep Red holding so we can test the chase burst cleanly

  const behindPos = R.toWorld(F, 3.2, 0);
  hero.x = behindPos.x;
  hero.z = behindPos.z;

  const chaseDir = R.dirToWorld(F, -1, 0);
  let bursted = false;
  for (let i = 0; i < 45; i++) {
    // Keep hero hovering close behind Red while actively chasing
    hero.x = behindPos.x;
    hero.z = behindPos.z;
    S.stepMatch(m, 0.05, { dx: chaseDir.x, dz: chaseDir.z });
    if (hero.burstT > 0 && hero.burstKind === "chase") {
      bursted = true;
      break;
    }
  }
  assert.ok(bursted, "stuck-behind burst should trigger after ~1.5 s chasing close behind carrier");
  assert.ok(hero.burstT > 0.85 && hero.burstT <= S.BURST_DURATION_S);
  assert.equal(S.burstMult(hero), S.BURST_SPEED_MULT);

  // Moving ahead of Red (further toward -u than Red) ends the chase burst early
  const aheadPos = R.toWorld(F, -1.5, 0);
  hero.x = aheadPos.x;
  hero.z = aheadPos.z;
  S.stepMatch(m, 0.05, { dx: chaseDir.x, dz: chaseDir.z });
  assert.equal(hero.burstT, 0, "chase burst should end once ahead of the carrier");
  assert.equal(hero.burstKind, "none");
});

test("NUM-220: tackle-win boost gives tackler a short burst and brief tackle protection (no ping-pong)", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m);
  m.pause = 0;
  const hero = S.heroOf(m);
  const red1 = m.players.find((p) => !p.hero && p.team === 1 && !p.out);
  const red2 = m.players.find((p) => !p.hero && p.team === 1 && !p.out && p !== red1);

  S.giveBall(m, red1);
  hero.x = red1.x + 0.4;
  hero.z = red1.z;
  assert.equal(S.tryTackle(m, hero), true);
  assert.ok(hero.burstT > 0, "tackler gets a short burst");
  assert.equal(hero.burstKind, "tackle");
  assert.ok(hero.tackleProtect > 0.5, "tackler gets brief tackle protection");

  // Hero picks up the loose ball; red2 tries to immediately tackle back -> blocked by tackleProtect
  S.giveBall(m, hero);
  red2.x = hero.x + 0.4;
  red2.z = hero.z;
  red2.stun = 0;
  red2.tackleCd = 0;
  assert.equal(S.tryTackle(m, red2), false, "tackle protection prevents immediate tackle ping-pong");

  // Once tackle protection expires, tackling works again
  hero.tackleProtect = 0;
  assert.equal(S.tryTackle(m, red2), true, "tackling succeeds after protection expires");
});

test("NUM-220: saved boosts earn 1 every 2 minutes, cap at 5, persist across reload, and spend via kneeLive", () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  B.resetSavedBoostsForTest(0, 0, true);
  assert.equal(B.getSavedBoosts().count, 0);

  // 119 s -> still 0
  assert.equal(B.tickSavedBoosts(119), 0);
  assert.equal(B.getSavedBoosts().count, 0);

  // +1 s -> earns 1st boost
  assert.equal(B.tickSavedBoosts(1), 1);
  assert.equal(B.getSavedBoosts().count, 1);

  // +1000 s -> caps at 5
  B.tickSavedBoosts(1000);
  assert.equal(B.getSavedBoosts().count, 5);

  // Persists across reload
  B.reloadSavedBoostsForTest();
  assert.equal(B.getSavedBoosts().count, 5);

  // Spending via kneeLive.boostRequest triggers hero burst and decrements saved count
  const m = S.makeMatch(F);
  S.startHeroMatch(m);
  m.pause = 0;
  L.kneeLive.match = m;
  L.kneeLive.playing = true;
  L.kneeLive.boostRequest = true;
  L.applyKneeRequests();
  assert.equal(B.getSavedBoosts().count, 4);
  assert.ok(S.heroOf(m).burstT >= B.SAVED_BOOST_DURATION_S - 0.01);
  assert.equal(S.heroOf(m).burstKind, "saved");
  L.kneeLive.match = null;
  L.kneeLive.playing = false;
});
