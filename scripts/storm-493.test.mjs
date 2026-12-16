import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

// Run 493 STORM (NUM-65): visible instanced rain, storm sky/fog, wet ground, thunder flash + sound, rain loop.
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("storm rain is one instanced draw of 400-800 wind-slanted streaks following the camera", () => {
  const s = src("src/game/world3d/StormRain.tsx");
  const n = Number(/const N = (\d+);/.exec(s)?.[1]);
  assert.ok(n >= 400 && n <= 800, "streak count " + n);
  assert.ok(s.includes("<instancedMesh"));
  assert.ok(s.includes("camera.position.x"));
  assert.ok(s.includes("WIND_X"));
  assert.ok(s.includes("live.rainT > 0 || live.raining"));
});

test("storm darkens sky and fog, flashes, thunders 1-3 s later, loops rain, wets ground", () => {
  const s = src("src/game/world3d/StormRain.tsx");
  assert.ok(s.includes("scene.background"));
  assert.ok(s.includes("fog.color.lerp"));
  assert.ok(s.includes("wetGround"));
  assert.ok(s.includes("s.thunderIn = 1 + Math.random() * 2"));
  assert.ok(s.includes('playClip("thunder"'));
  assert.ok(s.includes('playClipHandle("rain-loop"'));
  assert.ok(src("src/game/audio.ts").includes("src.loop = loop;"));
  assert.ok(src("src/game/world3d/WorldCanvas.tsx").includes("<StormRain />"));
  assert.ok(src("src/game/world3d/meadowArt.tsx").includes("wetGround: true"));
  for (const f of ["thunder", "rain-loop"]) assert.ok(statSync(new URL("../public/game/sfx/" + f + ".mp3", import.meta.url)).size > 20000, f);
});

test("storm sky tints the painted sky shader and streaks slant with the wind", () => {
  const sky = src("src/game/world3d/lush/sky.tsx");
  assert.ok(sky.includes("uniform float uStorm; uniform float uFlash;"));
  assert.equal(sky.split("sky = mix(sky, stormC, uStorm);").length - 1, 2);
  assert.ok(sky.includes("mat.uniforms.uStorm.value = stormLook.k;"));
  const s = src("src/game/world3d/StormRain.tsx");
  assert.ok(s.includes("const WIND_X = 0.5;"));
  assert.ok(s.includes("stormLook.flash = flashAmt;"));
});

test("full storm sky is dark blue-grey, lights dim ~40%, fog pulled grey-blue", () => {
  const sky = src("src/game/world3d/lush/sky.tsx");
  assert.equal(sky.split("vec3(0.040, 0.049, 0.068)").length - 1, 2);
  assert.equal(sky.split("sky = mix(sky, stormC, uStorm);").length - 1, 2);
  const s = src("src/game/world3d/StormRain.tsx");
  assert.ok(s.includes("l.intensity *= 1 - 0.4 * k;"));
  assert.ok(s.includes("const t = Math.min(1, 0.96 * k);"));
});

test("storm fog goes dark slate so fogged far hills blend into the horizon", () => {
  const s = src("src/game/world3d/StormRain.tsx");
  assert.ok(s.includes('new THREE.Color("#151b24")'));
  assert.ok(s.includes("fog.color.setRGB("));
  assert.ok(!s.includes("fog.color.lerp(_stormTint"));
  assert.equal(src("src/game/world3d/lush/sky.tsx").split("vec3(0.040, 0.049, 0.068)").length - 1, 2);
});
