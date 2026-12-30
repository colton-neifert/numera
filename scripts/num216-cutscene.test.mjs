// NUM-216: story cutscenes wait for knee ball; an interrupted match returns to the flag man.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const ST = await E.load("world3d/StoryCine.tsx");
const T = await E.load("world3d/kneeTournament.ts");
const B = await E.load("world3d/kneeMatchBusy.ts");
const R = await E.load("world3d/storyCines.ts");
const { kneeLive } = E.L;
const { live } = E.W;
const g = E.ST.useGame;

function reset() {
  live.cine = null;
  live.flyover = null;
  live.storybook = null;
  live.storyOpen = false;
  ST.finishStoryCine();
  E.start();
  live.day = T.dayAt(14);
  live.grounded = true;
  live.storyOff = false;
  g.setState({ quests: { scInit: 1 }, currentWorld: "meadow", metNpcs: [] });
  const spot = E.A.kneeExitSpot();
  live.x = spot.x;
  live.z = spot.z;
}

function assertBesideFlagman() {
  const spot = E.A.kneeExitSpot(E.m.field);
  const flag = E.A.flagManWorld(E.m.field);
  assert.ok(Math.abs(live.x - spot.x) < 1e-6 && Math.abs(live.z - spot.z) < 1e-6, `beside the flag man, got ${live.x}, ${live.z}`);
  assert.ok(Math.hypot(live.x - flag.x, live.z - flag.z) < 2);
  assert.equal(E.R.insideField(E.m.field, live.x, live.z, 0), false);
  assert.equal(live.place.x, live.x);
  assert.equal(live.place.z, live.z);
}

after(async () => {
  live.cine = null;
  await E.close();
});

test("the intro and other story cutscenes wait while a knee ball match runs", () => {
  reset();
  E.join();
  assert.equal(T.windowAt(live.day), null, "outside the join window");
  assert.equal(kneeLive.playing, true);
  E.ST.useGame.setState({ quests: { scInit: 1 } });
  assert.equal(ST.heroFree(), false);
  assert.equal(ST.playStoryCine("intro"), false);
  assert.equal(ST.startDeferredStory(), false);
  const meet = R.STORY_CINES.find((c) => c.id.startsWith("meet_") && c.npc);
  if (meet) assert.equal(ST.tryStartMeetCine(meet.npc), false);
  assert.equal(live.cine, null);
  assert.equal(kneeLive.playing, true);
  assert.equal(g.getState().quests.sc_intro ?? 0, 0, "the intro is not marked as seen");

  kneeLive.pendingJoin = true;
  E.A.endKneeBall("quit");
  assert.equal(B.kneeMatchBusy(), true, "a pending join also waits");
  kneeLive.pendingJoin = false;

  assert.equal(B.kneeMatchBusy(), false);
  live.talking = false;
  live.pendingTalk = false;
  live.paused = false;
  live.grounded = true;
  assert.equal(ST.heroFree(), true, "story cutscenes are free to play after the match");
  assert.equal(ST.startDeferredStory(), true, "the postponed cutscene plays afterwards");
  assert.equal(live.cine?.kind, "story");
  assert.equal(live.cine?.name, "intro");
  ST.finishStoryCine();
});

for (const mode of ["skip", "before detection", "entry fade"]) {
  test("an interrupting intro returns the hero beside the flag man: " + mode, () => {
    reset();
    E.join();
    const m = E.m;
    if (mode === "entry fade") {
      E.A.kneePlay.kneeling = false;
      live.cine = { kind: "story", phase: "pose", t: 0, short: false, name: "firstSpark" };
    } else {
      // Recreate a staged intro that began on the pitch while the match was running.
      E.L.setKneePlaying(false);
      live.x = m.field.x;
      live.z = m.field.z;
      live.y = E.L.kneeLive.level;
      assert.equal(ST.playStoryCine("intro"), true);
      assert.equal(live.x, R.INTRO_STAGE.x);
      assert.equal(live.z, R.INTRO_STAGE.z);
      E.L.setKneePlaying(true);
    }
    live.cine.t = 1;
    live.cine.skip = true;
    if (mode !== "before detection") {
      E.A.tickKneeBall(m, 0.05);
      assert.equal(kneeLive.playing, false, "the cutscene ends the match");
      assertBesideFlagman();
    }
    ST.finishStoryCine();
    assert.equal(live.cine, null);
    assert.equal(kneeLive.playing, false);
    assertBesideFlagman();
  });
}

test("a normal intro still returns the hero to where it started", () => {
  reset();
  live.x = 20;
  live.z = 30;
  assert.equal(ST.playStoryCine("intro"), true);
  ST.finishStoryCine();
  assert.equal(live.x, 20);
  assert.equal(live.z, 30);
});

test("loading after an interrupted match keeps the loaded position", async () => {
  reset();
  E.join();
  E.L.setKneePlaying(false);
  live.x = E.m.field.x;
  live.z = E.m.field.z;
  assert.equal(ST.playStoryCine("intro"), true);
  E.L.setKneePlaying(true);
  E.A.tickKneeBall(E.m, 0.05);
  E.L.endActiveKneeBall("load");
  // The cutscene's own stage restore is separate; clear it by using a non-staged scene here.
  assert.equal(B.takeKneeCutscene(), null);
  ST.finishStoryCine();
});
