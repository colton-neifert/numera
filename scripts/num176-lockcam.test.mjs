import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createLockCamera, lockFraming, lockLookDirection, moveLockCamera, updateLockCamera } from "../src/game/world3d/lockCamera.ts";

const hero = { x: 0, y: 0, z: 0 };
const opts = { targetY: 0, fallbackX: 0, fallbackZ: 1, aspect: 16 / 9, indoor: "none", mounted: false };
function settle(s, target, extra = {}, frames = 180) {
  let desired;
  for (let i = 0; i < frames; i++) {
    desired = { x: 0, y: 2.5, z: -6 };
    updateLockCamera(s, 1 / 60, hero, target, desired, { ...opts, ...extra });
  }
  return desired;
}

test("lock-on camera sits behind and above the hero, over the shoulder", () => {
  const c = settle(createLockCamera(), { id: "a", x: 0, z: 3 });
  assert.ok(c.z < -5);
  assert.ok(c.y > 2.5 && c.y < 3.5);
  assert.ok(Math.abs(c.x) > 1);
});

test("farther targets raise the camera and pull it back, including indoors", () => {
  for (const indoor of ["none", "dungeon", "cave"]) {
    let prev = lockFraming(3, 16 / 9, indoor);
    for (const d of [6, 10, 16, 22, 32]) {
      const f = lockFraming(d, 16 / 9, indoor);
      assert.ok(f.height >= prev.height && f.back >= prev.back);
      prev = f;
    }
    assert.ok(prev.height > lockFraming(3, 16 / 9, indoor).height);
  }
  assert.ok(lockFraming(32, 1, "cave").height < 3);
});

test("both hero and target remain in frame on landscape and portrait screens", () => {
  for (const aspect of [16 / 9, 4 / 3, 0.6]) {
    for (const d of [0, 0.8, 3, 8, 16, 22, 32]) {
      const s = createLockCamera();
      const target = { id: "a", x: 0, z: d };
      const p = settle(s, target, { aspect });
      const c = new THREE.PerspectiveCamera(50, aspect, 0.1, 200);
      c.position.set(p.x, p.y, p.z);
      const look = lockLookDirection(s, p, hero, target, { x: 0, y: 0, z: 0 });
      c.lookAt(p.x + look.x, p.y + look.y, p.z + look.z);
      c.updateMatrixWorld();
      for (const point of [[0, 0.1, 0], [0, 1.6, 0], [0, 0.1, d], [0, 1.8, d]]) {
        const v = new THREE.Vector3(...point).project(c);
        assert.ok(Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && v.z < 1, JSON.stringify({ aspect, d, point, v }));
      }
      if (d === 3) {
        const h = new THREE.Vector3(0, 0.85, 0).project(c);
        const t = new THREE.Vector3(0, 0.95, d).project(c);
        assert.ok(Math.abs(h.x - t.x) > 0.1, "near target should be visible beside the hero");
      }
    }
  }
});

test("locking, switching, overlapping and unlocking change the camera smoothly", () => {
  const s = createLockCamera();
  const first = { x: 0, y: 2.5, z: -6 };
  updateLockCamera(s, 1 / 60, hero, { id: "a", x: 3, z: 0 }, first, opts);
  assert.ok(Math.hypot(first.x, first.y - 2.5, first.z + 6) < 0.2);

  const cam = { x: 0, y: 3, z: -6 };
  const out = [];
  for (const target of [{ id: "a", x: 0, z: 16 }, { id: "b", x: 0, z: -3 }, { id: "b", x: 0, z: 0 }, null]) {
    for (let i = 0; i < 120; i++) {
      const desired = { x: 0, y: 2.5, z: -6 };
      updateLockCamera(s, 1 / 60, hero, target, desired, opts);
      const before = { ...cam };
      moveLockCamera(cam, desired, hero, 1 - Math.exp(-7 / 60));
      assert.ok([cam.x, cam.y, cam.z].every(Number.isFinite));
      assert.ok(Math.hypot(cam.x - before.x, cam.y - before.y, cam.z - before.z) < 2.5);
      assert.ok(Math.hypot(cam.x, cam.z) > 3);
      out.push(cam.y);
    }
  }
  assert.deepEqual(settle(s, null, {}, 1), { x: 0, y: 2.5, z: -6 });
});

test("adaptive lock-on framing runs before existing camera collision", () => {
  const world = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  const lock = world.indexOf("updateLockCamera(lc, dt");
  const ray = world.indexOf("camRayFree.current = sightFree(");
  assert.ok(lock > 0 && ray > lock);
  assert.match(world, /rc\.intersectObjects\(camCands\(scene, hx, hz, hero\), false\)/);
});
