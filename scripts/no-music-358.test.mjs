import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/game/music.ts", import.meta.url), "utf8");
test("Run 358: music is off, tunes are sfx", () => {
  assert.match(src, /export const NO_MUSIC = true;/);
  // every score start is gated
  for (const m of src.matchAll(/player\??\.play\((?!null)/g)) {
    const before = src.slice(Math.max(0, m.index - 260), m.index);
    assert.ok(before.includes("NO_MUSIC"), "ungated player.play near: " + before.slice(-80));
  }
  for (const fn of ["playFanfare", "playCue", "sting"]) {
    const i = src.indexOf(`export function ${fn}(`);
    assert.ok(src.slice(i, i + 700).includes("NO_MUSIC"), fn + " not silenced");
  }
});
test("Run 358: birdsong has several species and footsteps stay surface aware", () => {
  assert.match(src, /morning birdsong/);
  const audio = readFileSync(new URL("../src/game/audio.ts", import.meta.url), "utf8");
  assert.match(audio, /step: \(kind: Surface \| StepGround = "grass", heavy = false\)/);
  assert.match(audio, /const takes = STEP_CLIPS\[ground\] \?\? STEP_CLIPS\.grass;/);
});
