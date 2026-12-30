// NUM-220: knee ball extras — chase balance, stuck-behind burst, tackle-win boost, saved boosts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./_tsresolve.mjs", import.meta.url);
const R = await import("../src/game/world3d/kneeBallRules.ts");
const S = await import("../src/game/world3d/kneeBallSim.ts");
const B = await import("../src/game/world3d/kneeBoosts.ts");
const L = await import("../src/game/world3d/kneeBallLive.ts");
const I = await import("../src/game/world3d/kneeBallInput.ts");
const CFG = await import("../src/game/world3d/kneeSettings.ts");
const SP = await import("../src/game/world3d/kneeSpectators.ts");
const REF = await import("../src/game/world3d/kneeRefDrag.ts");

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

test("NUM-220: saved boosts earn 1 every 30 seconds (30 s), cap at 5, persist across reload, and spend via kneeLive", () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  B.resetSavedBoostsForTest(0, 0, true);
  assert.equal(B.getSavedBoosts().count, 0);

  // 29 s -> still 0
  assert.equal(B.tickSavedBoosts(29), 0);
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

test("NUM-220: aiming circle is ~3.5x (~6 m), moves 1.6x faster, hero stays planted and faces aim point", () => {
  // Visual circle ~3.5x original spread (~6.0 m), landing accuracy unchanged
  assert.ok(Math.abs(R.AIM_CIRCLE_R - R.AIM_SPREAD_R * 3.5) < 1e-6);
  assert.ok(R.AIM_CIRCLE_R > 5.5 && R.AIM_CIRCLE_R < 6.5, `expected ~6 m radius, got ${R.AIM_CIRCLE_R}`);
  assert.ok(I.KNEE_AIM_REACH >= 14, `expected ~1.6x aim speed, got ${I.KNEE_AIM_REACH}`);

  const m = S.makeMatch(F);
  S.startHeroMatch(m);
  m.pause = 0;
  const hero = S.heroOf(m);
  const startX = hero.x;
  const startZ = hero.z;
  S.giveBall(m, hero);

  L.kneeLive.match = m;
  L.kneeLive.playing = true;
  const ctrl = I.makeKneeControls();

  // Hold throw button and push stick left + forward to move aim circle
  for (let i = 0; i < 15; i++) {
    I.stepKneeControls(
      ctrl,
      {
        steer: 1,
        throttle: 0.7,
        view: 0,
        actionHeld: true,
        pressed: i === 0,
        released: false,
        cancel: false,
        aimX: 0,
        aimY: 0,
        dragX: 0,
        dragY: 0,
      },
      0.05,
    );
    // Simulate a match step with whatever kneeLive.move is
    S.stepMatch(m, 0.05, L.kneeLive.move);
  }

  // Hero must NOT drift or move forward while holding/aiming
  assert.ok(Math.hypot(hero.x - startX, hero.z - startZ) < 1e-6, "hero must stay planted while aiming");
  assert.equal(hero.speed, 0, "hero speed must stay 0 while aiming");
  assert.equal(L.kneeLive.move.dx, 0);
  assert.equal(L.kneeLive.move.dz, 0);

  // Hero must face the aim circle
  assert.ok(L.kneeLive.aim !== null, "aim circle should be active");
  const diff = Math.abs(I.wrapAngle(hero.yaw - L.kneeLive.aim.yaw));
  assert.ok(diff < 1e-6, `hero must face aim point, yaw diff=${diff}`);

  L.kneeLive.match = null;
  L.kneeLive.playing = false;
  L.kneeLive.aim = null;
});

test("NUM-220: team color pick (Blue or Red) keeps teams even, mirrored, and scores correctly", () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  CFG.resetKneeSettingsForTest(0, 4, true);
  CFG.setHeroTeam(1);
  CFG.reloadKneeSettingsForTest();
  assert.equal(CFG.getHeroTeam(), 1, "Red team choice persists");

  const m = S.makeMatch(F);
  S.startHeroMatch(m, 1, 4);
  const hero = S.heroOf(m);
  assert.equal(hero.team, 1, "hero is on Red team");
  const activeBlue = S.activePlayers(m).filter((p) => p.team === 0);
  const activeRed = S.activePlayers(m).filter((p) => p.team === 1);
  assert.equal(activeBlue.length, 4);
  assert.equal(activeRed.length, 4);
  // Hero starts in Red's front spot (+5, 0) mirrored from Blue's (-5, 0)
  assert.equal(hero.home.u, 5);
  assert.equal(hero.home.v, 0);

  // heroResult counts Red's score as mine when hero picked Red
  m.score = [1, 3];
  const r = S.heroResult(m);
  assert.equal(r.mine, 3);
  assert.equal(r.theirs, 1);
  assert.equal(r.won, true);
  CFG.resetKneeSettingsForTest(0, 4, false);
});

