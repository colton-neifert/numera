import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DRAIN_PER_M,
  LEAP_UP,
  LEAP_MUL,
  WALK_GRADE,
  CLIFF_UP,
  cliffCost,
  gradeAt,
  leapCost,
  startCliff,
  stepCliff,
} from "../src/game/world3d/cliffClimb.ts";
import { REST_LEDGES } from "../src/game/world3d/restLedgeRules.ts";
import { ledgeTopAt, restLedgeFloor, ledgeInReach } from "../src/game/world3d/restLedgeRules.ts";
import { freshVary, stepVary, IDLE_KINDS, PAYTON_IDLES, KICK_DUST_AT } from "../src/game/world3d/heroVary.ts";

// A 70-degree cliff from z -10 up to z +10 between y 0 and 11, flat ground on both sides.
const TAN70 = Math.tan((70 * Math.PI) / 180);
const cliffH = (x, z) => (z <= -2 ? 0 : z >= -2 + 11 / TAN70 ? 11 : (z + 2) * TAN70);
const slopeH = (x, z) => (z <= 0 ? 0 : z * Math.tan((30 * Math.PI) / 180));

describe("run 419 CLIMB_ANYTHING", () => {
  it("walkable-slope boundary: 30 degrees is walkable, 70 degrees is climbable", () => {
    assert.ok(gradeAt(slopeH, 0, 5).g < WALK_GRADE);
    assert.ok(gradeAt(cliffH, 0, 0).g > WALK_GRADE);
    assert.ok(Math.abs(WALK_GRADE - Math.tan((43 * Math.PI) / 180)) < 0.01);
  });

  it("grabs a steep face he is pushing into, not one he faces away from", () => {
    const c = startCliff(cliffH, 0, -3, 0, 0); // yaw 0 = facing -z? hero forward is -Z, so yaw PI faces +z
    const into = startCliff(cliffH, 0, -3, 0, Math.PI);
    assert.equal(c, null);
    assert.ok(into, "facing the cliff");
  });

  it("a leap is one big bite; slow climbing barely drains (Run 423)", () => {
    assert.ok(leapCost(1, 0) > 3 * LEAP_UP * DRAIN_PER_M);
    assert.ok(leapCost(0.5, 0.5) >= 0.17 && leapCost(0.5, 0.5) <= 0.4) // NUM-132: leap cheaper (0.3 -> 0.21);
    assert.ok(DRAIN_PER_M * 0.85 + 0.02 < 0.07, "a slow climb is under 0.07 wheel a second");
    assert.ok(cliffCost(0, 1) > 0, "hanging still drains a little");
  });

  it("climbs slowly up the face and stands at the top", () => {
    const c = startCliff(cliffH, 0, -3, 0, Math.PI);
    let kind = "climb";
    let t = 0;
    let dist = 0;
    while (t < 60 && kind === "climb") {
      const r = stepCliff(cliffH, c, 1 / 30, 1, 0, false);
      kind = r.kind;
      dist += r.moved;
      t += 1 / 30;
    }
    assert.equal(kind, "top");
    assert.ok(dist > 8, `moved ${dist}`);
    assert.ok(t > 10 / CLIFF_UP / 1.6, "slow");
  });
});

describe("run 419 REST_LEDGES", () => {
  it("every ledge has a standable top out from it and rock rising above it", async () => {
    const { execFileSync } = await import("node:child_process");
    const probe = `const { sampleH } = await import("./src/game/world3d/lush/grid.ts"); const { REST_LEDGES } = await import("./src/game/world3d/restLedgeRules.ts"); console.log(JSON.stringify(REST_LEDGES.map((L) => { const ux = -Math.sin(L.yaw), uz = -Math.cos(L.yaw); let up = -99; for (let s = 0.5; s <= 3; s += 0.5) up = Math.max(up, sampleH(L.x + ux * s, L.z + uz * s)); return up - L.y; })));`;
    const ups = JSON.parse(execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" }));
    assert.ok(REST_LEDGES.length > 0);
    for (const [i, L] of REST_LEDGES.entries()) {
      const ux = -Math.sin(L.yaw), uz = -Math.cos(L.yaw);
      assert.ok(ups[i] > 1, `ledge ${i} has cliff above`);
      const top = ledgeTopAt(L, L.x - ux * 0.6, L.z - uz * 0.6, i);
      assert.ok(top != null && Math.abs(top - L.y) < 0.1, `ledge ${i} top`);
    }
  });

  it("a shelf is a floor only once the hero is up there", () => {
    const L = { x: 0, z: 0, y: 10, yaw: 0 };
    assert.equal(restLedgeFloor(0, 0.6, 10, [L]) > 9.8, true);
    assert.equal(restLedgeFloor(0, 0.6, 2, [L]), 0);
    assert.ok(ledgeInReach(0, 0.6, 9.4, [L]));
    assert.equal(ledgeInReach(0, 0.6, 7, [L]), null);
  });
});

describe("run 419 HERO_IDLES", () => {
  it("adds sneeze, kick, tug and look-around, and the kick raises one dust event", () => {
    assert.ok(PAYTON_IDLES.every((k) => IDLE_KINDS.includes(k)));
    let s = 1;
    const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    const v = freshVary(r);
    const seen = new Set();
    let dust = 0;
    let kicks = 0;
    let cur = null;
    for (let i = 0; i < 60 * 900; i++) {
      stepVary(v, 1 / 60, 0, false, true, true, 0, r);
      if (v.idle && v.idle !== cur) { seen.add(v.idle); if (v.idle === "kick") kicks++; }
      cur = v.idle;
      if (v.kickDust) { dust++; v.kickDust = false; assert.ok(v.idleT >= KICK_DUST_AT); }
    }
    for (const k of PAYTON_IDLES) assert.ok(seen.has(k), k);
    assert.equal(dust, kicks);
  });
});
