// Run 264: hand-built bosses report to live.bossTrack and obey live.foeFreeze (Time Freezer reaches them).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const [f, id] of [["thornmantis", "thornmantis-boss"], ["brinecoil", "brinecoil-boss"], ["ashmaw", "ashmaw-boss"]]) {
  test(`${f} freezes with foeFreeze`, () => {
    const s = readFileSync(`src/game/world3d/${f}.tsx`, "utf8");
    assert.ok(s.includes(`live.bossTrack["${id}"] = {`));
    assert.match(s, new RegExp(`const frozen = \\(live\\.foeFreeze\\["${id}"\\] \\?\\? -9\\) > live\\.playT`));
    assert.ok(/boss/.test(id)); // isBossId -> 2 s freeze
  });
}
test("freezer fires on bossTrack", () => {
  assert.ok(readFileSync("src/game/cButtons.ts", "utf8").includes("...live.bossTrack"));
});
for (const [f, id] of [["thornmantis", "thornmantis-boss"], ["brinecoil", "brinecoil-boss"], ["ashmaw", "ashmaw-boss"]]) {
  test(`${f}: Shiny Sword hit freezes the boss`, () => {
    const s = readFileSync(`src/game/world3d/${f}.tsx`, "utf8");
    assert.ok(s.includes(`live.blade === "shiny") live.foeFreeze["${id}"] = live.playT + FREEZE_S`));
  });
}
