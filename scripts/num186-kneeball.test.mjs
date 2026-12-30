// NUM-186: knee ball rules, ball flight, catches, tackles, AI and a full match.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./_tsresolve.mjs", import.meta.url);
const R = await import("../src/game/world3d/kneeBallRules.ts");
const S = await import("../src/game/world3d/kneeBallSim.ts");

const F = { x: 100, z: -50, w: 60, d: 36, rotation: 0.6 };

test("field local/world transforms round-trip with rotation", () => {
  for (const [u, v] of [[0, 0], [30, 18], [-25, 7], [12, -8]]) {
    const w = R.toWorld(F, u, v);
    const l = R.toLocal(F, w.x, w.z);
    assert.ok(Math.abs(l.u - u) < 1e-9 && Math.abs(l.v - v) < 1e-9);
  }
  const end = R.toWorld(F, 30, 0);
  assert.ok(Math.abs(Math.hypot(end.x - F.x, end.z - F.z) - 30) < 1e-9);
});

test("throws have a hard distance limit and land where planned", () => {
  assert.equal(R.clampThrowDist(100), R.THROW_MAX);
  assert.equal(R.clampThrowDist(0), R.THROW_MIN);
  const a = R.planThrow(F, F.x, R.HOLD_Y, F.z, 0.3, 500);
  assert.equal(a.dist, R.THROW_MAX);
  const b = { ...a.from, vx: a.vel.x, vy: a.vel.y, vz: a.vel.z };
  const dt = 1 / 240;
  for (let t = 0; t < a.flight - dt / 2; t += dt) R.stepFlight(b, dt);
  assert.ok(Math.hypot(b.x - a.land.x, b.z - a.land.z) < 0.1, "lands at the landing spot");
  const pts = R.arcPoints(a);
  assert.ok(Math.max(...pts.map((p) => p.y)) > R.HOLD_Y + 0.3, "the aim line curves up");
});

test("the two goal hay stacks are solid, the field between them is clear, players stay in the field", () => {
  const stacks = R.goalStacks(F);
  assert.equal(stacks.length, 2);
  for (const st of stacks) {
    const bale = R.toWorld(F, st.u, st.v);
    const p = R.resolveSolids(F, bale.x + 0.1, bale.z, 0.38);
    // pushed out of the stack (a stack stands near the end line, so the field edge may stop the push a little early)
    assert.ok(Math.hypot(p.x - bale.x, p.z - bale.z) >= R.STACK_R * 0.85, "player pushed out of the stack");
  }
  for (const [u, v] of [[-12, -8], [12, 8], [0, -12], [0, 12], [0, 0]]) {
    const w = R.toWorld(F, u, v);
    const p = R.resolveSolids(F, w.x, w.z, 0.38);
    assert.ok(Math.hypot(p.x - w.x, p.z - w.z) < 1e-9, "no loose bales on the field");
  }
  const far = R.toWorld(F, 90, 0);
  const q = R.resolveSolids(F, far.x, far.z, 0.38);
  assert.ok(R.toLocal(F, q.x, q.z).u <= 30 - 0.38 + 1e-6);
});

test("two teams of 4 villagers plus the hero, kick-off in the middle", () => {
  const m = S.makeMatch(F);
  assert.equal(m.players.filter((p) => !p.hero && p.team === 0).length, 4);
  assert.equal(m.players.filter((p) => p.team === 1).length, 4);
  assert.equal(m.players.filter((p) => p.hero).length, 1);
  assert.equal(S.activePlayers(m).length, 8);
  assert.ok(Math.hypot(m.ball.x - F.x, m.ball.z - F.z) < 1e-6);
});

test("standing where a throw lands catches it; otherwise it falls loose and is picked up by walking onto it", () => {
  const m = S.makeMatch(F);
  m.pause = 0;
  const thrower = m.players[3];
  S.giveBall(m, thrower);
  const mate = m.players[1];
  const yaw = S.yawTo(thrower.x, thrower.z, mate.x, mate.z);
  S.throwBall(m, thrower, yaw, Math.hypot(mate.x - thrower.x, mate.z - thrower.z));
  for (let i = 0; i < 300 && m.ball.mode === "flight"; i++) S.stepMatch(m, 1 / 60);
  // the teammate (or someone) may have moved; force the scenario directly instead
  const m2 = S.makeMatch(F);
  m2.pause = 0;
  for (const p of m2.players) { p.x += 0; }
  const th = m2.players[0];
  S.giveBall(m2, th);
  const spot = R.toWorld(F, 0, 14);
  // park everyone far from the landing spot
  for (const p of m2.players) { const w = R.toWorld(F, p.team === 0 ? -28 : 28, p.id % 2 ? 16 : -16); p.x = w.x; p.z = w.z; p.stun = 99; }
  S.throwBall(m2, th, S.yawTo(th.x, th.z, spot.x, spot.z), Math.hypot(spot.x - th.x, spot.z - th.z));
  for (let i = 0; i < 400 && m2.ball.mode === "flight"; i++) S.stepMatch(m2, 1 / 60);
  assert.equal(m2.ball.mode, "loose", "nobody there: it lands loose");
  const picker = m2.players[2];
  picker.stun = 0;
  picker.x = m2.ball.x + 0.3;
  picker.z = m2.ball.z;
  S.stepMatch(m2, 1 / 60);
  assert.equal(m2.ball.holder, picker.id, "walk onto it and you're holding it");

  const m3 = S.makeMatch(F);
  m3.pause = 0;
  const t3 = m3.players[0];
  for (const p of m3.players) { const w = R.toWorld(F, p.team === 0 ? -28 : 28, p.id % 2 ? 16 : -16); p.x = w.x; p.z = w.z; p.stun = 99; }
  t3.stun = 0;
  S.giveBall(m3, t3);
  const c = m3.players[6];
  c.stun = 0;
  S.throwBall(m3, t3, S.yawTo(t3.x, t3.z, spot.x, spot.z), Math.hypot(spot.x - t3.x, spot.z - t3.z));
  c.x = m3.ball.landX;
  c.z = m3.ball.landZ;
  for (let i = 0; i < 400 && m3.ball.mode === "flight"; i++) { c.x = m3.ball.landX; c.z = m3.ball.landZ; S.stepMatch(m3, 1 / 60); }
  assert.equal(m3.ball.holder, c.id, "standing at the landing spot catches it");
});

