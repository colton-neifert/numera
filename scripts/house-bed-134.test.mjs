// NUM-134: House music, indoor silence, soft blanket deformation, and hero/villager bed routines.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "num134-"));
const js = (p) =>
  ts.transpileModule(readFileSync(p, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;

writeFileSync(join(dir, "musicMix.mjs"), js("src/game/musicMix.ts"));
writeFileSync(join(dir, "bedRoutine.mjs"), js("src/game/world3d/bedRoutine.ts"));

const mix = await import(pathToFileURL(join(dir, "musicMix.mjs")).href);
const bed = await import(pathToFileURL(join(dir, "bedRoutine.mjs")).href);

test("house music: village tune is silent indoors and house bed takes over", () => {
  assert.equal(mix.villageAmount({ x: 140, z: -352, place: "meadow", house: true }), 0);
  assert.equal(mix.villageAmount({ x: 0, z: 0, place: "market", house: true }), 0);
  assert.equal(mix.villageAmount({ x: 140, z: -352, place: "meadow", house: false }), 1);

  const st = mix.newBedState();
  mix.stepBed(st, { boss: false, combat: false, shop: false, house: true }, 1000);
  assert.equal(st.bed, "house");
  const t = mix.mixTargets({ village: 1, bed: st.bed, muted: false, stopped: false });
  assert.equal(t.bed, "house");
  assert.equal(t.village, 0);
  assert.equal(t.music, true);

  // Shop takes priority over house
  mix.stepBed(st, { boss: false, combat: false, shop: true, house: true }, 2000);
  assert.equal(st.bed, "shop");
});

test("bedModeForHour: bedtime, sleep, morning wakeup, and day windows", () => {
  assert.equal(bed.bedModeForHour(20.2), "bedtime");
  assert.equal(bed.bedModeForHour(22.5), "sleep");
  assert.equal(bed.bedModeForHour(3.0), "sleep");
  assert.equal(bed.bedModeForHour(6.0), "wakeup");
  assert.equal(bed.bedModeForHour(7.2), "wakeup");
  assert.equal(bed.bedModeForHour(12.0), "day");
});

test("hero bed-enter sequence: hands -> jump -> pull blanket -> settle before done", () => {
  const pHands = bed.stepHeroBedEnter(0.3);
  assert.equal(pHands.phase, "hands");
  assert.ok(pHands.leanFwd > 0.2);
  assert.equal(pHands.done, false);

  const pJump = bed.stepHeroBedEnter(0.9);
  assert.equal(pJump.phase, "jump");
  assert.ok(pJump.hopY > 0.3);
  assert.equal(pJump.done, false);

  const pPull = bed.stepHeroBedEnter(1.8);
  assert.equal(pPull.phase, "pull");
  assert.ok(pPull.blanket.pull > 0.5);
  assert.ok(pPull.blanket.tuck > 0.5);
  assert.equal(pPull.done, false);

  const pDone = bed.stepHeroBedEnter(bed.HERO_BED_ENTER_SEC + 0.05);
  assert.equal(pDone.phase, "settle");
  assert.equal(pDone.sleeping, true);
  assert.equal(pDone.done, true);
});

test("villager morning wakeup: yawn -> kick legs & push blanket -> jump out -> start day", () => {
  const pYawn = bed.stepVillagerWakeup(0.9);
  assert.equal(pYawn.phase, "yawn");
  assert.ok(pYawn.armRaise > 0.5);
  assert.ok(pYawn.headPitch < -0.1);

  const pKickA = bed.stepVillagerWakeup(2.3);
  const pKickB = bed.stepVillagerWakeup(2.52);
  assert.equal(pKickA.phase, "kick");
  assert.ok(pKickA.blanket.kickAmt > 0.4);
  // Legs alternate in opposite directions
  assert.ok(pKickA.legKickL * pKickA.legKickR < 0);
  // Blanket pulls down over time
  const pKickEnd = bed.stepVillagerWakeup(3.85);
  assert.ok(pKickEnd.blanket.pull < 0.25);

  const pOut = bed.stepVillagerWakeup(4.4);
  assert.equal(pOut.phase, "jumpOut");
  assert.ok(pOut.hopY > 0.3);

  const pDay = bed.stepVillagerWakeup(5.6);
  assert.equal(pDay.phase, "startDay");
  assert.equal(pDay.walking, true);
  assert.equal(pDay.bedLerp, 0);
});

test("softBlanketVertex: body mound, leg-kick billows, push-down retraction, and soft edge drape", () => {
  const emptyCenter = bed.softBlanketVertex(0.45, 0, { pull: 0.96, tuck: 0, kickAmt: 0, kickPhase: 0, breath: 0 });
  const tuckedCenter = bed.softBlanketVertex(0.45, 0, { pull: 0.96, tuck: 1, kickAmt: 0, kickPhase: 0, breath: 0 });
  assert.ok(tuckedCenter.y - emptyCenter.y > 0.20, "tucked sleeper must raise a soft body mound");

  const pushed = bed.softBlanketVertex(0, 0, { pull: 0.14, tuck: 0, kickAmt: 0, kickPhase: 0, breath: 0 });
  const pulled = bed.softBlanketVertex(0, 0, { pull: 0.96, tuck: 1, kickAmt: 0, kickPhase: 0, breath: 0 });
  assert.ok(pushed.uMapped > pulled.uMapped + 0.4, "pushing blanket must retract head edge toward foot");

  // Left kick raises v < 0 more than v > 0
  const kickPose = { pull: 0.85, tuck: 0.8, kickAmt: 1, kickPhase: Math.PI / 2, breath: 0 };
  const leftKick = bed.softBlanketVertex(0.55, -0.25, kickPose);
  const rightKick = bed.softBlanketVertex(0.55, 0.25, kickPose);
  assert.ok(leftKick.y > rightKick.y + 0.10, "left leg kick must billow left side of blanket");

  // Edge drapes softly downward
  const edge = bed.softBlanketVertex(0.5, 1.0, { pull: 0.9, tuck: 0, kickAmt: 0, kickPhase: 0, breath: 0 });
  assert.ok(edge.y < 0, "blanket side edge should drape down over mattress");
});

test("all 5 local audio files exist and are non-empty", () => {
  for (const f of ["music-house.mp3", "bed-yawn.mp3", "bed-blanket.mp3", "bed-jump-in.mp3", "bed-jump-out.mp3"]) {
    const st = statSync(join("public/game/sfx", f));
    assert.ok(st.size > 5000, `${f} should be > 5KB`);
  }
});
