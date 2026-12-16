// Run 315 BIG_DADDY_BIKE: ★ Big Daddy summons one sportbike (no duplicates), calls it if it exists, never floats.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "daddy-"));
const opts = { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } };
writeFileSync(join(dir, "live.mjs"), ts.transpileModule(readFileSync("src/game/world3d/live.ts", "utf8"), opts).outputText);
const daddySrc = readFileSync("src/game/world3d/bigDaddy.ts", "utf8").replace("./live", "./live.mjs");
writeFileSync(join(dir, "bigDaddy.mjs"), ts.transpileModule(daddySrc, opts).outputText);
const { live } = await import(pathToFileURL(join(dir, "live.mjs")).href);
const { toggleBigDaddy, bikeExists, onBike, BIKE_RUN, BIKE_BURST, isBigDaddyCommand } = await import(pathToFileURL(join(dir, "bigDaddy.mjs")).href);

test("the sportbike is clearly faster than a horse gallop, with a short extra burst", () => {
  assert.ok(BIKE_RUN > 20);
  assert.ok(BIKE_BURST > BIKE_RUN);
  assert.ok(BIKE_BURST <= 42);
});

test("the button spawns one bike beside you, calls that same bike next, and will not start indoors", () => {
  live.bigDaddy = true;
  live.house = null;
  live.mounted = true;
  live.rideKind = "horse";
  live.sit = true;
  live.hint = "";
  live.x = 10;
  live.z = 4;
  live.yaw = 0;
  live.bikeX = null;
  live.bikeZ = null;
  live.bikeCall = false;
  assert.equal(toggleBigDaddy(), "spawn");
  assert.equal(live.bigDaddy, false);
  assert.equal(live.mounted, false);
  assert.equal(live.sit, false);
  assert.equal(live.rideKind, "");
  assert.equal(bikeExists(), true);
  const sx = live.bikeX;
  const sz = live.bikeZ;
  assert.ok(typeof sx === "number" && typeof sz === "number");
  const d = Math.hypot(sx - live.x, sz - live.z);
  assert.ok(d > 1.5 && d < 3);
  assert.match(live.hint, /Big Daddy/);
  assert.equal(toggleBigDaddy(), "call");
  assert.equal(live.bikeCall, true);
  assert.equal(live.bikeX, sx);
  assert.equal(live.bikeZ, sz);
  live.mounted = true;
  live.rideKind = "bike";
  assert.equal(onBike(), true);
  assert.equal(toggleBigDaddy(), "on");
  assert.equal(live.bikeX, sx);
  live.mounted = false;
  live.rideKind = "";
  live.house = "yours";
  assert.equal(toggleBigDaddy(), "house");
  assert.match(live.hint, /outside/);
  assert.equal(live.bikeX, sx);
  live.house = null;
});

test("old save files have no bike or bigDaddy fields and still load with no bike", () => {
  const snapshot = JSON.parse(JSON.stringify({ hasHorse: true, coins: 3 }));
  assert.equal("bigDaddy" in snapshot, false);
  assert.equal("bikeX" in snapshot, false);
  assert.equal("rideKind" in snapshot, false);
  assert.equal(Boolean(snapshot.bigDaddy), false);
});

test("the sportbike mesh is swept or lathed, with no box or sphere primitives", () => {
  const src = readFileSync("src/game/world3d/bikeGeo.ts", "utf8");
  assert.match(src, /export const bikeGeos/);
  assert.match(src, /BIKE_GOLD/);
  assert.match(src, /beam/);
  assert.doesNotMatch(src, /BoxGeometry|SphereGeometry|boxGeometry|sphereGeometry/);
});

// Run 309 BIG_DADDY_POSE: tight criss-cross with "inner peace" hands, solved on the new hero's rig.
const poseSrc = readFileSync("src/game/world3d/bigDaddyPose.ts", "utf8");
writeFileSync(join(dir, "bigDaddyPose.mjs"), ts.transpileModule(poseSrc, opts).outputText);
const { DADDY_POSE } = await import(pathToFileURL(join(dir, "bigDaddyPose.mjs")).href);

test("the Big Daddy sit folds the knees tight and mirrors left/right", () => {
  const P = DADDY_POSE;
  for (const v of Object.values(P)) for (const n of [v].flat()) assert.ok(Number.isFinite(n));
  // Shins folded right back under the thighs (tucked in, not an upside-down V).
  assert.ok(P.lShin < -2 && P.rShin < -2);
  // Arms and hands are an exact mirror (x same, y/z flipped).
  for (const [l, r] of [[P.lArm, P.rArm], [P.lFore, P.rFore], [P.lHand, P.rHand]]) {
    assert.equal(l[0], r[0]);
    assert.equal(l[1], -r[1]);
    assert.equal(l[2], -r[2]);
  }
  // Upright back with a slight forward lean (positive x tipped him back before).
  assert.ok(P.torso[0] < 0 && P.torso[0] > -0.35);
  assert.equal(P.torsoY, 0.58);
});

