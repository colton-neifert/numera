// Run 540 IPAD_PERF (NUM-8, Phase 7): iPad performance polish. Distance culling of island landmarks, no per-frame
// three.js allocations in the island useFrame hooks, iPad/low-tier DPR + shadow caps, cleanup of baked island
// geometries/materials, and the Wind Cliff rock nudged clear of the Wind Cliff waystone's stone circle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

/** Bodies of every useFrame(() => { ... }) callback in a source file (brace matched). */
function frameBodies(s) {
  const out = [];
  let i = 0;
  while ((i = s.indexOf("useFrame(", i)) >= 0) {
    const j = s.indexOf("{", i);
    let depth = 0, k = j;
    for (; k < s.length; k++) {
      if (s[k] === "{") depth++;
      else if (s[k] === "}") { depth--; if (depth === 0) break; }
    }
    out.push({ line: s.slice(0, i).split("\n").length, body: s.slice(j, k + 1) });
    i = k;
  }
  return out;
}

test("Run 540: island useFrame hooks allocate no new THREE.* objects per frame (one-off layout passes excepted)", () => {
  const files = [
    "islandArt.tsx", "islandRocks.tsx", "coastArt.tsx", "valleyMarks.tsx", "volcanoArt.tsx", "volcanoPolish.tsx",
    "waystones.tsx", "weatherFx.tsx", "weatherZones.tsx", "windWorkshop.tsx", "regionFoes.tsx",
  ].map((f) => "src/game/world3d/island/" + f).concat(["src/game/world3d/forage.tsx", "src/game/world3d/raft.tsx"]);
  const bad = [];
  for (const f of files) {
    for (const b of frameBodies(src(f))) {
      // A layout pass guarded by a done flag runs once, so its scratch objects are not per-frame garbage.
      if (/done\.current/.test(b.body)) continue;
      const m = b.body.match(/new (?:THREE\.)?(?:Vector[234]|Color|Matrix[34]|Quaternion|Euler|Object3D|Box3|Sphere)\b/g);
      if (m) bad.push(f + ":" + b.line + " " + m.join(", "));
    }
  }
  assert.deepEqual(bad, [], "per-frame allocations");
  // island rocks re-lay parses cell keys without allocating a split array
  assert.doesNotMatch(src("src/game/world3d/island/islandRocks.tsx"), /k\.split\(","\)\.map/);
});

test("Run 540: distant island landmarks and the Wind Cliff pennant cull by distance", () => {
  assert.match(src("src/game/world3d/island/islandArt.tsx"), /root\.current\.visible = d <= 420/);
  assert.match(src("src/game/world3d/island/waystones.tsx"), /g\.visible = d < 320/);
  assert.match(src("src/game/world3d/island/valleyMarks.tsx"), /g\.visible = show && d < VALLEY_DRAW_R/);
  assert.match(src("src/game/world3d/island/windWorkshop.tsx"), /wreck\.current\.visible = show && d < WS_WRECK_DRAW_R/);
  assert.match(src("src/game/world3d/island/volcanoPolish.tsx"), /grp\.current\.visible = show/);
  assert.match(src("src/game/world3d/island/regionFoes.tsx"), /o\.visible = \(st\.alive || falling\) && near/);
});

test("Run 540: baked valley-landmark and Wind Workshop geometries/materials are disposed on unmount", () => {
  assert.match(src("src/game/world3d/island/valleyMarks.tsx"), /for \(const g of Object\.values\(geos\)\) g\.dispose\(\)/);
  assert.match(src("src/game/world3d/island/windWorkshop.tsx"), /for \(const g of Object\.values\(geos\)\) g\.dispose\(\)/);
});

const probe = String.raw`globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
import assert from "node:assert/strict";
const I = await import("./src/game/world3d/island/islandShape.ts");
const W = await import("./src/game/world3d/island/waystoneRules.ts");
const Q = await import("./src/game/quality.ts");

const spots = W.WAYSTONES.map((w) => w.x + "," + w.z).sort();
assert.deepEqual(I.ROCK_WAYSTONE_SPOTS.map(([x, z]) => x + "," + z).sort(), spots, "rock keep-out list matches WAYSTONES");

const near = (w, R, lite) => {
  const out = [];
  for (let cj = Math.floor((w.z - R) / I.ROCK_CELL); cj <= Math.floor((w.z + R) / I.ROCK_CELL); cj++)
    for (let ci = Math.floor((w.x - R) / I.ROCK_CELL); ci <= Math.floor((w.x + R) / I.ROCK_CELL); ci++)
      for (const r of I.islandRocksCell(ci, cj, lite)) if (Math.hypot(r.x - w.x, r.z - w.z) < R) out.push(r);
  return out;
};
for (const lite of [false, true]) {
  for (const w of W.WAYSTONES) {
    for (const r of near(w, 20, lite)) {
      const d = Math.hypot(r.x - w.x, r.z - w.z);
      assert.ok(d >= I.rockWayClear(r.s) - 1e-6, w.id + (lite ? " (low)" : "") + " rock overlaps the stone circle: d=" + d.toFixed(2));
    }
  }
  const wc = W.WAYSTONES.find((w) => w.id === "windcliff");
  const rocks = near(wc, 12, lite);
  assert.ok(rocks.length >= 1, "Wind Cliff still has its cliff rock beside the waystone");
  for (const r of rocks) assert.ok(Math.hypot(r.x - wc.x, r.z - wc.z) < 10, "nudged only a few metres");
}
const ci = Math.floor(470 / I.ROCK_CELL), cj = Math.floor(520 / I.ROCK_CELL);
assert.deepEqual(I.islandRocksCell(ci, cj, false), I.islandRocksCell(ci, cj, false));

assert.equal(Q.detectQuality({ userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", maxTouchPoints: 5, coarsePointer: true }), "low");
const low = Q.settingsFor("low");
assert.ok(low.pixelRatio <= 0.75, "low-tier DPR cap " + low.pixelRatio);
assert.ok(low.shadowMapSize <= 1024, "low-tier shadow map " + low.shadowMapSize);
assert.ok(low.grassDensity < 1, "low-tier grass budget");
assert.equal(low.antialias, false);
console.log("PERF540_OK");
`;

test("Run 540 iPad perf: culling data, Wind Cliff waystone rock clearance, iPad quality caps", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  assert.match(raw, /PERF540_OK/);
});
