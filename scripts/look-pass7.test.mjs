// Look pass 7 (Payton's queue): guards for the island look fixes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Windcliff: cliff paint uses smoothed steepness + foot height, not raw vertex steepness", () => {
  const s = read("src/game/world3d/lush/terrain.tsx");
  assert.match(s, /setAttribute\("lushCliff"/, "chunks carry the smoothed cliff attribute");
  assert.match(s, /float above = vLushPos\.y - vLushCliff\.y/, "foot line is height above local foot");
  assert.ok(!/smoothstep\(0\.4, 0\.62, vLushSteep \+ fray\)/.test(s), "no saw-tooth foot from raw steepness");
  assert.ok(!/vec2 np = mix\(wp,/.test(s), "no coordinate mixing (it warped into chevrons)");
});

test("Windcliff: coarse rings drop steep vertices under the finer ring (no pale wedges in front of the wall)", () => {
  const s = read("src/game/world3d/lush/terrain.tsx");
  assert.match(s, /uniform vec4 uFine/);
  assert.match(s, /min\(transformed\.y, lushCliff\.y - /);
});
