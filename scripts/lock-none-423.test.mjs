// Run 423 LOCK_NONE (Payton): pressing L / LT / touch "Z · Lock" with nothing to lock onto must not enter a
// lock/strafe ("moonwalk") mode; a lock drops when its target dies or leaves range.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { rankTargets, TARGET_RANGE, TARGET_BREAK } from "../src/game/world3d/targeting.ts";

const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
const input = readFileSync(new URL("../src/game/input.ts", import.meta.url), "utf8");
const touch = readFileSync(new URL("../src/game/components/TouchPad.tsx", import.meta.url), "utf8");

describe("lock-on with no target (Run 423 LOCK_NONE)", () => {
  it("no valid candidate in range means nothing to lock", () => {
    const far = [{ id: "f", kind: "foe", x: 0, z: -(TARGET_RANGE.foe + 5) }];
    assert.equal(rankTargets(far, 0, 0, 0, () => true).length, 0);
    assert.equal(rankTargets([], 0, 0, 0, () => true).length, 0);
    const near = [{ id: "f", kind: "foe", x: 0, z: -6 }];
    assert.equal(rankTargets(near, 0, 0, 0, () => true).length, 1);
  });

  it("L with no target never creates a focus lock; it only recentres the camera", () => {
    assert.ok(!/live\.lock = \{ id: "focus"/.test(wc), "focus lock must not be created");
    const i = wc.indexOf("Run 423 LOCK_NONE (Payton");
    assert.ok(i > 0);
    assert.ok(/orbit\.current = 0;/.test(wc.slice(i, i + 400)));
  });

  it("keyboard L / Z, gamepad LT and the touch lock button all go through queueTarget", () => {
    assert.ok(/e\.code === "KeyL"\) queueTarget\(\)/.test(input));
    assert.ok(/e\.code === "KeyZ"\)[\s\S]{0,120}queueTarget\(\)/.test(input));
    assert.ok(/a\.type === "target"\) queueTarget\(\)/.test(input));
    assert.ok(/queueTarget\(\)/.test(touch));
  });

  it("a held lock drops when the foe is defeated or out of break range", () => {
    const i = wc.indexOf("const defeatedNow");
    assert.ok(i > 0);
    const seg = wc.slice(i, i + 900);
    assert.ok(/defeated\[worldId\]/.test(seg));
    assert.ok(/Math\.hypot\(dx, dz\) > brk \|\| lockLos\.current > 1\.2 \|\| gone\) live\.lock = null;/.test(seg));
    assert.ok(TARGET_BREAK.foe >= TARGET_RANGE.foe);
  });
});
