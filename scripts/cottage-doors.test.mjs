import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  atFrontDoor,
  doorInWalk,
  doorOutSpot,
  doorPos,
  faceDir,
  farSiteHouses,
  HOUSE_ANG,
  inMarketDoorAlcove,
  marketTownHouses,
  ODDWICK_PLASTER,
  SITE_HOUSE,
  siteCottageLayout,
  HILL_ON,
  MARKET_HILL_ON,
} from "../src/game/world3d/townHouseList.ts";
import { PLAZA_R } from "../src/game/world3d/marketShape.ts";

describe("cottage door math (yaw 0 stays the old Oakstead convention)", () => {
  const h = { x: 10, z: -20, d: 8.4, yaw: 0 };

  it("doorPos at extra 0 is the +z front face", () => {
    const p = doorPos(h, 0);
    assert.equal(p.x, 10);
    assert.equal(p.z, -20 + 4.2);
  });

  it("doorOutSpot matches doorFaceZ + 1.4 and faces back at the house", () => {
    const o = doorOutSpot(h);
    assert.equal(o.x, 10);
    assert.equal(o.z, -20 + 4.2 + 1.4);
    assert.equal(o.yaw, Math.PI);
  });

  it("doorInWalk matches the old walk-in target (x, z - 0.4)", () => {
    const w = doorInWalk(h);
    assert.equal(w.x, 10);
    assert.equal(w.z, -20 - 0.4);
  });

  it("atFrontDoor is true standing just outside the door, false behind the house", () => {
    assert.equal(atFrontDoor(h, 10, -20 + 4.2 + 0.5), true);
    assert.equal(atFrontDoor(h, 10, -20 - 5), false);
    assert.equal(atFrontDoor(h, 10 + 8, -20 + 4.2 + 0.5), false);
  });
});

describe("yawed Market doors face the plaza", () => {
  it("outward dir follows yaw", () => {
    const d = faceDir(Math.PI);
    assert.ok(Math.abs(d.x) < 1e-12);
    assert.ok(Math.abs(d.z + 1) < 1e-12);
  });

  it("twelve Market houses sit outside the plaza ring, doors inward", () => {
    const houses = marketTownHouses();
    assert.equal(houses.length, HOUSE_ANG.length);
    assert.equal(houses.length, 12);
    for (const h of houses) {
      const r = Math.hypot(h.x - 5400, h.z - 5300);
      assert.ok(r > PLAZA_R, `${h.id} should sit outside the plaza`);
      const door = doorPos(h, 0);
      const doorR = Math.hypot(door.x - 5400, door.z - 5300);
      assert.ok(doorR < r, `${h.id} door should face the square`);
      assert.equal(h.always, true);
      assert.equal(h.kit, "town");
    }
  });

  it("the door alcove is open just past the plaza ring at a door, not in a random gap", () => {
    const h = marketTownHouses()[0];
    const door = doorPos(h, 0.15);
    // local to market
    // Run 477 MARKET_HILL: Market doors now sit back on their terraces, reached by stairs (markethill-477 test).
    if (MARKET_HILL_ON) assert.ok(Math.hypot(door.x - 5400, door.z - 5300) > 17.4 + 1.35, "hill door stands on its terrace");
    else assert.equal(inMarketDoorAlcove(door.x - 5400, door.z - 5300), true);
    assert.equal(inMarketDoorAlcove(0, 0), false);
  });
});

describe("Oddwick / Hearth / Quiet-street cottage rows", () => {
  const sites = [
    { kind: "magic", x: 100, z: 200 },
    { kind: "village", x: 0, z: 0 },
    { kind: "haunt", x: -50, z: 80 },
  ];

  it("lays out three yaw-0 cottages with room for the door", () => {
    const row = siteCottageLayout(sites[0]);
    assert.equal(row.length, 3);
    assert.deepEqual(row.map((c) => c.plaster), [...ODDWICK_PLASTER]);
    assert.equal(row[0].name, "Rose cottage");
    assert.equal(row[1].yaw, 0);
    // Run 475 SITE_HILLS: a hill town's middle cottage stands on the front row's terrace, not the old flat row.
    if (HILL_ON.magic) assert.ok(row[1].z < 200 + SITE_HOUSE.zOff, "hill cottage sits back on its terrace");
    else assert.equal(row[1].z, 200 + SITE_HOUSE.zOff);
    if (HILL_ON.magic) {
      const xs = row.map((c) => c.x).sort((a, b) => a - b);
      assert.ok(xs[1] - xs[0] > SITE_HOUSE.w && xs[2] - xs[1] > SITE_HOUSE.w, "hill cottages keep room between them");
    } else assert.ok(row[2].x - row[0].x > SITE_HOUSE.w);
  });

  it("farSiteHouses registers every cottage as a live town kit house", () => {
    const list = farSiteHouses(sites);
    assert.equal(list.length, 9);
    assert.ok(list.every((h) => h.always && h.kit === "town" && h.kind === "cottage"));
    assert.ok(list.some((h) => h.id === "magic1" && h.name === "Sky cottage"));
    assert.ok(list.some((h) => h.id === "haunt0"));
  });
});
