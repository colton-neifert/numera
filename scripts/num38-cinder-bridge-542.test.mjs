// Run 542 CINDER_FIREWALL (NUM-38): the old wall of fire (dungeonTraps FireAndBucket, z -18) stood just before the
// Cinder Pit's tutorial lava-stream bridge (z -22) and knocked the hero back, so he could never walk to Stone Crossing.
// It is gone from the Cinder Pit (crater) and stays in hollow. Also: the lava check reads stones with peekRuntime,
// which never puts a pushed stone back (Run 408 CROSSING_PEEK).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const traps = readFileSync("src/game/world3d/dungeonTraps.tsx", "utf8");
const relic = readFileSync("src/game/world3d/relicPlay.tsx", "utf8");

test("the fire-and-bucket wall is not mounted in the Cinder Pit, but hollow keeps it", () => {
  assert.match(traps, /if \(world === "crater" \|\| world === "hollow"\) return "fire";/);
  assert.match(traps, /\{kind === "fire" && worldId !== "crater" \? <FireAndBucket worldId=\{worldId\} \/> : null\}/);
  assert.doesNotMatch(traps, /\{kind === "fire" \? <FireAndBucket/);
  // the trap itself still exists for hollow
  assert.match(traps, /function FireAndBucket\(/);
});

test("the Cinder Pit lava check reads puzzle state with peekRuntime (no reset)", () => {
  assert.match(relic, /peekRuntime\("crater"\)/);
  assert.doesNotMatch(relic, /resumeRuntime\(/);
});

test("peekRuntime keeps a pushed Stone Crossing stone; resumeRuntime puts unsolved stones back", async () => {
  const s = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  try {
    const P = await s.ssrLoadModule("/src/game/world3d/puzzles.ts");
    P.forgetRuntimes();
    const rt = P.resumeRuntime("crater");
    const fb1 = rt.blocks.find((b) => b.id === "fb1");
    assert.equal(fb1.z, -30);
    fb1.z = -41.5; // pushed toward its plate
    for (let i = 0; i < 5; i++) assert.equal(P.peekRuntime("crater").blocks.find((b) => b.id === "fb1").z, -41.5);
    assert.equal(P.resumeRuntime("crater").blocks.find((b) => b.id === "fb1").z, -30);
  } finally {
    await s.close();
  }
});
