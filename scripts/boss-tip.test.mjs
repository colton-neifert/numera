// Run 256: on touch, the helper tip drops below the boss name + health bar while a boss title is up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("whisper slot moves under the boss title on iPad, and the Time Freezer chip is not under the bar", () => {
  const o = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
  assert.match(o, /padUi \? \(bossTitle \? "top-\[10\.6rem\] left-1\/2/);
  assert.match(o, /absolute inset-x-0 top-\[4\.6rem\] z-40/, "boss title still at 4.6rem");
  const a = readFileSync("src/game/components/AirMeter.tsx", "utf8");
  assert.match(a, /absolute bottom-24 left-1\/2 z-30 -translate-x-1\/2 rounded-full border border-\[#bfe8ff\]/);
});
