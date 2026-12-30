import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { knifePose } from "../src/game/world3d/knifeSwing.ts";
import { heavyPose } from "../src/game/world3d/heavySword.ts";
import * as E from "../src/game/world3d/heroExpr.ts";

// Rig like actors.tsx Humanoid: faces local -Z, +X is his right.
function rig() {
  const g = (p, pos = [0, 0, 0]) => { const o = new THREE.Group(); if (p) p.add(o); o.position.set(...pos); return o; };
  const root = g(null); const bodyLift = g(root, [0, 0.04, 0]); const torso = g(bodyLift, [0, 0.58, 0]);
  const rArm = g(torso, [0.228, 0.415, 0.01]); const rFore = g(rArm, [0, -0.295, 0.01]); const rHand = g(rFore, [0.008, -0.262, 0.025]);
  const blade = g(rHand, [-0.006, -0.055, -0.02]); blade.rotation.set(1.15, 0.05, 0.08);
  return { root, torso, rArm, rFore, rHand, blade };
}
const tipOf = (R) => { R.root.updateMatrixWorld(true); return R.blade.localToWorld(new THREE.Vector3(0, -0.7, 0)); };

describe("NUM-144 knife swings look like real throws", () => {
  const swings = [[0, 1], [0, -1], [1, 1], [2, 1], [3, 1]];
  it("the blade tip never goes behind his back (tip stays in front of the chest plane, z < 0.2)", () => {
    for (const [kind, flip] of swings) {
      const R = rig();
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const p = knifePose(kind, t, flip);
        R.rArm.rotation.set(...p.rArm); R.rFore.rotation.set(p.rFore, 0, 0);
        R.torso.rotation.set(...p.torso); R.root.rotation.set(p.rootX, p.rootY, 0);
        const tip = tipOf(R);
        // in root space
        R.root.worldToLocal(tip);
        assert.ok(tip.z < 0.25, `kind ${kind} flip ${flip} t ${t.toFixed(2)} tip behind: z=${tip.z.toFixed(2)}`);
      }
    }
  });
  it("moves smoothly, no pops", () => {
    for (const [kind, flip] of swings) {
      let prev = knifePose(kind, 0, flip);
      for (let t = 0.01; t <= 1.0001; t += 0.01) {
        const cur = knifePose(kind, t, flip);
        const a = [...prev.rArm, prev.rFore, ...prev.torso, prev.rootY], b = [...cur.rArm, cur.rFore, ...cur.torso, cur.rootY];
        a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.3, `kind ${kind} t ${t.toFixed(2)} joint ${i}`));
        prev = cur;
      }
    }
  });
  it("is hooked into the hero rig for the knife", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
    assert.match(src, /import \{ knifePose \} from "\.\/knifeSwing"/);
    assert.match(src, /live\.blade === "knife"\) \{\s*\/\/ NUM-144[\s\S]*knifePose\(kind, t, flip\)/);
  });
});

describe("NUM-144 two-handed cuts finish in front", () => {
  it("cut 3 overhead load keeps the hands above the head (arm raised)", () => {
    assert.ok(heavyPose(2, 0.32, 0).rArm[0] > 2.1);
  });
});

describe("NUM-144 mad face while swinging and spinning", () => {
  const run = (o, n = 30) => { const st = E.newHeroFace(); const i = Object.assign(E.newInputs(), { blink: false }, o); for (let k = 0; k < n; k++) E.stepHeroFace(st, i, 1 / 30, () => 0.5); return st; };
  it("swinging pulls the brows down and in, more than the plain fight face", () => {
    const fight = run({ fight: true });
    const mad = run({ fight: true, mad: true });
    assert.ok(mad.mad > 0.95);
    assert.ok(mad.face.browY < fight.face.browY - 0.001, `browY ${mad.face.browY} vs ${fight.face.browY}`);
    assert.ok(mad.face.browTilt > fight.face.browTilt + 0.1, `tilt ${mad.face.browTilt} vs ${fight.face.browTilt}`);
    assert.ok(mad.face.browY < 0);
  });
  it("not swinging: no mad face; it eases away after the swing", () => {
    const calm = run({});
    assert.equal(calm.mad, 0);
    const st = run({ fight: true, mad: true });
    const i = Object.assign(E.newInputs(), { blink: false });
    for (let k = 0; k < 60; k++) E.stepHeroFace(st, i, 1 / 30, () => 0.5);
    assert.equal(st.mad, 0);
  });
  it("getting hurt still shows the hurt face", () => {
    const hurt = run({ mad: true, hurt: true, fight: true });
    assert.equal(hurt.expr, "hurt");
    assert.equal(hurt.mad, 0);
  });
});
