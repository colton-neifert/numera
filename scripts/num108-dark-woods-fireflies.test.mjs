// NUM-108: tall dark-green shady woods, catchable fireflies, and distinct region moods.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");

const probe = String.raw`
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
const _mem = {}; globalThis.localStorage = { getItem(k) { return _mem[k] ?? null; }, setItem(k, v) { _mem[k] = String(v); }, removeItem(k) { delete _mem[k]; }, clear() {} };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };
const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const D = await server.ssrLoadModule("/src/game/world3d/darkGroves108.ts");
const F = await server.ssrLoadModule("/src/game/world3d/field.ts");
const L = await server.ssrLoadModule("/src/game/loot.ts");
const T = await server.ssrLoadModule("/src/game/world3d/traderRules.ts");
const SV = await server.ssrLoadModule("/src/game/saves.ts");
const I = await server.ssrLoadModule("/src/game/components/itemIcons76.ts");
const out = {};
out.groves = D.TALL_GROVES.map((g) => ({ ...g, hits: D.groveKeepoutHits(g), path: F.pathU(g.x, g.z), water: F.standingInWater(g.x, g.z), y: F.heightAt(g.x, g.z) }));
const trees = D.tallGroveTrees();
out.treeCounts = D.TALL_GROVES.map((g) => trees.filter((t) => t.grove === g.id).length);
out.minSy = Math.min(...trees.map((t) => t.sy));
out.treesOnRoad = trees.filter((t) => F.pathU(t.x, t.z) > 0.14).length;
out.treesInWater = trees.filter((t) => F.standingInWater(t.x, t.z)).length;
out.shade = {
  oak: D.woodsShadeAt(0, -108), meadow: D.woodsShadeAt(60, -30), ranch: D.woodsShadeAt(84, -276),
  darkWoods: D.woodsShadeAt(-108, -152), hush: D.woodsShadeAt(-196, -228), forgot: D.woodsShadeAt(-242, -358),
  groves: D.TALL_GROVES.map((g) => D.woodsShadeAt(g.x, g.z)), pinewood: D.woodsShadeAt(-1080, -80),
};
const mk = (h) => { const c = { h, set(s) { this.h = s; }, lerp(o, t) { this.t = (this.t ?? 0) + t; this.last = o.h; } }; return c; };
const grade = (w) => D.woodsShadeGrade(w, 1, mk("#ffffff"), mk("#ffffff"), mk("#ffffff"), mk("#ffffff"), mk("#ffffff"), mk("#000000"));
out.gradeIn = grade(1);
out.gradeOut = grade(0);
// fireflies
const flags = [0, 1, 2, 3, 4].map((i) => D.groveCollectibleFlags(i));
out.shares = flags.map((f) => f.filter(Boolean).length / f.length);
const g0 = D.TALL_GROVES[0];
const G = D.makeGroveFireflies(g0, 0);
G.clock = 1;
const col = G.flies.find((f) => f.collectible);
const amb = G.flies.find((f) => !f.collectible);
const gy = F.heightAt(col.hx, col.hz);
// hero runs close: flees upward
const hero = { x: col.x + 3.0, y: gy, z: col.z };
D.stepGroveFireflies(G, 0.05, hero, false);
out.fleeState = col.state;
const y0 = col.y;
for (let i = 0; i < 10; i++) { hero.x = col.x + 3.0; hero.z = col.z; D.stepGroveFireflies(G, 0.05, hero, false); }
out.rose = col.y - y0;
// catch before too high (action press while in reach)
hero.x = col.x + 1.0; hero.z = col.z;
out.caughtEarly = D.stepGroveFireflies(G, 0.05, hero, true);
// ambient one cannot be caught
const Ga = D.makeGroveFireflies(g0, 0); Ga.clock = 1;
const a = Ga.flies.find((f) => !f.collectible);
Ga.flies.forEach((f) => { if (f !== a) f.collectible = false; });
out.caughtAmbient = D.stepGroveFireflies(Ga, 0.05, { x: a.x, y: F.heightAt(a.hx, a.hz), z: a.z }, true, true);
// too high: flee until above the limit, then pressing does nothing
const Gh = D.makeGroveFireflies(g0, 0); Gh.clock = 1;
const h = Gh.flies.find((f) => f.collectible);
const hg = F.heightAt(h.hx, h.hz);
let tooHighCaught = [];
for (let i = 0; i < 200; i++) {
  const hh = { x: h.x + 0.8, y: hg, z: h.z };
  const press = h.y - hg > D.FIREFLY_TOO_HIGH + 0.05;
  const c = D.stepGroveFireflies(Gh, 0.05, hh, press);
  if (press) tooHighCaught = tooHighCaught.concat(c);
  if (h.y - hg > D.FIREFLY_TOO_HIGH + 1.5) break;
}
out.tooHighCaught = tooHighCaught;
out.tooHighY = h.y - hg;
// grove cap
const Gc = D.makeGroveFireflies(g0, 0); Gc.clock = 1;
let total = 0;
for (const f of Gc.flies.filter((q) => q.collectible)) {
  f.state = "hover";
  total += D.stepGroveFireflies(Gc, 0.01, { x: f.x, y: F.heightAt(f.hx, f.hz), z: f.z }, true).length;
}
out.capCaught = total;
out.cap = D.FIREFLY_GROVE_CAP;
out.collectiblesInGrove = Gc.flies.filter((q) => q.collectible).length;
// persistence / selling / icon
out.partListed = L.PART_IDS.includes("firefly");
out.norm = L.normParts({ firefly: 4, bone: 1 });
out.sell = T.SELL_PRICES.firefly;
out.sellOrder = T.SELL_ORDER.includes("firefly");
out.icon = typeof I.packArtId === "function";
const moods = {};
for (const [n, x, z] of [["town", 0, -108], ["meadow", 60, -30], ["farm", 84, -276], ["corn", 148, -226], ["woods", -108, -152], ["desert", 1080, -520], ["snow", 120, 1060], ["castle", 0, 96], ["coast", -40, -1335]]) {
  const w = D.regionMoodAt(x, z);
  moods[n] = Object.entries(w).sort((p, q) => q[1] - p[1])[0][0];
}
out.moods = moods;
out.moodIds = D.MOOD_IDS;
out.moodFogs = D.MOOD_IDS.map((k) => D.REGION_MOODS[k].fog);
console.log("RESULT" + JSON.stringify(out));
await server.close();
process.exit(0);
`;

