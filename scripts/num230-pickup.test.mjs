// NUM-230: knee ball pickup games (ask villagers, friends follow, start with 1+ friends, even teams).
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const PU = await E.load("world3d/kneePickup.ts");
const T = await E.load("world3d/kneeTournament.ts");
const D = await E.load("dialogue.ts");
const CH = await E.load("chronicle.ts");
const F = await E.load("world3d/newTownFolk.ts");
const { kneeLive } = E.L;
const { live } = E.W;
let m;

const IDS = F.TOWN_VILLAGERS.map((v) => v.id);
const id = (key) => "newtown-folk-" + key;

function run(seconds, dt = 0.05) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    T.stepTournament(m, live.day, dt, kneeLive.playing || m.heroIn, true);
    E.A.tickKneeBall(m, dt);
    E.tick();
  }
}

function resetPickup() {
  PU.kneePickup.friends = [];
  PU.kneePickup.pos = {};
  PU.kneePickup.released = [];
  PU.kneePickup.active = false;
  PU.kneePickup.waiting = [];
}

/** Talk to a villager and pick "Wanna play knee ball with me?". Returns the villager's answer. */
function askThroughTalk(villagerId) {
  const lines = D.passerBy(villagerId).lines("Kal");
  const last = lines[lines.length - 1];
  const pick = last.picks?.find((p) => p.label === PU.PICKUP_ASK_LABEL);
  assert.ok(pick, villagerId + " offers the knee ball question");
  CH.applyTalkAct(pick.act);
  return { lines, answer: pick.say[0]?.text ?? "" };
}

function flagManLines() {
  return D.npcById("kneeball-flagman").lines({ name: "Kal", cleared: [], met: [], songs: [] });
}

beforeEach(() => {
  E.start();
  if (kneeLive.playing) E.A.endKneeBall("load");
  resetPickup();
  localStorage.removeItem("numera.kit");
  T.resetTournament();
  m = E.m;
  live.day = T.dayAt(14.5); // between the tournament windows
  live.house = null;
  live.paused = false;
  live.talking = false;
  live.hint = "";
  live.yaw = 0;
  Object.assign(live, { x: 300, z: 440 });
  for (const v of F.TOWN_VILLAGERS) live.npcPos[v.id] = { x: v.day[0].x, z: v.day[0].z, yaw: 0 };
  run(0.5);
});
after(async () => {
  await E.close();
});

test("the flag man keeps his id, so talking to him still works", () => {
  assert.equal(D.npcById("kneeball-flagman")?.name, "Knee Ball Flag Man");
});

test("a New Town villager says normal lines, then offers 'Wanna play knee ball with me?'", () => {
  const lines = D.passerBy(id("toby")).lines("Kal");
  assert.equal(lines[0].text, F.TOWN_VILLAGERS[0].lines[0]);
  const picks = lines[lines.length - 1].picks ?? [];
  assert.ok(picks.some((p) => p.label === "Wanna play knee ball with me?"));
  assert.ok(picks.some((p) => p.label === "Maybe later."));
  for (const l of lines) assert.ok(/[a-z]{2,}/i.test(l.text), "real words");
});

test("about 3 out of 4 villagers say yes (seeded), with varied answers", () => {
  let yes = 0;
  let asks = 0;
  const yesLines = new Set();
  const noLines = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    PU.seedPickup(seed * 7919);
    for (const vid of IDS) {
      resetPickup();
      const before = PU.kneePickup.friends.length;
      const { answer } = askThroughTalk(vid);
      asks++;
      if (PU.kneePickup.friends.length > before) {
        yes++;
        yesLines.add(answer);
        assert.ok(PU.PICKUP_YES_LINES.includes(answer), "yes answer: " + answer);
      } else {
        noLines.add(answer);
        assert.ok(PU.PICKUP_NO_LINES.includes(answer), "no answer: " + answer);
      }
    }
  }
  const rate = yes / asks;
  assert.ok(rate > 0.68 && rate < 0.82, "yes rate " + rate.toFixed(3));
  assert.ok(yesLines.size >= 3, "varied yes lines");
  assert.ok(noLines.size >= 3, "varied no lines");
});

