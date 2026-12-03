// Run 400 SNOW_GLINT: twinkling ice specks in snowy lands, one extra instanced draw, shader-only motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const s = readFileSync("src/game/world3d/island/weatherFx.tsx", "utf8");
test("Run 400: glint kind twinkles in the shader and follows the snow weight", () => {
  assert.match(s, /glint: \{ twinkle: true/);
  assert.match(s, /uTwinkle/);
  assert.match(s, /kind === "glint" \? "snow"/);
  assert.match(s, /<Fall kind="glint" \/>/);
  assert.match(s, /pow\(max\(0\.0, sin\(/);
});