test("a tackle knocks the ball loose and is gentle", () => {
  const m = S.makeMatch(F);
  m.pause = 0;
  const holder = m.players[1];
  S.giveBall(m, holder);
  const opp = m.players[5];
  opp.x = holder.x + 0.8;
  opp.z = holder.z;
  assert.equal(S.tryTackle(m, opp), true);
  assert.equal(m.ball.mode, "loose");
  assert.ok(holder.stun > 0);
});

test("a throw into the goal mouth scores for the attacking team", () => {
  const m = S.makeMatch(F);
  m.pause = 0;
  const p = m.players[3];
  const goal = R.toWorld(F, 31, 0);
  const from = R.toWorld(F, 20, 0);
  p.x = from.x;
  p.z = from.z;
  for (const o of m.players) if (o !== p) o.stun = 99;
  S.giveBall(m, p);
  S.throwBall(m, p, S.yawTo(p.x, p.z, goal.x, goal.z), 12);
  for (let i = 0; i < 300 && m.score[0] + m.score[1] === 0; i++) S.stepMatch(m, 1 / 60);
  assert.equal(m.score[0], 1);
});

test("villagers play a whole match on their own and goals happen", () => {
  const m = S.makeMatch(F, 3);
  let goals = 0;
  let throws = 0;
  for (let i = 0; i < 60 * 240; i++) {
    S.stepMatch(m, 1 / 60);
    for (const e of m.events) {
      if (e === "goal") goals++;
      if (e === "throw") throws++;
    }
    m.events.length = 0;
    for (const p of m.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
  }
  assert.ok(throws > 5, "players pass and shoot");
  assert.ok(goals > 0, "goals are scored");
});

test("hero joins, the clock runs out, result and prize", () => {
  const m = S.makeMatch(F);
  S.startHeroMatch(m);
  assert.equal(m.heroIn, true);
  assert.equal(S.activePlayers(m).length, 8);
  for (let i = 0; i < 60 * (R.MATCH_S + 60); i++) S.stepMatch(m, 1 / 60, { dx: 0, dz: 0 });
  assert.equal(m.phase, "over");
  const r = S.heroResult(m);
  assert.equal(r.prize, R.prizeFor(r.mine, r.theirs));
  S.leaveHeroMatch(m);
  assert.equal(m.heroIn, false);
});

test("knee speed is slower than walking", () => {
  assert.ok(R.KNEE_SPEED < 3.12 && R.HERO_KNEE_SPEED < 3.12);
});

test("hitting your own hay stack does not score, and carrying the ball into a stack does not score", () => {
  const m = S.makeMatch(F);
  m.pause = 0;
  const p = m.players[3]; // team 0, defends the -u stack
  for (const o of m.players) if (o !== p) o.stun = 99;
  const own = R.toWorld(F, R.goalStacks(F)[0].u, 0);
  const from = R.toWorld(F, -20, 0);
  p.x = from.x; p.z = from.z;
  S.giveBall(m, p);
  S.throwBall(m, p, S.yawTo(p.x, p.z, own.x, own.z), 10);
  for (let i = 0; i < 240; i++) S.stepMatch(m, 1 / 60);
  assert.equal(m.score[0] + m.score[1], 0, "own stack hit scores nothing");
  // carry the ball right up to the other team's stack
  const other = R.toWorld(F, R.goalStacks(F)[1].u, 0);
  p.x = other.x - 1.0; p.z = other.z;
  S.giveBall(m, p);
  for (let i = 0; i < 90; i++) {
    p.throwCd = 99; // he only carries it, never throws
    const d = Math.hypot(other.x - p.x, other.z - p.z) || 1;
    S.drivePlayer(m, p, (other.x - p.x) / d, (other.z - p.z) / d, 1 / 60, 2);
    S.stepMatch(m, 1 / 60);
  }
  assert.equal(m.ball.holder, p.id, "still carrying");
  assert.equal(m.score[0] + m.score[1], 0, "walking it in scores nothing");
});
