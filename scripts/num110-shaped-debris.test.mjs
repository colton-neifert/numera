// NUM-110 SHAPED_DEBRIS (Kal, Dec 21): "Cutting grass and breaking bottles and boxes and stuff shouldn't leave a bunch
// of square things". Checks the 7 shared debris geometries are real shaped meshes (not cubes / boxes / flat rectangles)
// and that every breakable category maps to, and renders with, its proper shape.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");

const probe = String.raw`
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const D = await server.ssrLoadModule("/src/game/world3d/debrisShapes.ts");
const B = await server.ssrLoadModule("/src/game/world3d/debrisBurst.tsx");
const THREE = await import(process.cwd() + "/node_modules/three/build/three.module.js");
const shapes = ["blade", "glass", "clay", "plank", "splinter", "leaf", "chip"];
const out = { geos: {}, map: {}, burst: {} };
for (const s of shapes) {
  const g = D.debrisGeo(s);
  const pos = g.getAttribute("position");
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const size = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
  // distinct vertex positions
  const uniq = new Set();
  for (let i = 0; i < pos.count; i++) uniq.add([pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(4)).join(","));
  // a cube / box has all 8 corners of its bounding box as vertices; count how many bbox corners are occupied
  let corners = 0;
  for (const cx of [bb.min.x, bb.max.x]) for (const cy of [bb.min.y, bb.max.y]) for (const cz of [bb.min.z, bb.max.z]) {
    if (uniq.has([cx, cy, cz].map((v) => v.toFixed(4)).join(","))) corners++;
  }
  // a flat rectangle (plane) has exactly 4 distinct positions
  const finite = [...uniq].every((k) => k.split(",").every((v) => Number.isFinite(Number(v))));
  out.geos[s] = { type: g.type, verts: pos.count, uniq: uniq.size, corners, size, finite, shaped: g.userData.shapedDebris === true, tag: g.userData.shape, cached: D.debrisGeo(s) === g, hasColor: !!g.getAttribute("color"), isBox: g instanceof THREE.BoxGeometry, isPlane: g instanceof THREE.PlaneGeometry };
}
for (const c of ["grass", "bottle", "glass", "pot", "jar", "crate", "box", "barrel", "bush", "leaf", "rock", "stone", "wood"]) out.map[c] = D.debrisShapeFor(c);
out.wood = [0, 1, 2, 3, 4, 5].map((i) => D.woodDebrisShape(i));
// shared burst helper records the shapes each category throws
for (const c of ["bottle", "pot", "crate", "barrel", "grass", "bush", "rock"]) {
  B.debrisBurstStats.byShape = {};
  B.burstDebris(c, 0, 0.5, 0, 0);
  out.burst[c] = Object.keys(B.debrisBurstStats.byShape).sort();
}
out.bursts = B.debrisBurstStats.bursts;
await server.close();
console.log("RESULT" + JSON.stringify(out));
`;

