// Run 367b LEDGES: chunky rock faces and irregular grassy caps; collision stays in fieldLedges.ts.
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { describe, it } from "node:test";
import { FIELD_LEDGES, fieldLedgeLift } from "../src/game/world3d/fieldLedges.ts";

const art = readFileSync("src/game/world3d/fieldLedgeArt.tsx", "utf8");

describe("Run 367b field ledge look", () => {
  it("builds faces from instanced chiseled blocks, not one stretched skirt", () => {
    assert.match(art, /export function ledgeBlockGeo/);
    assert.match(art, /InstancedMesh/);
    assert.match(art, /fieldRockMaterial/);
    assert.match(art, /grassClumpGeo/);
    assert.match(art, /turfColor/);
    assert.match(art, /gfxLevel/);
    assert.doesNotMatch(art, /boxGeometry|sphereGeometry|RoundedBox/);
    // The old unit skirt, scaled by (rx, h, rz), is gone.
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
