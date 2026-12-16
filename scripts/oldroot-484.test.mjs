import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const src = readFileSync(new URL("../src/game/world3d/oldroot.tsx", import.meta.url), "utf8");
const cave = src.slice(src.indexOf("Run 484 OLDROOT_CAVE"), src.indexOf("export function stepOldroot"));

describe("OLDROOT_CAVE_484", () => {
  it("builds the cave from a rounded rock shell, wall rocks and hanging roots, not boxes", () => {
    assert.ok(cave.startsWith("Run 484 OLDROOT_CAVE"));
    assert.ok(cave.includes("side={THREE.BackSide}"));
    assert.ok(!cave.includes("boxGeometry"));
    assert.ok(cave.includes("caveRootsGeo()") || cave.includes("roots.map"));
  });
  it("keeps the crystal and the miner talk spot where they were", () => {
    assert.ok(cave.includes("position={[5.4, 0.7, 0.4]}"));
    assert.ok(cave.includes("<group position={[4.2, 0, -3]}>"));
  });
});