let cached;
async function load() {
  if (cached) return cached;
  const { execFileSync } = await import("node:child_process");
  const txt = execFileSync(process.execPath, ["--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
  const line = txt.split("\n").find((l) => l.startsWith("RESULT"));
  cached = JSON.parse(line.slice(6));
  return cached;
}

test("all 7 debris geometries are shaped, non-cube meshes", async () => {
  const { geos } = await load();
  assert.deepEqual(Object.keys(geos).sort(), ["blade", "chip", "clay", "glass", "leaf", "plank", "splinter"]);
  for (const [s, g] of Object.entries(geos)) {
    assert.equal(g.isBox, false, `${s} is a BoxGeometry`);
    assert.equal(g.isPlane, false, `${s} is a flat PlaneGeometry rectangle`);
    assert.notEqual(g.type, "BoxGeometry", s);
    assert.equal(g.shaped, true, `${s} tagged shaped debris`);
    assert.equal(g.tag, s);
    assert.equal(g.cached, true, `${s} geometry is shared / built once`);
    assert.equal(g.finite, true, `${s} has finite vertices`);
    assert.equal(g.hasColor, true, `${s} carries vertex colours`);
    assert.ok(g.verts >= 9, `${s} has enough triangles to be shaped (${g.verts})`);
    assert.ok(g.uniq > 4, `${s} is more than a flat rectangle (${g.uniq} points)`);
    assert.ok(g.corners < 8, `${s} fills all 8 bounding-box corners like a cube/box`);
    assert.ok(Math.max(...g.size) > 0.3, `${s} has a real size`);
  }
  // thin slivers: blade, glass, plank, splinter, leaf are much thinner than they are long
  for (const s of ["blade", "glass", "plank", "splinter", "leaf"]) {
    const [x, y, z] = geos[s].size;
    assert.ok(z < 0.5 * y, `${s} is a thin sliver (z ${z.toFixed(3)} vs y ${y.toFixed(3)}), x ${x}`);
  }
  // grass blade is slender
  assert.ok(geos.blade.size[0] < 0.3 * geos.blade.size[1], "grass blade sliver is slender");
});

test("every breakable category maps to its proper debris shape", async () => {
  const { map, wood } = await load();
  assert.equal(map.grass, "blade");
  assert.equal(map.bottle, "glass");
  assert.equal(map.glass, "glass");
  assert.equal(map.pot, "clay");
  assert.equal(map.jar, "clay");
  assert.equal(map.crate, "plank");
  assert.equal(map.box, "plank");
  assert.equal(map.barrel, "plank");
  assert.equal(map.bush, "leaf");
  assert.equal(map.leaf, "leaf");
  assert.equal(map.rock, "chip");
  assert.equal(map.stone, "chip");
  assert.ok(wood.includes("plank") && wood.includes("splinter"), "wood debris mixes planks and splinters");
});

test("shared debris burst helper throws the matching shapes", async () => {
  const { burst, bursts } = await load();
  assert.equal(bursts, 7);
  assert.deepEqual(burst.bottle, ["glass"]);
  assert.deepEqual(burst.pot, ["clay"]);
  assert.deepEqual(burst.crate, ["plank", "splinter"]);
  assert.deepEqual(burst.barrel, ["plank", "splinter"]);
  assert.deepEqual(burst.grass, ["blade"]);
  assert.deepEqual(burst.bush, ["leaf"]);
  assert.deepEqual(burst.rock, ["chip"]);
});

test("grass, breakables, bottles, dungeon pots and crates use the shaped debris", () => {
  const grass = read("src/game/world3d/longGrass.tsx");
  assert.match(grass, /debrisGeo\("blade"\)/);
  assert.doesNotMatch(grass, /clipMesh[^\n]*\n\s*<planeGeometry/);
  const br = read("src/game/world3d/breakables.tsx");
  for (const s of ["clay", "plank", "splinter", "chip", "leaf"]) assert.match(br, new RegExp(`debrisGeo\\("${s}"\\)`), `breakables uses ${s}`);
  assert.doesNotMatch(br, /<tetrahedronGeometry args=\{\[0\.13/);
  assert.doesNotMatch(br, /<boxGeometry args=\{\[0\.34, 0\.06, 0\.12\]\}/);
  assert.match(read("src/game/world3d/nooks.tsx"), /n\.id === "bottle"[\s\S]{0,200}burstDebris\("bottle"/);
  assert.match(read("src/game/world3d/dungeonTraps.tsx"), /burstDebris\("pot"/);
  assert.match(read("src/game/world3d/realPlay.tsx"), /burstDebris\("crate"/);
  assert.match(read("src/game/world3d/secrets.tsx"), /burstDebris\("crate"/);
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.equal((wc.match(/<DebrisBursts \/>/g) ?? []).length, 1, "shared burst renderer mounted exactly once");
  const burst = read("src/game/world3d/debrisBurst.tsx");
  assert.doesNotMatch(burst, /boxGeometry|BoxGeometry/);
});
