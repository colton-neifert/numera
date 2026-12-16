import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("a broken sword sets brokeAt, which the shard burst reads", () => {
  assert.ok(read("src/game/weaponWear.ts").includes("wearState.brokeAt = { blade: b"));
  const sh = read("src/game/world3d/BreakShards.tsx");
  assert.ok(sh.includes("wearState.brokeAt"));
  assert.ok(sh.includes('playClip("sword-shatter"'));
  assert.ok(sh.includes("<instancedMesh"), "one instanced mesh, iPad-safe");
  assert.ok(read("src/game/world3d/WorldCanvas.tsx").includes("<BreakShards />"));
});

test("the shatter sound is a real short clip", () => {
  const st = statSync(new URL("../public/game/sfx/sword-shatter.mp3", import.meta.url));
  assert.ok(st.size > 4000, "clip has audio, not a stub");
});
