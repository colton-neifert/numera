import test from "node:test";
import assert from "node:assert/strict";
import {
  DISMOUNT_DUR,
  DOZY_DAY_LINES,
  EVERYDAY_ACTIVITIES,
  LIE_DUR,
  MOUNT_DUR,
  cookStageAt,
  createDoorVisitorState,
  createLoungerState,
  createRiderState,
  createSwimmerState,
  createTagGame,
  dismountCurve,
  doorPassCurve,
  dozySlotFor,
  lieCrossedCurve,
  mountCurve,
  pickEverydayActivity,
  stepDoorVisitorState,
  stepLoungerState,
  stepRiderState,
  stepSwimmerState,
  stepTagGame,
  swimCurve,
  PIZZA_GIFT_LINE,
  PIZZA_WAIT_MIN_SEC,
  createPizzaPatienceState,
  stepPizzaPatience,
  talkToPizzaCook,
  pickupSparkleAt,
  makeThreeLogStack,
  createFireLighterState,
  stepFireLighter,
  stepVillageLogRespawn,
} from "../src/game/world3d/npcLifeRules.ts";

test("mount and dismount curves are continuous with no sudden snapping", () => {
  const start = mountCurve(0);
  const mid = mountCurve(0.55);
  const end = mountCurve(1);
  assert.equal(start.heightOffset, 0);
  assert.equal(start.seatBlend, 0);
  assert.ok(mid.legSwing > 0.5, "right leg swings over the saddle mid-mount");
  assert.ok(end.heightOffset > 0.5 && end.heightOffset < 0.8 && end.seatBlend === 1);

  // Check continuity across 100 steps (no sudden jump > 0.05 m per 1% step)
  let prevH = start.heightOffset;
  let prevS = start.sideOffset;
  for (let i = 1; i <= 100; i++) {
    const c = mountCurve(i / 100);
    assert.ok(Math.abs(c.heightOffset - prevH) < 0.06, "mount height should not snap");
    assert.ok(Math.abs(c.sideOffset - prevS) < 0.06, "mount side offset should not snap");
    prevH = c.heightOffset;
    prevS = c.sideOffset;
  }

  // Dismount is the smooth reverse of mount
  assert.equal(dismountCurve(0).seatBlend, 1);
  assert.equal(dismountCurve(1).heightOffset, 0);
  assert.equal(dismountCurve(1).seatBlend, 0);
});

test("fireside lie-down and get-up curve kneels first, then reclines and crosses legs smoothly", () => {
  const stand = lieCrossedCurve(0);
  const kneel = lieCrossedCurve(0.35);
  const reclined = lieCrossedCurve(1);
  assert.equal(stand.dropY, 0);
  assert.equal(stand.crossLegs, 0);
  assert.ok(kneel.kneel > 0.7 && kneel.recline === 0, "kneels before reclining");
  assert.ok(reclined.recline === 1 && reclined.crossLegs === 1, "reclined with legs crossed at u=1");

  let prevY = stand.dropY;
  for (let i = 1; i <= 100; i++) {
    const c = lieCrossedCurve(i / 100);
    assert.ok(Math.abs(c.dropY - prevY) < 0.04, "lie dropY should transition smoothly without snapping");
    prevY = c.dropY;
  }
});

test("horse rider completes full walkToHorse -> mounting -> riding -> dismounting -> visiting cycle", () => {
  const s = createRiderState([
    { x: 0, z: 0 },
    { x: 10, z: 0 },
  ]);
  const seen = new Set([s.phase]);
  for (let i = 0; i < 600; i++) {
    stepRiderState(s, 0.05);
    seen.add(s.phase);
  }
  assert.ok(seen.has("walkToHorse"));
  assert.ok(seen.has("mounting"));
  assert.ok(seen.has("riding"));
  assert.ok(seen.has("dismounting"));
  assert.ok(seen.has("visiting"));
  assert.ok(MOUNT_DUR >= 1.0 && DISMOUNT_DUR >= 1.0);
});

test("swimmer transitions smoothly between shore, wading, and horizontal front-crawl swimming", () => {
  const s = createSwimmerState(10, 0, 0, 0, 3, "relaxShore");
  const seen = new Set([s.phase]);
  let maxBlend = 0;
  for (let i = 0; i < 700; i++) {
    stepSwimmerState(s, 0.05);
    seen.add(s.phase);
    maxBlend = Math.max(maxBlend, s.swimBlend);
  }
  assert.ok(seen.has("relaxShore"));
  assert.ok(seen.has("wadeIn"));
  assert.ok(seen.has("swim"));
  assert.ok(seen.has("wadeOut"));
  assert.ok(maxBlend > 0.95);
  assert.ok(swimCurve(1).pitch > 1.2);
});

