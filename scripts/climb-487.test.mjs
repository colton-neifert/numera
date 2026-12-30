import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cliff = read("src/game/world3d/cliffPlay.ts");
const world = read("src/game/world3d/WorldCanvas.tsx");
const cave = read("src/game/world3d/oldroot.tsx");

describe("CLIMB_487", () => {
  it("Y / Space on a wall, trunk or rock is a climb-jump lunge, not a let-go", () => {
    assert.match(cliff, /const LUNGE_UP = 1\.35;/);
    assert.match(cliff, /const LUNGE_T = 0\.38;/);
    assert.match(cliff, /if \(jump && S\.leapT <= 0 && S\.slideT <= 0\)/);
    assert.match(cliff, /v = LUNGE_UP \/ LUNGE_T;/);
    assert.doesNotMatch(cliff, /if \(jump\) \{\s*\/\/ Let go\./);
  });

  it("A drop on a cliff or solid climb clears the climb module state", () => {
    assert.match(world, /import \{ dropCliff, maybeStartCliff, maybeStartSolid, (propPerch, )?([A-Za-z]+, )*tickCliff \} from "\.\/cliffPlay";/);
    assert.match(world, /if \(live\.climbing === "cliff"\) dropCliff\(\);/);
  });

  it("pulls up over a house roof edge once the roof is in the way (NUM-206 mantle), stepping in onto the standable tiles", () => {
    // NUM-206: the one-frame roof top-out became a timed grab-and-pull-up over the drawn roof edge.
    assert.match(cliff, /const topAt = S\.kind === "house" \? S\.top - EAVE_REACH : S\.top - 0\.01;/);
    assert.match(cliff, /houseReady = S\.kind === "house" && S\.house && roofShapeOf\(S\.house\) \? roofBlocks\(S\)/);
    assert.match(cliff, /if \(beginRoofMantle\(S\)\)/);
    assert.match(cliff, /if \(ty <= 0\) \{\s*if \(ry > 0\) break;\s*continue;\s*\}/);
    assert.match(cliff, /live\.y = ry > 0 \? Math\.max\(ry, top\) \+ 0\.02 : top;/);
  });

  it("keeps a grounded hero on the roof while walking up the pitch", () => {
    assert.match(world, /const roofStep = perch > 0 && live\.grounded && !live\.climbing && perch - live\.y < 1\.6 \? 1\.6 : 0\.42;/);
    assert.match(world, /perch > live\.y \+ roofStep && live\.house !== "yours" \? 0 : perch/);
  });

  it("uses the drawn boulder size for rock climbs", () => {
    assert.match(cliff, /rockHeight\(r\.s\) < ROCK_CLIMB_MIN/);
    assert.match(cliff, /rockRadius\(r\.s\) \+ 0\.55/);
    assert.doesNotMatch(cliff, /2\.6 \* r\.s \+ 0\.9/);
  });

  it("rain still slips him on walls", () => {
    assert.match(cliff, /if \(live\.raining && S\.slideT <= 0 && v > 0\)/);
  });

  it("the QA hook stays dev-only and there is no QA probe", () => {
    assert.match(cliff, /import\.meta\.env\?\.DEV\) \(window as unknown as \{ __solidClimbTest/);
    assert.doesNotMatch(cliff, /__qaClimb/);
    assert.doesNotMatch(cliff, /__topDbg/);
  });

  it("the cave dome top has no starburst: one normal and one shade on each pole ring", () => {
    assert.match(cave, /for \(const ring of \[0, rings - 1\]\)/);
    assert.match(cave, /const n = i === 0 \|\| i === rings - 1 \? 1 :/);
  });
});