test("NUM-220: difficulty 1–9 defaults to 4, remembers pick, scales opponent only, level 9 stays beatable", () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  CFG.resetKneeSettingsForTest(0, CFG.DEFAULT_KNEE_DIFFICULTY, true);
  assert.equal(CFG.getKneeDifficulty(), 4);

  const t1 = CFG.opponentTuning(1);
  const t4 = CFG.opponentTuning(4);
  const t9 = CFG.opponentTuning(9);
  // Level 4 equals original AI numbers
  assert.equal(t4.speedMult, 1.0);
  assert.equal(t4.shotSpread, 3.2);
  assert.equal(t4.catchR, R.CATCH_R);
  assert.equal(t4.tackleWaitHero, 1.0);
  assert.equal(t4.tackleCd, 1.6);
  // Monotonic scaling: 1 easier than 4, 9 harder than 4
  assert.ok(t1.speedMult < t4.speedMult && t4.speedMult < t9.speedMult);
  assert.ok(t1.shotSpread > t4.shotSpread && t4.shotSpread > t9.shotSpread);
  assert.ok(t1.catchR < t4.catchR && t4.catchR < t9.catchR);
  assert.ok(t1.tackleWaitHero > t4.tackleWaitHero && t4.tackleWaitHero > t9.tackleWaitHero);
  // Level 9 opponent base speed is still below HERO_KNEE_SPEED so it remains beatable
  const level9BaseSpeed = R.KNEE_SPEED * 0.86 * t9.speedMult;
  assert.ok(level9BaseSpeed < R.HERO_KNEE_SPEED, `level 9 speed ${level9BaseSpeed} must stay below hero speed ${R.HERO_KNEE_SPEED}`);

  // Persists across reload
  CFG.setKneeDifficulty(7);
  CFG.reloadKneeSettingsForTest();
  assert.equal(CFG.getKneeDifficulty(), 7);
  CFG.resetKneeSettingsForTest(0, 4, false);
});

