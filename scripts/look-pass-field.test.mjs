// Look pass (Payton field shot): field boulders, meadow flowers, and night grass.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("field bomb-rocks use chiselled rockGeo, not a 12-face dodecahedron", () => {
  const s = read("src/game/world3d/bombRocks.tsx");
  const body = s.slice(s.indexOf("export function BombRocks"), s.indexOf("const SECRET_INDEX"));
  assert.match(body, /rockGeo\(1, i % 6\)/);
  assert.match(body, /fieldRockMaterial/);
  assert.match(body, /grassClumpGeo/);
  assert.ok(!/rockSolidMaterial\(tint/.test(body), "field boulders use the boulder-scale material, not the cliff turf shader");
  assert.ok(!/dodecahedronGeometry/.test(body), "no dodecahedron field boulders or moss caps");
});

test("meadow flowers are shaped cupped petals with a stem and a centre, not six flat triangles", () => {
  const s = read("src/game/world3d/lush/grass.tsx");
  const fn = s.slice(s.indexOf("function flowerGeo"), s.indexOf("type Uniforms"));
  assert.match(fn, /const petals = 5/);
  assert.match(fn, /computeVertexNormals/);
  assert.match(fn, /part = 2/);
  assert.ok(!/const petals = 6/.test(fn), "no six-triangle paper flower");
});

test("grass keeps night desat and lifts blades so night turf is readable, not murky black-teal", () => {
  const s = read("src/game/world3d/lush/grass.tsx");
  assert.match(s, /NIGHT_DESAT_GLSL/);
  assert.match(s, /moonGrass/);
  assert.match(s, /uNightDesat/);
  assert.match(s, /vec3\(0\.82, 0\.78, 0\.32\)/, "yellow tips");
});

test("field butterflies have shaped upper and lower wings, not two paper triangles", () => {
  const s = read("src/game/world3d/ambientBugs.tsx");
  assert.match(s, /function butterflyGeo/);
  assert.match(s, /wing\(1, 0\)/);
  assert.match(s, /wing\(1, 1\)/);
  assert.match(s, /scallop/);
  assert.ok(!/0\.17, 0, -0\.09, 0\.14, 0, 0\.075/.test(s), "no two-triangle paper wing");
  assert.ok(!/#ffffff/.test(s), "no flat white butterfly wash");
  assert.match(s, /#e07a28/);
  assert.match(s, /uTime \* 10\.0/);
});

test("meadow ground under the grass has soil, root shade and dry flecks, not flat olive paint", () => {
  const s = read("src/game/world3d/lush/terrain.tsx");
  assert.match(s, /soil pockets/);
  assert.match(s, /float roots/);
  assert.match(s, /dryC/);
});

test("grass blades have an S-bend and a tip-to-root taper", () => {
  const s = read("src/game/world3d/lush/grass.tsx");
  assert.match(s, /sideBend/);
  assert.match(s, /1 - u \* u \* 0\.85/);
});

test("field boulders do not get pad-and-stick moss caps", () => {
  const s = read("src/game/world3d/mossSpots.ts");
  assert.ok(!/Cap boulder moss/.test(s), "no cap-disc moss on field ROCKS");
  assert.match(s, /thin shader moss/);
});

test("field rock material is grey-brown boulder-scale stone, not a green turf wash", () => {
  const s = read("src/game/world3d/rockMat.ts");
  assert.match(s, /export function fieldRockMaterial/);
  assert.match(s, /FIELD_ROCK_BODY/);
  assert.match(s, /never a green wash/);
  assert.match(s, /Thin conforming moss/);
});

test("meadow flower stems stay mid-green, not a black stick", () => {
  const g = read("src/game/world3d/lush/grass.tsx");
  assert.match(g, /vec3\(0\.32, 0\.62, 0\.18\)/);
  const f = read("src/game/world3d/fieldLife.tsx");
  assert.match(f, /#48a838/);
});