test("kids play tag: it chases runners, tags happen, and roles swap inside play radius", () => {
  const g = createTagGame(0, 0, 6, ["k0", "k1", "k2"]);
  assert.equal(g.kids.filter((k) => k.isIt).length, 1);
  for (let i = 0; i < 500; i++) {
    stepTagGame(g, 0.05, i * 0.05);
    assert.equal(g.kids.filter((k) => k.isIt).length, 1, "exactly one kid is always it");
    for (const k of g.kids) {
      assert.ok(Math.hypot(k.x, k.z) <= g.radius + 0.05, "kids stay inside play yard");
    }
  }
  assert.ok(g.tagCount >= 1, "kids actually catch and tag each other");
});

test("pizza oven cook cycles through kneading, sliding peel in, tending fire, and pulling pizza out", () => {
  const seen = new Set();
  for (let t = 0; t < 25; t += 0.5) {
    seen.add(cookStageAt(t).stage);
  }
  for (const st of ["knead", "loadPeel", "slideIn", "tendFire", "pullOut", "serve"]) {
    assert.ok(seen.has(st), "cook cycle includes " + st);
  }
});

test("fireside lounger walks to fire, smoothly lies down with legs crossed, and smoothly gets up", () => {
  const s = createLoungerState(0, 0, 2, 0, 6, 0, false);
  const seen = new Set([s.phase]);
  for (let i = 0; i < 700; i++) {
    stepLoungerState(s, 0.05);
    seen.add(s.phase);
  }
  assert.ok(seen.has("walkToFire"));
  assert.ok(seen.has("lieDown"));
  assert.ok(seen.has("lieCrossed"));
  assert.ok(seen.has("getUp"));
  assert.ok(seen.has("stretch"));
  assert.ok(seen.has("stroll"));
  assert.ok(LIE_DUR >= 1.5);
});

test("door visitor opens door, walks smoothly through doorway, stays inside, and exits cleanly", () => {
  const s = createDoorVisitorState("home", 5, 5, 0, 2, 0, -1, "walkToDoor");
  const seen = new Set([s.phase]);
  let sawDoorOpen = false;
  for (let i = 0; i < 600; i++) {
    stepDoorVisitorState(s, 0.05);
    seen.add(s.phase);
    if (s.doorOpen) sawDoorOpen = true;
  }
  assert.ok(seen.has("walkToDoor"));
  assert.ok(seen.has("entering"));
  assert.ok(seen.has("inside"));
  assert.ok(seen.has("exiting"));
  assert.ok(seen.has("outsideErrand"));
  assert.ok(sawDoorOpen, "door swings open while villager passes through");
  assert.equal(doorPassCurve(0.5).doorOpen, true);
});

test("Dozy has a real daily routine instead of sleeping his whole life", () => {
  assert.equal(dozySlotFor(10, true), "sleep");
  const daySlots = new Set();
  for (let t = 0; t < 100; t += 4) {
    daySlots.add(dozySlotFor(t, false));
  }
  assert.ok(daySlots.has("treehouseYard"), "Dozy visits the old treehouse yard");
  assert.ok(daySlots.has("campfire"), "Dozy visits the campfire");
  assert.ok(daySlots.has("pondBank"), "Dozy visits the pond bank");
  assert.ok(daySlots.has("nap"), "Dozy still takes a short nap");
  assert.ok(DOZY_DAY_LINES.treehouseYard.length > 10);
});

test("everyday activity variety covers broad village life", () => {
  assert.ok(EVERYDAY_ACTIVITIES.length >= 8);
  const picks = new Set();
  for (let slot = 0; slot < 12; slot++) picks.add(pickEverydayActivity(3, slot));
  assert.ok(picks.size >= 6);
});

