import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const art = readFileSync(new URL("../src/game/world3d/siteHillArt.tsx", import.meta.url), "utf8");

describe("ROCK_FACE_479", () => {
  it("draws a rock face on the bank behind the lower-row cottages of each hill town", () => {
    assert.match(art, /function BankRockFace/);
    assert.match(art, /<BankRockFace kind=\{kind\} \/>/);
    assert.match(art, /t\.row !== 0/);
    assert.doesNotMatch(art, /ff20c0/i);
  });
});
