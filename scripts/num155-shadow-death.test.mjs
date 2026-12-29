// NUM-155: purple shadow enemies fall over, then burst into a purple cloud.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("NUM-155: death sequence falls first, then shows the cloud at about 0.8 s", () => {
  const s = src("src/game/world3d/shadowCloneLook.tsx");
  const fall = Number(/SHADOW_FALL_S = ([\d.]+)/.exec(s)[1]);
  const cloud = Number(/SHADOW_CLOUD_S = ([\d.]+)/.exec(s)[1]);
  const phase = (t) => (t < 0 ? "alive" : t < fall ? "fall" : t < fall + cloud ? "cloud" : "gone");
  assert.match(s, /export function shadowDeathPhase/);
  assert.equal(phase(0.4), "fall", "about 0.4 s: still falling over");
  assert.ok(fall > 0.4 && fall < 0.8, "fall ends between 0.4 and 0.8 s");
  assert.equal(phase(0.8), "cloud", "about 0.8 s: purple cloud");
  assert.equal(phase(fall + cloud + 0.01), "gone");
});

test("NUM-155: soldiers and hoppers burst into the purple cloud with the bomb boom", () => {
  for (const f of ["src/game/world3d/soldiers/Soldiers.tsx", "src/game/world3d/island/regionFoes.tsx"]) {
    const s = src(f);
    assert.match(s, /spawnShadowCloud\(/, f + " spawns the cloud");
    assert.match(s, /foeDeathBoom\(/, f + " plays the recorded boom (NUM-165 stage 3A: no synthesized rumble)");
  }
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /spawnShadowCloud\(/, "field foes spawn the cloud");
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /<ShadowDeathClouds \/>/, "cloud renderer mounted");
});
