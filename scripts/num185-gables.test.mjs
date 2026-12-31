import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { extract, jiti, toScene } from "./helpers-num185-render.mjs";

const T = await jiti.import("../src/game/world3d/newTownRules.ts");
const G = await jiti.import("../src/game/world3d/newTownGables.ts");
const stub = () => null;
const { House } = extract("src/game/world3d/NewTown.tsx",
  ["WOOD", "DARK_WOOD", "STONE", "GLASS", "Box", "Gable", "gableShape", "BarnRoof", "Plinth", "WallBox", "House"],
  { ...G, heightAt: () => 25.09, Chimney: stub, SlopeTiles: stub, PlasterMaterial: stub, TimberFrame: stub, Windows: stub, Window: stub, Door: stub });

function house(h) {
  const scene = toScene({ type: House, props: { h } });
  scene.updateMatrixWorld(true);
  return scene;
}
function verticalHits(scene, objects, x, z) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, -100, z), new THREE.Vector3(0, 1, 0));
  return ray.intersectObjects(objects, false).map((hit) => ({ y: hit.point.y, object: hit.object }));
}

test("every gabled house shape fills its end walls from the wall top to the underside of the roof", () => {
  let total = 0;
  for (const h of T.TOWN_HOUSES) {
    const scene = house(h);
    const meshes = [];
    scene.traverse((o) => { if (o.isMesh && o.geometry?.attributes.position) meshes.push(o); });
    const ends = meshes.filter((o) => o.name === "town-gable");
    const expected = h.shape === "tower" ? 0 : h.shape === "lshape" || h.shape === "cross" ? 4 : 2;
    assert.equal(ends.length, expected, h.id + " gable count");
    for (const end of ends) {
      total++;
      // The gable's plane is perpendicular to its ridge; sample along its width with a horizontal ray.
      const bounds = new THREE.Box3().setFromObject(end);
      const center = bounds.getCenter(new THREE.Vector3());
      const alongX = bounds.max.z - bounds.min.z > bounds.max.x - bounds.min.x;
      const normal = alongX ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
      const width = alongX ? bounds.max.z - bounds.min.z : bounds.max.x - bounds.min.x;
      const others = meshes.filter((o) => o.name !== "town-gable" && o.geometry.type === "BoxGeometry");
      // Supporting wall directly beneath the centre of this gable.
      const down = verticalHits(scene, others, center.x, center.z).filter((p) => p.y <= bounds.min.y + 0.001);
      const mainTop = 25.09 - 0.15 + h.h + (h.shape === "cross" && !alongX ? 0.4 : 0);
      assert.ok(Math.abs(bounds.min.y - mainTop) < 1e-5, h.id + " gable base " + bounds.min.y + " wall top " + mainTop);
      assert.ok(down.some((p) => Math.abs(p.y - mainTop) < 1e-4), h.id + " rests on a wall");
      // Ignore roofs of adjoining wings, which can overlap the inner end wall.
      const roofGroup = h.shape === "barn" ? end.parent.parent : end.parent;
      const ownRoof = others.filter((o) => {
        for (let q = o.parent; q; q = q.parent) if (q === roofGroup) return true;
        return false;
      });

      for (let i = 1; i < 20; i++) {
        const u = -width / 2 + (width * i) / 20;
        const x = center.x + (alongX ? 0 : u);
        const z = center.z + (alongX ? u : 0);
        const roofs = verticalHits(scene, ownRoof, x, z);
        // Roof panels are the sloped boxes crossing this column above the wall.
        const roof = roofs.filter((p) => {
          const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(p.object.getWorldQuaternion(new THREE.Quaternion()));
          return axis.y < 0.999 && axis.y > -0.999 && p.y > mainTop - 0.5;
        }).map((p) => p.y).sort((a, b) => a - b);
        assert.ok(roof.length >= 2, h.id + " no roof above gable at " + u);
        const underside = roof[0];
        const hits = (y) => {
          const o = new THREE.Vector3(x, y, z).addScaledVector(normal, -1);
          return new THREE.Raycaster(o, normal).intersectObject(end, false).filter((p) => p.distance < 2).length > 0;
        };
        assert.ok(hits(mainTop + 0.005), h.id + " gap at wall top");
        assert.ok(hits((mainTop + underside) / 2), h.id + " gap in middle");
        assert.ok(hits(underside - 0.005), h.id + " gap below roof at " + u);
        assert.ok(!hits(underside + 0.005), h.id + " gable enters or pokes through roof at " + u);
      }
    }
  }
  assert.equal(total, 30);
});