test("pizza patience gift: waiting patiently while pizza bakes earns a slice with the polite line", () => {
  const p = createPizzaPatienceState();
  // Hero waits patiently at 2.1 m during baking stages
  for (let i = 0; i < 70; i++) {
    stepPizzaPatience(p, { dt: 0.1, stage: i < 35 ? "knead" : "tendFire", heroDist: 2.1 });
  }
  assert.ok(p.waitSec >= PIZZA_WAIT_MIN_SEC);
  assert.equal(p.readyToGift, false, "not ready before pizza finishes");

  // Pizza finishes (pullOut / serve)
  stepPizzaPatience(p, { dt: 0.1, stage: "pullOut", heroDist: 2.1 });
  assert.equal(p.readyToGift, true, "ready to gift once pizza is done");

  const res = talkToPizzaCook(p, "serve");
  assert.equal(res.gaveSlice, true);
  assert.equal(res.line, PIZZA_GIFT_LINE);
  assert.ok(res.line.includes("waiting patiently"));
  assert.equal(p.giftedThisBatch, true);

  // Talking again right away does not double-gift the same batch
  const again = talkToPizzaCook(p, "serve");
  assert.equal(again.gaveSlice, false);
});

test("pizza patience resets if the hero walks away or bothers the cook", () => {
  const p = createPizzaPatienceState();
  for (let i = 0; i < 40; i++) {
    stepPizzaPatience(p, { dt: 0.1, stage: "tendFire", heroDist: 2.2 });
  }
  assert.ok(p.waitSec > 3.5);

  // Walk away -> resets
  stepPizzaPatience(p, { dt: 0.1, stage: "tendFire", heroDist: 7.0 });
  assert.equal(p.waitSec, 0);
  assert.equal(p.waiting, false);

  // Wait again, then bother by swinging sword -> resets
  for (let i = 0; i < 40; i++) {
    stepPizzaPatience(p, { dt: 0.1, stage: "tendFire", heroDist: 2.2 });
  }
  stepPizzaPatience(p, { dt: 0.1, stage: "tendFire", heroDist: 2.2, heroSwinging: true });
  assert.equal(p.waitSec, 0);
  assert.ok(p.botherCount >= 1);

  // Wait again, then poke/talk mid-bake -> resets
  for (let i = 0; i < 40; i++) {
    stepPizzaPatience(p, { dt: 0.1, stage: "slideIn", heroDist: 2.0 });
  }
  const early = talkToPizzaCook(p, "slideIn");
  assert.equal(early.gaveSlice, false);
  assert.equal(p.waitSec, 0);
});

test("village firewood stack creates 3 stacked logs and pickup sparkles only twinkle occasionally", () => {
  const stack = makeThreeLogStack("stack-home", 10, -20, 0.2);
  assert.equal(stack.length, 3);
  assert.ok(stack[2].yOff > stack[0].yOff, "third log rests on top of the bottom two");

  let activeSamples = 0;
  const totalSamples = 200;
  for (let i = 0; i < totalSamples; i++) {
    const glints = pickupSparkleAt(i * 0.05, 1.0);
    assert.equal(glints.length, 2, "a couple of little sparkles");
    if (glints[0].active || glints[1].active) activeSamples++;
  }
  assert.ok(activeSamples > 5, "sparkles do appear");
  assert.ok(activeSamples < totalSamples * 0.45, "sparkles are occasional, not continuous");
});

test("fire-lighting villager picks up logs, carries to unlit fire, rubs sticks for sparks & flame, and lights the fire", () => {
  const bundles = makeThreeLogStack("stack-home", 10, -20, 0);
  const fl = createFireLighterState("life-firelighter-oak", 14, -17, 13, -18);
  const seen = new Set();
  let sawCarry = false;
  let sawSparks = false;
  let sawStickFlame = false;
  let sawLit = false;

  for (let i = 0; i < 500; i++) {
    stepVillageLogRespawn(bundles, 0.1);
    stepFireLighter(fl, bundles, 0.1);
    seen.add(fl.phase);
    if (fl.carryingWood) sawCarry = true;
    if (fl.sparksActive) sawSparks = true;
    if (fl.stickFlame) sawStickFlame = true;
    if (fl.fireLit) sawLit = true;
  }
  assert.ok(seen.has("walkToStack"));
  assert.ok(seen.has("pickUp"));
  assert.ok(seen.has("carryToFire"));
  assert.ok(seen.has("placeLogs"));
  assert.ok(seen.has("rubSticks"));
  assert.ok(seen.has("putFlameIn"));
  assert.ok(seen.has("warmHands"));
  assert.ok(sawCarry, "villager carries log bundle");
  assert.ok(sawSparks, "rubbing sticks makes sparks");
  assert.ok(sawStickFlame, "sparks catch a little flame on the stick");
  assert.ok(sawLit && fl.firesLitCount >= 1, "putting flame in lights the fire");
});