test("no knee ball question during a tournament window", () => {
  live.day = T.dayAt(10);
  run(0.2);
  const lines = D.passerBy(id("ruth")).lines("Kal");
  assert.ok(!(lines[lines.length - 1].picks ?? []).some((p) => p.label === PU.PICKUP_ASK_LABEL));
});

test("villagers who say yes follow the hero to the field without walking through houses", () => {
  for (const key of ["toby", "lila", "ruth", "george"]) {
    const vid = id(key);
    if (!PU.isFriend(vid)) {
      PU.kneePickup.friends.push(vid);
      const v = F.TOWN_VILLAGERS.find((q) => q.id === vid);
      PU.kneePickup.pos[vid] = { x: v.day[0].x, z: v.day[0].z, yaw: 0, moving: false };
    }
  }
  assert.equal(PU.kneePickup.friends.length, 4);
  const start = PU.kneePickup.friends.map((vid) => Math.hypot(PU.kneePickup.pos[vid].x - m.field.x, PU.kneePickup.pos[vid].z - m.field.z));
  const prev = {};
  let crossed = 0;
  const route = [[330, 450], [360, 430], [m.field.x, m.field.z + 4]];
  for (const [x, z] of route) {
    for (let k = 0; k < 400; k++) {
      const dx = x - live.x, dz = z - live.z, d = Math.hypot(dx, dz);
      if (d < 0.5) break;
      const st = Math.min(d, 3 * 0.05);
      live.yaw = Math.atan2(-dx, -dz);
      live.x += (dx / d) * st;
      live.z += (dz / d) * st;
      run(0.05);
      for (const vid of PU.kneePickup.friends) {
        const p = PU.kneePickup.pos[vid];
        assert.ok(!F.inHouse(p, 0), vid + " walked into a house");
        if (prev[vid] && !F.housesClear(prev[vid], p, 0)) crossed++;
        prev[vid] = { x: p.x, z: p.z };
      }
    }
  }
  run(8);
  assert.equal(crossed, 0, "no follower crossed a house wall");
  PU.kneePickup.friends.forEach((vid, i) => {
    const p = PU.kneePickup.pos[vid];
    const d = Math.hypot(p.x - live.x, p.z - live.z);
    assert.ok(d < 8, vid + " followed to the field, d=" + d.toFixed(1) + " (started " + start[i].toFixed(1) + " from field)");
  });
});

test("released friends walk back to their day spots", () => {
  PU.askVillager(id("lila"));
  if (!PU.isFriend(id("lila"))) PU.kneePickup.friends.push(id("lila")), (PU.kneePickup.pos[id("lila")] = { x: 270, z: 480, yaw: 0, moving: false });
  Object.assign(live, { x: m.field.x, z: m.field.z + 6 });
  run(30);
  const p = PU.kneePickup.pos[id("lila")];
  const s = F.createVillager(F.TOWN_VILLAGERS.find((v) => v.id === id("lila")), false, 0);
  s.pos = { x: p.x, z: p.z };
  PU.breakUpPickup("done");
  assert.ok(PU.takePickupRelease(id("lila")));
  F.releaseVillagerToDay(s);
  for (let k = 0; k < 4000 && !F.atDaySpot(s); k++) F.stepVillager(s, 0.05, false, false);
  assert.ok(F.atDaySpot(s), "back at day spot");
});

test("Start game needs at least one friend, and the flag man offers it", () => {
  assert.equal(PU.flagManPickupPick("Knee Ball Flag Man"), null, "no friends: no Start game");
  assert.equal(PU.startPickupGame(true), false);
  PU.kneePickup.friends.push(id("toby"));
  PU.kneePickup.pos[id("toby")] = { x: 306, z: 402, yaw: 0, moving: false };
  const pick = PU.flagManPickupPick("Knee Ball Flag Man");
  assert.equal(pick?.label, "Start game");
  const fm = flagManLines();
  assert.ok(fm.some((l) => (l.picks ?? []).some((p) => p.label === "Start game")), "flag man shows Start game");
});

