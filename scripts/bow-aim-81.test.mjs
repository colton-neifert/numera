// NUM-81 (Kal): real-bow free aim. Arrows leave straight along the aim, fall in a parabola, and never stop in mid-air.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import {
  ARROW_GRAV, ARROW_LIFE, ARROW_SAFETY_S, aimDirection, arrowSpeed, freeAimVelocity, lockLaunchVelocity, launchVelocity,
  arrowSafetyExpired, turnAim,
} from "../src/game/bowAim.ts";

const DT = 1 / 180;
/** Fly like FlyingArrows: returns the path until it meets the ground (flat ground at y = 0 unless given). */
function fly(from, v, ground = () => 0, maxT = 60) {
  let { x, y, z } = from, vy = v.vy;
  const path = [{ x, y, z, t: 0 }];
  for (let t = 0; t < maxT; t += DT) {
    x += v.vx * DT; y += vy * DT; z += v.vz * DT; vy -= ARROW_GRAV * DT;
    path.push({ x, y, z, t: t + DT });
    if (y < ground(x, z) + 0.08) return { path, landed: true, end: { x, y, z, t: t + DT } };
    if (arrowSafetyExpired(t + DT, y, ground(x, z))) return { path, landed: false, end: { x, y, z, t: t + DT } };
  }
  return { path, landed: false, end: { x, y, z, t: maxT } };
}
function heightAtDist(path, from, d) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const da = Math.hypot(a.x - from.x, a.z - from.z), db = Math.hypot(b.x - from.x, b.z - from.z);
    if (db >= d) return a.y + (b.y - a.y) * ((d - da) / Math.max(1e-9, db - da));
  }
  return null;
}

describe("NUM-81 free aim direction", () => {
  it("leaves straight along the aim direction at the bow speed, with no added lift", () => {
    for (const [yaw, pitch] of [[0, 0], [1.2, 0.3], [-2, -0.4], [0.5, 0.8]]) {
      const d = aimDirection(yaw, pitch);
      const sp = arrowSpeed(1);
      const v = freeAimVelocity(d, sp);
      assert.ok(Math.abs(v.vx - d.x * sp) < 1e-9 && Math.abs(v.vy - d.y * sp) < 1e-9 && Math.abs(v.vz - d.z * sp) < 1e-9);
      assert.ok(Math.abs(Math.hypot(v.vx, v.vy, v.vz) - sp) < 1e-9);
    }
    const level = freeAimVelocity(aimDirection(0, 0), 30);
    assert.equal(level.vy, 0, "a level aim leaves level (the old solver lifted it)");
    assert.ok(launchVelocity({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -30 }, 30).vy > 0.5, "old solver added lift");
  });
  it("aiming higher always sends the arrow higher (no erratic high/low)", () => {
    let prev = -Infinity;
    for (let p = -0.6; p <= 0.9; p += 0.05) {
      const v = freeAimVelocity(aimDirection(0.3, p), arrowSpeed(0.8));
      assert.ok(v.vy > prev);
      prev = v.vy;
    }
  });
  it("handles bad input", () => {
    assert.deepEqual(freeAimVelocity({ x: 0, y: 0, z: 0 }, 20), { vx: 0, vy: 0, vz: 0 });
    assert.deepEqual(freeAimVelocity({ x: 0, y: 0, z: -1 }, NaN), { vx: 0, vy: 0, vz: 0 });
  });
});

describe("NUM-81 parabolic gravity arc", () => {
  const from = { x: 0, y: 1.3, z: 0 };
  it("a level shot drops below the aim line, more and more with distance", () => {
    const r = fly(from, freeAimVelocity(aimDirection(0, 0), arrowSpeed(1)));
    const drops = [5, 10, 20, 30].map((d) => from.y - heightAtDist(r.path, from, d));
    for (let i = 1; i < drops.length; i++) assert.ok(drops[i] > drops[i - 1], `drop ${drops}`);
    assert.ok(drops[0] > 0);
    // Parabola: drop ~ 0.5 g t^2 with t = d / speed.
    const sp = arrowSpeed(1);
    assert.ok(Math.abs(drops[2] - 0.5 * ARROW_GRAV * (20 / sp) ** 2) < 0.05);
  });
  it("a distant target: level aim falls short / low, aiming a little above its head hits it", () => {
    const D = 35, headY = 1.6;
    const sp = arrowSpeed(1);
    const level = fly(from, freeAimVelocity(aimDirection(0, 0), sp));
    assert.ok(heightAtDist(level.path, from, D) < headY - 0.5, "level shot should pass below the head at 35 m");
    let hitPitch = null;
    for (let p = 0; p < 0.6; p += 0.005) {
      const r = fly(from, freeAimVelocity(aimDirection(0, p), sp));
      const y = heightAtDist(r.path, from, D);
      if (y != null && Math.abs(y - headY) < 0.15) { hitPitch = p; break; }
    }
    assert.ok(hitPitch != null && hitPitch > 0.01, `needed pitch ${hitPitch}`);
  });
  it("near targets are hit close to where the crosshair points", () => {
    const sp = arrowSpeed(1);
    const r = fly(from, freeAimVelocity(aimDirection(0, 0), sp));
    assert.ok(from.y - heightAtDist(r.path, from, 8) < 0.2);
  });
});