let cached;
function run() {
  if (cached) return cached;
  const txt = execFileSync(process.execPath, ["--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  cached = JSON.parse(txt.slice(txt.indexOf("RESULT") + 6).split("\n")[0]);
  return cached;
}

test("five new tall dark-green groves sit on clear open ground away from landmarks", () => {
  const o = run();
  assert.ok(o.groves.length >= 4 && o.groves.length <= 5);
  for (const g of o.groves) {
    assert.deepEqual(g.hits, [], g.id + " overlaps " + g.hits.join(","));
    assert.ok(g.path <= 0.14, g.id + " on a road");
    assert.equal(g.water, false, g.id + " in water");
    assert.ok(g.y > 0.6, g.id + " too low");
    assert.ok(Math.hypot(g.x - 84, g.z + 276) > g.r + 60, "ranch clearance");
    assert.ok(Math.hypot(g.x - 148, g.z + 226) > g.r + 64, "corn maze clearance");
  }
  assert.ok(o.groves.some((g) => g.z < -540), "one south of z=-540");
  assert.ok(o.groves.some((g) => g.x >= 400 && g.x <= 600), "one around x 400-600");
  assert.ok(o.groves.some((g) => g.x <= -700 && g.x >= -900), "one around x -700..-900");
  for (const c of o.treeCounts) assert.ok(c >= 40, "grove has tall trees: " + c);
  assert.ok(o.minSy >= 1.9, "trees stretched tall");
  assert.equal(o.treesOnRoad, 0);
  assert.equal(o.treesInWater, 0);
  const comp = read("src/game/world3d/DarkGroves108.tsx");
  assert.match(comp, /LushPines/);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /<DarkGroves108 \/>/);
});

test("woodsShadeAt is dark inside every wood and clear in the open meadow", () => {
  const s = run().shade;
  for (const v of s.groves) assert.ok(v > 0.8, "new grove shady " + v);
  assert.ok(s.darkWoods > 0.8 && s.hush > 0.8 && s.forgot > 0.8, "existing woods shady");
  assert.ok(s.pinewood > 0.6, "pinewood shady");
  assert.equal(s.meadow, 0);
  assert.equal(s.oak, 0);
  assert.equal(s.ranch, 0);
  const o = run();
  assert.ok(o.gradeIn.sun < 0.7 && o.gradeIn.amb < 0 && o.gradeIn.fogFar < 0.8, "inside woods darker");
  assert.deepEqual(o.gradeOut, { sun: 1, amb: 0, hemi: 1, fogNear: 1, fogFar: 1 });
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /woodsShadeGrade\(woodsShadeEase/);
});

test("only ~25-35% of fireflies are collectible and each grove is capped", () => {
  const o = run();
  for (const s of o.shares) assert.ok(s >= 0.25 && s <= 0.35, "share " + s);
  assert.equal(o.cap, 3);
  assert.ok(o.capCaught <= o.cap, "cap " + o.capCaught);
  assert.ok(o.collectiblesInGrove >= 3);
});

test("fireflies flee upward and can be caught only before they get too high", () => {
  const o = run();
  assert.equal(o.fleeState, "flee");
  assert.ok(o.rose > 0.3, "rose " + o.rose);
  assert.equal(o.caughtEarly.length, 1, "caught while low");
  assert.equal(o.caughtAmbient.length, 0, "ambient fireflies are not collectible");
  assert.ok(o.tooHighY > 3.3, "got high");
  assert.equal(o.tooHighCaught.length, 0, "cannot catch once too high");
});

test("caught Firefly is a saved Backpack material, sellable, with its own icon and +1 popup", () => {
  const o = run();
  assert.equal(o.partListed, true);
  assert.equal(o.norm.firefly, 4);
  assert.ok(o.sell > 0);
  assert.equal(o.sellOrder, true);
  assert.match(read("src/game/components/itemIcons76.ts"), /add\("firefly", firefly\(\)/);
  assert.match(read("src/game/world3d/DarkGroves108.tsx"), /\+1 Firefly/);
  assert.match(read("src/game/saves.ts"), /normParts/);
});

test("region moods are distinct and match the places", () => {
  const o = run();
  for (const id of ["meadow", "woods", "farm", "desert", "snow", "coast", "town", "castle"]) assert.ok(o.moodIds.includes(id), id);
  assert.equal(new Set(o.moodFogs).size, o.moodFogs.length, "each mood has its own fog hue");
  assert.equal(o.moods.town, "town");
  assert.equal(o.moods.meadow, "meadow");
  assert.equal(o.moods.farm, "farm");
  assert.equal(o.moods.corn, "farm");
  assert.equal(o.moods.woods, "woods");
  assert.equal(o.moods.desert, "desert");
  assert.equal(o.moods.snow, "snow");
  assert.equal(o.moods.castle, "castle");
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /regionMoodGrade\(regionMoodEase/);
});
