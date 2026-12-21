// NUM-104 MALVERAK_AMBUSH (Kal, Dec 19 t1760u-t1763u): rare disguised backpack travelers who are friendly, then shout
// "For King Malverak!", turn crimson with red eyes and fight with a bow while floating in a crouched triangle-leg pose,
// landing between shots. 5 hits to beat; drops coins + arrows + the Crimson Tri-Bow (3 arrows per shot for 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const probe = `
const A = await import("./src/game/world3d/malverakAmbush104.ts");
const G = await import("./src/game/heroGear.ts");
const out = {};
const hero = { x: 0, y: 0, z: 0 };
const w = A.makeAmbushWorld();
A.spawnTick(w, 0.016, hero);
out.startCount = A.activeCount(w);
out.startDist = w.list.map((a) => Math.hypot(a.x - hero.x, a.z - hero.z));
// run a long time: never more than 2
let maxN = 0;
for (let t = 0; t < 1200; t += 0.5) { A.spawnTick(w, 0.5, hero); maxN = Math.max(maxN, A.activeCount(w)); }
out.maxN = maxN;
out.afterLong = A.activeCount(w);
out.ids = w.list.map((a) => a.id);
out.allAmbushIds = w.list.every((a) => A.isAmbushId(a.id));

// dialogue
out.lines = A.ambushLines(w.list[0].id, "Kal");
out.revealLine = A.REVEAL_LINE;

// reveal + cycle
const a = w.list[0];
out.revealOk = A.revealAmbusher(w, a.id);
out.revealTwice = A.revealAmbusher(w, a.id);
const ctx = { hero: { x: a.x + 8, y: 0, z: a.z }, groundY: () => 0 };
const seq = [];
let maxH = 0, shotsHover = 0, hovers = 0, lastPhase = a.phase, arrowsSeen = 0;
for (let t = 0; t < 14; t += 1 / 60) {
  A.stepAmbusher(w, a, 1 / 60, ctx);
  if (a.phase !== lastPhase) { seq.push(a.phase); if (a.phase === "hover_aim") hovers++; lastPhase = a.phase; }
  maxH = Math.max(maxH, a.h);
  arrowsSeen = Math.max(arrowsSeen, a.shots);
}
out.seq = seq.slice(0, 8);
out.maxH = maxH;
out.hovers = hovers;
out.shots = arrowsSeen;
out.pose = A.hoverPose(1);
out.poseStand = A.hoverPose(0);
a.phase = "hover_aim"; a.t = 1;
out.poseHover = A.poseAmount(a);
a.phase = "grounded_brief";
out.poseGround = A.poseAmount(a);

// 5 hits
const b = w.list[1] ?? w.list[0];
if (b.phase === "disguised") A.revealAmbusher(w, b.id);
const hpLog = [];
let defeated = false;
for (let i = 0; i < 5; i++) { b.hitCool = 0; const r = A.hitAmbusher(w, b, 1, 0, 0); hpLog.push(b.hp); if (r.defeated) defeated = true; }
out.hpLog = hpLog;
out.defeated = defeated;
out.loot = w.loot;
out.bows = w.bows.length;
out.coolAfterDefeat = w.cool;
// cooldown: no immediate respawn
const before = A.activeCount(w);
A.spawnTick(w, 1, hero);
out.noInstantRespawn = A.activeCount(w) === before;

// gear
out.gearIds = G.GEAR_IDS;
out.tri = G.GEAR.crimson_tri_bow;
out.shot = G.bowShot("crimson_tri_bow");
out.spread = G.TRIPLE_SPREAD;
const q = {};
G.addGear(q, "crimson_tri_bow", 1);
G.setEquipped(q, "bow", "crimson_tri_bow");
out.equipped = G.equippedGear(q, "bow");
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
  cwd: new URL("..", import.meta.url).pathname,
  encoding: "utf8",
  maxBuffer: 1 << 24,
});
const P = JSON.parse(raw.trim().split("\n").pop());

test("NUM-104: rare 1-2 disguised travelers, spawned far away, capped at 2", () => {
  assert.equal(P.startCount, 1, "starts with one");
  assert.ok(P.startDist.every((d) => d >= 28), "spawns away from the hero");
  assert.ok(P.maxN <= 2, "never more than 2 at once: " + P.maxN);
  assert.ok(P.allAmbushIds);
});

