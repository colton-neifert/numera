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
