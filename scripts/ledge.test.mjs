// Run 175 LEDGE_CLIMB: the pure ledge helpers (kinds by height, the edge finder, the climb path ends on top).
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
const jiti = createJiti(import.meta.url);
const L = await jiti.import("../src/game/world3d/ledgeClimb.ts");

test("ledge kinds by rise", () => {
  assert.equal(L.ledgeKind(0.2), null);
  assert.equal(L.ledgeKind(0.5), "hop");
  assert.equal(L.ledgeKind(1.1), "mantle");
  assert.equal(L.ledgeKind(2.0), "grab");
  assert.equal(L.ledgeKind(2.9), null);
});

for (const [kind, rise] of [["hop", 0.55], ["mantle", 1.15], ["grab", 2.05]]) {
  test(`${kind}: starts at the face, ends standing on top`, () => {
    const floor = (x, z) => (z < -1 ? rise : 0);
    const c = L.startLedge(0, 0, -0.9, 0, -1.1, 0, floor);
    assert.ok(c, "a climb");
    assert.equal(c.kind, kind);
    let p;
    for (c.t = 0; c.t <= c.dur + 1e-6; c.t += c.dur / 40) {
      p = L.ledgeAt(c);
      assert.ok(p.y >= -1e-6 && p.y <= rise + 0.4, "never under the floor or far over the top");
    }
    c.t = c.dur;
    p = L.ledgeAt(c);
    assert.ok(p.done);
    assert.ok(Math.abs(p.y - rise) < 1e-6);
    assert.ok(floor(p.x, p.z) === rise, "standing on the ledge");
  });
}

test("a thin wall top is not a ledge", () => {
  const floor = (x, z) => (z < -1 && z > -1.2 ? 1.0 : 0);
  assert.equal(L.startLedge(0, 0, -0.9, 0, -1.1, 0, floor), null);
});

test("registered rects", () => {
  L.clearClimbRects("t:");
  L.setClimbRect({ id: "t:a", x0: 0, x1: 2, z0: 0, z1: 2, top: 1.2 });
  assert.equal(L.climbTopAt(1, 1), 1.2);
  assert.equal(L.climbTopAt(3, 1), 0);
  L.clearClimbRects("t:");
  assert.equal(L.climbTopAt(1, 1), 0);
});
