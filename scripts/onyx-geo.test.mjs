import { test } from "node:test";
import assert from "node:assert/strict";
import { measureOnyxTris } from "../src/game/world3d/onyxGeo.ts";

test("Onyx stays under an iPad-safe triangle budget", () => {
  const n = measureOnyxTris();
  assert.ok(n > 400, "too few tris to read as a dragon, got " + n);
  assert.ok(n < 4000, "too heavy for iPad, got " + n);
});
