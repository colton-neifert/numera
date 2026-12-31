// NUM-185: the big new town. Bigger than Oakstead, no overlaps, dry flat ground, doors reachable, knee ball field clear.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";

const jiti = createJiti(fileURLToPath(import.meta.url), { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const T = await jiti.import("../src/game/world3d/newTownRules.ts");
const field = await jiti.import("../src/game/world3d/field.ts");

const boxes = T.TOWN_HOUSES.map((h) => ({ id: h.id, ...T.houseBounds(h) }));
const F = T.KNEEBALL_FIELD;
const fieldBox = { id: "field", x0: F.x - F.w / 2, x1: F.x + F.w / 2, z0: F.z - F.d / 2, z1: F.z + F.d / 2 };
const gap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;

test("placeholder name and a town area bigger than Oakstead", () => {
  assert.equal(T.TOWN_NAME, "New Town");
  assert.ok(T.townArea() > T.oaksteadArea(), `${T.townArea()} vs ${T.oaksteadArea()}`);
});

test("13 big houses with different shapes, about 1.5-2x Oakstead houses", () => {
  assert.equal(T.TOWN_HOUSES.length, 13);
  assert.equal(new Set(T.TOWN_HOUSES.slice(0, 8).map((h) => h.shape)).size, 8);
  const added = T.TOWN_HOUSES.slice(8);
  for (const key of ["wall", "roof"]) assert.equal(new Set(added.map((h) => h[key])).size, added.length);
  assert.equal(new Set(added.map((h) => h.w + "x" + h.d)).size, added.length);
  for (const h of T.TOWN_HOUSES) assert.ok(Math.max(h.w, h.d) >= 16, h.id + " too small");
  const entries = T.newTownHouses();
  for (const e of entries) {
    assert.equal(e.always, true);
    assert.equal(e.kit, "town");
    assert.ok(e.yaw, "yaw must be truthy so the town collision owns the walls");
  }
  assert.equal(T.DOOR_H, 2.2);
});

test("houses and the knee ball field do not overlap, and sit inside the town", () => {
  const all = [...boxes, fieldBox];
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) assert.ok(!gap(all[i], all[j]), all[i].id + " overlaps " + all[j].id);
  for (const b of all) for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) assert.ok(T.inTown(x, z, 4), b.id + " outside town");
});

test("clear of the chest, trader and Wind Cliff waystone, and of the long east road", () => {
  for (const b of [...boxes, fieldBox])
    for (const k of T.KEEP_CLEAR) {
      const dx = Math.max(b.x0 - k.x, 0, k.x - b.x1);
      const dz = Math.max(b.z0 - k.z, 0, k.z - b.z1);
      assert.ok(Math.hypot(dx, dz) > 20, b.id + " too close to " + k.id);
    }
  for (const b of [...boxes, fieldBox]) assert.ok(b.x0 > 236, b.id + " reaches the east road");
});

test("ground under the town is dry and fairly flat", () => {
  for (const b of [...boxes, fieldBox]) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let x = b.x0 - 2; x <= b.x1 + 2; x += 2)
      for (let z = b.z0 - 2; z <= b.z1 + 2; z += 2) {
        const y = field.heightAt(x, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        assert.ok(y > -1.5, b.id + " wet at " + x + "," + z + " y=" + y);
      }
    assert.ok(hi - lo < 2.2, b.id + " not flat: " + (hi - lo).toFixed(2));
  }
});

test("every front door is reachable from outside", () => {
  for (const h of T.TOWN_HOUSES) {
    const p = T.doorSpot(h);
    const f = T.sideDir(h.door);
    for (const dist of [1.0, 2.0, 3.0]) {
      const x = p.x + f.x * dist;
      const z = p.z + f.z * dist;
      assert.equal(T.collideNewTown(x, z), null, h.id + " door blocked at " + dist);
      for (const b of boxes) if (b.id !== h.id) assert.ok(!(x > b.x0 - 0.5 && x < b.x1 + 0.5 && z > b.z0 - 0.5 && z < b.z1 + 0.5), h.id + " door faces " + b.id);
      assert.ok(!(x > fieldBox.x0 && x < fieldBox.x1 && z > fieldBox.z0 && z < fieldBox.z1), h.id + " door opens onto the field");
    }
    // walls are solid
    assert.ok(T.collideNewTown(h.x, h.z), h.id + " inside should push");
  }
});

test("knee ball field is 60 x 36 and clear apart from benches", () => {
  assert.equal(F.w, 60);
  assert.equal(F.d, 36);
  assert.equal(typeof F.rotation, "number");
  for (const w of T.TOWN_WELLS) assert.ok(!(w.x > fieldBox.x0 && w.x < fieldBox.x1 && w.z > fieldBox.z0 && w.z < fieldBox.z1));
  for (const t of T.TOWN_TREES) assert.ok(!(t.x > fieldBox.x0 - 2 && t.x < fieldBox.x1 + 2 && t.z > fieldBox.z0 - 2 && t.z < fieldBox.z1 + 2), "tree on field");
  for (const b of T.KNEEBALL_BENCHES) assert.ok(b.z > fieldBox.z1, "bench inside field");
});
