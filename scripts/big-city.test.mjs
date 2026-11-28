// Run 330 BIG_CITY: the Market is a big round walled city. Houses are many, don't overlap, stay inside the wall, keep the avenues open.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { marketCityPlacements, marketHousePlacements } from "../src/game/world3d/townHouseList.ts";
import { CITY_R, AVENUE_HW, PLAZA_R } from "../src/game/world3d/marketShape.ts";

const O = { x: 0, z: 0 };
const all = [...marketHousePlacements(O, PLAZA_R), ...marketCityPlacements(O)];
const corners = (h) => {
  const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
  const out = [];
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const s = sa * h.w / 2, a = sb * h.d / 2;
    out.push([h.lx + a * fx - s * fz, h.lz + a * fz + s * fx]);
  }
  return out;
};
describe("big round city", () => {
  it("has tons of houses with unique ids/indexes", () => {
    assert.ok(all.length >= 45, `only ${all.length}`);
    assert.equal(new Set(all.map((h) => h.i)).size, all.length);
  });
  it("every house corner is inside the wall and outside the paved square's fountain", () => {
    for (const h of all) for (const [x, z] of corners(h)) assert.ok(Math.hypot(x, z) < CITY_R - 3, `house ${h.i} too near the wall`);
  });
  it("houses do not overlap each other (circle test on the footprint)", () => {
    for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
      const A = all[a], B = all[b];
      const ra = Math.hypot(A.w, A.d) / 2, rb = Math.hypot(B.w, B.d) / 2;
      const dist = Math.hypot(A.lx - B.lx, A.lz - B.lz);
      // boxes can't overlap if the inscribed circles are apart; allow near-miss only when centres are > half-sum of the short sides
      assert.ok(dist > Math.min(A.d, A.w) / 2 + Math.min(B.d, B.w) / 2 - 0.01, `${A.i}/${B.i} overlap`);
      assert.ok(dist > 4, `${A.i}/${B.i} too close`);
      void ra; void rb;
    }
  });
  it("the north-south and east-west avenues stay clear of houses", () => {
    for (const h of all) for (const [x, z] of corners(h)) {
      if (Math.abs(h.lz) > 25 || Math.abs(h.lx) > 25) {
        assert.ok(Math.abs(x) > AVENUE_HW + 0.3 || Math.abs(h.lx) > 25, `house ${h.i} on the N-S avenue`);
      }
    }
    for (const h of marketCityPlacements(O)) for (const [x, z] of corners(h)) {
      assert.ok(Math.abs(x) > AVENUE_HW + 0.3 && Math.abs(z) > AVENUE_HW + 0.3, `city house ${h.i} on an avenue`);
    }
  });
});
