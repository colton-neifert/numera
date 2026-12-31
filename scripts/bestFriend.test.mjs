import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  BATTLES_BEFORE_MOM,
  FRIEND_CLIPS,
  FRIEND_GOODBYE_SHOTS,
  FRIEND_PLAY_SHOTS,
  FRIEND_QUEST_KEY,
  createFollowState,
  friendStageFromQuests,
  pickFriendSwing,
  pickIdleFidget,
  stepFriendFollow,
} from "../src/game/world3d/bestFriendRules.ts";

test("Milo follow AI drifts loosely, varies speed, and eases/overshoots when hero stops", () => {
  const st = createFollowState(0, 0, 0);
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  // Run hero forward for 4 seconds
  let hx = 0;
  let hz = 0;
  const speeds = [];
  const angles = [];
  for (let i = 0; i < 200; i++) {
    hz -= 5.2 * 0.02;
    const res = stepFriendFollow(st, { x: hx, z: hz, vx: 0, vz: -5.2, yaw: 0 }, 0.02, rand);
    speeds.push(res.speed);
    angles.push(st.driftAngle);
  }

  // Always keeps up with the hero
  const distAfterRun = Math.hypot(hx - st.x, hz - st.z);
  assert.ok(distAfterRun < 5.0, `Milo should keep up, got dist=${distAfterRun}`);

  // Speed varies organically (not locked to a single constant)
  const lateSpeeds = speeds.slice(60);
  const spread = Math.max(...lateSpeeds) - Math.min(...lateSpeeds);
  assert.ok(spread > 0.4, `Expected varied follow speed, got spread=${spread}`);

  // Hero stops abruptly: Milo must NOT stop instantaneously (stopLag + smooth decel)
  const res1 = stepFriendFollow(st, { x: hx, z: hz, vx: 0, vz: 0, yaw: 0 }, 0.02, rand);
  assert.ok(res1.speed > 1.5, `Milo should keep running briefly when hero stops, got ${res1.speed}`);

  // After ~2.5s of hero standing still, Milo smoothly eases to a stop
  let endSpeed = res1.speed;
  for (let i = 0; i < 140; i++) {
    endSpeed = stepFriendFollow(st, { x: hx, z: hz, vx: 0, vz: 0, yaw: 0 }, 0.02, rand).speed;
  }
  assert.ok(endSpeed < 0.25, `Milo should ease to a stop, got ${endSpeed}`);
});

test("Milo mixes up sword swings and idle fidgets without repeating back-to-back", () => {
  let prev = null;
  const seen = new Set();
  for (let i = 0; i < 20; i++) {
    const sw = pickFriendSwing(prev, (i * 0.37) % 1);
    assert.notEqual(sw.style, prev);
    seen.add(sw.style);
    prev = sw.style;
  }
  assert.ok(seen.size >= 3, "Should use multiple sword swing styles");

  let prevF = "breathe";
  for (let i = 0; i < 10; i++) {
    const next = pickIdleFidget(prevF, (i * 0.29) % 1);
    assert.notEqual(next.kind, prevF);
    prevF = next.kind;
  }
});

test("Milo story stages and cutscene shots are properly defined", () => {
  assert.equal(friendStageFromQuests({}), 0);
  assert.equal(friendStageFromQuests({ [FRIEND_QUEST_KEY]: 1 }), 1);
  assert.equal(friendStageFromQuests({ [FRIEND_QUEST_KEY]: 2 }), 2);
  assert.equal(FRIEND_PLAY_SHOTS.length, 3);
  assert.equal(FRIEND_GOODBYE_SHOTS.length, 1);
  assert.match(FRIEND_GOODBYE_SHOTS[0].text, /My mom found out about me helping you battle/);
  assert.ok(BATTLES_BEFORE_MOM >= 2);
  assert.equal(FRIEND_CLIPS.battle.length, 5);

  // Verify all 13 voice clips exist in public/game/sfx/
  const allClips = [
    FRIEND_CLIPS.askFriends,
    FRIEND_CLIPS.declineOk,
    FRIEND_CLIPS.cineRace,
    FRIEND_CLIPS.cineLaugh,
    FRIEND_CLIPS.cineReady,
    ...FRIEND_CLIPS.battle,
    FRIEND_CLIPS.goodbye,
    ...FRIEND_CLIPS.idle,
  ];
  for (const c of allClips) {
    const p = path.join(process.cwd(), "public/game/sfx", `${c}.mp3`);
    assert.ok(fs.existsSync(p), `Missing voice clip: ${p}`);
  }
});

