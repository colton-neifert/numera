import { readFileSync } from "node:fs";
// NUM-216: scheduled knee ball tournaments, team shirts, cutscene guard and invitations.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const T = await E.load("world3d/kneeTournament.ts");
const SH = await E.load("world3d/kneeTeamShirt.ts");
const { kneeMatchBusy } = await E.load("world3d/kneeMatchBusy.ts");
const { kneeLive } = E.L;
const { live } = E.W;
let m, cues;

function frame(dt = 0.05) {
  live.day = (live.day + dt / T.GAME_DAY_S) % 1;
  cues.push(...T.stepTournament(m, live.day, dt, kneeLive.playing || m.heroIn, false));
  E.A.tickKneeBall(m, dt);
}
function run(seconds, dt = 0.05) {
  for (let i = 0; i < Math.round(seconds / dt); i++) frame(dt);
}
function at(hour) {
  live.day = T.dayAt(hour);
  T.stepTournament(m, live.day, 0, kneeLive.playing || m.heroIn, false);
}
beforeEach(() => {
  E.start();
  if (kneeLive.playing || E.L.kneeStandingUp()) E.L.endActiveKneeBall("load");
  localStorage.removeItem("numera.kit");
  T.resetTournament();
  m = E.m;
  E.start();
  m = E.m;
  live.house = null;
  Object.assign(live, E.A.kneeExitSpot(m.field));
  cues = [];
});
after(async () => {
  localStorage.removeItem("numera.kit");
  T.resetTournament();
  await E.close();
});

test("tournaments at 9:00 and 16:30 fire once each day", () => {
  at(7);
  // Start before the first one and cover two whole days.
  const fired = [];
  let prev = T.tournament.count;
  for (let d = 0; d < 2; d++) {
    const dayCues = [];
    cues = dayCues;
    run(640, 0.5);
    fired.push(dayCues.filter((c) => c === "trumpets").length);
  }
  assert.deepEqual(fired, [2, 2]);
  assert.equal(T.tournament.count - prev, 4);
  assert.deepEqual(T.TOURNAMENTS.map((t) => t.hour), [9, 16.5]);
});

test("each join window lasts 120 seconds with one last call", () => {
  for (const hour of [9, 16.5]) {
    T.resetTournament();
    cues = [];
    at(hour - 0.1);
    live.day = T.dayAt(hour);
    T.stepTournament(m, live.day, T.WALK_OUT_S, false);
    const start = live.day;
    assert.equal(T.canJoinTournament(), true);
    live.day = (start + 94 / 640) % 1;
    cues.push(...T.stepTournament(m, live.day, 0.05, false));
    assert.equal(cues.includes("lastcall"), false);
    live.day = (start + 95.1 / 640) % 1;
    for (let i = 0; i < 3; i++) cues.push(...T.stepTournament(m, live.day, 0.05, false));
    assert.equal(cues.filter((c) => c === "lastcall").length, 1);
    live.day = (start + 119.9 / 640) % 1;
    T.stepTournament(m, live.day, 0.05, false);
    assert.equal(T.canJoinTournament(), true);
    live.day = (start + 120.1 / 640) % 1;
    T.stepTournament(m, live.day, 0.05, false);
    assert.equal(E.A.joinKneeBall(), false);
  }
});

test("villagers start and play without the hero", () => {
  at(8.999);
  run(9);
  assert.equal(T.tournament.phase, "open");
  const before = m.clock;
  run(2);
  assert.equal(m.heroIn, false);
  assert.equal(kneeLive.playing, false);
  assert.equal(m.resting, false);
  assert.ok(m.clock < before);
  run(118, 0.5);
  run(2);
  assert.equal(T.tournament.phase, "idle");
  assert.equal(m.resting, true);
});

test("the hero joins a tournament and his match finishes", () => {
  at(14);
  assert.equal(E.A.joinKneeBall(), false);
  at(16.501);
  run(8);
  assert.equal(E.A.joinKneeBall(), true);
  assert.equal(m.heroIn, true);
  run(3);
  assert.equal(kneeLive.playing, true);
  assert.ok(E.S.activePlayers(m).includes(E.S.heroOf(m)));
  live.day = T.dayAt(22);
  frame();
  assert.equal(kneeLive.playing, true);
  assert.equal(T.tournament.phase, "closing");
  E.A.endKneeBall("quit");
  run(9);
  assert.equal(m.heroIn, false);
  assert.equal(m.resting, true);
});

