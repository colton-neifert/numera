// NUM-185: new town villagers, their homes, routes, games and dialogue.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";

const jiti = createJiti(fileURLToPath(import.meta.url), { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const F = await jiti.import("../src/game/world3d/newTownFolk.ts");
const T = await jiti.import("../src/game/world3d/newTownRules.ts");

// Independent slab test against every wall box of every house.
function crosses(a, b, box, pad = 0) {
  let lo = 0, hi = 1;
  for (const [axis, min, max] of [["x", box.x0 - pad, box.x1 + pad], ["z", box.z0 - pad, box.z1 + pad]]) {
    const d = b[axis] - a[axis];
    if (Math.abs(d) < 1e-12) {
      if (a[axis] <= min || a[axis] >= max) return false;
    } else {
      const u = (min - a[axis]) / d, v = (max - a[axis]) / d;
      lo = Math.max(lo, Math.min(u, v));
      hi = Math.min(hi, Math.max(u, v));
    }
  }
  return lo < hi;
}
function collisions(route, pad = 0) {
  const hits = [];
  for (let i = 1; i < route.length; i++) {
    for (const h of T.TOWN_HOUSES) for (const b of T.houseBoxes(h)) {
      if (crosses(route[i - 1], route[i], b, pad)) hits.push(h.id + " on segment " + (i - 1));
    }
  }
  return hits;
}

test("twelve villagers include two boys playing catch, a hoop toss group, walkers, gardeners and chatters", () => {
  const vs = F.TOWN_VILLAGERS;
  assert.ok(vs.length >= 8 && vs.length <= 12);
  assert.equal(new Set(vs.map((v) => v.id)).size, vs.length);
  assert.equal(new Set(vs.map((v) => v.name)).size, vs.length);
  const count = (a) => vs.filter((v) => v.activity === a).length;
  assert.equal(count("catch"), 2);
  assert.ok(count("hoops") >= 3 && count("hoops") <= 4);
  assert.ok(count("walk") >= 1 && count("garden") >= 1 && count("chat") >= 2);
});

test("everyone has a home in the town and two or three dialogue lines", () => {
  const houses = new Set(T.newTownHouses().map((h) => h.id));
  let knee = 0, maker = 0;
  for (const v of F.TOWN_VILLAGERS) {
    assert.ok(houses.has(v.home), v.name + " has no home");
    assert.ok(v.lines.length >= 2 && v.lines.length <= 3, v.name);
    assert.equal(F.townVillagerById(v.id), v);
    for (const line of v.lines) {
      assert.ok(typeof line === "string" && line.trim().length > 10 && line.length < 160, v.name + ": " + line);
      assert.doesNotMatch(line, /\b(old oak|pip)\b/i);
      knee += /knee ball/i.test(line) ? 1 : 0;
      maker += /the Maker/.test(line) ? 1 : 0;
    }
  }
  assert.ok(knee >= 2);
  assert.ok(maker >= 1);
});

test("every day and night spot is outside walls and inside town", () => {
  for (const [i, v] of F.TOWN_VILLAGERS.entries()) {
    const home = F.homeOf(v);
    const night = F.createVillager(v, true, i);
    assert.equal(night.mode, "inside");
    assert.ok(F.dist(night.pos, home.door) < 0.2, v.name + " night spot is not at own door");
    for (const q of [...v.day, home.step, home.threshold, night.pos]) {
      assert.ok(T.inTown(q.x, q.z), v.name + " outside town at " + JSON.stringify(q));
      assert.equal(collisions([q, { x: q.x + 0.000001, z: q.z }], 0).length, 0);
      for (const h of T.TOWN_HOUSES) for (const b of T.houseBoxes(h)) {
        assert.ok(!(q.x >= b.x0 && q.x <= b.x1 && q.z >= b.z0 && q.z <= b.z1), v.name + " inside " + h.id);
      }
    }
    for (const q of v.day) assert.ok(F.walkClear(q, q), v.name + " day spot is obstructed");
  }
});

test("every night route follows the town paths and avoids every house footprint", () => {
  for (const v of F.TOWN_VILLAGERS) {
    for (const start of v.day) {
      const r = F.nightRoute(v, start);
      const home = F.homeOf(v);
      assert.deepEqual(collisions(r), [], v.name);
      assert.deepEqual(r[0], start);
      assert.deepEqual(r[r.length - 1], home.threshold);
      assert.deepEqual(r[r.length - 2], home.step);
      // All but the first connector and the final doorstep approach lie on a drawn town path.
      for (let i = 1; i < r.length - 3; i++) {
        const mid = F.lerpP(r[i], r[i + 1], 0.5);
        let best = Infinity;
        for (const path of T.TOWN_PATHS) for (let j = 1; j < path.pts.length; j++) {
          const a = { x: path.pts[j - 1][0], z: path.pts[j - 1][1] };
          const b = { x: path.pts[j][0], z: path.pts[j][1] };
          const dx = b.x - a.x, dz = b.z - a.z;
          const t = Math.max(0, Math.min(1, ((mid.x - a.x) * dx + (mid.z - a.z) * dz) / (dx * dx + dz * dz)));
          best = Math.min(best, F.dist(mid, { x: a.x + dx * t, z: a.z + dz * t }));
        }
        assert.ok(best < 0.001, v.name + " leaves the path at " + JSON.stringify(mid));
      }
      for (let i = 1; i < r.length - 1; i++) assert.ok(F.walkClear(r[i - 1], r[i]), v.name + " route obstructed");
    }
  }
});

test("ball arc starts and ends at the hands and rises in between", () => {
  const from = { x: 306.5, y: 1.4, z: 402 };
  const to = { x: 313.5, y: 1.1, z: 402.2 };
  assert.deepEqual(F.arcPoint(from, to, 0), from);
  assert.deepEqual(F.arcPoint(from, to, 1), to);
  const mid = F.arcPoint(from, to, 0.5);
  assert.ok(mid.y > Math.max(from.y, to.y));
  assert.equal(mid.x, (from.x + to.x) / 2);

  let previousCatcher = 1;
  for (let turn = 0; turn < 6; turn++) {
    const wind = F.catchPhase(turn * F.CATCH_TURN + 0.1);
    const fly = F.catchPhase(turn * F.CATCH_TURN + (F.CATCH_RELEASE + F.CATCH_LAND) / 2);
    const hold = F.catchPhase(turn * F.CATCH_TURN + F.CATCH_LAND + 0.1);
    assert.equal(wind.phase, "windup");
    assert.equal(fly.phase, "flight");
    assert.equal(hold.phase, "hold");
    if (turn > 0) assert.equal(wind.thrower, previousCatcher);
    previousCatcher = hold.catcher;
    assert.notEqual(wind.thrower, wind.catcher);
  }
  const turns = new Set(F.HOOP_PLAYERS.map((_, i) => F.hoopPhase(i * F.HOOP_TURN + 1.5).player));
  assert.equal(turns.size, F.HOOP_PLAYERS.length);
});

test("villagers go home at night, return in the morning, and can turn around mid-route", () => {
  const states = F.TOWN_VILLAGERS.map((v, i) => F.createVillager(v, false, i));
  const run = (night, seconds) => {
    for (let t = 0; t < seconds; t += 0.1) {
      for (const s of states) {
        const before = { ...s.pos };
        F.stepVillager(s, 0.1, night);
        assert.ok(!F.inHouse(s.pos), s.v.name + " walked into a house");
        assert.deepEqual(collisions([before, { ...s.pos, x: s.pos.x + 1e-9 }]), [], s.v.name);
      }
    }
  };
  run(false, 12);
  const frozen = { ...states[0].pos };
  F.stepVillager(states[0], 0.1, true, true);
  assert.deepEqual(states[0].pos, frozen, "talking villager should pause");

  run(true, 10);
  // Morning interrupts the walk home; then night interrupts the return.
  run(false, 5);
  run(true, 200);
  for (const s of states) {
    assert.equal(s.mode, "inside", s.v.name);
    assert.ok(F.dist(s.pos, F.homeOf(s.v).threshold) < 0.001, s.v.name);
  }
  run(false, 0.1);
  for (const s of states) assert.equal(s.mode, "leaving", s.v.name);
  run(false, 200);
  for (const s of states) {
    assert.equal(s.mode, "day", s.v.name);
    if (s.v.activity !== "walk") assert.ok(F.atDaySpot(s), s.v.name + " did not return");
  }
});

test("villagers run only when the player is near and outdoors", () => {
  assert.equal(F.townFolkActive(T.NEW_TOWN.x, T.NEW_TOWN.z, true), true);
  assert.equal(F.townFolkActive(T.NEW_TOWN.x, T.NEW_TOWN.z, false), false);
  assert.equal(F.townFolkActive(0, 0, true), false);
  assert.equal(F.townFolkActive(0, 0, true, true), false);
});
