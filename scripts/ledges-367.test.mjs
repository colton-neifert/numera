// Run 367 LEDGES: little grassy terraces with rock faces in the open fields near Oakstead.
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { describe, it } from "node:test";
import { FIELD_LEDGES, fieldLedgeLift, inProtectedZone, shotLedge, LEDGE_SKIP } from "../src/game/world3d/fieldLedges.ts";
import { hookSticks, hookLineColor, GRAPPLE_GRAY } from "../src/game/grappleAim.ts";

const read = (p) => readFileSync(p, "utf8");

describe("Run 367 field ledges", () => {
  it("plants many little terraces, 0.8–3 m tall", () => {
    assert.ok(FIELD_LEDGES.length >= 20, `only ${FIELD_LEDGES.length} ledges`);
    for (const L of FIELD_LEDGES) {
      assert.ok(L.h >= 0.8 && L.h <= 3, `height ${L.h}`);
      assert.ok(L.rx >= 3 && L.rz >= 3);
      assert.ok(L.rampLen >= L.h * 4, "ramp must be gentle enough to ride");
      assert.ok(fieldLedgeLift(L.x, L.z) >= L.h - 0.05);
    }
  });

  it("skips Oakstead, the keep road, the castle field centre, and the Far Tower", () => {
    const { VX, VZ, VR, CASTLE: CASTLE_FIELD, KEEP_Z } = LEDGE_SKIP;
    assert.equal(fieldLedgeLift(VX, VZ), 0);
    assert.equal(inProtectedZone(VX, VZ), true);
    assert.equal(fieldLedgeLift(0, VZ + 40), 0);
    assert.equal(fieldLedgeLift(-188, -12), 0);
    assert.equal(inProtectedZone(-188, -12), true);
    assert.equal(fieldLedgeLift(CASTLE_FIELD.x, CASTLE_FIELD.z), 0);
    assert.equal(inProtectedZone(CASTLE_FIELD.x, CASTLE_FIELD.z), true);
    for (const L of FIELD_LEDGES) {
      assert.ok(Math.hypot(L.x - VX, L.z - VZ) >= VR + 10, "inside the village");
      assert.ok(Math.hypot(L.x + 188, L.z + 12) >= 42, "on the Far Tower");
      const fx = (L.x - CASTLE_FIELD.x) / CASTLE_FIELD.rx;
      const fz = (L.z - CASTLE_FIELD.z) / CASTLE_FIELD.rz;
      assert.ok(fx * fx + fz * fz >= 0.62 * 0.62, "in the castle field centre");
      const onRoad = L.z > VZ + 8 && L.z < KEEP_Z - 6 && Math.abs(L.x + Math.sin(L.z * 0.045) * 1.6) < 8.5;
      assert.ok(!onRoad, "on the keep road");
    }
  });

  it("each terrace has a walkable ramp, not a wall on every side", () => {
    for (const L of FIELD_LEDGES) {
      const midX = L.x + Math.sin(L.yaw) * (L.rz + L.rampLen * 0.4);
      const midZ = L.z + Math.cos(L.yaw) * (L.rz + L.rampLen * 0.4);
      const mid = fieldLedgeLift(midX, midZ);
      assert.ok(mid > 0.15 && mid < L.h - 0.05, `ramp mid ${mid} for ${L.id} h=${L.h}`);
      const footX = L.x + Math.sin(L.yaw) * (L.rz + L.rampLen + 0.4);
      const footZ = L.z + Math.cos(L.yaw) * (L.rz + L.rampLen + 0.4);
      assert.ok(fieldLedgeLift(footX, footZ) < 0.2, "ramp foot should return to the field");
    }
  });

  it("rock faces are grapple-gray; wood and vines still stick (green)", () => {
    assert.equal(hookSticks("stone"), false);
    assert.equal(hookLineColor("stone"), GRAPPLE_GRAY);
    assert.equal(hookSticks("wood"), true);
    assert.equal(hookSticks("vine"), true);
    const hook = read("src/game/world3d/hookshot.tsx");
    assert.match(hook, /FIELD_LEDGES/);
    assert.match(hook, /kind:\s*"stone"/);
  });

  it("the hero's ground follows the pads, and the art is instanced/merged with no boxes or spheres", () => {
    const wc = read("src/game/world3d/WorldCanvas.tsx");
    assert.match(wc, /fieldLedgeLift/);
    assert.match(wc, /<FieldLedges/);
    const art = read("src/game/world3d/fieldLedgeArt.tsx");
    assert.match(art, /InstancedMesh/);
    assert.match(art, /fieldRockMaterial/);
    assert.match(art, /turfColor/);
    assert.doesNotMatch(art, /boxGeometry|sphereGeometry|RoundedBox/);
    assert.match(art, /gfxLevel/);
  });
});
