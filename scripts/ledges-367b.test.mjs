// Run 371 (was 367b): continuous weathered cliff faces; collision stays in fieldLedges.ts.
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { describe, it } from "node:test";
import { FIELD_LEDGES, fieldLedgeLift } from "../src/game/world3d/fieldLedges.ts";

const art = readFileSync("src/game/world3d/fieldLedgeArt.tsx", "utf8");

describe("Run 371 field ledge look", () => {
  it("builds faces as a continuous weathered cliff, not stacked masonry blocks", () => {
    assert.match(art, /export function cliffMesh/);
    assert.match(art, /subdivideRock/);
    assert.match(art, /smoothByPosition/);
    assert.match(art, /rockDetailMaterial/);
    assert.match(art, /Re-paint after subdiv/);
    assert.match(art, /gateXZ/);
    assert.match(art, /CliffLod/);
    assert.match(art, /HI_DIST/);
    assert.match(art, /useFrame/);
    assert.match(art, /InstancedMesh/);
    assert.match(art, /fieldRockMaterial/);
    assert.match(art, /grassClumpGeo/);
    assert.match(art, /turfColor/);
    assert.match(art, /gfxLevel/);
    assert.doesNotMatch(art, /boxGeometry|sphereGeometry|RoundedBox/);
    // The masonry unit-block approach and the old (rx,h,rz) stretched skirt are gone.
    assert.doesNotMatch(art, /ledgeBlockGeo/);
    assert.doesNotMatch(art, /o\.scale\.set\(L\.rx, L\.h, L\.rz\)/);
    assert.doesNotMatch(art, /ledgeRockGeo/);
  });

  it("keeps placement, collision and ramps", () => {
    assert.ok(FIELD_LEDGES.length >= 20);
    for (const L of FIELD_LEDGES) {
      assert.ok(L.h >= 0.8 && L.h <= 3);
      assert.ok(fieldLedgeLift(L.x, L.z) >= L.h - 0.05);
      assert.ok(L.rampLen >= L.h * 4);
    }
    const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
    assert.match(wc, /fieldLedgeLift/);
    assert.match(wc, /<FieldLedges/);
  });
});