describe("NUM-81 arrows fly until they hit the ground", () => {
  it("a level shot from 1.3 m lands on flat ground, well past the old 2.4 s life in distance? no: it lands, never mid-air", () => {
    const r = fly({ x: 0, y: 1.3, z: 0 }, freeAimVelocity(aimDirection(0, 0), arrowSpeed(1)));
    assert.ok(r.landed);
    assert.ok(r.end.y <= 0.08 + 1e-9);
  });
  it("an upward shot keeps flying past 2.4 s and comes down to the ground", () => {
    const r = fly({ x: 0, y: 1.3, z: 0 }, freeAimVelocity(aimDirection(0, 0.6), arrowSpeed(1)));
    assert.ok(r.landed, "should land");
    assert.ok(r.end.t > ARROW_LIFE, `landed at ${r.end.t}s`);
    assert.ok(r.end.y <= 0.08 + 1e-9);
  });
  it("a shot from a cliff lands on the lower ground below, not in the air", () => {
    const ground = (x, z) => (z < -20 ? -12 : 0);
    const r = fly({ x: 0, y: 1.3, z: 0 }, freeAimVelocity(aimDirection(0, 0.1), arrowSpeed(1)), ground);
    assert.ok(r.landed);
    assert.ok(r.end.z < -20 && r.end.y <= -12 + 0.08 + 1e-9);
  });
  it("safety cap is generous and only for strays", () => {
    assert.equal(arrowSafetyExpired(ARROW_LIFE + 1, 50, 0), false);
    assert.equal(arrowSafetyExpired(ARROW_SAFETY_S + 0.1, 5, 0), true);
    assert.equal(arrowSafetyExpired(3, -70, 0), true);
    assert.ok(ARROW_SAFETY_S >= 20);
  });
});

describe("NUM-81 lock-on auto-aim still reaches its target", () => {
  it("the lock arc passes through far targets beyond the old reach", () => {
    const from = { x: 0, y: 1.3, z: 0 };
    for (const to of [{ x: 0, y: 1, z: -30 }, { x: 10, y: 2, z: -70 }, { x: -20, y: 6, z: -60 }]) {
      const v = lockLaunchVelocity(from, to, arrowSpeed(1));
      let x = from.x, y = from.y, z = from.z, vy = v.vy, best = 1e9;
      for (let t = 0; t < 12; t += 0.002) {
        x += v.vx * 0.002; y += vy * 0.002; z += v.vz * 0.002; vy -= ARROW_GRAV * 0.002;
        best = Math.min(best, Math.hypot(x - to.x, y - to.y, z - to.z));
      }
      assert.ok(best < 0.35, `miss ${best} to ${JSON.stringify(to)}`);
    }
  });
});

describe("NUM-81 right stick up aims up", () => {
  it("stick up (pad lookY > 0, stored as +lookDrag.y) raises the aim; touch drag down still lowers it", () => {
    // aimLookY converts: pad share is flipped, touch share kept. Simulate the arithmetic here.
    const conv = (lookDragY, padY) => lookDragY - 2 * padY;
    const padUp = turnAim(0, 0, { steer: 0, throttle: 0, lookX: 0, lookY: conv(0.028, 0.028), dt: 1 / 60 });
    assert.ok(padUp.pitch > 0, `pitch ${padUp.pitch}`);
    const touchDown = turnAim(0, 0, { steer: 0, throttle: 0, lookX: 0, lookY: conv(0.05, 0), dt: 1 / 60 });
    assert.ok(touchDown.pitch < 0);
  });
});

describe("NUM-81 wiring", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  it("free aim uses freeAimVelocity along the aim direction; lock-on uses lockLaunchVelocity", () => {
    assert.match(wc, /locked \? lockLaunchVelocity\(from, to, speed\) : freeAimVelocity\(dir, speed\)/);
  });
  it("arrows are not removed at 2.4 s any more", () => {
    assert.doesNotMatch(wc, /foeNow \|\| a\.age > 2\.4\)/);
    assert.match(wc, /arrowSafetyExpired\(a\.age, a\.y, gy - 0\.08\)/);
  });
  it("aiming reads the vertical look through aimLookY", () => {
    assert.match(wc, /lookY: aimLookY\(\)/);
  });
});
