// NUM-105 (Kal, Dec 19 t1772u-t1777u): shorter, thinner, brighter grass across most of the map; sword swings only
// trim a small neat bit; darker green patches round trees / meadow spots; leafy stem-and-side-leaf clusters and
// scattered wildflowers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const probe = `
const F = await import("./src/game/world3d/grassFoliage105.ts");
const L = (await import("./src/game/world3d/lands.ts")).LANDS;
const T = (await import("./src/game/world3d/field.ts")).TREES;
const out = {};
out.stems = F.stemClusters(0, -40, 120);
out.stemsLow = F.stemClusters(0, -40, 120, true).length;
out.flowers = F.flowerSpots(0, -40, 120);
out.flowersLow = F.flowerSpots(0, -40, 120, true).length;
out.treeNear = T.slice(0, 40).map((t) => F.treePatch(t.x, t.z));
let open = 0, openDark = 0, spots = 0, n = 0;
for (let x = -150; x <= 150; x += 6) for (let z = -200; z <= 120; z += 6) {
  n++;
  if (F.spotPatch(x, z) > 0.3) spots++;
  if (F.treePatch(x, z) < 0.05) { open++; if (F.darkGrassPatch(x, z) > 0.05) openDark++; }
}
out.spotFrac = spots / n;
out.openDarkFrac = openDark / Math.max(1, open);
out.lands = {};
for (const id of ["snow", "desert", "mount"]) {
  const c = L[id];
  out.lands[id] = { stems: F.stemClusters(c.x, c.z, c.r * 0.5).length, flowers: F.flowerSpots(c.x, c.z, c.r * 0.5).length };
}
const c = { r: 0.6, g: 0.75, b: 0.3 };
const t = T[0];
F.applyDarkPatch(t.x, t.z, c);
out.tinted = c;
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
  cwd: new URL("..", import.meta.url).pathname,
  encoding: "utf8",
  maxBuffer: 1 << 24,
});
const P = JSON.parse(raw.trim().split("\n").pop());

const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.3 * ((n >> 16) & 255) + 0.55 * ((n >> 8) & 255) + 0.15 * (n & 255)) / 255;
};

test("NUM-105: grass blades are shorter and thinner on every tier (desktop + iPad)", () => {
  const s = read("src/game/world3d/lush/grass.tsx");
  const f = read("src/game/world3d/grassFoliage105.ts");
  const hk = +/BLADE_HEIGHT_K = ([0-9.]+)/.exec(f)[1];
  const wkPrev = +/BLADE_WIDTH_K_PREV = ([0-9.]+)/.exec(f)[1];
  const thin = +/BLADE_WIDTH_THIN = ([0-9.]+)/.exec(f)[1];
  // Follow-up (Kal t1786u "thinner"): 0.64 x 0.70 = 0.448 of the original width.
  const wk = wkPrev * thin;
  assert.ok(hk <= 0.75 && hk >= 0.5, "noticeably shorter, still visible: " + hk);
  assert.ok(thin <= 0.75 && thin >= 0.65, "about 0.70x the previous width: " + thin);
  assert.ok(wk <= 0.47 && wk >= 0.4, "thinner again, still visible: " + wk);
  assert.match(s, /const BLADE_WIDTH_K = BLADE_WIDTH_K_PREV \* BLADE_WIDTH_THIN;/);
  const tiers = [...s.matchAll(/width: ([0-9.]+)( \* BLADE_WIDTH_K)?, height: ([0-9.]+)( \* BLADE_HEIGHT_K)?,[^\n]*flower: true/g)];
  const blades = [...s.matchAll(/blades: \d+, width: ([0-9.]+)( \* BLADE_WIDTH_K)?, height: ([0-9.]+)( \* BLADE_HEIGHT_K)?/g)];
  const flowerLines = s.split("\n").filter((l) => l.includes("flower: true") && l.includes("width:"));
  const bladeLines = s.split("\n").filter((l) => /blades: \d+, width:/.test(l) && !l.includes("flower: true"));
  assert.equal(bladeLines.length, 5, "5 blade tiers");
  for (const l of bladeLines) assert.ok(l.includes("* BLADE_WIDTH_K") && l.includes("* BLADE_HEIGHT_K"));
  for (const l of flowerLines) assert.ok(!l.includes("BLADE_"), "flowers keep their size");
  
  for (const m of blades.filter((m) => m[2])) {
    assert.ok(+m[1] * wk < +m[1] * 0.8, "thinner");
    assert.ok(+m[3] * hk < +m[3] * 0.8, "shorter");
  }
  assert.equal(tiers.length, 2, "flower tiers unchanged");
  for (const m of tiers) assert.ok(!m[2] && !m[4], "flowers keep their size");
});