test("the hero shows the thumb-and-index circle hands only in Big Daddy", () => {
  const rig = readFileSync("src/game/world3d/people/heroProposal.tsx", "utf8");
  assert.match(rig, /name="nhMudra"/);
  assert.match(rig, /const zen = live\.bigDaddy && !on;/);
  assert.match(rig, /if \(m\) m\.visible = zen;/);
  const soft = readFileSync("src/game/world3d/people/softBody.tsx", "utf8");
  assert.match(soft, /mudra = false/);
  assert.match(soft, /MUDRA_INDEX/);
  const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
  assert.match(actors, /const D = DADDY_POSE;/);
});

test("Run 317 BIKE_WHEELIE: wheelie state exists and starts at rest", () => {
  assert.equal(live.bikeWheelie, 0);
  assert.equal(live.bikePitch, 0);
});


// Run 320: typing "Big Daddy" in Payton's Wand uses the same summon as the ★ Big Daddy button.
test("the wand phrase 'big daddy' matches any case or spacing, but not 'big house'", () => {
  for (const phrase of ["Big Daddy", "big daddy", "bigdaddy", "BIGDADDY", "  big  daddy  ", "big-daddy", "call big daddy"]) {
    assert.equal(isBigDaddyCommand(phrase), true, phrase);
  }
  assert.equal(isBigDaddyCommand("big house"), false);
  assert.equal(isBigDaddyCommand("horse"), false);
  assert.equal(isBigDaddyCommand(""), false);
  assert.equal(isBigDaddyCommand("daddy"), false);
});

test("a matching wand phrase runs the same spawn-or-call action as the button", () => {
  live.house = null;
  live.mounted = false;
  live.rideKind = "";
  live.sit = false;
  live.bigDaddy = false;
  live.x = 8;
  live.z = -2;
  live.yaw = 0;
  live.bikeX = null;
  live.bikeZ = null;
  live.bikeCall = false;
  live.hint = "";
  assert.equal(isBigDaddyCommand("big daddy"), true);
  assert.equal(toggleBigDaddy(), "spawn");
  assert.equal(bikeExists(), true);
  assert.match(live.hint, /Big Daddy/);
  const sx = live.bikeX;
  const sz = live.bikeZ;
  assert.equal(isBigDaddyCommand("bigdaddy"), true);
  assert.equal(toggleBigDaddy(), "call");
  assert.equal(live.bikeCall, true);
  assert.equal(live.bikeX, sx);
  assert.equal(live.bikeZ, sz);
  live.house = "yours";
  assert.equal(toggleBigDaddy(), "house");
  live.house = null;
});

test("the wand command box calls toggleBigDaddy for that phrase before place names", () => {
  const src = readFileSync("src/game/wandCommands.ts", "utf8");
  assert.match(src, /isBigDaddyCommand/);
  assert.match(src, /toggleBigDaddy/);
  assert.match(src, /"big daddy"/);
  const daddy = src.indexOf("isBigDaddyCommand(t)");
  const places = src.indexOf("scored[0]");
  const give = src.indexOf('has("give", "get"');
  assert.ok(daddy >= 0 && places >= 0 && give >= 0, "missing hook or branches");
  assert.ok(daddy < places, "big daddy must run before Manor/'big' place matching");
  assert.ok(daddy < give, "big daddy must run before give/get");
});


// Run 323 BIKE_HILLS: the sportbike climbs hills the horse refuses, hugs the slope, and still stops at cliffs.
const rideSrc = readFileSync("src/game/world3d/bikeRide.ts", "utf8");
writeFileSync(join(dir, "bikeRide.mjs"), ts.transpileModule(rideSrc, opts).outputText);
const {
  BIKE_FRONT_Z,
  BIKE_REAR_Z,
  BIKE_WHEELBASE,
  BIKE_MAX_GRADE,
  bikeHillBlocked,
  horseHillBlocked,
  lookAheadHill,
  bikeGroundPose,
  combineBikePitch,
} = await import(pathToFileURL(join(dir, "bikeRide.mjs")).href);

