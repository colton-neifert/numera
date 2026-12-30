import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { heavyPose, solveTwoBone, GUARD, HEAVY_CUTS, HEAVY_RATE } from "../src/game/world3d/heavySword.ts";

const flat = (p) => [...p.rArm, p.rFore, ...p.torso, p.rootY, p.rootX, p.drop, ...p.lLeg, ...p.rLeg, p.lShin, p.rShin];

describe("run 294 heavy two-handed sword", () => {
  it("three distinct cuts: diagonal down, rising backhand, overhead chop", () => {
    assert.equal(HEAVY_CUTS.length, 3);
    const wind = [0, 1, 2].map((s) => heavyPose(s, 0.3, 0));
    // cut 1 winds up high on the right (arm raised, chest turned right)
    // NUM-144: the blade is held UP over the shoulder now, so the arm is a little lower than the old folded-back pose.
    assert.ok(wind[0].rArm[0] > 1.8 && wind[0].torso[1] < -0.3);
    // cut 2 winds low on the left (chest turned left)
    assert.ok(wind[1].rArm[0] < 1 && wind[1].torso[1] > 0.5);
    // cut 3 lifts the blade overhead
    // NUM-144: both hands go above the head with the blade pointing up, arms straighter (was 3.15 folded).
    assert.ok(wind[2].rArm[0] > 2.1 && wind[2].rFore < 0.3);
    // the finisher chops down with bent knees
    const chop = heavyPose(2, 0.62, 0);
    assert.ok(chop.drop > 0.12 && chop.lShin < -0.6 && chop.torso[0] < -0.3);
  });

  it("the finisher is the slowest cut", () => {
    assert.ok(HEAVY_RATE[2] < HEAVY_RATE[0] && HEAVY_RATE[2] < HEAVY_RATE[1]);
  });

  it("every cut ends back at guard", () => {
    for (let s = 0; s < 3; s++) {
      const end = flat(heavyPose(s, 1, 0));
      const g = flat(GUARD);
      // variation nudges a few values even at guard; keep it small
      end.forEach((v, i) => assert.ok(Math.abs(v - g[i]) < 0.12, `cut ${s} joint ${i}: ${v} vs ${g[i]}`));
    }
  });

  it("no pops: the pose moves smoothly through a cut", () => {
    for (let s = 0; s < 3; s++) {
      let prev = flat(heavyPose(s, 0, 7));
      for (let t = 0.01; t <= 1.0001; t += 0.01) {
        const cur = flat(heavyPose(s, t, 7));
        cur.forEach((v, i) => assert.ok(Math.abs(v - prev[i]) < 0.25, `cut ${s} t ${t.toFixed(2)} joint ${i} jumped ${(v - prev[i]).toFixed(3)}`));
        prev = cur;
      }
    }
  });

  it("never exactly the same twice: different seeds give different cuts", () => {
    const a = flat(heavyPose(0, 0.44, 1.5));
    const b = flat(heavyPose(0, 0.44, 812.25));
    const diff = a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
    assert.ok(diff > 0.01);
    // ...but the same seed is repeatable (deterministic per swing)
    assert.deepEqual(flat(heavyPose(1, 0.5, 3)), flat(heavyPose(1, 0.5, 3)));
  });

  it("two-bone IK puts the left hand on the grip point", () => {
    const parent = new THREE.Group();
    const arm = new THREE.Group();
    arm.position.set(-0.285, 0.41, 0.02);
    const fore = new THREE.Group();
    fore.position.set(0, -0.295, 0);
    const hand = new THREE.Group();
    hand.position.set(0, -0.317, 0);
    parent.add(arm);
    arm.add(fore);
    fore.add(hand);
    const pole = new THREE.Vector3(-0.8, -0.5, 0.35);
    for (const tgt of [new THREE.Vector3(0.05, 0.25, -0.35), new THREE.Vector3(0.1, 0.7, -0.1), new THREE.Vector3(-0.1, 0.1, -0.35)]) {
      const ok = solveTwoBone(arm, fore, tgt, 0.295, 0.317, pole);
      assert.ok(ok);
      parent.updateMatrixWorld(true);
      const w = hand.getWorldPosition(new THREE.Vector3());
      assert.ok(w.distanceTo(tgt) < 1e-3, `hand off by ${w.distanceTo(tgt)}`);
      // the elbow bends forward (positive) as on the rig, never backwards
      assert.ok(fore.rotation.x >= 0);
    }
  });
});