test("NUM-220: Pass-to-me rule — open hero ALWAYS gets the pass; covered hero (<1.5 m) does not force a bad pass", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m, 0, 4);
  m.pause = 0;
  const hero = S.heroOf(m);
  const mates = S.activePlayers(m).filter((p) => !p.hero && p.team === 0);
  const foes = S.activePlayers(m).filter((p) => p.team === 1);
  const carrier = mates[0];
  const otherMate = mates[1];

  // Place carrier and hero with clear lane and NO opponent within 1.5 m
  const cPos = R.toWorld(F, -6, 0);
  const hPos = R.toWorld(F, 2, -4);
  carrier.x = cPos.x; carrier.z = cPos.z;
  hero.x = hPos.x; hero.z = hPos.z;
  // Park all opponents far away
  foes.forEach((f, i) => {
    const w = R.toWorld(F, 20, -12 + i * 7);
    f.x = w.x; f.z = w.z; f.stun = 99;
  });
  mates.slice(1).forEach((p, i) => {
    const w = R.toWorld(F, -20, -8 + i * 8);
    p.x = w.x; p.z = w.z; p.stun = 99;
  });

  S.giveBall(m, carrier);
  carrier.holdT = 0.3;
  assert.equal(S.requestPassCall(m, hero, "Hey, over here!"), true);
  assert.ok(hero.callT > 0);
  assert.equal(hero.callLine, "Hey, over here!");
  assert.equal(S.isOpenForCallPass(m, carrier, hero), true);

  S.stepMatch(m, 0.05);
  assert.equal(m.ball.mode, "flight", "carrier must ALWAYS pass to open calling hero");
  assert.ok(Math.hypot(m.ball.landX - hero.x, m.ball.landZ - hero.z) < 2.0, "pass aimed at hero");

  // Now put an opponent within 1.0 m (< 1.5 m) of hero, and put otherMate wide open ahead
  const m2 = S.makeMatch(F);
  S.startHeroMatch(m2, 0, 4);
  m2.pause = 0;
  const hero2 = S.heroOf(m2);
  const mates2 = S.activePlayers(m2).filter((p) => !p.hero && p.team === 0);
  const foes2 = S.activePlayers(m2).filter((p) => p.team === 1);
  const carrier2 = mates2[0];
  const openMate2 = mates2[1];
  const guard = foes2[0];

  const c2 = R.toWorld(F, -8, 0);
  const h2 = R.toWorld(F, -1, -6);
  const g2 = R.toWorld(F, -0.2, -6); // 0.8 m away from hero!
  const o2 = R.toWorld(F, 2, 6);     // wide open teammate
  carrier2.x = c2.x; carrier2.z = c2.z;
  hero2.x = h2.x; hero2.z = h2.z;
  guard.x = g2.x; guard.z = g2.z; guard.stun = 99;
  openMate2.x = o2.x; openMate2.z = o2.z;
  foes2.slice(1).forEach((f, i) => { const w = R.toWorld(F, 24, -10 + i * 8); f.x = w.x; f.z = w.z; f.stun = 99; });
  mates2.slice(2).forEach((p) => { const w = R.toWorld(F, -24, 0); p.x = w.x; p.z = w.z; p.stun = 99; });

  S.giveBall(m2, carrier2);
  carrier2.holdT = 1.1;
  hero2.callCd = 0;
  S.requestPassCall(m2, hero2, "Pass it!");
  assert.equal(S.isOpenForCallPass(m2, carrier2, hero2), false, "hero with defender 0.8 m away is NOT open");
  S.stepMatch(m2, 0.05);
  if (m2.ball.mode === "flight") {
    assert.ok(
      Math.hypot(m2.ball.landX - openMate2.x, m2.ball.landZ - openMate2.z) < Math.hypot(m2.ball.landX - hero2.x, m2.ball.landZ - hero2.z),
      "when hero is covered, carrier passes to the open teammate instead",
    );
  }
});

test("NUM-220: AI teammates call for the ball only when open and closer to goal (or carrier pressed)", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m, 0, 4);
  m.pause = 0;
  const hero = S.heroOf(m);
  const mates = S.activePlayers(m).filter((p) => !p.hero && p.team === 0);
  const foes = S.activePlayers(m).filter((p) => p.team === 1);
  const openAhead = mates[0];
  const behindMate = mates[1];

  const hPos = R.toWorld(F, -6, 0);
  const aPos = R.toWorld(F, 4, -5);
  const bPos = R.toWorld(F, -14, 5);
  hero.x = hPos.x; hero.z = hPos.z;
  openAhead.x = aPos.x; openAhead.z = aPos.z;
  behindMate.x = bPos.x; behindMate.z = bPos.z;
  mates.slice(2).forEach((p) => { const w = R.toWorld(F, -20, -10); p.x = w.x; p.z = w.z; p.stun = 99; });
  foes.forEach((f, i) => { const w = R.toWorld(F, 24, -10 + i * 6); f.x = w.x; f.z = w.z; f.stun = 99; });

  S.giveBall(m, hero);
  S.stepMatch(m, 0.05);
  assert.ok(openAhead.callT > 0, "open teammate closer to goal should wave & call for the ball");
  assert.equal(behindMate.callT, 0, "teammate behind an unpressed carrier should NOT call");
});