test("the field button shows Start game on the field with friends", () => {
  PU.kneePickup.friends.push(id("toby"));
  PU.kneePickup.pos[id("toby")] = { x: 306, z: 402, yaw: 0, moving: false };
  Object.assign(live, { x: 300, z: 460 });
  assert.equal(PU.pickupStartButton(), false, "off the field");
  Object.assign(live, { x: m.field.x, z: m.field.z });
  assert.equal(PU.pickupStartButton(), true, "on the field");
});

test("a pickup game with 1 friend is 1 against 1, hero on Blue, not a tournament", () => {
  PU.kneePickup.friends.push(id("toby"));
  PU.kneePickup.pos[id("toby")] = { x: 306, z: 402, yaw: 0, moving: false };
  Object.assign(live, { x: m.field.x, z: m.field.z });
  assert.equal(PU.startPickupGame(true), true);
  assert.equal(kneeLive.playing, true);
  assert.equal(PU.kneePickup.active, true);
  run(1.5);
  assert.equal(m.resting, false, "pickup keeps the field running between tournaments");
  const playing = m.players.filter((p) => !p.out && (!p.hero || m.heroIn));
  const blue = playing.filter((p) => p.team === 0).length;
  const red = playing.filter((p) => p.team === 1).length;
  assert.equal(blue, 1);
  assert.equal(red, 1);
  assert.ok(playing.some((p) => p.hero && p.team === 0), "hero on Blue");
  const coinsBefore = E.ST.useGame.getState().coins;
  run(3);
  assert.equal(PU.kneePickup.active, true);
  assert.equal(kneeLive.playing, true);
  void coinsBefore;
});

test("even team split for every number of friends", () => {
  for (let k = 1; k <= 7; k++) {
    const t = PU.pickupTeams(k);
    assert.equal(t.total % 2, 0, k + " friends: even total");
    assert.equal(t.blueVillagers + 1, t.redVillagers, k + " friends: hero evens the Blue side");
    assert.equal(t.blueVillagers + t.redVillagers, k + t.fillers);
    assert.ok(t.fillers === 0 || t.fillers === 1);
  }
  assert.deepEqual([1, 2, 3, 4].map((k) => PU.pickupTeams(k).perTeam), [1, 2, 2, 3]);
});

test("a pickup game with 2 friends is 2 against 2", () => {
  for (const key of ["toby", "emil"]) {
    PU.kneePickup.friends.push(id(key));
    PU.kneePickup.pos[id(key)] = { x: 306, z: 402, yaw: 0, moving: false };
  }
  Object.assign(live, { x: m.field.x, z: m.field.z });
  assert.equal(PU.startPickupGame(true), true);
  run(1.5);
  const playing = m.players.filter((p) => !p.out);
  assert.equal(playing.filter((p) => p.team === 0).length, 2);
  assert.equal(playing.filter((p) => p.team === 1).length, 2);
});

test("when a pickup game ends, the friends go back to their games and everyone is back in play", () => {
  PU.kneePickup.friends.push(id("toby"));
  PU.kneePickup.pos[id("toby")] = { x: 306, z: 402, yaw: 0, moving: false };
  Object.assign(live, { x: m.field.x, z: m.field.z });
  PU.startPickupGame(true);
  run(1.5);
  E.A.endKneeBall("quit");
  run(0.5);
  assert.equal(PU.kneePickup.active, false);
  assert.equal(PU.kneePickup.friends.length, 0);
  assert.ok(m.players.every((p) => !p.out), "all villagers back in play");
});

test("a tournament starting breaks up the group politely", () => {
  PU.kneePickup.friends.push(id("toby"), id("ruth"));
  PU.kneePickup.pos[id("toby")] = { x: 306, z: 402, yaw: 0, moving: false };
  PU.kneePickup.pos[id("ruth")] = { x: 290, z: 450, yaw: 0, moving: false };
  live.day = T.dayAt(16.5) + 0.0001;
  run(0.3);
  assert.equal(PU.kneePickup.friends.length, 0);
  assert.equal(PU.kneePickup.lastBreak, "tournament");
  assert.match(live.hint, /tournament/i);
  assert.ok(PU.kneePickup.released.includes(id("toby")));
});
