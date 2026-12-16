import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const art = readFileSync(new URL("../src/game/world3d/siteHillArt.tsx", import.meta.url), "utf8");

describe("ROCK_FACE_485", () => {
  it("builds the bank rock face from lumpy boulders, not box slabs", () => {
    assert.ok(art.includes("const BANK_ROCK = rockGeo(1, 3);"));
    assert.ok(art.includes("geometry={BANK_ROCK} position={q.p}"));
    assert.ok(!art.includes("geometry={UNIT_BOX} position={q.p}"));
  });
});
