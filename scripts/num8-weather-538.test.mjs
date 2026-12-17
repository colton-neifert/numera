// NUM-8 WEATHER_ZONES (Run 538): smooth biome weather zones (snow, desert, forest, volcano, coast, meadow) that
// build on the Run 330 climate, plus the terraces.tsx dev-server re-export fix for terraceLift.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const W = await import("./src/game/world3d/island/weatherZoneRules.ts");
const C = await import("./src/game/world3d/island/climate.ts");
const WS = (await import("./src/game/world3d/island/waystoneRules.ts")).WAYSTONES;
const THREE = await import("three");
const Z = W.WEATHER_ZONES;
const out = {};
const spot = (id) => WS.find((w) => w.id === id);
const at = (x, z) => W.weatherZonesAt(x, z);
out.places = {};
for (const w of WS) out.places[w.id] = { dom: W.dominantZone(at(w.x, w.z)), w: at(w.x, w.z) };
for (const [id, x, z] of [["hush", -216, -258], ["snowpk", 120, 1060], ["volcano", -900, 870], ["shore", -40, -1600]])
  out.places[id] = { dom: W.dominantZone(at(x, z)), w: at(x, z) };
// zones follow the existing climate weights
out.climateMatch = [];
for (let x = -1600; x <= 1600; x += 137) for (let z = -1600; z <= 3200; z += 149) {
  const c = C.climateAt(x, z), w = at(x, z);
  if (c.volcano > 0.5 && w.volcano < 0.5) out.climateMatch.push([x, z, "volcano"]);
  if (c.snow > 0.6 && c.volcano < 0.1 && w.snow < 0.5) out.climateMatch.push([x, z, "snow"]);
  if (c.desert > 0.6 && w.desert < 0.5) out.climateMatch.push([x, z, "desert"]);
  if (c.forest > 0.6 && c.volcano < 0.1 && w.forest < 0.5) out.climateMatch.push([x, z, "forest"]);
}
// weights are valid everywhere
out.bad = 0; out.samples = 0;
for (let x = -4600; x <= 4200; x += 61) for (let z = -2600; z <= 3800; z += 67) {
  const w = at(x, z); let s = 0; out.samples++;
  for (const k of Z) { if (!(w[k] >= 0 && w[k] <= 1) || !Number.isFinite(w[k])) out.bad++; s += w[k]; }
  if (Math.abs(s - 1) > 1e-6) out.bad++;
}
// spatial continuity: walking across borders in small steps never jumps
out.maxSpatialStep = 0;
const walk = (x0, z0, x1, z1) => {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const w = at(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
    if (prev) for (const k of Z) out.maxSpatialStep = Math.max(out.maxSpatialStep, Math.abs(w[k] - prev[k]));
    prev = w;
  }
};
walk(1080, -520, 26, -293); walk(120, 1060, 26, -293); walk(-1080, -80, 26, -293); walk(-900, 870, 120, 1060);
walk(-40, -1100, -40, -1700); walk(-216, -258, 26, -293); walk(-150, 2450, -680, 820); walk(900, -420, -40, -1335);
// time easing: teleport from meadow into desert, then step 60 fps frames; ~95% settled by 2.5 s, no big jumps
const e = W.newWeatherWeights();
const target = at(1080, -520);
const series = [];
for (let i = 0; i < 60 * 4; i++) { W.easeWeights(e, target, 1 / 60); series.push(e.desert); }
out.ease = { at1s: series[59], at2_5s: series[149], at4s: series[239], maxFrameJump: Math.max(...series.map((v, i) => Math.abs(v - (i ? series[i - 1] : 0)))) };
// hitch: a huge dt is clamped
const h = W.newWeatherWeights(); W.easeWeights(h, target, 30);
out.hitch = h.desert;
// particle looks: bounds, and blends continuously along the ease
out.motes = {};
for (const k of Z) { const w = W.newWeatherWeights(); for (const q of Z) w[q] = 0; w[k] = 1; out.motes[k] = { day: W.blendMotes(w, 1), night: W.blendMotes(w, 0) }; }
out.blendJump = 0; out.blendBad = 0;
let prevL = null;
for (let i = 0; i < series.length; i++) {
  const w = W.newWeatherWeights(); for (const q of Z) w[q] = 0;
  w.desert = series[i]; w.meadow = 1 - series[i];
  const L = W.blendMotes(w, 1);
  if (!(L.alpha >= 0 && L.alpha <= 1) || L.color.some((c) => !(c >= 0 && c <= 1)) || ![L.size, L.low, L.streak, L.twinkle].every(Number.isFinite)) out.blendBad++;
  if (prevL) out.blendJump = Math.max(out.blendJump, Math.abs(L.alpha - prevL.alpha), ...L.color.map((c, j) => Math.abs(c - prevL.color[j])), Math.abs(L.low - prevL.low));
  prevL = L;
}
// atmosphere tint: bounded and continuous
const fogA = new THREE.Color("#bcd4e6");
out.atmos = {};
for (const [id, x, z] of [["desert", 1080, -520], ["snow", 120, 1060], ["forest", -1080, -80], ["meadow", 26, -293], ["coast", -40, -1600], ["volcano", -900, 870]]) {
  const fog = fogA.clone(), bg = fogA.clone();
  W.weatherZoneStep(x, z, 0, true);
  const amt = W.weatherZoneAtmos(x, z, 0, 1, fog, bg);
  out.atmos[id] = { amt, fog: fog.getHexString(), changed: !fog.equals(fogA) };
}
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const R = JSON.parse(raw.trim().split("\n").pop());