test("NUM-220: auto speed burst also triggers when chasing an opponent running for a loose ball, and stops once ahead", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m, 0, 4);
  m.pause = 0;
  const hero = S.heroOf(m);
  const red = m.players.find((p) => !p.hero && p.team === 1 && !p.out);
  for (const p of m.players) {
    if (p !== hero && p !== red) {
      const far = R.toWorld(F, p.team === 0 ? -27 : 27, 15);
      p.x = far.x; p.z = far.z; p.stun = 99;
    }
  }
  // Loose ball at u=+10, red at u=+2 (closer to ball), hero at u=-1.2 (behind red chasing)
  const ballW = R.toWorld(F, 10, 0);
  m.ball.mode = "loose";
  m.ball.holder = null;
  m.ball.x = ballW.x; m.ball.z = ballW.z; m.ball.vx = 0; m.ball.vz = 0;

  const redW = R.toWorld(F, 2, 0);
  const heroW = R.toWorld(F, -1.2, 0);
  const dir = R.dirToWorld(F, 1, 0);
  let bursted = false;
  for (let i = 0; i < 45; i++) {
    red.x = redW.x; red.z = redW.z;
    hero.x = heroW.x; hero.z = heroW.z;
    S.stepMatch(m, 0.05, { dx: dir.x, dz: dir.z });
    if (hero.burstT > 0 && hero.burstKind === "chase") {
      bursted = true;
      break;
    }
  }
  assert.ok(bursted, "chase burst must trigger when chasing an opponent running for a loose ball");

  // Once hero gets ahead of red toward the loose ball (u=+3.2 vs red u=+2), burst ends!
  const aheadW = R.toWorld(F, 3.2, 0);
  hero.x = aheadW.x; hero.z = aheadW.z;
  red.x = redW.x; red.z = redW.z;
  S.stepMatch(m, 0.05, { dx: dir.x, dz: dir.z });
  assert.equal(hero.burstT, 0, "loose-ball chase burst must stop once hero gets ahead of the opponent");
});

test("NUM-220: spectators sit along both sidelines clear of goal bales, react cheer/aww, and offer hero seats", () => {
  SP.resetSpectatorsForTest();
  const benches = SP.sidelineBenches(F);
  assert.equal(benches.filter((b) => b.side === 1).length, 3);
  assert.equal(benches.filter((b) => b.side === -1).length, 3);
  // Every bench is safely outside the field and clear of the goal hay stacks
  const stacks = R.goalStacks(F).map((s) => R.toWorld(F, s.u, s.v));
  for (const b of benches) {
    assert.equal(R.insideField(F, b.x, b.z, 0), false, "bench must be outside the field");
    for (const st of stacks) {
      assert.ok(Math.hypot(b.x - st.x, b.z - st.z) > 10, "bench must be well clear of goal bales");
    }
  }
  const fans = SP.spectatorSeats(F);
  assert.ok(fans.length >= 8, "spectators sit along both sidelines");
  assert.ok(fans.some((s) => s.side === 1) && fans.some((s) => s.side === -1));

  // Cheer on goal, aww on own-stack bounce
  SP.reactSpectators(["goal"]);
  assert.equal(SP.spectatorState.mood, "cheer");
  SP.reactSpectators(["hay"]);
  assert.equal(SP.spectatorState.mood, "aww");

  // Nearest hero seat found when standing near a bench
  const seat = SP.nearestHeroSeat(F, benches[0].x + 0.5, benches[0].z + 0.5, 3.2);
  assert.ok(seat !== null, "hero can sit on a sideline bench");
});

