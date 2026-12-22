// NUM-142 (Kal): you shouldn't be able to talk to people through doors.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heroSpace, personSpace, sameTalkSpace, houseContaining, insideFootprint } from "../src/game/world3d/talkSpace.ts";

// House fixtures taken from the live house list (house.tsx HOUSES, Oakstead moved up the hill, town-kit rings rotated).
const H = (id, x, z, w, d, yaw = 0, kind = "cottage", kit) => {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const half = kind === "shrine" ? 18.1 : d / 2;
  return {
    id, world: "meadow", x, z, kind, w, d, yaw, kit,
    out: { x: x + fx * (half + 1.4), z: z + fz * (half + 1.4) },
    inn: { x: x - fx * 0.4, z: z - fz * 0.4 },
  };
};
const HOUSES = [
  H("home", 98.0, -383.3, 12.8, 11, 0, "home"),
  H("cabin", 160.0, -382.8, 13.6, 10, 0, "cabin"),
  H("ash", 164.0, -351.4, 17.2, 15.2, 0, "dojo"),
  H("shop", 150.0, -317.0, 17, 14.4, 0, "shop"),
  H("oak0", 100.0, -348.9, 11.6, 10.2),
  H("oak1", 146.0, -417.5, 10.6, 11.4),
  H("farm", 74.0, -315.4, 13.2, 11.2, 0, "farm"),
  H("yours", -25.8, -161.5, 11.3, 9.5, 0, "tree"),
  H("village0", 57.6, 532.1, 6, 4.8, 0, "cottage", "town"),
  H("mkt0", 5408.6, 5323.7, 7.6, 5.8, 3.490658503988659, "cottage", "town"),
  H("mkt5", 5408.7, 5276.0, 8, 6.4, 5.934119456780721, "cottage", "town"),
  H("ring-a0", 508.0, 48.9, 7.351547492134833, 6, 3.5427663115597037, "cottage", "town"),
  H("ring-c13", 515.9, -5.6, 7.623048387898824, 6, 2.720838576685128, "cottage", "town"),
  H("ring-d25", 460.0, -1.6, 4.998307005658652, 6, 7.185267153208348, "cottage", "town"),
];
const opts = { houses: HOUSES, worldId: "meadow" };
const byId = (id) => HOUSES.find((h) => h.id === id);

/** Spot ~2.1 m inside the doorway, where a villager waits hidden at night (actors.tsx bedHome). */
function nightInside(h) {
  const ix = h.x - h.out.x, iz = h.z - h.out.z, il = Math.hypot(ix, iz) || 1;
  return { x: h.out.x + (ix / il) * 2.1, z: h.out.z + (iz / il) * 2.1 };
}
const hero = (p, house = null, doorUse = null) => heroSpace({ x: p.x, z: p.z, house, doorUse }, opts);
const talk = (hp, person, indoor, house = null, doorUse = null) =>
  sameTalkSpace(hero(hp, house, doorUse), personSpace(person, indoor, opts));

test("house list has Oakstead cottages and rotated town-kit houses", () => {
  assert.ok(byId("home"));
  assert.ok(HOUSES.some((h) => h.kit === "town" && h.yaw));
});

test("a villager hidden inside at night can't be talked to from the doorstep", () => {
  for (const id of ["home", "cabin", "oak0", "oak1", "farm", "shop", "ash"]) {
    const h = byId(id);
    const inside = nightInside(h);
    assert.equal(houseContaining(inside.x, inside.z, opts), id, id + " night spot is inside");
    assert.ok(Math.hypot(h.out.x - inside.x, h.out.z - inside.z) < 2.85, id + " within talk range");
    assert.equal(talk(h.out, inside), false, id);
  }
});

test("rotated town-kit houses count too", () => {
  for (const h of HOUSES.filter((h) => h.kit === "town" && h.yaw)) {
    assert.equal(insideFootprint(h, h.x, h.z), true, h.id);
    assert.equal(houseContaining(h.inn.x, h.inn.z, opts), h.id, h.id + " walk-in spot inside");
    assert.equal(houseContaining(h.out.x, h.out.z, opts), null, h.id + " doorstep outside");
    assert.equal(talk(h.out, h.inn), false, h.id + " through the door");
  }
});

test("door transitions: walking in or out, inside and outside stay apart", () => {
  const h = byId("home");
  const inside = nightInside(h);
  const outPerson = { x: h.out.x + 1.2, z: h.out.z + 0.4 };
  // Walking in: live.house still null, hero already past the walls.
  assert.equal(talk(h.inn, outPerson, null, null, { id: "home", dir: "in" }), false);
  assert.equal(talk(h.inn, inside, null, null, { id: "home", dir: "in" }), true);
  // Still outside the door while the door opens.
  assert.equal(talk(h.out, inside, null, null, { id: "home", dir: "in" }), false);
  // Walking out: live.house still "home" until the exit ends.
  assert.equal(talk(h.out, inside, "home", "home", { id: "home", dir: "out" }), false);
  assert.equal(talk(h.inn, inside, "home", "home", { id: "home", dir: "out" }), true);
});

test("inside a house you can't talk to someone outside, and can talk to people in the same house", () => {
  const h = byId("home");
  const outPerson = { x: h.out.x, z: h.out.z };
  assert.equal(talk({ x: h.x, z: h.z }, outPerson, null, "home"), false);
  assert.equal(talk({ x: h.x, z: h.z }, { x: h.x + 1, z: h.z }, "home", "home"), true);
  // Two people outside, near each other: fine.
  assert.equal(talk(h.out, outPerson), true);
});

test("the tree house floor is indoors only while live.house says so; the ground below is outside", () => {
  const t = byId("yours");
  assert.equal(houseContaining(t.x, t.z, opts), null);
  assert.equal(hero({ x: t.x, z: t.z }, "yours"), "yours");
});

test("WorldCanvas talk pick uses the same-space rule in both loops", () => {
  const src = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(src, /heroSpace\(\{ x: live\.x, z: live\.z, house: live\.house, doorUse: live\.doorUse \}/);
  assert.equal((src.match(/&& canTalkTo\(/g) ?? []).length, 2);
});
