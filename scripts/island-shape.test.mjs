// Run 275 Island Plan Phase 1: the island prototype's pure shape math (flag off by default; heartland untouched).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "island-"));
const js = ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
writeFileSync(join(dir, "islandShape.mjs"), js);
const I = await import(pathToFileURL(join(dir, "islandShape.mjs")).href);
const H = (x, z, old = 4) => I.islandHeight(x, z, old);
const sledSrc = readFileSync("src/game/world3d/sledShape.ts", "utf8").replace(
  './island/islandShape',
  pathToFileURL(join(dir, "islandShape.mjs")).href,
);
writeFileSync(join(dir, "sledShape.mjs"), ts.transpileModule(sledSrc, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const Sled = await import(pathToFileURL(join(dir, "sledShape.mjs")).href);
const deepSrc = readFileSync("src/game/world3d/deepShape.ts", "utf8").replace(
  './island/islandShape',
  pathToFileURL(join(dir, "islandShape.mjs")).href,
);
writeFileSync(join(dir, "deepShape.mjs"), ts.transpileModule(deepSrc, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const Deep = await import(pathToFileURL(join(dir, "deepShape.mjs")).href);

test("flag is off by default (no window: node, tests, SSR)", () => {
  assert.equal(I.ISLAND_ON, false);
});

test("field.ts only bumps the terrain revision when the flag is on", () => {
  const src = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(src, /export const TERRAIN_REV = 76 \+ \(ISLAND_ON \? 1011 : 0\);/);
  assert.match(src, /if \(ISLAND_ON\) y = islandHeight\(/);
});

test("the heartland keeps its old ground exactly (Oakstead, castle, Far Tower)", () => {
  for (const [x, z] of [[0, -108], [0, 96], [-40, -24], [-104, -176], [250, -8], [-248, 310], [258, -120]]) {
    for (const old of [-3, 0, 5.4, 17.4, 40]) assert.equal(H(x, z, old), old, `${x},${z}`);
  }
});

test("there is a real coast: beach sand above the sea, then sea all round", () => {
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    let r = 8000;
    while (r > 700 && I.coastQ(I.ISLE.x + Math.cos(a) * r, I.ISLE.z + Math.sin(a) * r) >= 1) r -= 4;
    const x = I.ISLE.x + Math.cos(a) * r;
    const z = I.ISLE.z + Math.sin(a) * r;
    assert.ok(H(x + Math.cos(a) * 260, z + Math.sin(a) * 260) < I.SEA_Y - 3, `sea past the coast at angle ${k}`);
    assert.ok(H(x - Math.cos(a) * 90, z - Math.sin(a) * 90) > I.SEA_Y, `land inside the coast at angle ${k}`);
    // Run 336 + NUM-147 WORLD_DOUBLE: the doubled island pushes the coast out to ~7.3 km on some sides.
    assert.ok(r > 1200 && r < 7600, `island radius ${r} at angle ${k}`);
  }
});

test("no inland sea: open land inside the coast never dips under sea level (outside the canyon mouth)", () => {
  for (let z = -1300; z <= 1100; z += 37) {
    for (let x = -1300; x <= 1300; x += 37) {
      if (I.coastQ(x, z) > 0.9 || I.canyonCut(x, z).d < 90) continue;
      assert.ok(H(x, z) > I.SEA_Y + 0.5, `${x},${z} = ${H(x, z)}`);
    }
  }
});

test("big verticality: mountains past 150 m, a deep canyon, a tall Wind Cliff", () => {
  const peak = Math.max(...[[40, 1090], [-440, 1010], [470, 1010]].map(([x, z]) => H(x, z)));
  assert.ok(peak > 150, `peak ${peak}`);
  const rim = H(820, 640);
  const floor = H(1000, 440);
  assert.ok(rim - floor > 40, `canyon depth ${rim - floor}`);
  const W = I.WIND_CLIFF;
  assert.ok(Math.abs(H(W.x, W.z) - W.top) < 0.5, "workshop top is flat at its height");
  assert.ok(H(W.x, W.z) - H(W.x, W.z - 75) > 50, "sheer south face above the plain");
  // Far Tower stays the tall thing at home: no peak within 700 m of it.
  for (let a = 0; a < 6.28; a += 0.2) assert.ok(H(-40 + Math.cos(a) * 700, -24 + Math.sin(a) * 700) < 90);
});

test("the mesa has a walkable ramp (kind way) and lookouts are flat ledges", () => {
  const R = I.MESA_RAMP;
  let prev = H(R.ax, R.az);
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const x = R.ax + (R.bx - R.ax) * t;
    const z = R.az + (R.bz - R.az) * t;
    const h = H(x, z);
    const run = Math.hypot(R.bx - R.ax, R.bz - R.az) * 0.05;
    assert.ok(h - prev < run * 1.2, `ramp too steep at t=${t.toFixed(2)}`);
    prev = h;
  }
  assert.ok(prev > 55, "ramp reaches the mesa top");
  for (const L of I.LOOKOUTS) {
    const c = H(L.x, L.z);
    for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) assert.ok(Math.abs(H(L.x + dx, L.z + dz) - c) < 0.6, L.id);
  }
});

test("walking rules: no straight up a cliff, no walking into deep sea, slopes and the core are free", () => {
  const ground = (x, z) => H(x, z);
  const W = I.WIND_CLIFF;
  // At the foot of the south face, stepping into the wall is blocked.
  let z = W.z - 80;
  while (ground(W.x, z + 0.3) - ground(W.x, z) < 0.6) z += 0.1;
  assert.deepEqual(I.islandStep(W.x, z, W.x, z + 0.3, ground, false), { x: W.x, z });
  // In the air (a jump or a fall) the rise rule does not apply.
  assert.equal(I.islandStep(W.x, z, W.x, z + 0.3, ground, true), null);
  // Far out at sea is refused (past the NUM-147 south coast).
  assert.ok(I.islandStep(0, -5800, 0, -5860, ground, false));
  // Gentle ground is fine.
  assert.equal(I.islandStep(-800, -800, -800.2, -800.1, ground, false), null);
  // The heartland is never touched.
  assert.equal(I.islandStep(0, -100, 0, -100.3, () => 999, false), null);
});

test("pines and tall grass land where they belong", () => {
  const ground = (x, z) => H(x, z);
  const lite = I.islandPines(ground, true);
  const full = I.islandPines(ground, false);
  assert.ok(full.length > 2500 && full.length < 11000, `pines ${full.length}`);
  assert.ok(lite.length < full.length * 0.75, "the iPad tier plants fewer");
  for (const p of full) {
    assert.ok(I.coreKeep(p.x, p.z) <= 0.02, "no island pine in the heartland");
    assert.ok(ground(p.x, p.z) > I.SEA_Y + 2.5, "no pine on the beach");
  }
  let tall = 0;
  for (let x = -1000; x < -700; x += 5) for (let z = -1000; z < -700; z += 5) if (I.islandTallU(x, z, ground(x, z)) > 0.2) tall++;
  assert.ok(tall > 300, `tall grass cells ${tall}`);
  assert.equal(I.islandTallU(0, -108, 5), 0);
});

test("rocks: cliff slabs on steep faces, boulders in the rocky biomes, none in the heartland or the sea", () => {
  let cliff = 0;
  let boulder = 0;
  for (let cj = -12; cj < 11; cj += 2) {
    for (let ci = -12; ci < 12; ci += 2) {
      const a = I.islandRocksCell(ci, cj, true);
      assert.deepEqual(a, I.islandRocksCell(ci, cj, true), "placement is deterministic");
      for (const r of a) {
        assert.equal(I.coreKeep(r.x, r.z), 0, "no island rock in the heartland");
        assert.ok(I.islandMacro(r.x, r.z) > I.SEA_Y + 0.3, "no rock out in the sea");
        assert.ok(r.s > 0.4 && r.s < 8, `rock size ${r.s}`);
        if (r.kind === 0) cliff++;
        else boulder++;
      }
    }
  }
  assert.ok(cliff > 100, `cliff slabs ${cliff}`);
  assert.ok(boulder > 200, `boulders ${boulder}`);
  // The Wind Cliff's sheer face gets slabs; the open south beach stays mostly clear.
  const near = (x, z, R) => {
    const out = [];
    for (let cj = Math.floor((z - R) / I.ROCK_CELL); cj <= Math.floor((z + R) / I.ROCK_CELL); cj++)
      for (let ci = Math.floor((x - R) / I.ROCK_CELL); ci <= Math.floor((x + R) / I.ROCK_CELL); ci++)
        for (const r of I.islandRocksCell(ci, cj, false)) if (Math.hypot(r.x - x, r.z - z) < R) out.push(r);
    return out;
  };
  assert.ok(near(520, 540, 60).filter((r) => r.kind === 0).length >= 6, "slabs on the Wind Cliff");
  assert.ok(near(0, -1640, 80).filter((r) => r.kind === 0).length === 0, "no cliff slabs on the beach");
});

test("Phase 2 island passes: clear of every hub opening (with the saddle ramp), shut while the flag is off", () => {
  const src = readFileSync("src/game/world3d/ridgeData.ts", "utf8");
  const widen = Number(/OPENING_WIDEN = ([\d.]+)/.exec(src)[1]);
  const block = src.slice(src.indexOf("export const OPENINGS"), src.indexOf("OPENING_WIDEN }))"));
  const opens = [...block.matchAll(/a: ([^,]+), half: ([\d.]+)/g)].map((m) => ({ a: Function(`return ${m[1]}`)(), half: Number(m[2]) * widen }));
  assert.ok(opens.length >= 12);
  const ang = (d) => Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  for (const p of I.ISLE_PASSES) {
    for (const o of opens) assert.ok(ang(p.a - o.a) > p.half + 0.075 + o.half + 0.02, `${p.id} vs ${o.a}`);
    assert.equal(I.islePassAt(p.a), null);
    assert.equal(I.islePassOf(p.a).id, p.id);
    assert.equal(I.islePassNotch(p.a), 0);
    assert.equal(I.islePassNotch(p.a + p.half + 0.08), 1);
  }
});

test("Phase 2 walk-out cuts: same-ground hub places walk out with the flag on; realms and flag-off still fade", () => {
  const src = readFileSync("src/game/world3d/fieldHub.ts", "utf8");
  const walk = [...src.matchAll(/id: "(\w+)",\n    name: "[^"]+",\n    walkOut: true,/g)].map((m) => m[1]).sort();
  assert.deepEqual(walk, ["castle", "dunes", "deer", "east", "lake", "ne", "north", "nw", "secret", "south", "west"].sort());
  // Remaining realm exits still fade.
  for (const id of ["se"]) assert.ok(!walk.includes(id), id);
  assert.match(src, /export function isleWalkOut\(e: HubExit, on = ISLAND_ON\) \{\n  return on && e\.walkOut === true;/);
  // The fade loop skips walk-out cuts before any trigger logic.
  const loop = src.slice(src.indexOf("for (const e of HUB_EXITS) {\n    const o = opening(e.id);"));
  assert.ok(loop.indexOf("isleWalkOut(e)") < loop.indexOf("e.start()"));
  // Every walk-out place sits inside the island's kept core (old ground, no island reshaping).
  // Castle Road's walk-out is the ground just past the southwest cut (the old fade hopped back to 0,42).
  for (const [x, z] of [[-248, 265], [-320, -148], [-168, -228], [-146, -230], [244, -110], [0, 262], [-234, -113]]) assert.ok(I.coreKeep(x, z) >= 1, `${x},${z}`);
});

test("Run 282: Buried Dunes sand reaches the southeast cut; the heartland stays clear", () => {
  // Pocket centre and the old fade landing are solid sand.
  assert.equal(I.duneSand(258, -120), 1);
  assert.equal(I.duneSand(244, -110), 1);
  // The ridge cut itself (~59 m from the pocket) must already read as sand, not grass.
  assert.ok(I.duneSand(205.1, -94.7) > 0.4, "sand at the dunes cut");
  // A little inside the ring is only a soft edge; Oakstead, the keep, and Far Pond stay clear.
  assert.ok(I.duneSand(194, -90) < 0.25, "soft edge just inside the cut");
  assert.equal(I.duneSand(0, -108), 0);
  assert.equal(I.duneSand(0, 96), 0);
  assert.equal(I.duneSand(-248, 310), 0);
  // Matches the existing DESERT_AT in field.ts.
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /export const DESERT_AT = \{ x: 258, z: -120 \}/);
  assert.equal(I.DUNE_POCKET.x, 258);
  assert.equal(I.DUNE_POCKET.z, -120);
  // Terrain and grass hooks are flag-only, and the range's boxy ribs stay off on the flag build.
  const terrain = readFileSync("src/game/world3d/lush/terrain.tsx", "utf8");
  assert.match(terrain, /const dune = duneSand\(x, z\);/);
  const grass = readFileSync("src/game/world3d/lush/grid.ts", "utf8");
  assert.match(grass, /if \(ISLAND_ON\) m \*= 1 - duneSand\(x, z\);/);
  const range = readFileSync("src/game/world3d/range.tsx", "utf8");
  assert.match(range, /\{!ISLAND_ON && \([\s\S]*<Ribs pts=\{PASS\}/);
  assert.match(range, /\{!ISLAND_ON && \([\s\S]*<Mouth x=\{south.x\}/);
  // Castle Road cut gets a packed-dirt path only with the flag on (pathU is a no-op in node because ISLAND_ON is false).
  assert.match(field, /if \(ISLAND_ON\) \{[\s\S]*Castle Road southwest cut[\s\S]*\[-212\.3, -103\.2\]/);
});

test("Phase 3 Sled Hill: island hill sits east of the ridge, north of the Giant Tree", () => {
  assert.equal(Sled.ISLE_SLED.x, 290);
  assert.equal(Sled.ISLE_SLED.z, 215);
  assert.equal(Sled.ISLE_SLED_WEST, 256);
  // On the snow, north of the Giant Tree.
  assert.ok(Sled.isleInSledZone(290, 140));
  assert.ok(Sled.isleInSledZone(290, 110), "south ramp");
  assert.ok(Sled.isleInSledZone(270, 130));
  assert.ok(Sled.isleInSledZone(320, 280));
  // The cut, the Field, the Giant Tree, Oakstead, High Ridge, and the dunes stay off the sled ground.
  assert.ok(!Sled.isleInSledZone(249, 5), "ridge cut");
  assert.ok(!Sled.isleInSledZone(290, 20), "just outside the cut");
  assert.ok(!Sled.isleInSledZone(312, 72), "Giant Tree");
  assert.ok(!Sled.isleInSledZone(200, 20), "inside the Field");
  assert.ok(!Sled.isleInSledZone(0, -108), "Oakstead");
  assert.ok(!Sled.isleInSledZone(190, -30), "High Ridge");
  assert.ok(!Sled.isleInSledZone(258, -120), "Buried Dunes");
  assert.equal(Sled.isleWestBankScale(256), 0);
  assert.equal(Sled.isleWestBankScale(278), 1);
  assert.equal(Sled.isleWestBankScale(290), 1);

  const hub = readFileSync("src/game/world3d/fieldHub.ts", "utf8");
  assert.match(hub, /id: "east",\n    name: "Sled Hill",\n    walkOut: true,/);
  const hill = readFileSync("src/game/world3d/sledHill.tsx", "utf8");
  assert.match(hill, /export function onSledHill\(\) \{\n  return live\.realm === "sled" \|\| \(ISLAND_ON && onSurface\(\) && inSledZone/);
});

test("Run 284: Sled Hill snow buries grass; a trail runs from the Stone Road cut to the hill", () => {
  assert.ok(Sled.isleSledCover(290, 155) > 0.9);
  assert.ok(Sled.isleSledCover(290, 200) > 0.9);
  assert.equal(Sled.isleSledCover(312, 72), 0, "Giant Tree");
  assert.equal(Sled.isleSledCover(249, 5), 0, "the cut");
  const path = Sled.ISLE_SLED_PATH;
  assert.ok(path.length >= 4);
  const first = path[0];
  const last = path[path.length - 1];
  assert.ok(first[0] > 240 && first[0] < 252 && first[1] > 2 && first[1] < 8, "starts in the Stone Road cut");
  assert.ok(Sled.isleInSledZone(last[0], last[1] + 8), "ends at the hill");
  for (const [x, z] of path) {
    assert.ok(x > 240, "does not wander west into the Field");
    assert.ok(Math.hypot(x - 312, z - 72) > 22, "clears the Giant Tree");
    if (z > 12) assert.ok(x >= Sled.ISLE_SLED_WEST, "outside the cut, stays east of the ridge");
  }
  const grid = readFileSync("src/game/world3d/lush/grid.ts", "utf8");
  assert.match(grid, /m \*= 1 - isleSledCover\(x, z\)/);
  const terrain = readFileSync("src/game/world3d/lush/terrain.tsx", "utf8");
  assert.match(terrain, /isleSledCover\(x, z\)/);
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /ISLE_SLED_PATH/);
  const igloo = readFileSync("src/game/world3d/sledIgloo.tsx", "utf8");
  assert.match(igloo, /!ISLAND_ON && \(/);
});

test("Phase 3 Mossy Hollow: island glades sit just south of The Hollow cut, west of the river", () => {
  const moss = Deep.ISLE_GLADES.find((g) => g.id === "moss");
  const owl = Deep.ISLE_GLADES.find((g) => g.id === "owl");
  assert.ok(moss && owl);
  assert.equal(moss.x, 45);
  assert.equal(moss.z, -225);
  assert.equal(moss.r, 17);
  assert.equal(owl.x, 40);
  assert.equal(owl.z, -278);
  assert.equal(owl.r, 15);
  assert.ok(Deep.isleInDeepZone(45, -225));
  assert.ok(Deep.isleInDeepZone(40, -278));
  assert.ok(Deep.isleInDeepZone(45, -240), "between the glades");
  // The cut, the Field, Oakstead, the river, HUSH, the Giant Tree, and the dunes stay out.
  assert.ok(!Deep.isleInDeepZone(41.6, -193.3), "The Hollow cut");
  assert.ok(!Deep.isleInDeepZone(0, 20), "inside the Field");
  assert.ok(!Deep.isleInDeepZone(0, -108), "Oakstead");
  assert.ok(!Deep.isleInDeepZone(84, -200), "vale river at the cut");
  assert.ok(!Deep.isleInDeepZone(70, -268), "vale river mid");
  assert.ok(!Deep.isleInDeepZone(-196, -228), "HUSH wood");
  assert.ok(!Deep.isleInDeepZone(312, 72), "Giant Tree");
  assert.ok(!Deep.isleInDeepZone(258, -120), "Buried Dunes");
  assert.equal(Deep.isleDeepCover(45, -225) > 0.9, true);
  assert.equal(Deep.isleDeepCover(41.6, -193.3), 0, "no moss paint in the cut");
  assert.equal(Deep.isleDeepCover(0, -108), 0);
  // Flag-off homes stay far off the map.
  assert.equal(Deep.DEEP_HOME_GLADES[0].x, 6000);
  assert.equal(Deep.DEEP_HOME_GLADES[0].z, 6000);
  assert.equal(Deep.GLADES[0].x, 6000, "node tests run with the flag off");

  const hub = readFileSync("src/game/world3d/fieldHub.ts", "utf8");
  assert.match(hub, /id: "south",\n    name: "Mossy Hollow",\n    walkOut: true,/);
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /if \(!ISLAND_ON && inDeepZone\(x, z\)\) return DEEP_FLOOR;/);
  assert.match(field, /ISLE_DEEP_PATH/);
  const path = Deep.ISLE_DEEP_PATH;
  assert.ok(path.length >= 3);
  const first = path[0];
  const last = path[path.length - 1];
  assert.ok(first[0] > 35 && first[0] < 50 && first[1] > -190 && first[1] < -180, "starts at The Hollow cut");
  assert.ok(Math.hypot(last[0] - 45, last[1] - -225) < 17, "ends at Mossy Hollow");
  for (const [x, z] of path) {
    assert.ok(x < 65, "stays west of the vale river");
  }
  const deep = readFileSync("src/game/world3d/deepwood.tsx", "utf8");
  assert.match(deep, /export function onDeepwood\(\) \{\n  return live\.realm === "deepwood" \|\| \(ISLAND_ON && onSurface\(\) && inDeepZone/);
  assert.match(deep, /if \(ISLAND_ON\) continue;/);
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(canvas, /watchIsleDeep\(\)/);
  const terrain = readFileSync("src/game/world3d/lush/terrain.tsx", "utf8");
  assert.match(terrain, /isleDeepCover\(x, z\)/);
  const ridge = readFileSync("src/game/world3d/ridgeData.ts", "utf8");
  assert.match(ridge, /The Hollow mouth sits on Oakstead's r=88 bowl cut/);
});

test("Run 390d: island glade floor lifts to the moss disc so the mouth is not a pit", () => {
  const disc = 2.92;
  const natural = 1.5;
  const at = (x, z) => Deep.isleGladeLift(x, z, natural, () => disc);
  assert.equal(at(45, -225), disc, "center is the disc");
  assert.equal(at(59.8, -225), disc, "root mouth is inside the glade, full lift");
  assert.equal(at(56, -225), disc, "stand in front of the mouth is inside too");
  const rim = at(45, -225 - 17 - 4);
  assert.ok(rim < disc && rim > natural, "rim feathers toward natural ground");
  assert.equal(at(0, 0), natural, "far field unchanged");
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /isleGladeLift\(/);
});

test("Run 286: deepwood fireflies are soft and round; Owl Glade props sit in the clearing", () => {
  const deep = readFileSync("src/game/world3d/deepwood.tsx", "utf8");
  // Shared particle (flag-on island and flag-off far realm): radial sprite, not a bare square point.
  assert.match(deep, /function fireflyTex\(\)/);
  assert.match(deep, /createRadialGradient/);
  assert.match(deep, /map=\{map\}/);
  assert.match(deep, /sizeAttenuation/);
  assert.match(deep, /blending=\{THREE\.AdditiveBlending\}/);
  // Pool and owl moved off the north tree-wall into the open middle.
  assert.match(deep, /export const POOL = \{ x: G1\.x - 0\.4, z: G1\.z - 1\.1, r: 3\.2 \}/);
  assert.match(deep, /const OWL = \{ x: G1\.x \+ 3\.6, z: G1\.z - 3\.8 \}/);
  assert.match(deep, /cylinderGeometry args=\{\[0\.7, 0\.82, 0\.56, 10\]\}/);
  assert.doesNotMatch(deep, /Stone owl[\s\S]*boxGeometry args=\{\[1\.0, 0\.8, 1\.0\]\}/);
});

test("Run 287: the canyon river meets the beach, and no boxy slabs stand proud of the rim", () => {
  // The river path has an explicit shoreline vertex, then a short join into the sea.
  const river = I.CANYON_RIVER;
  assert.ok(river.length >= 6);
  const shore = river[river.length - 2];
  const sea = river[river.length - 1];
  assert.ok(Math.abs(I.coastQ(shore[0], shore[1]) - 1) < 0.05, `shore q ${I.coastQ(shore[0], shore[1])}`);
  assert.ok(I.islandMacro(shore[0], shore[1]) < I.SEA_Y + 1.6, "shore is at the water");
  assert.ok(I.coastQ(sea[0], sea[1]) > 1.0, "last point is past the coast");
  // Height cut is unchanged: mid-canyon stays a deep walkable floor.
  const floor = I.islandMacro(1000, 440);
  const rimH = I.islandMacro(820, 640);
  assert.ok(I.canyonCut(1000, 440).open > 0.9);
  assert.ok(rimH - floor > 40, `depth ${rimH - floor}`);
  // No kind-0 stone on the flat lookout lip pokes above the grass.
  const L = I.LOOKOUTS.find((l) => l.id === "rim");
  const cell = I.ROCK_CELL;
  let proud = 0;
  for (let ci = Math.floor((L.x - 22) / cell); ci <= Math.floor((L.x + 22) / cell); ci++) {
    for (let cj = Math.floor((L.z - 22) / cell); cj <= Math.floor((L.z + 22) / cell); cj++) {
      for (const r of I.islandRocksCell(ci, cj, false)) {
        if (r.kind !== 0) continue;
        if (Math.hypot(r.x - L.x, r.z - L.z) > 18) continue;
        const g = I.islandMacro(r.x, r.z);
        if (g < rimH - 4) continue; // wall face below the lip is allowed to carry stones
        const top = r.y + r.s * r.sy * 1.2;
        if (top > rimH + 0.35) proud++;
      }
    }
  }
  assert.equal(proud, 0, "no proud rim slabs");
  const rocks = readFileSync("src/game/world3d/island/islandRocks.tsx", "utf8");
  assert.match(rocks, /isle:rim-cairn/);
  assert.match(rocks, /if \(q > 0\.72\) half \+= /);
  const terrain = readFileSync("src/game/world3d/lush/terrain.tsx", "utf8");
  assert.match(terrain, /bandWarm/);
  assert.match(terrain, /p\.wall > 0\.08/);
});

test("Run 288: Waystone Hollow is a real place just past the NE cut (flag only)", () => {
  const hub = readFileSync("src/game/world3d/fieldHub.ts", "utf8");
  assert.match(hub, /id: "ne",\n    name: "Waystone Hollow",\n    walkOut: true,/);
  const shape = readFileSync("src/game/world3d/waystoneShape.ts", "utf8");
  assert.match(shape, /export const ISLE_WAY = \{ x: 132\.6, z: 192\.9 \}/);
  assert.match(shape, /export const WAY = ISLAND_ON \? ISLE_WAY : WAY_HOME/);
  assert.match(shape, /ISLE_WAY_PATH/);
  const way = readFileSync("src/game/world3d/waystone.tsx", "utf8");
  assert.match(way, /export function onWaystone\(\)/);
  assert.match(way, /export function watchIsleWay\(\)/);
  assert.match(way, /ISLAND_ON && onSurface\(\) && inWayZone/);
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(canvas, /watchIsleWay\(\)/);
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /ISLE_WAY_PATH/);
  // With the flag off (this file's I.ISLAND_ON), the hollow stays in the far pocket.
  assert.equal(I.ISLAND_ON, false);
  // The island site is a short walk past the NE lip and does not sit on the far-realm coords.
  assert.ok(Math.hypot(132.6 - 123.3, 192.9 - 164.4) > 20 && Math.hypot(132.6 - 123.3, 192.9 - 164.4) < 45);
  const rocks = readFileSync("src/game/world3d/island/islandRocks.tsx", "utf8");
  assert.match(rocks, /flare into a soft delta/);
});

test("Run 289: Oldroot Cave mouth is a real place just past the NW cut (flag only)", () => {
  const hub = readFileSync("src/game/world3d/fieldHub.ts", "utf8");
  assert.match(hub, /id: "nw",\n    name: "Oldroot Cave",\n    walkOut: true,/);
  const shape = readFileSync("src/game/world3d/oldrootShape.ts", "utf8");
  assert.match(shape, /export const ISLE_MOUTH/);
  assert.match(shape, /x: -142\.6/);
  assert.match(shape, /z: 151\.6/);
  assert.match(shape, /ISLE_OLDROOT_PATH/);
  const realms = readFileSync("src/game/world3d/realms.ts", "utf8");
  assert.match(realms, /for \(const m of caveMouths\(\)\)/);
  assert.match(realms, /lastMouth/);
  const root = readFileSync("src/game/world3d/oldroot.tsx", "utf8");
  assert.match(root, /export function watchIsleOldroot\(\)/);
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(canvas, /watchIsleOldroot\(\)/);
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /isleOldrootPad/);
  assert.match(field, /ISLE_OLDROOT_PATH/);
  const way = readFileSync("src/game/world3d/waystone.tsx", "utf8");
  assert.match(way, /TMP_ISLE_GRASS/);
  // With the flag off (this file's I.ISLAND_ON), the Field mouth stays put.
  assert.equal(I.ISLAND_ON, false);
  // The island mouth sits a short walk past the NW lip and is not the Field mouth or the far interior.
  assert.ok(Math.hypot(-142.6 - -133.2, 151.6 - 141.1) > 10 && Math.hypot(-142.6 - -133.2, 151.6 - 141.1) < 25);
  assert.ok(Math.hypot(-142.6 - -86, 151.6 - -16) > 100);
  assert.ok(Math.hypot(-142.6 - 2400, 151.6 - 2400) > 1000);
});

test("Run 290: the island is on in the browser unless ?island=0 or a remembered off", () => {
  assert.equal(I.islandFlagFrom(null, null, false), false);
  assert.equal(I.islandFlagFrom(null, null, true), true);
  assert.equal(I.islandFlagFrom(null, "0", true), false);
  assert.equal(I.islandFlagFrom(null, "1", true), true);
  assert.equal(I.islandFlagFrom("0", "1", true), false);
  assert.equal(I.islandFlagFrom("1", "0", true), true);
  assert.equal(I.ISLAND_ON, false); // this file runs in node
  const src = readFileSync("src/game/world3d/island/islandShape.ts", "utf8");
  assert.match(src, /localStorage.setItem\("numera.island", "0"\)/);
  assert.match(src, /stored !== "0"/);
  const save = readFileSync("src/game/world3d/isleSave.ts", "utf8");
  assert.match(save, /export function remapIsleSave/);
  assert.match(save, /ISLE_WAY/);
  assert.match(save, /ISLE_SLED/);
  assert.match(save, /ISLE_GLADES/);
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /CAVE_FLOOR/);
  const saves = readFileSync("src/game/saves.ts", "utf8");
  assert.match(saves, /remapIsleSave/);
});


test("Run 336 ISLAND_SIZE: the island is huge (new lands W, SE, N) and the old island's inland ground is unchanged", () => {
  let land = 0, minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (let x = -6000; x <= 6000; x += 100) for (let z = -6000; z <= 6000; z += 100) if (I.coastQ(x, z) < 1) { land++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
  assert.ok(land * 0.01 > 20, `area ${land * 0.01} km2`);
  assert.ok(maxx - minx > 7500 && maxz - minz > 5500, "km across");
  // Each new land is real ground above the sea; the lake bed is under it.
  for (const id of ["greenwold", "sunreach", "frostreach"]) { const s = I.ISLE_SPOTS[id]; assert.ok(H(s.x, s.z) > I.SEA_Y + 3, id); }
  for (const L of I.LAKES) assert.ok(H(L.x, L.z) < I.SEA_Y - 4, "lake water");
  assert.ok(I.snowW(-150, 2450) > 0.9, "Frostreach is snowy");
});

test("NUM-147 WORLD_DOUBLE: playable land is doubled (~58 km²), connected, with hills, rocks, and varied woods in new lands", () => {
  let land = 0, minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (let x = -5000; x <= 7800; x += 100) {
    for (let z = -6000; z <= 5000; z += 100) {
      if (I.coastQ(x, z) < 1) {
        land++;
        minx = Math.min(minx, x);
        maxx = Math.max(maxx, x);
        minz = Math.min(minz, z);
        maxz = Math.max(maxz, z);
      }
    }
  }
  const km2 = land * 0.01;
  assert.ok(km2 >= 55 && km2 <= 62, `doubled area ${km2} km2`);
  assert.ok(maxx > 6800 && minz < -5000 && maxz > 4000, `bbox ${minx}..${maxx}, ${minz}..${maxz}`);
  // New lands have hills above sea level and varied woods.
  for (const [x, z] of [[5350, -350], [-650, -3750], [3060, 2660]]) {
    assert.ok(I.coastQ(x, z) < 0.7, `inland ${x},${z}`);
    assert.ok(H(x, z) > I.SEA_Y + 6, `dry hills ${x},${z}`);
  }
  const woods = I.islandNewWoods((x, z) => H(x, z), false);
  assert.ok(woods.length > 2000, `new woods ${woods.length}`);
  const kinds = new Set(woods.map((w) => w.kind));
  assert.ok(kinds.size >= 6, `varied tree kinds ${[...kinds].join(",")}`);
});