test("NUM-104: friendly talk, then 'For King Malverak!' reveal", () => {
  assert.equal(P.revealLine, "For King Malverak!");
  assert.equal(P.lines.length, 3);
  assert.equal(P.lines[2].text, "For King Malverak!");
  assert.equal(P.lines[0].speaker, "Traveler");
  assert.ok(P.revealOk);
  assert.equal(P.revealTwice, false, "reveal only once");
  const d = read("src/game/dialogue.ts");
  assert.match(d, /if \(isAmbushId\(id\)\) return \{ id, name: "Traveler", lines: \(hero: string\) => ambushLines/);
});

test("NUM-104: hover -> shoot -> land -> rise cycle at ~2.5 m", () => {
  assert.deepEqual(P.seq.slice(0, 6), ["rising", "hover_aim", "landing", "grounded_brief", "rising", "hover_aim"]);
  assert.ok(P.maxH > 2.3 && P.maxH < 2.8, "hovers ~2.5 m: " + P.maxH);
  assert.ok(P.hovers >= 2, "rises again after landing");
  assert.ok(P.shots >= 3, "fires arrows while hovering: " + P.shots);
});

test("NUM-104: crouched triangle-leg mid-air bow pose", () => {
  const p = P.pose;
  assert.ok(p.lLegX < -1 && p.rLegX < -1, "knees pulled up");
  assert.ok(p.lLegZ < -0.5 && p.rLegZ > 0.5, "knees spread out to the sides");
  assert.ok(p.lShinX > 1.5 && p.rShinX > 1.5, "shins folded back in (triangle)");
  assert.ok(p.lArmX < -1, "bow arm out");
  assert.ok(p.rForeX < -1.5, "draw arm pulled back");
  assert.equal(P.poseStand.lLegX, 0);
  assert.equal(P.poseHover, 1);
  assert.equal(P.poseGround, 0);
});

test("NUM-104: 5 hits to beat, drops coins + arrows + Crimson Tri-Bow, then cooldown", () => {
  assert.deepEqual(P.hpLog, [4, 3, 2, 1, 0]);
  assert.ok(P.defeated);
  assert.equal(P.loot.length, 1);
  assert.ok(P.loot[0].coins >= 8 && P.loot[0].coins <= 12);
  assert.equal(P.loot[0].arrows, 5);
  assert.equal(P.bows, 1);
  assert.ok(P.coolAfterDefeat >= 120);
  assert.ok(P.noInstantRespawn);
});

test("NUM-104: Crimson Tri-Bow fires 3 arrows for 1, appended at end of gear list, own icon", () => {
  assert.ok(P.tri, "crimson_tri_bow exists");
  assert.equal(P.tri.name, "Crimson Tri-Bow");
  assert.equal(P.tri.kind, "bow");
  assert.equal(P.shot.shots, 3);
  assert.equal(P.shot.cost, 1);
  assert.ok(P.spread > 0);
  const triIdx = P.gearIds.indexOf("crimson_tri_bow");
  assert.ok(triIdx > 0, "crimson_tri_bow is in GEAR_IDS");
  assert.equal(P.gearIds[triIdx - 1], "fallen_stick", "appended right after fallen_stick; earlier indices unchanged");
  assert.equal(P.equipped, "crimson_tri_bow");
  const ic = read("src/game/components/itemIcons76.ts");
  assert.match(ic, /case "crimson_tri_bow": d = crimsonTriBow104\(\);/);
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /k === 1 \? -TRIPLE_SPREAD : TRIPLE_SPREAD/);
  assert.match(wc, /<MalverakAmbushers \/>/);
});

test("NUM-104: traveler holds a real curved bow (no club fallback); talk box closes on the reveal", () => {
  const m = read("src/game/world3d/MalverakAmbushers.tsx");
  assert.doesNotMatch(m, /weaponModel\(/);
  assert.match(m, /TubeGeometry/);
  assert.match(m, /geo\.string/);
  const o = read("src/game/screens/OverworldScreen.tsx");
  assert.match(o, /isAmbushId\(live\.talkNpc\) && isRevealLine\(live\.talkLine\)/);
  assert.match(o, /revealAmbusher\(ambushWorld, live\.talkNpc!\)/);
});