test("NUM-105: brighter sunlit grass palette shared by ground turf and blades", () => {
  const f = read("src/game/world3d/grassFoliage105.ts");
  const oldBlk = f.slice(f.indexOf("OLD_GREENS = {"), f.indexOf("} as const", f.indexOf("OLD_GREENS = {")));
  const newBlk = f.slice(f.indexOf("BRIGHT_GREENS = {"), f.indexOf("} as const", f.indexOf("BRIGHT_GREENS = {")));
  for (const k of ["dark", "base", "light", "sun", "tip"]) {
    const o = new RegExp(k + ': "(#[0-9a-f]{6})"').exec(oldBlk)[1];
    const n = new RegExp(k + ': "(#[0-9a-f]{6})"').exec(newBlk)[1];
    assert.ok(lum(n) > lum(o) + 0.02, k + " brighter: " + o + " -> " + n);
    assert.ok(lum(n) < 0.9, k + " not washed out");
    assert.match(read("src/game/world3d/lush/palette.ts"), new RegExp(k + ": new THREE\\.Color\\(BRIGHT_GREENS\\." + k + "\\)"));
  }
  const g = read("src/game/world3d/lush/grass.tsx");
  assert.match(g, /mix\(vLushRoot \* 0\.78, lushTipCol/, "roots less dark");
  assert.match(g, /vec3\(0\.46, 0\.72, 0\.26\)/, "fresher lush tips");
  // Follow-up (Kal t1785u "brighter to"): brighter than the first-pass sunlit greens.
  const prevBlk = f.slice(f.indexOf("PREV_GREENS = {"), f.indexOf("} as const", f.indexOf("PREV_GREENS = {")));
  for (const k of ["dark", "base", "light", "sun", "tip"]) {
    const p = new RegExp(k + ': "(#[0-9a-f]{6})"').exec(prevBlk)[1];
    const n = new RegExp(k + ': "(#[0-9a-f]{6})"').exec(newBlk)[1];
    assert.ok(lum(n) > lum(p) + 0.02, k + " brighter than first pass: " + p + " -> " + n);
  }
});

test("NUM-105: sword swings only trim a small neat bit", () => {
  const f = read("src/game/world3d/grassFoliage105.ts");
  const blk = f.slice(f.indexOf("export const GRASS_TRIM"), f.indexOf("} as const", f.indexOf("export const GRASS_TRIM")));
  const radius = +/radius: ([0-9.]+)/.exec(blk)[1];
  const shorten = +/shorten: ([0-9.]+)/.exec(blk)[1];
  assert.ok(radius <= 0.9 && radius >= 0.5, "tight trim radius " + radius);
  assert.ok(Math.PI * radius * radius < Math.PI * 1.7 * 1.7 * 0.3, "trim area well under a third of the old mown circle");
  assert.ok(shorten <= 0.5 && shorten >= 0.25, "blades are trimmed shorter, not wiped out: " + shorten);
  const g = read("src/game/world3d/lush/grass.tsx");
  assert.match(g, /v\.set\(c\.x, c\.z, GRASS_TRIM\.radius/);
  assert.ok(!/v\.set\(c\.x, c\.z, 1\.7,/.test(g), "old 1.7 m mow radius gone");
  assert.match(g, /\(1\.0 - trim \* \$\{GRASS_TRIM\.shorten/);
  assert.match(g, /\(1\.0 - burn \* 0\.8\)/, "burnt grass still goes to short black stubble");
});

test("NUM-105: richer darker green patches round trees and in meadow spots, not in snow/sand/rock lands", () => {
  assert.ok(P.treeNear.every((v) => v > 0.8), "tree bases sit in a darker patch");
  assert.ok(P.spotFrac > 0.03 && P.spotFrac < 0.3, "some meadow/woodland spots, not everywhere: " + P.spotFrac);
  assert.ok(P.openDarkFrac > 0.02, "darker spots away from trees too");
  assert.ok(P.tinted.g > P.tinted.r && P.tinted.g < 0.75 && P.tinted.g > 0.4, "tinted deeper green, still green: " + JSON.stringify(P.tinted));
  const terr = read("src/game/world3d/lush/terrain.tsx");
  assert.match(terr, /applyDarkPatch\(x, z, out, treeSolids\)/, "ground turf gets the same patches");
  assert.match(read("src/game/world3d/lush/grass.tsx"), /applyDarkPatch\(x, z, _pc, treeSolids\)/, "blade roots get the same patches");
});

test("NUM-105: leafy stem-with-side-leaf clusters in small natural patches", () => {
  assert.ok(P.stems.length > 150, "clusters exist across the meadow: " + P.stems.length);
  assert.ok(P.stemsLow < P.stems.length, "iPad draws fewer");
  // clustered: most plants have a neighbour within 2 m
  let clustered = 0;
  for (const a of P.stems) if (P.stems.some((b) => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 2)) clustered++;
  assert.ok(clustered / P.stems.length > 0.8, "plants come in little clusters");
  const geo = read("src/game/world3d/meadowFoliage105.tsx");
  assert.match(geo, /export function stemLeafGeo/);
  assert.match(geo, /leaf\(H \* 0\.42, 1,/, "a leaf branching off to the side");
  assert.match(geo, /<instancedMesh ref=\{stemRef\}/, "instanced");
  for (const id of ["snow", "desert", "mount"]) assert.equal(P.lands[id].stems, 0, id + " keeps its own look");
});

test("NUM-105: scattered wildflowers in sunny grassy spots", () => {
  assert.ok(P.flowers.length > 150, "flowers scattered across the meadow: " + P.flowers.length);
  assert.ok(P.flowersLow < P.flowers.length, "iPad draws fewer");
  const kinds = new Set(P.flowers.map((f) => f.kind));
  assert.ok(kinds.size >= 3, "a few harmonious colours");
  for (const id of ["snow", "desert", "mount"]) assert.equal(P.lands[id].flowers, 0, id + " keeps its own look");
  assert.match(read("src/game/world3d/lush/grass.tsx"), /<MeadowFoliage105 \/>/);
});

// ---- NUM-105 follow-up (Kal, Dec 21 t1784u-t1787u): more grass everywhere not rocky, brighter, thinner ----
const fillProbe = `
const K = await import("./src/game/world3d/grassFill105.ts");
const F = await import("./src/game/world3d/grassFoliage105.ts");
console.log(JSON.stringify({
  gentleFlat: K.gentle105(0.1), gentleHill: K.gentle105(0.6), steep: K.gentle105(0.85), cliff: K.gentle105(1.1),
  rockHill: K.grassFill105(0.05, 0.95, 0, 0.5, 0),
  rockSteep: K.grassFill105(0.05, 0.95, 0, 0.95, 0),
  rockSnow: K.grassFill105(0.05, 0.95, 0, 0.3, 1),
  bank: K.grassFill105(0.05, 0.2, 0.5, 0.1, 0),
  dirt: K.grassFill105(0.1, 0, 0, 0.1, 0),
  snowKeep: K.keepBare105(-50, 1580, 0),
  density: F.GRASS_DENSITY_K,
}));
`;
const FP = JSON.parse(
  execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", fillProbe], {
    cwd: new URL("..", import.meta.url).pathname,
    encoding: "utf8",
    maxBuffer: 1 << 24,
  }).trim().split("\n").pop(),
);

test("NUM-105 follow-up: thinner blades are denser so lawns stay full (desktop + iPad)", () => {
  assert.ok(FP.density.high >= 1.25 && FP.density.low >= 1.1, "denser tiers: " + JSON.stringify(FP.density));
  const s = read("src/game/world3d/lush/grass.tsx");
  const dens = [...s.matchAll(/density: ([0-9.]+) \* GRASS_DENSITY_K\.(high|low)/g)];
  assert.equal(dens.length, 5, "all 5 blade tiers use the density boost");
  assert.match(s, /m \*= 0\.9 \+ inPatch \* 0\.1;/, "open lawn covered almost evenly");
});

test("NUM-105 follow-up: gentle slopes tagged rock grow lush grass; cliffs, banks and snow/desert stay bare", () => {
  assert.equal(FP.gentleFlat, 1);
  assert.equal(FP.gentleHill, 1, "gentle brown hills (slope ~0.4-0.65) count as gentle");
  assert.equal(FP.steep, 0, "steep slopes / cliffs stay rocky");
  assert.equal(FP.cliff, 0);
  assert.ok(FP.rockHill > 0.85, "rock-tagged gentle hill grows grass: " + FP.rockHill);
  assert.ok(FP.rockSteep < 0.1, "rock on steep ground stays bare: " + FP.rockSteep);
  assert.ok(FP.rockSnow < 0.1, "snow / desert / mountain keep their ground: " + FP.rockSnow);
  assert.equal(FP.bank, 0.05, "water banks keep their wet mud");
  assert.ok(FP.dirt > 0.85, "dirt patches grow grass: " + FP.dirt);
  assert.ok(FP.snowKeep > 0.5, "snow land is kept bare: " + FP.snowKeep);
  const grid = read("src/game/world3d/lush/grid.ts");
  assert.match(grid, /grassFill105\(gp\.grass, gp\.rock, bank, slope, keepBare105\(/);
  const terr = read("src/game/world3d/lush/terrain.tsx");
  assert.match(terr, /ROCK_GREEN_K \* g \* \(1 - _keepBare\)/, "gentle rock-tagged ground turns back to green turf");
  assert.match(terr, /gnd\[\(j \* side \+ i\) \* 3\] = _patch\.rock \* _rockKeep;/, "pebble detail drops on grassy hills");
});

test("NUM-105 follow-up: brighter daytime lighting and exposure, night / dungeons unchanged", () => {
  const w = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(w, /let dSun = 1\.2 \+ Math\.max\(0, elev\) \* 0\.55;/);
  assert.match(w, /let dHemi = 0\.72 \+ Math\.max\(0, elev\) \* 0\.22;/);
  assert.match(w, /let dAmb = 0\.34 \+ Math\.max\(0, elev\) \* 0\.12;/);
  assert.match(w, /const brightDay = !live\.night && !live\.house;/);
  assert.match(w, /live\.night\s*\?\s*1\.06/, "night exposure unchanged");
  assert.ok(w.includes("? 1.13") && w.includes("? 1.2"), "daytime exposure lifted");
  assert.ok(w.includes(": 1.02") && w.includes(": 1.12"), "old exposure kept for night / indoors");
});
