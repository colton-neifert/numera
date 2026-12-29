import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import ts from "typescript";
import { DETAIL_MESH_R, detailHidden, isDetailCluster, isDetailName, isKeptName } from "../src/game/world3d/perfCullRules.ts";

const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("NUM-159: nearby regional sites and the roaming wagon remain visible while distant ones are culled", () => {
  assert.match(src("src/game/world3d/greatRegions.tsx"), /<group name="great-regions">\s*\{near\.map/);
  // Run the actual culling frame callback without mounting a React scene.
  let callback;
  const scene = new THREE.Scene();
  const live = { x: 281, z: 818, house: null, dungeon: false, realm: "surface" };
  const code = ts.transpileModule(src("src/game/world3d/perfCull.tsx"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const modules = {
    react: { useRef: (v) => ({ current: v }), useEffect: () => {} },
    "@react-three/fiber": { useFrame: (cb) => { callback = cb; }, useThree: () => ({ scene }) },
    three: THREE,
    "./live": { live },
    "./island/islandShape": { ISLAND_ON: true },
    "./perfCullRules": { DETAIL_MESH_R, detailHidden, isDetailCluster, isDetailName, isKeptName },
  };
  const exports = {};
  new Function("require", "exports", code)((name) => {
    assert.ok(name in modules, "unexpected import " + name);
    return modules[name];
  }, exports);
  const make = (x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
    g.add(mesh);
    return g;
  };
  const regions = new THREE.Group();
  regions.name = "great-regions";
  const wolves = make(281, 813), wagon = make(-490, -208);
  regions.add(wolves, wagon);
  scene.add(regions);
  exports.PerfDistanceCull();

  callback({}, 0);
  assert.equal(regions.visible, true);
  assert.equal(wolves.visible, true, "nearby wolves show");
  assert.equal(wagon.visible, false, "distant wagon is culled");

  live.x = -490; live.z = -204;
  callback({}, 2);
  assert.equal(wolves.visible, false, "distant wolves are culled");
  assert.equal(wagon.visible, true, "nearby wagon shows");

  wagon.position.set(281, 0, 820);
  live.x = 281; live.z = 818;
  callback({}, 2);
  assert.equal(regions.visible, true);
  assert.equal(wolves.visible, true);
  assert.equal(wagon.visible, true, "wagon visibility follows its new position");
});

test("NUM-159: ancient statues have closed outward-facing geometry and bases beneath the terrain", async () => {
  const { execFileSync } = await import("node:child_process");
  const probe = `
    import assert from "node:assert/strict";
    import { ANCIENT_STATUE_SPOTS, ancientStatueGeometry, ancientStatueSeat } from "./src/game/world3d/ancientStatueGeo.ts";
    const height = (x, z) => 6 + x * 0.1 + z * 0.05;
    for (let i = 0; i < ANCIENT_STATUE_SPOTS.length; i++) {
      const s = ANCIENT_STATUE_SPOTS[i];
      const seat = ancientStatueSeat(2, height(2, 3), 3, i, height);
      const g = ancientStatueGeometry(i, seat);
      const p = g.getAttribute("position");
      g.computeBoundingBox();
      assert.ok(Math.abs(g.boundingBox.min.y - seat.bottom) < 0.001 || g.boundingBox.min.y < seat.bottom);
      for (const dx of [-0.55, 0.55]) for (const dz of [-0.45, 0.45]) {
        assert.ok(height(2, 3) + g.boundingBox.min.y < height(2 + s.x + dx, 3 + s.z + dz));
        assert.ok(height(2, 3) + seat.top > height(2 + s.x + dx, 3 + s.z + dz));
      }
      const edges = new Map();
      const key = (j) => [p.getX(j), p.getY(j), p.getZ(j)].map(v => v.toFixed(4)).join(",");
      // Every triangle edge must have an opposite directed edge, allowing shared vertices.
      for (let j = 0; j < p.count; j += 3) {
        for (let e = 0; e < 3; e++) {
          const a = key(j + e), b = key(j + (e + 1) % 3);
          if (a === b) continue;
          const k = a < b ? a + "|" + b : b + "|" + a;
          edges.set(k, (edges.get(k) || 0) + (a < b ? 1 : -1));
        }
      }
      for (const [edge, balance] of edges) assert.equal(balance, 0, "open or reversed edge " + edge);
      assert.ok([...g.getAttribute("normal").array].every(Number.isFinite));
    }
    console.log("ok");
  `;
  const out = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
    cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24,
  });
  assert.match(out, /ok/);
});
