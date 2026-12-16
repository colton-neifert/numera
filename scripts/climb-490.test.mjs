import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cliff = read("src/game/world3d/cliffPlay.ts");
const world = read("src/game/world3d/WorldCanvas.tsx");
const brk = read("src/game/world3d/breakables.tsx");
const wow = read("src/game/world3d/wowPlay.tsx");

describe("CLIMB_490 props", () => {
  it("breakable crates, the abandoned cart and the castle-field hay stack are climbable props", () => {
    assert.match(cliff, /kind: "prop"/);
    assert.match(cliff, /BREAKABLES\.filter\(\(b\) => b\.kind === "crate"\)/);
    assert.match(cliff, /x: WOW_CART\.x, z: WOW_CART\.z, r: 0\.95, h: 1\.0/);
    assert.match(cliff, /x: -63\.2, z: 61\.5, r: 1\.3, h: 2\.35, stand: 0\.9, soft: true/);
  });

  it("does not climb the unplaced hide barrel or town cart (they are not drawn)", () => {
    assert.doesNotMatch(cliff, /BARREL_AT/);
    assert.doesNotMatch(cliff, /CART_AT/);
  });

  it("a broken crate is not climbable", () => {
    assert.match(cliff, /if \(p\.brk && breakableGone\(p\.brk\)\) continue;/);
    assert.match(brk, /export function breakableGone/);
  });

  it("the walk-through hay stack starts a climb even though it never blocks", () => {
    assert.match(cliff, /if \(c0 && softPropAhead\) blocked = true;/);
  });

  it("at the top of a prop he stands on it", () => {
    assert.match(cliff, /\} else if \(kind === "prop"\) \{[\s\S]{0,600}live\.y = top \+ 0\.02;\s*live\.grounded = true;/);
    assert.match(cliff, /export function propPerch/);
    assert.match(world, /propPerch\(live\.x, live\.z\) > 0 && live\.y > propPerch\(live\.x, live\.z\) - 0\.3/);
  });

  it("a crate or cart does not push him off while he stands on top", () => {
    assert.match(brk, /s\.kind === "crate" && live\.y >= heightAt\(s\.x, s\.z\) \+ 0\.68/);
    assert.match(wow, /cx === WOW_CART\.x && cz === WOW_CART\.z && live\.y >= heightAt\(cx, cz\) \+ 0\.8/);
  });

  it("no QA hook left in the climb code", () => {
    assert.doesNotMatch(cliff, /__qaClimb/);
  });
});
