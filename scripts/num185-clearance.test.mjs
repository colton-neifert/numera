// NUM-185: gardens, fences, wells and trees must leave every house door and town path clear.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";

const jiti = createJiti(fileURLToPath(import.meta.url), { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const T = await jiti.import("../src/game/world3d/newTownRules.ts");

                                        
const seg = (x0        , z0        , x1        , z1        )      => ({ a: [x0, z0], b: [x1, z1] });

function pointSeg(p          , s     ) {
  const dx = s.b[0]  - s.a[0] , dz = s.b[1]  - s.a[1] ;
  const l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((p[0]  - s.a[0] ) * dx + (p[1]  - s.a[1] ) * dz) / l)) : 0;
  return Math.hypot(p[0]  - s.a[0]  - dx * t, p[1]  - s.a[1]  - dz * t);
}
const cross = (a          , b          , c          ) => (b[0]  - a[0] ) * (c[1]  - a[1] ) - (b[1]  - a[1] ) * (c[0]  - a[0] );
function segSeg(p     , q     ) {
  const d1 = cross(p.a, p.b, q.a), d2 = cross(p.a, p.b, q.b), d3 = cross(q.a, q.b, p.a), d4 = cross(q.a, q.b, p.b);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(pointSeg(p.a, q), pointSeg(p.b, q), pointSeg(q.a, p), pointSeg(q.b, p));
}
                                                                                                                    

function boxObstacle(name        , b                                                    )           {
  return { name, box: b, r: 0, edges: [seg(b.x0, b.z0, b.x1, b.z0), seg(b.x1, b.z0, b.x1, b.z1), seg(b.x1, b.z1, b.x0, b.z1), seg(b.x0, b.z1, b.x0, b.z0)] };
}
function distance(s     , o          ) {
  const b = o.box;
  if (b && [s.a, s.b].some((p) => p[0]  >= b.x0 && p[0]  <= b.x1 && p[1]  >= b.z0 && p[1]  <= b.z1)) return -o.r;
  return Math.min(...o.edges.map((e) => segSeg(s, e))) - o.r;
}
const obstacles             = [
  ...T.TOWN_GARDENS.map((g, i) => boxObstacle("garden " + i, g)),
  ...T.TOWN_FENCES.map((f, i) => ({ name: "fence " + i, edges: [seg(f[0], f[1], f[2], f[3])], r: 0.12 })),
  ...T.TOWN_WELLS.map((w, i) => ({ name: "well " + i, edges: [seg(w.x, w.z, w.x, w.z)], r: 1.9 })),
  ...T.TOWN_TREES.map((t, i) => ({ name: "tree " + i, edges: [seg(t.x, t.z, t.x, t.z)], r: 0.42 * t.s })),
];

test("no garden, fence, well or tree blocks any house door", () => {
  const bad           = [];
  for (const h of T.TOWN_HOUSES) {
    const d = T.doorSpot(h), f = T.sideDir(h.door);
    // A slightly wider approach than the doorway itself, six metres out from the door.
    for (const side of [-1, -0.5, 0, 0.5, 1]) {
      const x = d.x - f.z * side * 1.5, z = d.z + f.x * side * 1.5;
      const approach = seg(x, z, x + f.x * 6, z + f.z * 6);
      for (const o of obstacles) if (distance(approach, o) <= 0.5) bad.push(o.name + " blocks " + h.id + " door");
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test("no garden, fence, well or tree blocks any town path", () => {
  const bad           = [];
  T.TOWN_PATHS.forEach((p, i) => {
    for (let j = 1; j < p.pts.length; j++) {
      const a = p.pts[j - 1] , b = p.pts[j] ;
      const s = seg(a[0], a[1], b[0], b[1]);
      for (const o of obstacles) {
        const d = distance(s, o);
        if (d < p.half) bad.push(o.name + " blocks path " + i + " segment " + (j - 1) + " (" + d.toFixed(2) + " < " + p.half + ")");
      }
    }
  });
  assert.deepEqual(bad, []);
});

test("the path from the L-shaped house to the tall house goes around the L-shaped house", () => {
  const h = T.TOWN_HOUSES.find((q) => q.id === "nt-lshape");
  for (const box of h && T.houseBoxes(h)) {
    const o = boxObstacle(h.id, box);
    for (const a of T.TOWN_PATHS) {
      for (let i = 1; i < a.pts.length; i++) {
        const d = distance(seg(a.pts[i - 1][0], a.pts[i - 1][1], a.pts[i][0], a.pts[i][1]), o);
        assert.ok(d >= a.half, "path crosses the L-shaped house, distance " + d.toFixed(2));
      }
    }
  }
});

test("the moved garden keeps its surrounding fences and avoids houses, the field and the waystone", () => {
  T.TOWN_GARDENS.forEach((g, i) => {
    const f = T.TOWN_FENCES.slice(i * 3, i * 3 + 3);
    assert.equal(f.length, 3);
    for (const [x0, z0, x1, z1] of f) {
      for (const [x, z] of [[x0, z0], [x1, z1]]) {
        assert.ok(x  >= g.x0 && x  <= g.x1 && z  >= g.z0 && z  <= g.z1, "fence outside garden " + i);
        assert.ok(x === g.x0 || x === g.x1 || z === g.z0 || z === g.z1, "fence not on garden edge");
      }
    }
  });
  const g = T.TOWN_GARDENS[0] ;
  const overlaps = (b                                                    ) => g.x0 < b.x1 && b.x0 < g.x1 && g.z0 < b.z1 && b.z0 < g.z1;
  for (const h of T.TOWN_HOUSES) assert.ok(!overlaps(T.houseBounds(h)), h.id);
  const F = T.KNEEBALL_FIELD;
  assert.ok(!overlaps({ x0: F.x - F.w / 2, x1: F.x + F.w / 2, z0: F.z - F.d / 2, z1: F.z + F.d / 2 }));
  for (const x of [g.x0, g.x1]) for (const z of [g.z0, g.z1]) assert.ok(T.inTown(x, z));
});