test("team shirts go on for the match and come off afterwards", () => {
  const original = new THREE.MeshLambertMaterial({ color: "#eeeeee" });
  const hero = new THREE.Mesh(new THREE.BoxGeometry(), original);
  Object.assign(hero.userData, SH.KNEE_SHIRT_TAG);
  const g = new THREE.BoxGeometry();
  const n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Array(n * 3).fill(0.8), 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 === 0 ? 1 : 0), 4));
  const folk = new THREE.SkinnedMesh(g, new THREE.MeshLambertMaterial());
  const dress = () => {
    SH.applyHeroTeamShirt(hero, SH.heroShirtOn() ? SH.HERO_TEAM : null);
    SH.applyFolkTeamShirt(folk, SH.villagerShirtsOn() ? 1 : null);
  };
  at(14); dress();
  assert.equal(hero.material, original);
  assert.equal(folk.geometry, g);
  at(9); run(1);
  assert.equal(E.A.joinKneeBall(), true);
  run(8); dress();
  assert.equal(SH.heroShirtTeamOf(hero), 0);
  assert.notEqual(folk.geometry, g);
  const red = folk.geometry.getAttribute("color");
  assert.ok(red.getX(0) > red.getZ(0));
  E.A.endKneeBall("quit"); dress();
  assert.equal(hero.material, original);
  live.day = T.dayAt(14); run(9); dress();
  assert.equal(folk.geometry, g);
});

test("cutscenes wait for the join window and the match, then are released", () => {
  at(14);
  assert.equal(kneeMatchBusy(), false);
  at(9);
  assert.equal(kneeMatchBusy(), true);
  run(8);
  assert.equal(E.A.joinKneeBall(), true);
  at(14);
  assert.equal(kneeMatchBusy(), true);
  E.A.endKneeBall("quit");
  assert.equal(kneeMatchBusy(), false);
});

test("the test kit starts a match at any time through the flag man", () => {
  for (const hour of [1, 14, 22]) {
    T.resetTournament();
    at(hour);
    assert.equal(E.A.joinKneeBall(), false);
    localStorage.setItem("numera.kit", "1");
    assert.equal(T.canJoinTournament(), true);
    assert.equal(E.A.applyKneeBallAct(E.A.KNEE_JOIN_ACT), true);
    assert.equal(kneeLive.playing, true);
    run(9);
    assert.equal(T.tournament.kitMatch, true);
    assert.equal(m.resting, false);
    E.A.endKneeBall("quit");
    run(9);
    localStorage.removeItem("numera.kit");
    Object.assign(live, E.A.kneeExitSpot(m.field));
  }
});

test("tournament countdown appears only in New Town and has no join buttons", async () => {
  const { inTown, KNEEBALL_FIELD } = await E.load("world3d/newTownRules.ts");
  const notice = (hour, x, z, playing = false) => T.kneeTournamentNotice(x, z, T.dayAt(hour), playing);
  const start = T.dayAt(9) + 37 / T.GAME_DAY_S;
  assert.equal(T.kneeTournamentNotice(300, 460, start), "Knee ball tournament starts in 83 s");
  assert.equal(notice(14, 300, 460), null);
  assert.equal(notice(9, 0, 0), null, "no countdown far away");
  assert.equal(notice(9, 300, 460 + 127), null, "just outside New Town");
  assert.equal(inTown(KNEEBALL_FIELD.x, KNEEBALL_FIELD.z), true);
  assert.match(notice(9, KNEEBALL_FIELD.x, KNEEBALL_FIELD.z), /^Knee ball tournament starts in \d+ s$/);
  assert.equal(notice(16.5, 250, 460), "Knee ball tournament starts in 120 s", "walking into town shows it");
  assert.equal(notice(9, 300, 460, true), null, "hidden during a match");
  localStorage.setItem("numera.kit", "1");
  assert.equal(notice(14, 300, 460), null, "the test kit adds no remote play popup");

  const hud = readFileSync(new URL("../src/game/components/KneeBallHud.tsx", import.meta.url), "utf8");
  const popup = hud.slice(hud.indexOf("function TournamentInvite"), hud.indexOf("function ScorePanel"));
  assert.ok(popup.includes("kneeTournamentNotice(live.x, live.z, live.day"));
  assert.equal(/<button|Play!|Not now|joinKneeBall/.test(popup), false);
  const field = readFileSync(new URL("../src/game/world3d/KneeBall.tsx", import.meta.url), "utf8");
  assert.match(field, /announcerQuiet\(live\) \|\| !inTown\(live\.x, live\.z\)/);
});

test("joining away from the field neither teleports the hero nor starts a match", async () => {
  localStorage.setItem("numera.kit", "1");
  live.x = 300;
  live.z = 460;
  assert.equal(E.A.applyKneeBallAct(E.A.KNEE_JOIN_ACT), true);
  assert.equal(kneeLive.playing, false);
  assert.equal(live.x, 300);
  assert.equal(live.z, 460);

  live.house = "inn";
  assert.equal(E.A.joinKneeBall(), false);
  assert.equal(live.house, "inn", "joining does not pull the hero out of a house");
  live.house = null;

  const flag = E.A.flagManWorld(m.field);
  live.x = flag.x + 2;
  live.z = flag.z;
  assert.equal(E.A.applyKneeBallAct(E.A.KNEE_JOIN_ACT), true);
  assert.equal(kneeLive.playing, true, "the flag man at the field still starts the match");
});