test("Milo and his play area are on open ground in New Town", () => {
  const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const A = await import("./src/game/world3d/newTownRules.ts"); const V = await import("./src/game/world3d/newTownFolk.ts");
const F = await import("./src/game/world3d/bestFriendRules.ts");
const W = await import("./src/game/world3d/field.ts");
const ox = F.FRIEND_HOME.x - 1.8, oz = F.FRIEND_HOME.z + 0.6;
const bad = [];
for (let dx = -3; dx <= 10; dx += 0.5) {
  for (let dz = -8; dz <= 3; dz += 0.5) {
    const x = ox + dx, z = oz + dz;
    if (!A.inTown(x, z) ||
        A.collideNewTown(x, z) || W.standingInWater(x, z) ||
        A.TOWN_TREES.some(t => Math.hypot(x - t.x, z - t.z) < 2 * t.s) ||
        V.TOWN_VILLAGERS.some(n => Math.hypot(x - n.day[0].x, z - n.day[0].z) < 3)) bad.push([x, z]);
  }
}
console.log(JSON.stringify({bad, home:F.FRIEND_HOME, h:W.heightAt(F.FRIEND_HOME.x,F.FRIEND_HOME.z)}));
`;
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {cwd:process.cwd(),encoding:"utf8"});
  const result = JSON.parse(raw.trim().split("\n").pop());
  assert.deepEqual(result.bad, []);
});

test("new game starts outside the family home in New Town", () => {
  const source = fs.readFileSync("src/game/saves.ts", "utf8");
  const probe = [
    'globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};',
    'const T=await import("./src/game/world3d/newTownRules.ts");',
    'const W=await import("./src/game/world3d/field.ts");',
    'const S=await import("./src/game/world3d/isleSave.ts");',
    'const p=W.spawnOnField("meadow",null);',
    'const d=T.doorSpot(T.HERO_HOME_HOUSE);',
    'const yaw=T.HERO_HOME_SPAWN.yaw;',
    'console.log(JSON.stringify({p,inTown:T.inTown(p.x,p.z),blocked:Boolean(T.collideNewTown(p.x,p.z)),water:W.standingInWater(p.x,p.z),remap:S.remapIsleSave(p.x,p.z),door:Math.hypot(p.x-d.x,p.z-d.z),toward:(T.NEW_TOWN.x-p.x)*-Math.sin(yaw)+(T.NEW_TOWN.z-p.z)*-Math.cos(yaw),home:W.spawnOnField("meadow",{x:p.x,y:p.z}),old:W.spawnOnField("meadow",{x:0,y:-120})}));'
  ].join("\n");
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {cwd:process.cwd(),encoding:"utf8"});
  const r = JSON.parse(raw.trim().split("\n").pop());
  assert.equal(r.inTown, true);
  assert.equal(r.blocked, false);
  assert.equal(r.water, false);
  assert.equal(r.remap, null);
  assert.ok(r.door >= 2 && r.door <= 5);
  assert.ok(r.toward > 0);
  assert.deepEqual(r.home, r.p);
  assert.deepEqual(r.old, { x: 0, z: -120 });
  assert.match(source, /live\.yaw = HERO_HOME_SPAWN\.yaw/);
});
