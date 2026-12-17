// Run 541 IPAD_PERF (NUM-8, Phase 7b): distance culling of far heartland detail (South Beach and Oakstead Village), and
// no cliff rock floating off a near-vertical face (high and low tiers).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("Run 541: PerfDistanceCull is wired in, skips the hero rig, and does not allocate per frame", () => {
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /<PerfDistanceCull \/>/);
  const s = src("src/game/world3d/perfCull.tsx");
  assert.match(s, /nhRoot/);
  const i = s.indexOf("useFrame(");
  const body = s.slice(i);
  const loop = body.slice(body.indexOf("const hx = live.x"));
  assert.doesNotMatch(loop, /new (?:THREE\.)?(?:Vector|Box|Sphere|Matrix|Color)/, "hide loop allocates");
  assert.match(loop, /\.visible = false/);
});

const probe = String.raw`globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
import assert from "node:assert/strict";
const P = await import("./src/game/world3d/perfCullRules.ts");
const I = await import("./src/game/world3d/island/islandShape.ts");

// --- distance rules
const beach = [-40, -1320], village = [0, -60];
assert.ok(P.heroOutsideHeartland(...beach), "South Beach is outside the heartland");
assert.ok(!P.heroOutsideHeartland(...village), "Oakstead Village is inside");
assert.equal(P.detailCullRadius(...beach), P.CULL_R_OUTSIDE);
assert.equal(P.detailCullRadius(...village), P.CULL_R_HEART);
assert.ok(P.CULL_R_OUTSIDE >= 550 && P.CULL_R_OUTSIDE <= 650, "outside threshold 550-650 m");
assert.ok(P.CULL_R_HEART >= 380 && P.CULL_R_HEART <= 450, "village threshold 380-450 m");
// heartland detail seen from South Beach (onyx, farDoor, tower clearing, NPC packs, village props) hides
for (const [cx, cz] of [[-188, -13], [-183, -10], [-190, -12], [41, -79], [5, -183], [-186, -80], [-59, -47], [0, -60], [44, -268], [-112, -189]]) {
  assert.ok(P.detailHidden(beach[0], beach[1], cx, cz, false), "hidden from South Beach: " + cx + "," + cz);
}
// local detail at the beach stays (camp on the beach, props beside the hero)
assert.ok(!P.detailHidden(beach[0], beach[1], -40, -1335, false), "props beside the hero stay");
assert.ok(!P.detailHidden(beach[0], beach[1], 41, -1377, false), "beach camp 100 m away stays");
// village: close things stay, far off-town settlements hide
for (const [cx, cz] of [[0, -60], [44, -78], [-188, -80], [130, -190], [-112, -189], [-6, -104]]) {
  assert.ok(!P.detailHidden(village[0], village[1], cx, cz, false), "stays near Oakstead: " + cx + "," + cz);
}
for (const [cx, cz] of [[467, -58], [500, 30], [33, 385], [-726, 831], [958, -383]]) {
  assert.ok(P.detailHidden(village[0], village[1], cx, cz, false), "hidden from Oakstead: " + cx + "," + cz);
}
// hysteresis: a group that is hidden stays hidden a little inside the hide distance, and a shown one stays shown
const edge = P.CULL_R_HEART - P.CULL_HYST / 2;
assert.ok(!P.detailHidden(0, -60, edge, -60, false) && P.detailHidden(0, -60, edge, -60, true), "hysteresis");
// size / name classes: macro silhouettes stay, small clusters and the named heartland groups are detail
assert.ok(P.isDetailCluster(30, 6) && !P.isDetailCluster(900, 6) && !P.isDetailCluster(30, 60));
for (const n of ["onyx", "farDoor", "towerClearing", "npc-pack-rue", "folk-folk-farm", "camp-hk1", "soldier-camps"]) assert.ok(P.isDetailName(n), n);
for (const n of ["nhRoot", "tree:pine", "isle:cliffrock", "mountain-range", "farTower"]) assert.ok(P.isKeptName(n), n);
assert.ok(P.isKeptName("nhRoot"), "hero rig never culled");

// --- floating cliff rocks, both tiers
let total = 0;
for (const lite of [false, true]) {
  for (let cj = -14; cj <= 14; cj++) {
    for (let ci = -14; ci <= 14; ci++) {
      for (const r of I.islandRocksCell(ci, cj, lite)) {
        if (r.kind !== 0) continue;
        total++;
        assert.ok(!P.cliffRockFloats(r, I.islandMacro), (lite ? "low" : "high") + " cliff rock floats at " + r.x.toFixed(1) + "," + r.z.toFixed(1));
        // independent check: footprint min/max and the ground just downhill
        const e = r.s * 0.7;
        const h = [I.islandMacro(r.x + e, r.z), I.islandMacro(r.x - e, r.z), I.islandMacro(r.x, r.z + e), I.islandMacro(r.x, r.z - e)];
        if (Math.max(...h) - Math.min(...h) > r.s * 0.8) {
          const gx = I.islandMacro(r.x + 3, r.z) - I.islandMacro(r.x - 3, r.z), gz = I.islandMacro(r.x, r.z + 3) - I.islandMacro(r.x, r.z - 3);
          const gl = Math.hypot(gx, gz) || 1;
          const edge = I.islandMacro(r.x - (gx / gl) * r.s * 1.25, r.z - (gz / gl) * r.s * 1.25);
          assert.ok(r.y - 0.42 * r.s * r.sy - edge <= 1.0 + 1e-6, "steep rock underside hangs in the air at " + r.x.toFixed(1) + "," + r.z.toFixed(1));
        }
      }
    }
  }
}
assert.ok(total > 1000, "cliff rocks still exist: " + total);
// the Wind Cliff boulder that floated (low tier, 487.4, 695.9) is gone; the helper flags exactly that kind of rock
const wc = [];
for (let cj = 3; cj <= 5; cj++) for (let ci = 2; ci <= 4; ci++) for (const r of I.islandRocksCell(ci, cj, true)) if (Math.hypot(r.x - 487.4, r.z - 695.9) < 0.5) wc.push(r);
assert.equal(wc.length, 0, "Wind Cliff floating boulder removed");
assert.ok(P.cliffRockFloats({ x: 487.4, y: 25.4, z: 695.9, s: 5.2, sy: 1.25, kind: 0 }, I.islandMacro), "helper flags the old Wind Cliff boulder");
assert.ok(!P.cliffRockFloats({ x: 470.5, y: 34.4, z: 705.4, s: 1.7, sy: 0.99, kind: 0 }, I.islandMacro), "a rock on flat ground is fine");
// boulders (kind 1) are never touched by the filter
assert.ok(!P.cliffRockFloats({ x: 487.4, y: 90, z: 695.9, s: 5.2, sy: 1.25, kind: 1 }, I.islandMacro));
console.log("PERF541_OK " + total);
`;

test("Run 541: distance-cull thresholds and no floating cliff rocks (high and low tiers)", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  assert.match(raw, /PERF541_OK/);
});