test("NUM-220: referee drag-off marches trespassing hero to sideline with message and never gets stuck", () => {
  REF.resetRefDrag();
  const m = S.makeMatch(F);
  m.resting = false;
  m.heroIn = false;
  m.phase = "ambient";

  const mid = R.toWorld(F, 0, 2);
  let hx = mid.x, hz = mid.z, hyaw = 0;
  let sawLine = false;
  let sawLock = false;
  let sawWhistle = false;

  // Stand on the field until ref runs over, grabs collar, marches hero off, and releases him
  for (let i = 0; i < 320; i++) {
    const r = REF.stepRefDrag({
      match: m,
      dt: 0.05,
      heroX: hx,
      heroZ: hz,
      heroYaw: hyaw,
      heroPlaying: false,
      practiceActive: false,
      pickupActive: false,
      heroSitting: false,
      blocked: false,
    });
    if (r.whistled) sawWhistle = true;
    if (r.message === REF.REF_DRAG_LINE) sawLine = true;
    if (r.locked) {
      sawLock = true;
      hx = r.heroX;
      hz = r.heroZ;
      hyaw = r.heroYaw;
    } else if (sawLock) {
      hx = r.heroX;
      hz = r.heroZ;
      break;
    }
  }
  assert.ok(sawWhistle, "referee blows whistle on trespass");
  assert.ok(sawLine, "referee says Off the field! You're not playing!");
  assert.ok(sawLock, "controls lock briefly while marching to sideline");
  assert.equal(REF.refDragLocked(), false, "controls unlock after reaching sideline");
  assert.equal(R.insideField(F, hx, hz, 0), false, "hero is deposited outside the field on the sideline");

  // Hard safety: blocked / interruption immediately releases lock so hero can never get stuck
  REF.kneeRefDrag.stage = "march";
  REF.kneeRefDrag.lockT = 0;
  const safe = REF.stepRefDrag({
    match: m,
    dt: 0.05,
    heroX: mid.x,
    heroZ: mid.z,
    heroYaw: 0,
    heroPlaying: false,
    practiceActive: false,
    pickupActive: false,
    heroSitting: false,
    blocked: true,
  });
  assert.equal(safe.locked, false, "interruption releases drag-off lock immediately");
  REF.resetRefDrag();
});

test("NUM-220: human-like flight reading gives AI a reaction delay and initial guess error before homing in", () => {
  const m = S.makeMatch(F);
  m.pause = 0;
  const thrower = m.players[0];
  const chaser = m.players[5];
  for (const p of m.players) {
    if (p !== thrower && p !== chaser) {
      const far = R.toWorld(F, -27, 15);
      p.x = far.x; p.z = far.z; p.stun = 99;
    }
  }
  const tPos = R.toWorld(F, -12, 0);
  const cPos = R.toWorld(F, 2, -6);
  const target = R.toWorld(F, 4, 2);
  thrower.x = tPos.x; thrower.z = tPos.z;
  chaser.x = cPos.x; chaser.z = cPos.z;
  S.giveBall(m, thrower);
  S.throwBall(m, thrower, S.yawTo(tPos.x, tPos.z, target.x, target.z), Math.hypot(target.x - tPos.x, target.z - tPos.z));

  // Immediately after throw (0.05 s < reaction delay): chaser hasn't snapped straight to landing spot yet
  S.stepMatch(m, 0.05);
  assert.ok((chaser.readDelay ?? 0) >= 0.1, "chaser has a reaction delay");
  assert.ok(Math.hypot(chaser.readErrX ?? 0, chaser.readErrZ ?? 0) >= 1.5, "chaser starts with an initial guess error");
  assert.ok(Math.hypot(chaser.x - cPos.x, chaser.z - cPos.z) < 0.05, "chaser does not snap-sprint during reaction delay");

  // Later in the flight (after reaction delay), chaser moves toward the general area and homes in
  for (let i = 0; i < 16 && m.ball.mode === "flight"; i++) S.stepMatch(m, 0.05);
  assert.ok(Math.hypot(chaser.x - cPos.x, chaser.z - cPos.z) > 0.4, "chaser moves toward the ball after reacting");
});
