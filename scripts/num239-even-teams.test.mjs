// NUM-239: every knee ball start path gives Blue and Red equal, mirrored teams.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const PU = await E.load("world3d/kneePickup.ts");
const PR = await E.load("world3d/kneePractice.ts");
const T = await E.load("world3d/kneeTournament.ts");
const C = await E.load("world3d/kneeCheat.ts");
const CH = await E.load("chronicle.ts");
const F = await E.load("world3d/newTownFolk.ts");
const { kneeLive } = E.L;
const { live } = E.W;
let m;

function run(seconds, dt = 0.05) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    T.stepTournament(m, live.day, dt, kneeLive.playing || m.heroIn, true);
    E.A.tickKneeBall(m, dt);
    E.tick();
  }
}

beforeEach(() => {
  E.start();
  if (kneeLive.playing) E.A.endKneeBall("load");
  Object.assign(PU.kneePickup, { friends: [], pos: {}, released: [], active: false, waiting: [] });
  PR.kneePractice.active = false;
  localStorage.removeItem("numera.kit");
  T.resetTournament();
  C.cheat.force = false;
  m = E.m;
  live.day = T.dayAt(14.5);
  Object.assign(live, { house: null, paused: false, talking: false });
  Object.assign(live, { x: m.field.x, z: m.field.z });
  run(0.5);
});
after(async () => { C.cheat.force = null; await E.close(); });

function check(size, label) {
  assert.equal(kneeLive.playing, true, label + ": playing");
  const ps = E.S.activePlayers(m);
  const teams = [0, 1].map((t) => ps.filter((p) => p.team === t));
  assert.equal(teams[0].length, size, label + ": Blue including hero");
  assert.equal(teams[1].length, size, label + ": Red");
  assert.equal(teams[0].filter((p) => p.hero).length, 1, label + ": hero on Blue");
  assert.equal(new Set(ps.map((p) => [p.x.toFixed(3), p.z.toFixed(3)].join(","))).size, ps.length, label + ": no overlapping players");
  const local = (p) => E.R.toLocal(m.field, p.x, p.z);
  const red = teams[1].map(local);
  for (const b of teams[0].map(local)) {
    assert.ok(red.some((r) => Math.abs(r.u + b.u) < 1e-6 && Math.abs(r.v - b.v) < 1e-6),
      label + ": Red mirrors Blue at " + JSON.stringify(b) + "; Red " + JSON.stringify(red));
  }
}

function verify(size, label) {
  check(size, label + " at start");
  run(1.5);
  // Replay kick-off to check the formation after the entry fade.
  E.S.kickoff(m);
  check(size, label + " after entering");
  // A goal's kick-off.
  m.kickNext = true;
  m.pause = 0.01;
  m.resting = false;
  E.S.stepMatch(m, 0.02);
  check(size, label + " after a goal");
  C.clearCheat(m);
  check(size, label + " after cheater cleanup");
}

function joinAtFlagman() {
  Object.assign(live, E.A.kneeExitSpot(m.field));
  CH.applyTalkAct(E.A.KNEE_JOIN_ACT);
}

function addFriends(n) {
  for (const v of F.TOWN_VILLAGERS.slice(0, n)) {
    PU.kneePickup.friends.push(v.id);
    PU.kneePickup.pos[v.id] = { x: v.day[0].x, z: v.day[0].z, yaw: 0, moving: false };
  }
}

test("villager-only tournament is 4 against 4 and mirrored", () => {
  E.S.kickoff(m);
  assert.equal(E.S.activePlayers(m).length, 8);
  const blue = E.S.activePlayers(m).filter((p) => p.team === 0).map((p) => E.R.toLocal(m.field, p.x, p.z));
  const red = E.S.activePlayers(m).filter((p) => p.team === 1).map((p) => E.R.toLocal(m.field, p.x, p.z));
  for (const b of blue) assert.ok(red.some((r) => Math.abs(r.u + b.u) < 1e-6 && Math.abs(r.v - b.v) < 1e-6));
});

test("morning and afternoon tournaments joined through the flag man are 4 against 4", () => {
  for (const hour of [9.1, 16.6]) {
    if (kneeLive.playing) { E.A.endKneeBall("load"); run(0.2); }
    T.resetTournament();
    live.day = T.dayAt(hour);
    run(0.3);
    joinAtFlagman();
    verify(4, "tournament at " + hour);
    E.A.endKneeBall("quit");
    assert.equal(E.S.activePlayers(m).length, 8, "villagers return to 4 against 4");
  }
});

test("test kit match and direct simulation start are 4 against 4", () => {
  localStorage.setItem("numera.kit", "1");
  joinAtFlagman();
  verify(4, "test kit");
  E.A.endKneeBall("load");
  const direct = E.S.makeMatch(E.R.kneeBallHome());
  E.S.startHeroMatch(direct);
  const active = E.S.activePlayers(direct);
  assert.deepEqual([0, 1].map((t) => active.filter((p) => p.team === t).length), [4, 4]);
});

for (const from of ["field button", "flag man"]) {
  test("pickup game started by " + from + ": every number of friends gives even mirrored teams", () => {
    for (let n = 1; n <= 9; n++) {
      if (kneeLive.playing) E.A.endKneeBall("load");
      run(0.2);
      Object.assign(PU.kneePickup, { friends: [], pos: {}, released: [], active: false, waiting: [] });
      live.day = T.dayAt(14.5);
      addFriends(n);
      if (from === "field button") {
        Object.assign(live, { x: m.field.x, z: m.field.z });
        assert.equal(PU.startPickupGame(true), true);
      } else {
        Object.assign(live, E.A.kneeExitSpot(m.field));
        CH.applyTalkAct(PU.PICKUP_START_ACT);
      }
      const total = Math.min(n, PU.PICKUP_MAX_FRIENDS) + 1;
      verify(Math.ceil(total / 2), from + " with " + n + " friends");
      E.A.endKneeBall("quit");
    }
  });
}

test("solo practice has only the hero; a later match is still even", () => {
  Object.assign(live, { x: m.field.x, z: m.field.z });
  assert.equal(PR.startKneePractice(), true);
  assert.equal(E.S.activePlayers(m).length, 1);
  assert.equal(E.S.activePlayers(m)[0].hero, true);
  PR.endKneePractice("stand");
  run(0.2);
  localStorage.setItem("numera.kit", "1");
  joinAtFlagman();
  verify(4, "match after practice");
});
