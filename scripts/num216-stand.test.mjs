// NUM-216: the visible cheater must rise above the full-weight kneeling pose.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const THREE = await E.server.ssrLoadModule("three");
const C = await E.load("world3d/kneeCheat.ts");
const G = await E.load("world3d/kneeGround.ts");
const K = await E.load("world3d/KneeBall.tsx");
after(() => E.close());

function rig() {
  const place = new THREE.Group();
  const layer = new THREE.Group();
  const body = new THREE.Group();
  place.add(layer);
  layer.add(body);
  const bones = Array.from({ length: 15 }, () => new THREE.Bone());
  body.add(bones[0]);
  bones[1].position.y = 0.58;
  bones[0].add(bones[1]);
  for (const i of [2, 3, 4, 5, 6]) bones[1].add(bones[i]);
  for (let side = 0; side < 2; side++) {
    const hip = bones[9 + side], shin = bones[11 + side], foot = bones[13 + side];
    bones[0].add(hip);
    hip.position.set(side ? 0.14 : -0.14, 0.62, 0);
    hip.add(shin);
    shin.position.y = -0.3;
    shin.add(foot);
    foot.position.y = -0.28;
    place.updateMatrixWorld(true);
    for (const [joint, size, y, z] of [
      [hip, [0.1, 0.3, 0.1], -0.15, 0],
      [shin, [0.1, 0.28, 0.1], -0.14, 0],
      [foot, [0.1, 0.04, 0.16], -0.02, -0.04],
    ]) {
      const geo = new THREE.BoxGeometry(...size);
      const origin = joint.getWorldPosition(new THREE.Vector3());
      geo.translate(origin.x, origin.y + y, origin.z + z);
      const count = geo.attributes.position.count;
      const indices = new Uint16Array(count * 4);
      const weights = new Float32Array(count * 4);
      for (let n = 0; n < count; n++) {
        indices[n * 4] = bones.indexOf(joint);
        weights[n * 4] = 1;
      }
      geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
      geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
      const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
      body.add(mesh);
      mesh.bind(new THREE.Skeleton(bones));
    }
  }
  const state = { phase: 1, weight: 1, level: 0, drop: 0, sash: null };
  return { place, layer, body, bones, state };
}

function render(r, p) {
  const ids = { torso: 1, head: 2, lArm: 3, rArm: 4, lFore: 5, rFore: 6, lLeg: 9, rLeg: 10, lShin: 11, rShin: 12, lBoot: 13, rBoot: 14 };
  const hidden = {};
  const j = {};
  for (const name of Object.keys(ids)) {
    hidden[name] = new THREE.Group();
    j[name] = { current: hidden[name] };
  }
  K.poseKneel(j, { gait: p.gait, speed: p.speed, hold: false, throwT: 0, catchT: 0, tackleT: 0, stunT: 0, t: 0, seed: p.id });
  const pose = C.cheaterPose(p);
  for (let n = 0; n < 15; n++) r.bones[n].quaternion.identity();
  for (const [name, id] of Object.entries(ids)) r.bones[id].quaternion.copy(hidden[name].quaternion);
  if (pose.pose === "run") {
    r.bones[2].rotation.set(0.05, 0, 0);
    r.bones[9].rotation.set(0.4, 0, 0);
    r.bones[10].rotation.set(-0.4, 0, 0);
    for (const i of [11, 12, 13, 14]) r.bones[i].rotation.set(0, 0, 0);
  } else if (pose.pose === "hang" || pose.pose === "walk") {
    r.bones[2].rotation.set(0.55, 0, 0);
    for (const i of [9, 10, 11, 12, 13, 14]) r.bones[i].rotation.set(0, 0, 0);
  } else if (pose.pose === "sit") {
    r.bones[2].rotation.set(0.55, 0, 0);
    for (const i of [9, 10]) r.bones[i].rotation.set(-Math.PI / 2, 0, 0);
    for (const i of [11, 12, 13, 14]) r.bones[i].rotation.set(0, 0, 0);
  }
  const wanted = r.bones.map((b) => {
    b.rotation.set(b.rotation.x, b.rotation.y, b.rotation.z);
    return b.quaternion.clone();
  });
  r.layer.position.y = 0;
  G.releaseCheaterKneel(r.state, pose.pose !== "none" ? pose.up : 0, 0.05);
  G.applyFolkKneel(r.state, r.body, r.bones, r.layer);
  r.place.updateMatrixWorld(true);
  return { pose, wanted };
}

function height(r, i) {
  return r.bones[i].getWorldPosition(new THREE.Vector3()).y;
}

test("the cheater visibly stands, bows his head and sits while the other players keep kneeling", () => {
  E.start();
  C.cheat.force = true;
  C.cheat.forceAt = 30;
  E.join();
  const m = E.m;
  const rigs = m.players.map(() => rig());
  const before = render(rigs[0], m.players[0]);
  assert.equal(before.pose.pose, "none");
  const kneelingHip = height(rigs[0], 9);

  const seen = new Set();
  let who = -1;
  for (let i = 0; i < 2400; i++) {
    E.A.tickKneeBall(m, 0.05);
    if (C.cheat.who >= 0) who = C.cheat.who;
    if (who < 0) continue;
    for (const p of m.players) {
      if (p.hero) continue;
      const r = rigs[p.id];
      const { pose, wanted } = render(r, p);
      if (p.id !== who || pose.pose === "none") {
        if (p.id !== who || (!C.cheat.active && C.cheat.happened && r.state.release === 0)) {
          assert.equal(r.state.release ?? 0, 0, "normal player uses the knee pose");
          assert.ok(Math.abs(height(r, 9) - kneelingHip) < 0.03, "other players remain low on their knees");
        }
        continue;
      }
      if (pose.up < 1) continue;
      seen.add(pose.pose);
      assert.equal(r.state.release, 1);
      for (const b of [2, 9, 10, 11, 12, 13, 14]) {
        assert.ok(r.bones[b].quaternion.angleTo(wanted[b]) < 1e-6, pose.pose + " keeps bone " + b);
      }
      assert.ok(height(r, 9) > kneelingHip + 0.2, pose.pose + ": cheater rises off his knees");
    }
    if (who >= 0 && C.cheat.happened && !C.cheat.active && !m.players[who].out && rigs[who].state.release === 0) break;
  }
  for (const pose of ["run", "hang", "walk", "sit"]) assert.ok(seen.has(pose), "saw " + pose);
  assert.equal(m.players[who].out, false, "cheater returned");
  assert.equal(rigs[who].state.release, 0, "returned cheater kneels again");

  const source = readFileSync(new URL("../src/game/world3d/KneeBall.tsx", import.meta.url), "utf8");
  assert.match(source, /releaseCheaterKneel\(kneel, cheatPose\.pose !== "none" \? cheatPose\.up : 0, dt\)/);
  E.A.endKneeBall("quit");
});