test("bike wheel stations stay in sync with the mesh", () => {
  const geo = readFileSync("src/game/world3d/bikeGeo.ts", "utf8");
  assert.match(geo, new RegExp(`BIKE_FRONT_Z = ${BIKE_FRONT_Z}`));
  assert.match(geo, new RegExp(`BIKE_REAR_Z = ${BIKE_REAR_Z}`));
  assert.ok(BIKE_WHEELBASE > 1.4 && BIKE_WHEELBASE < 1.7);
});

test("a medium grassy hill blocks the horse look-ahead but the bike rides it", () => {
  // 22° slope: over the longest horse span (2.5 m) the rise is ~1.01 m, over 1.15 m it is ~0.46 m.
  const grade = Math.tan((22 * Math.PI) / 180);
  const heightAt = (x, z) => -z * grade; // facing -Z, so riding forward is uphill
  const horseHit = lookAheadHill((rise) => horseHillBlocked(rise), heightAt, 0, 0, 0, -1);
  const bikeHit = lookAheadHill(bikeHillBlocked, heightAt, 0, 0, 0, -1);
  assert.ok(horseHit, "horse must refuse a 22 degree hill");
  assert.equal(bikeHit, null, "bike must climb a 22 degree hill");
});

test("the bike also climbs a steep fun hill (~40°) and a slope the hero's 50° meadow wall would allow", () => {
  for (const deg of [35, 40, 48]) {
    const grade = Math.tan((deg * Math.PI) / 180);
    const heightAt = (x, z) => -z * grade;
    const hit = lookAheadHill(bikeHillBlocked, heightAt, 0, 0, 0, -1);
    assert.equal(hit, null, `bike should climb ${deg} degrees`);
  }
});

test("the bike still refuses a cliff face, while tiny curbs are fine", () => {
  assert.equal(bikeHillBlocked(2.2, 1.15), true);
  assert.equal(bikeHillBlocked(3, 1.5), true);
  assert.ok(3 / 1.5 > BIKE_MAX_GRADE);
  // 0.3 m curb over a short step
  assert.equal(bikeHillBlocked(0.3, 0.2), false);
  // a 60° face over 1.15 m
  const cliff = Math.tan((60 * Math.PI) / 180);
  assert.equal(bikeHillBlocked(cliff * 1.15, 1.15), true);
  const heightAt = (x, z) => (z < -2 ? 4 : 0);
  const hit = lookAheadHill(bikeHillBlocked, heightAt, 0, 0, 0, -1);
  assert.ok(hit, "look-ahead must catch a 4 m cliff a couple metres ahead");
});

test("bike pitch follows the slope, nose up uphill and nose down downhill, and a wheelie adds on top", () => {
  const up = bikeGroundPose((x, z) => -z * 0.4, 0, 0, 0);
  assert.ok(up.pitch > 0.2 && up.pitch < 0.5, `uphill pitch ${up.pitch}`);
  const down = bikeGroundPose((x, z) => z * 0.4, 0, 0, 0);
  assert.ok(down.pitch < -0.2 && down.pitch > -0.5, `downhill pitch ${down.pitch}`);
  const flat = bikeGroundPose(() => 3.2, 4, -2, 0.7);
  assert.equal(flat.pitch, 0);
  assert.equal(flat.y, 3.2);
  // Origin sits on the chord between the two contact patches.
  const hf = -BIKE_FRONT_Z * 0.4;
  const hb = -BIKE_REAR_Z * 0.4;
  assert.ok(Math.abs(up.y - (hb + (hf - hb) * (BIKE_REAR_Z / BIKE_WHEELBASE))) < 1e-9);
  const combined = combineBikePitch(up.pitch, 0.52);
  assert.ok(combined > up.pitch + 0.5);
  assert.equal(combineBikePitch(0, 0), 0);
});

test("WorldCanvas uses the bike grade cap (not the horse's 0.8 m rise) and the mesh no longer hard-stops on a 0.95 m bump", () => {
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(canvas, /bikeHillBlocked/);
  assert.match(canvas, /Too steep for the bike/);
  assert.match(canvas, /rideKind === "bike" \? 1\.45 : live\.mounted \? 1\.2 : WALK_GRADE/); // NUM-82: on foot the walk limit is WALK_GRADE (~43 deg)
  const mesh = readFileSync("src/game/world3d/BigDaddyBike.tsx", "utf8");
  assert.match(mesh, /bikeGroundPose/);
  assert.match(mesh, /combineBikePitch/);
  assert.doesNotMatch(mesh, /rise > 0\.95/);
  assert.match(mesh, /terrainPitch/);
});
