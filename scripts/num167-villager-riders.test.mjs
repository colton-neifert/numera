import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createServer } from "vite";

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const folk = await server.ssrLoadModule("/src/game/world3d/people/folkRig.tsx");
const { folkSpec } = await server.ssrLoadModule("/src/game/world3d/people/folkSpec.ts");
const ride = await server.ssrLoadModule("/src/game/world3d/people/folkRide.ts");
const rules = await server.ssrLoadModule("/src/game/world3d/npcLifeRules.ts");
await server.close();

const PARENT = [-1, 0, 1, 1, 1, 3, 4, 5, 6, 0, 0, 9, 10, 11, 12, 2, 2, 7, 8, 7, 8, 0, 2, 2, 2, 2, 2];

test("villagers sit astride their horses with legs outside the flanks and hands at the reins", () => {
  const looks = [
    ["life-rider-meadow", { kit: "vest", hat: "straw" }],
    ["life-rider-beach", { kit: "vest" }],
    ["test-slim", { kit: "vest", build: "slim" }],
    ["test-heavy", { kit: "vest", build: "heavy" }],
    ["test-tall", { kit: "vest", build: "tall" }],
  ];
  for (const [id, look] of looks) {
    const spec = folkSpec({ tunic: "#48683a", hair: "#5a381e", skin: "#e0ae86", boots: "#3a2214", pants: "#4a3c2c", ...look }, id, false, "");
    const built = folk.buildFolk(spec);
    const k = 1.2 * spec.scale;
    const bones = built.rest.map((p, j) => {
      const b = new THREE.Bone();
      b.position.copy(p);
      return b;
    });
    bones.forEach((b, j) => {
      const p = PARENT[j];
      if (p >= 0) {
        b.position.sub(built.rest[p]);
        bones[p].add(b);
      }
    });
    const horse = new THREE.Group();
    horse.position.set(4, 2, -3);
    horse.rotation.y = 0.7;
    const outer = new THREE.Group();
    outer.position.copy(horse.position);
    outer.position.y += rules.RIDER_LIFT;
    outer.rotation.set(0.08, 0.85, -0.06);
    const place = new THREE.Group();
    place.scale.setScalar(k);
    place.position.y = -built.soleY * k;
    outer.add(place);
    place.add(bones[0]);

    ride.applyFolkRide(bones, built.rest, k, rules.mountCurve(1), 0, 1);
    ride.alignFolkRide(bones, place, horse, k, 1);
    horse.updateMatrixWorld(true);
    outer.updateMatrixWorld(true);
    const at = (j) => horse.worldToLocal(bones[j].getWorldPosition(new THREE.Vector3()));

    for (let i = 0; i < 2; i++) {
      const sd = i === 0 ? -1 : 1;
      const hip = at(9 + i), knee = at(11 + i), foot = at(13 + i);
      const shoulder = at(3 + i), hand = at(7 + i);
      const hipAbove = hip.y - ride.FOLK_RIDE.saddleTop;
      assert.ok(hipAbove > 0.07 && hipAbove < 0.15, `${id}: hip sits above saddle by ${hipAbove}`);
      assert.ok(Math.abs(hip.z - ride.FOLK_RIDE.saddleZ) < 0.001, `${id}: hip over saddle`);
      assert.ok(knee.z < hip.z - 0.08, `${id}: thigh goes forward`);
      assert.ok(sd * knee.x > 0.45, `${id}: knee outside horse`);
      assert.ok(foot.y < knee.y - 0.28 && Math.abs(foot.z - knee.z) < 0.12, `${id}: shin hangs down`);
      assert.ok(sd * foot.x > 0.45 && foot.y > 0.72 && foot.y < 1.3, `${id}: foot beside belly`);
      assert.ok(hand.z < shoulder.z - 0.2 && hand.y < shoulder.y, `${id}: hand forward below shoulder`);
      assert.ok(sd * hand.x > 0.05, `${id}: hands do not cross`);
    }

    // Actual leg and boot vertices must stay outside the horse barrel.
    const horseInv = horse.matrixWorld.clone().invert();
    let inside = 0, checked = 0, worst = Infinity;
    for (const m of ["cloth", "solid"]) {
      const g = built.geos[m];
      if (!g) continue;
      const pos = g.getAttribute("position"), idx = g.getAttribute("skinIndex");
      for (let v = 0; v < pos.count; v++) {
        const j = idx.getX(v);
        if (j < 9 || j > 14) continue;
        const p = new THREE.Vector3().fromBufferAttribute(pos, v).sub(built.rest[j]);
        bones[j].localToWorld(p).applyMatrix4(horseInv);
        checked++;
        const zAxis = Math.max(-0.42, Math.min(0.46, p.z));
        const d = Math.hypot(p.x, p.y - 1.08, p.z - zAxis) - 0.36;
        worst = Math.min(worst, d);
        if (d < -0.005) inside++;
      }
    }
    assert.ok(checked > 100);
    if (process.env.RIDER_DEBUG) {
      console.log(id, { k, sole: built.soleY, inside, checked, worst, joints: [9, 11, 13, 3, 7].map((j) => at(j).toArray().map((n) => +n.toFixed(3))) });
    }
    assert.equal(inside, 0, `${id}: ${inside} leg vertices inside the horse (deepest ${worst.toFixed(3)} m)`);
  }
});
