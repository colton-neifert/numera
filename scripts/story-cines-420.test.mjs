import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import {
  STORY_CINES, STORY_BY_ID, nextStory, storyMigrate, storyAt, cineLength, shotDur, camBlend, storyKey, isSeen, fillName, speakerName, MALVERAK_BEATEN,
} from "../src/game/world3d/storyCines.ts";

const st = (over = {}) => ({ world: "meadow", surface: true, house: false, cleared: [], quests: {}, met: [], castleD: Infinity, ...over });

describe("story cutscene library", () => {
  it("has 25+ cutscenes with unique ids, shots and words", () => {
    assert.ok(STORY_CINES.length >= 25);
    assert.equal(new Set(STORY_CINES.map((c) => c.id)).size, STORY_CINES.length);
    for (const c of STORY_CINES) {
      assert.ok(c.shots.length >= 3, c.id);
      assert.ok(cineLength(c) >= 13, c.id);
      for (const s of c.shots) assert.ok(s.dur > 0 && shotDur(s) >= s.dur);
    }
  });
  it("covers every beat Payton asked for", () => {
    for (const id of ["intro", "firstSpark", "pow_fire", "pow_spark", "region_grove", "region_spire", "spire1", "meet_gale", "castle", "ending"]) assert.ok(STORY_BY_ID[id], id);
  });
  it("a fresh game plays the intro first, then the First Spark when magic is granted", () => {
    assert.equal(nextStory(st())?.id, "intro");
    assert.equal(nextStory(st({ quests: { sc_intro: 1 } })), null);
    assert.equal(nextStory(st({ quests: { sc_intro: 1, magic: 1 } }))?.id, "firstSpark");
  });
  it("plays once: a seen flag stops it", () => {
    const q = { [storyKey("intro")]: 1 };
    assert.ok(isSeen(q, "intro"));
    assert.notEqual(nextStory(st({ quests: q }))?.id, "intro");
  });
  it("not inside houses or off the surface", () => {
    assert.equal(nextStory(st({ house: true })), null);
    assert.equal(nextStory(st({ surface: false })), null);
  });
  it("temple arrival plays by world; first spire after a clear", () => {
    const q = { sc_intro: 1, sc_firstSpark: 1, magic: 1 };
    assert.equal(nextStory(st({ world: "grove", surface: false, quests: q }))?.id, "region_grove");
    assert.equal(nextStory(st({ cleared: ["grove"], quests: q }))?.id, "spire1");
  });
  it("the first spire cutscene also marks that temple's own clear cutscene as seen", () => {
    const c = STORY_BY_ID.spire1;
    assert.deepEqual(c.alsoSeen(st({ cleared: ["grove"] })), ["sc_clear_grove"]);
  });
  it("castle needs all 8 temples; ending needs the king beaten", () => {
    const all = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];
    assert.equal(STORY_BY_ID.castle.when(st({ cleared: all.slice(0, 7), castleD: 30 })), false);
    assert.equal(STORY_BY_ID.castle.when(st({ cleared: all, castleD: 30 })), true);
    assert.equal(STORY_BY_ID.ending.when(st()), false);
    assert.equal(STORY_BY_ID.ending.when(st({ quests: { [MALVERAK_BEATEN]: 1 } })), true);
  });
  it("old saves are marked past their beats, new games are not", () => {
    assert.deepEqual(storyMigrate(st()), ["scInit"]);
    const old = storyMigrate(st({ cleared: ["grove", "cavern"], quests: { magic: 1, skill_fire: 1 } }));
    assert.ok(old.includes("sc_intro") && old.includes("sc_firstSpark") && old.includes("sc_pow_fire") && old.includes("sc_spire1") && old.includes("sc_clear_cavern"));
    assert.ok(!old.includes("sc_castle") && !old.includes("sc_ending"));
    assert.deepEqual(storyMigrate(st({ quests: { scInit: 1 } })), []);
  });
  it("shot lookup and camera blend", () => {
    const c = STORY_BY_ID.intro;
    assert.equal(storyAt(c, 0).index, 0);
    assert.equal(storyAt(c, cineLength(c) + 1).done, true);
    const k = camBlend({ a: 3, r: 4, h: 2 }, { a: -3, r: 8, h: 4 }, 0.5);
    assert.ok(Math.abs(k.r - 6) < 1e-9 && Math.abs(Math.abs(k.a) - Math.PI) < 0.3);
  });
  it("names", () => {
    assert.equal(fillName("Hi {name}!", ""), "Hi friend!");
    assert.equal(speakerName("{name}", "Sam"), "Sam");
    assert.equal(speakerName(undefined, "Sam"), "");
  });
  it("is hooked in and skippable", () => {
    const rd = (p) => readFileSync(p, "utf8");
    assert.match(rd("src/game/world3d/WorldCanvas.tsx"), /<StoryCine \/>/);
    assert.match(rd("src/game/world3d/waystone.tsx"), /kind === "story"\) return/);
    assert.match(rd("src/game/world3d/waystone.tsx"), /c\?\.kind === "story"\) return c\.t > 0\.4/);
    assert.match(rd("src/game/mathSpots.ts"), /tryStartMeetCine\(id\)/);
    assert.match(rd("src/game/screens/OverworldScreen.tsx"), /<StoryOverlay \/>/);
    assert.match(rd("src/game/world3d/StoryCine.tsx"), /setQuest\(storyKey\(c\.id\), 1\)/);
  });
});

describe("story cutscene polish", () => {
  it("glow is a small sprite core + soft halo, not a sphere disc", () => {
    const s = readFileSync("src/game/world3d/StoryCine.tsx", "utf8");
    assert.ok(!/sphereGeometry/.test(s));
    assert.match(s, /ref=\{core\}/);
    assert.match(s, /ref=\{halo\}/);
  });
  it("camera is clamped by a raycast; dev Cheats hidden with ?noshot", () => {
    assert.match(readFileSync("src/game/world3d/StoryCine.tsx", "utf8"), /function clampCam/);
    assert.match(readFileSync("src/game/screens/OverworldScreen.tsx", "utf8"), /noshot\\b/);
  });
});
