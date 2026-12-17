// Run 432 SECRET_GUEST: name match (evie / heidi, any capitals, substring) and the tap / RB counters.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSpecialGuest,
  countPress,
  inRect,
  guestLines,
  NUMERIA_WORD,
  TRIPLE_TAP_COUNT,
  TRIPLE_TAP_MS,
  RB_COUNT,
  RB_WINDOW_MS,
} from "../src/game/secretGuest.ts";

describe("secret guest name match", () => {
  it("matches evie and heidi in any capitals, anywhere in the name", () => {
    for (const n of ["Evie", "evie", "EVIE", "HeIdI22", "Heidi", "xEvIe", "little heidi", "Steve is Evie"]) {
      assert.equal(isSpecialGuest(n), true, n);
    }
  });
  it("does not match other names or letters out of order", () => {
    for (const n of ["kalmar", "Payton", "eive", "hiedi", "eve", "Scholar", "", null, undefined]) {
      assert.equal(isSpecialGuest(n), false, String(n));
    }
  });
  it("message uses the one Numeria word constant", () => {
    const [a, b] = guestLines();
    assert.ok(a.includes(`May the jewels of ${NUMERIA_WORD} be with you.`));
    assert.ok(a.includes("triple tap the map"));
    assert.equal(b, "Using an Xbox controller? Hit RB five times really quick!");
  });
});

describe("secret guest triggers", () => {
  it("three taps inside the window hit", () => {
    let t = [];
    let r = countPress(t, 0, TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
    r = countPress(r.times, 300, TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
    assert.equal(r.hit, false);
    r = countPress(r.times, 700, TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
    assert.equal(r.hit, true);
  });
  it("slow taps do not hit", () => {
    let r = countPress([], 0, TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
    r = countPress(r.times, 600, TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
    r = countPress(r.times, 1200, TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
    assert.equal(r.hit, false);
  });
  it("five RB presses within 1.5 s hit, spread out they do not", () => {
    let r = { times: [], hit: false };
    for (const t of [0, 250, 500, 800, 1100]) r = countPress(r.times, t, RB_WINDOW_MS, RB_COUNT);
    assert.equal(r.hit, true);
    r = { times: [], hit: false };
    for (const t of [0, 500, 1000, 1600, 2200]) r = countPress(r.times, t, RB_WINDOW_MS, RB_COUNT);
    assert.equal(r.hit, false);
  });
  it("minimap rect test", () => {
    const r = { left: 100, top: 100, right: 200, bottom: 200 };
    assert.equal(inRect(150, 150, r), true);
    assert.equal(inRect(50, 150, r), false);
    assert.equal(inRect(150, 150, null), false);
  });
});

// NUM-86 (Kal): the special-guest message only after the main story is finished, and only once per save.
import {
  guestMessageDue,
  mainStoryFinished,
  GUEST_SEEN_QUEST,
  STORY_ENDING_SEEN_QUEST,
  STORY_KING_BEATEN_QUEST,
  SECRET_SKULL_QUEST,
} from "../src/game/secretGuest.ts";

describe("NUM-86 special-guest message timing", () => {
  it("does not trigger at the start or during the main story", () => {
    assert.equal(guestMessageDue("Evie", {}), false);
    assert.equal(guestMessageDue("Evie", { templePlan8: 1 }), false);
    assert.equal(guestMessageDue("Heidi", { sc_intro: 1, sc_castle: 1, endingSeen: 1 }), false);
    assert.equal(mainStoryFinished({ endingSeen: 1 }), false);
  });
  it("triggers after the main story is finished, only for guest names", () => {
    assert.equal(guestMessageDue("Evie", { [STORY_ENDING_SEEN_QUEST]: 1 }), true);
    assert.equal(guestMessageDue("little heidi", { [STORY_KING_BEATEN_QUEST]: 1 }), true);
    assert.equal(guestMessageDue("Kalmar", { [STORY_ENDING_SEEN_QUEST]: 1 }), false);
  });
  it("never shows a second time once the saved seen flag is set (reload / rejoin)", () => {
    const save = { [STORY_ENDING_SEEN_QUEST]: 1 };
    assert.equal(guestMessageDue("Evie", save), true);
    const afterShown = JSON.parse(JSON.stringify({ ...save, [GUEST_SEEN_QUEST]: 1 }));
    assert.equal(guestMessageDue("Evie", afterShown), false);
    assert.equal(guestMessageDue("Evie", { ...afterShown, [STORY_KING_BEATEN_QUEST]: 1 }), false);
  });
  it("does not show the hint when the secret mask is already owned", () => {
    assert.equal(guestMessageDue("Evie", { [STORY_ENDING_SEEN_QUEST]: 1, [SECRET_SKULL_QUEST]: 1 }), false);
  });
});
