import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const src = readFileSync(new URL("src/game/world3d/soldiers/Soldiers.tsx", root), "utf8");

test("every soldier kind has its own defeat sound file and it is wired", () => {
  const kinds = [["rustback", "rb-down"], ["thornkin", "tk-down"], ["cinderjaw", "cj-down"], ["dunejackal", "dj-down"], ["frostmaw", "fm-down"], ["hollowknight", "hk-down"]];
  for (const [kind, clip] of kinds) {
    assert.ok(src.includes(kind + ': "' + clip + '"'), kind + " defeat sound not wired");
    assert.ok(existsSync(new URL("public/game/sfx/" + clip + ".mp3", root)), clip + " missing");
  }
  assert.ok(src.includes("foeClip(down, s.x, s.z"), "defeat sound is played on died");
});

test("soldier loot and weapon pickups play the loot pickup sound", () => {
  assert.ok(existsSync(new URL("public/game/sfx/loot-pick.mp3", root)));
  assert.equal((src.match(/playClip\("loot-pick"/g) || []).length, 4); // soldier loot, dropped weapons, laid weapons (Run 483), camp legendary (Run 503)
});

test("cj-hit has more body than the old 0.18 s clip", () => {
  const b = readFileSync(new URL("public/game/sfx/cj-hit.mp3", root));
  assert.ok(b.length > 4000, "cj-hit still the short clip");
});
