// Run 455 XBOX_ESCAPE + mumbles: 5 quick taps leave Xbox mode; D-pad up holds never count; mumbles alternate.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { freshRun, freshUp, isMiddleOfScreen, noteTap, trackUpTap, DPAD_TAP_MAX_MS } from "../src/game/padEscape.ts";
import { pickBabble, BABBLE_PAIRS, NPC_BABBLE } from "../src/game/babble.ts";
import { existsSync } from "node:fs";

describe("xbox escape", () => {
  it("5 taps within 2 s escape, 4 do not", () => {
    const r = freshRun();
    for (let i = 0; i < 4; i++) assert.equal(noteTap(r, i * 300), false);
    assert.equal(noteTap(r, 1200), true);
  });
  it("slow taps do not escape", () => {
    const r = freshRun();
    let hit = false;
    for (let i = 0; i < 8; i++) hit = noteTap(r, i * 700) || hit;
    assert.equal(hit, false);
  });
  it("only short D-pad up releases count as taps", () => {
    const t = freshUp();
    assert.equal(trackUpTap(t, false, true, 0), false);
    assert.equal(trackUpTap(t, true, true, 100), false);
    assert.equal(trackUpTap(t, true, false, 150), true);
    // hold
    trackUpTap(t, false, true, 1000);
    trackUpTap(t, true, true, 1000 + DPAD_TAP_MAX_MS + 50);
    assert.equal(trackUpTap(t, true, false, 1000 + DPAD_TAP_MAX_MS + 80), false);
    // long press released without an in-between frame
    trackUpTap(t, false, true, 3000);
    assert.equal(trackUpTap(t, true, false, 3600), false);
  });
  it("middle of the screen", () => {
    assert.equal(isMiddleOfScreen(500, 400, 1000, 800), true);
    assert.equal(isMiddleOfScreen(50, 400, 1000, 800), false);
    assert.equal(isMiddleOfScreen(500, 780, 1000, 800), false);
  });
});

describe("villager mumbles", () => {
  it("on, 6 shipped clips, no immediate repeat per voice", () => {
    assert.equal(NPC_BABBLE, true);
    for (const v of ["kid", "man", "woman"]) {
      for (const c of BABBLE_PAIRS[v]) assert.ok(existsSync(`public/game/sfx/${c}.mp3`), c);
      let prev = "";
      const seen = new Set();
      for (let i = 0; i < 40; i++) {
        const c = pickBabble(v);
        assert.notEqual(c, prev);
        seen.add(c);
        prev = c;
      }
      assert.equal(seen.size, 2);
    }
  });
});
