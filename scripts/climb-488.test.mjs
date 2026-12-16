import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cliff = read("src/game/world3d/cliffPlay.ts");

describe("CLIMB_488 fences and signpost", () => {
  it("rail fences are climbable, using the same runs that are drawn", () => {
    assert.match(cliff, /import \{ allFenceRuns, FENCES_DRAWN \} from "\.\/village";/);
    assert.match(cliff, /for \(const f of FENCES_DRAWN \? allFenceRuns\(\) : \[\]\) \{/);
    assert.match(cliff, /return \{ top: heightAt\(cx, cz\) \+ 1\.08, kind: "fence" \};/);
  });

  it("gate openings are not treated as fence", () => {
    assert.match(cliff, /if \(f\.gate && Math\.abs\(t - f\.gate\.t \* len\) < f\.gate\.w \* 0\.5\) continue;/);
  });

  it("at the top of a fence he goes over the rail and drops on the far side", () => {
    assert.match(cliff, /\} else if \(kind === "fence"\) \{[\s\S]{0,200}live\.x \+= ux \* 1\.0;[\s\S]{0,80}live\.y = top;[\s\S]{0,40}live\.grounded = false;/);
  });

  it("the Oakstead signpost is climbable like a trunk", () => {
    assert.match(cliff, /import \{ OAK_SIGN \} from "\.\/oakHill";/);
    assert.match(cliff, /Math\.hypot\(OAK_SIGN\.x - x, OAK_SIGN\.z - z\) < 0\.95\) return \{ top: heightAt\(OAK_SIGN\.x, OAK_SIGN\.z\) \+ 1\.4, kind: "tree" \};/);
  });

  it("no QA hook left in the climb code", () => {
    assert.doesNotMatch(cliff, /__qaClimb/);
    assert.doesNotMatch(cliff, /__topDbg/);
  });
});
