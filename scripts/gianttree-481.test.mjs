import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const src = readFileSync(new URL("../src/game/world3d/giantTree.tsx", import.meta.url), "utf8");

describe("GIANT_TREE_481", () => {
  it("uses furrowed broadleaf bark on the trunk, buttresses, limbs and climb stumps", () => {
    assert.equal((src.match(/type: 1, barkScale/g) || []).length, 6);
  });
  it("keeps plate bark on the tunnel arch ribs (furrows rang round them like a slinky)", () => {
    assert.equal((src.match(/type: 3, barkScale: 0\.45, rnd, groundAO: true/g) || []).length, 2);
  });
  it("shapes the climb stumps with a belly and a root flare", () => {
    assert.match(src, /Run 481 GIANT_TREE/);
    assert.match(src, /for \(let q = 0; q < 5; q\+\+\)/);
  });
});