test("Run 538: biome-to-weather mapping across the island", () => {
  const want = {
    oakstead: "meadow", ringhold: "meadow", windcliff: "meadow",
    frostreach: "snow", whitehollow: "snow", snowpk: "snow",
    dunes: "desert", pinewood: "forest", hush: "forest",
    ember: "volcano", volcano: "volcano", marsh: "rain",
    beach: "coast", shore: "coast",
  };
  for (const [id, dom] of Object.entries(want)) {
    assert.ok(R.places[id], "missing place " + id);
    assert.equal(R.places[id].dom, dom, id + " -> " + R.places[id].dom);
  }
  assert.deepEqual(R.climateMatch, [], "zones follow the Run 330 climate");
});

test("Run 538: weights valid and continuous across borders", () => {
  assert.ok(R.samples > 5000);
  assert.equal(R.bad, 0, "weights out of bounds or not summing to 1");
  assert.ok(R.maxSpatialStep < 0.06, "spatial jump " + R.maxSpatialStep);
});

test("Run 538: eased blending settles in ~2.5 s without snapping", () => {
  assert.ok(R.ease.at1s > 0.5 && R.ease.at1s < 0.85, "1 s " + R.ease.at1s);
  assert.ok(R.ease.at2_5s >= 0.93 && R.ease.at2_5s <= 0.97, "2.5 s " + R.ease.at2_5s);
  assert.ok(R.ease.at4s > 0.985, "4 s " + R.ease.at4s);
  assert.ok(R.ease.maxFrameJump < 0.03, "frame jump " + R.ease.maxFrameJump);
  assert.ok(R.hitch < 0.5, "huge dt clamped " + R.hitch);
  assert.ok(R.blendJump < 0.03, "particle blend jump " + R.blendJump);
  assert.equal(R.blendBad, 0);
});

test("Run 538: particle looks and atmosphere tints stay in bounds", () => {
  for (const [k, m] of Object.entries(R.motes)) {
    for (const L of [m.day, m.night]) {
      assert.ok(L.alpha >= 0 && L.alpha <= 1, k + " alpha " + L.alpha);
      for (const c of L.color) assert.ok(c >= 0 && c <= 1, k + " colour " + c);
      assert.ok(L.size > 0 && L.size < 1, k + " size");
      for (const f of ["low", "twinkle", "streak"]) assert.ok(L[f] >= 0 && L[f] <= 1, k + " " + f);
    }
  }
  assert.equal(R.motes.snow.day.alpha, 0, "snow keeps the existing weatherFx snow");
  assert.equal(R.motes.volcano.day.alpha, 0, "volcano keeps the existing ash/embers");
  assert.ok(R.motes.desert.day.low > 0.9, "desert wisps hug the ground");
  assert.ok(R.motes.forest.night.alpha > R.motes.forest.day.alpha, "fireflies glow at night");
  for (const [id, a] of Object.entries(R.atmos)) assert.ok(a.amt >= 0 && a.amt <= 0.3, id + " tint " + a.amt);
  assert.equal(R.atmos.meadow.changed, false, "meadow sky stays clear");
  assert.ok(R.atmos.desert.changed && R.atmos.snow.changed && R.atmos.forest.changed);
});

test("Run 538: one lightweight particle draw, cached shader, wired in, terraces dev fix", () => {
  const fx = read("src/game/world3d/island/weatherZones.tsx");
  assert.equal((fx.match(/<points /g) || []).length, 1);
  assert.equal((fx.match(/<(mesh|instancedMesh|lineSegments)\b/g) || []).length, 0);
  assert.match(fx, /customProgramCacheKey = \(\) => "weather-zones-538-motes"/);
  assert.ok(!/new THREE\.PointLight|castShadow/.test(fx));
  assert.match(fx, /live.quality === "low"/);
  assert.match(read("src/game/world3d/island/islandArt.tsx"), /<WeatherZones \/>/);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /weatherZoneAtmos\(live\.x, live\.z/);
  const terr = read("src/game/world3d/terraces.tsx");
  assert.match(terr, /export \{ COTTAGES, WALL, WALLS, terraceLift \} from "\.\/terraceWalls";/);
  assert.doesNotMatch(terr, /^export \{ COTTAGES, WALL, WALLS, terraceLift \};/m);
});
