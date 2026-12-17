// Run 539 WAYSTONE_CHECKPOINTS (NUM-8): every waystone and its teleport landing pad sit on flat, dry, walkable ground,
// the two new region stones (Hush Wood, Redrock Canyon) exist, discovery persists through a save roundtrip, and the
// warp eligibility rules hold for the Travel button and the map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
import { test } from "node:test";
import assert from "node:assert/strict";
const R = await import("./src/game/world3d/island/waystoneRules.ts");
const F = await import("./src/game/world3d/field.ts");
const I = await import("./src/game/world3d/island/islandShape.ts");
const M = await import("./src/game/worldMapRules.ts");
const WZ = await import("./src/game/world3d/island/weatherZoneRules.ts");

const slope = (x, z, r = 1.0) => {
  const h = F.fieldHeight(x, z);
  let md = 0;
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * Math.PI * 2;
    md = Math.max(md, Math.abs(F.fieldHeight(x + Math.sin(t) * r, z + Math.cos(t) * r) - h));
  }
  return md / r;
};
// The canyon river is a drawn ribbon (islandRocks CanyonRiver: half width up to ~7 m plus a ~4.5 m meander), and
// standingInWater does not know it, so measure distance to its centre line directly.
const riverDist = (x, z) => {
  const P = I.CANYON_RIVER;
  let best = 1e9;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
};
const wet = (x, z) => riverDist(x, z) < 12 || F.standingInWater(x, z) || F.inIslandSea(x, z) || F.inBigLake(x, z) || !!I.lavaAt(x, z) || F.seaSwimY(x, z) !== null;
const trees = F.treeSpots();
const rocks = F.rockSpots();

await test("Run 539: every major region has a waystone, including Hush Wood and Redrock Canyon", () => {
  const ids = R.WAYSTONES.map((w) => w.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["oakstead", "ringhold", "windcliff", "frost", "ember", "pinewood", "marsh", "dunes", "beach", "westgate", "mirrormere", "farwest", "sunreach", "savanna", "frostreach", "whitehollow", "hushwood", "canyon"]) {
    assert.ok(ids.includes(id), id);
  }
  const hush = R.WAYSTONES.find((w) => w.id === "hushwood");
  assert.ok(WZ.weatherZonesAt(hush.x, hush.z).forest > 0.6, "Hush Wood stone is in the forest");
  const can = R.WAYSTONES.find((w) => w.id === "canyon");
  assert.ok(I.canyonCut(can.x, can.z).open > 0.9, "Redrock Canyon stone stands on the canyon floor");
  for (const w of R.WAYSTONES) assert.ok(!/shrine|sheikah|zelda|hyrule/i.test(w.name), w.name);
});

await test("Run 539: every waystone stands on flat, dry ground above the sea, clear of trees and rocks", () => {
  for (const w of R.WAYSTONES) {
    const h = F.fieldHeight(w.x, w.z);
    assert.ok(Number.isFinite(h) && h > I.SEA_Y + 1, w.id + " above sea");
    assert.ok(!wet(w.x, w.z), w.id + " dry");
    let md = 0;
    for (let k = 0; k < 16; k++) {
      const t = (k / 16) * Math.PI * 2;
      for (const r of [2, 3.5, 5]) md = Math.max(md, Math.abs(F.fieldHeight(w.x + Math.sin(t) * r, w.z + Math.cos(t) * r) - h));
    }
    assert.ok(md < 1.6, w.id + " pad flat, max diff " + md.toFixed(2));
    for (const t of trees) assert.ok(Math.hypot(t.x - w.x, t.z - w.z) > 4, w.id + " tree inside the stone circle");
    for (const r of rocks) assert.ok(Math.hypot(r.x - w.x, r.z - w.z) > 3.5 + (r.r ?? 0), w.id + " rock inside the stone circle");
  }
});

await test("Run 539: every teleport landing pad is walkable, dry, gently sloped and unblocked", () => {
  for (const w of R.WAYSTONES) {
    const a = R.arriveAt(w);
    const d = Math.hypot(a.x - w.x, a.z - w.z);
    assert.ok(d >= 4 && d <= 6, w.id + " landing just in front of the stone, got " + d.toFixed(2));
    assert.ok(!wet(a.x, a.z), w.id + " landing dry");
    assert.ok(F.fieldHeight(a.x, a.z) > I.SEA_Y + 1, w.id + " landing above sea");
    assert.ok(slope(a.x, a.z, 1.0) < 0.7, w.id + " landing slope " + slope(a.x, a.z).toFixed(2));
    assert.ok(Math.abs(F.fieldHeight(a.x, a.z) - F.fieldHeight(w.x, w.z)) < 1.5, w.id + " landing level with the stone");
    for (const t of trees) assert.ok(Math.hypot(t.x - a.x, t.z - a.z) > 1.5, w.id + " landing in a tree");
    for (const r of rocks) assert.ok(Math.hypot(r.x - a.x, r.z - a.z) > 1.0 + (r.r ?? 0), w.id + " landing in a rock");
    assert.equal(R.stoneNear(a.x, a.z, R.WAY_NEAR_R)?.id, w.id, w.id + " Travel button available on arrival");
  }
});

await test("Run 539: discovery persists through a save roundtrip (quests JSON)", () => {
  let quests = { templePlan8: 1 };
  // walk up to Hush Wood and Redrock Canyon: touching sets way:<id> = 1
  for (const id of ["hushwood", "canyon", "ember"]) {
    const w = R.WAYSTONES.find((s) => s.id === id);
    assert.equal(R.stoneNear(w.x + 1, w.z + 1, R.WAY_TOUCH_R)?.id, id);
    quests = { ...quests, [R.wayKey(id)]: 1 };
  }
  const loaded = JSON.parse(JSON.stringify({ quests })).quests;
  assert.deepEqual(R.wokenIds(loaded).sort(), ["canyon", "ember", "hushwood"]);
  assert.deepEqual(R.wokenIds(JSON.parse(JSON.stringify({ quests: {} })).quests), [], "old saves have none lit");
});

await test("Run 539: warp eligibility — Travel only from a lit stone to other lit stones; the map lists lit stones only", () => {
  const q = { [R.wayKey("hushwood")]: 1, [R.wayKey("canyon")]: 1, [R.wayKey("oakstead")]: 1, [R.wayKey("beach")]: 0 };
  assert.deepEqual(R.destinations("hushwood", q).map((w) => w.id).sort(), ["canyon", "oakstead"]);
  assert.deepEqual(R.destinations("beach", q), [], "a sleeping stone offers no travel");
  assert.deepEqual(R.destinations(null, q), []);
  assert.deepEqual(R.mapDestinations(q).map((w) => w.id).sort(), ["canyon", "hushwood", "oakstead"]);
  assert.deepEqual(M.mapStations(q).map((w) => w.id).sort(), ["canyon", "hushwood", "oakstead"]);
  assert.deepEqual(M.mapStations({}), []);
});

console.log("WAY539_OK");
`;

test("Run 539 waystone checkpoints: placement safety, landing pads, save roundtrip, warp eligibility", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  assert.match(raw, /WAY539_OK/);
});
