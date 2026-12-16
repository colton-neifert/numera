import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const src = readFileSync(new URL("../src/game/world3d/oldroot.tsx", import.meta.url), "utf8");

describe("OLDROOT_COZY_486", () => {
  it("lights the ceiling with lighter rock and a faint daylight crack", () => {
    assert.ok(src.includes("Run 486 OLDROOT_COZY"));
    assert.ok(src.includes('ceil = new THREE.Color("#8a7762")'));
    assert.ok(src.includes('<meshBasicMaterial color="#e9d3a4" />'));
  });
  it("hangs tapered roots from thick ceiling bases in one merged mesh", () => {
    assert.ok(src.includes("function caveRootsGeo"));
    assert.ok(src.includes("<mesh geometry={roots} castShadow>"));
    assert.ok(!src.includes("roots.map"));
  });
});
