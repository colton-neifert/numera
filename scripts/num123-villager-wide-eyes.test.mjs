// NUM-123: villager wide eyes - iris-shrinking shader driven by a per-villager aIris attribute (Run 452 TODO).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/game/world3d/people/folkRig.tsx", import.meta.url), "utf8");

test("villager eye materials get the iris-shrinking shader fed by the aIris attribute", () => {
  assert.match(src, /IRIS_PX/);
  assert.match(src, /if \(m === "eyeL" \|\| m === "eyeR"\) folkIrisShader\(/);
  assert.match(src, /attribute float aIris; varying float vIris;/);
  assert.match(src, /vIris = aIris;/);
  assert.match(src, /dp \/ \( vIris \* PX \)/);
  assert.match(src, /customProgramCacheKey = \(\) => "folk-eye-iris"/);
});

test("each villager rig gets its own eye geometry so aIris is per villager", () => {
  assert.match(src, /if \(m === "eyeL" \|\| m === "eyeR"\) \{\s*g = g\.clone\(\);/);
  assert.match(src, /g\.setAttribute\("aIris", new THREE\.BufferAttribute\(new Float32Array\(g\.getAttribute\("position"\)\.count\)\.fill\(1\), 1\)\)/);
  assert.match(src, /if \(mesh\.geometry\.getAttribute\("aIris"\)\) mesh\.geometry\.dispose\(\)/);
});

test("iris shrinks as the eyes open wider and is written into that rig's aIris", () => {
  assert.match(src, /const irisWant = THREE\.MathUtils\.clamp\(1 - Math\.max\(0, fc\.eye - 1\) \* 0\.72, 0\.5, 1\)/);
  assert.match(src, /\(at\.array as Float32Array\)\.fill\(fi\.iris\)/);
  // scared eye 1.55 -> ~0.60, surprised 1.6 -> ~0.57, calm 1 -> 1
  const want = (eye) => Math.min(1, Math.max(0.5, 1 - Math.max(0, eye - 1) * 0.72));
  assert.equal(want(1), 1);
  assert.ok(Math.abs(want(1.55) - 0.604) < 1e-9);
  assert.ok(want(1.6) < want(1.55));
  assert.equal(want(3), 0.5);
});
