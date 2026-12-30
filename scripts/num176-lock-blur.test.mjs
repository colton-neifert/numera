import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

test("lock-on keeps the target marker without a blur overlay", () => {
  assert.equal(existsSync(join(root, "src/game/components/LockBlur.tsx")), false);
  assert.doesNotMatch(read("src/game/screens/OverworldScreen.tsx"), /LockBlur|lock-blur/);
  const world = read("src/game/world3d/WorldCanvas.tsx");
  assert.doesNotMatch(world, /lockScreen|lockProj|LOCK_BLUR/);
  assert.match(world, /function LockReticle/);
  assert.ok(world.includes("<LockReticle />"));
});

test("other full-screen effects keep their dimming without blurring the scene", () => {
  for (const name of ["SlowmoFx", "TimeSkipOverlay", "QuickSelect"]) {
    assert.doesNotMatch(read("src/game/components/" + name + ".tsx"), /backdrop-?filter|backdrop-blur/i, name);
  }
  for (const line of read("src/game/components/OnlineOverlay.tsx").split(String.fromCharCode(10))) {
    if (line.includes("inset-0")) assert.doesNotMatch(line, /backdrop-blur|backdropFilter/i);
  }
  const fx = read("src/game/components/SlowmoFx.tsx");
  assert.match(fx, /slowmo-fx/);
  assert.match(fx, /drama-blur-fx/);
});
