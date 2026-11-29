// Run 330 VOLCANO: Ember Peak shape, lava pools, lava sting zones and the capped hot-vent lift (pure math).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "volcano-"));
writeFileSync(join(dir, "islandShape.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const I = await import(pathToFileURL(join(dir, "islandShape.mjs")).href);
const V = I.VOLCANO;

test("Run 330: Ember Peak is a tall cone in the NW corner with a crater and a lava lake in it", () => {
  assert.ok(V.x < -600 && V.z > 600, "north-west corner");
  const rim = Math.max(...[0, 1, 2, 3, 4, 5].map((i) => I.islandMacro(V.x + Math.cos(i) * V.crater, V.z + Math.sin(i) * V.crater)));
  const floor = I.islandMacro(V.x, V.z);
  assert.ok(rim > 150, `rim ${rim}`);
  assert.ok(floor < rim - 10, "crater bowl");
  assert.ok(I.craterLakeY() > floor && I.craterLakeY() < rim, "lake sits in the bowl");
  assert.ok(I.islandMacro(V.x + 200, V.z - 200) < rim - 40, "slopes fall away");
});

test("Run 330: lava pools sit on land, flat, with their surface just under the rim", () => {
  for (const p of I.LAVA_POOLS) {
    assert.ok(I.coastQ(p.x, p.z) < 0.86, "inland, off the beach");
    const s = I.poolSurfY(p);
    for (let a = 0; a < 6.28; a += 0.5) assert.ok(I.islandMacro(p.x + Math.cos(a) * p.r * 0.95, p.z + Math.sin(a) * p.r * 0.95) > s, "rim above lava");
    assert.ok(I.islandMacro(p.x, p.z) < s, "bowl floor under lava");
    assert.ok(I.lavaAt(p.x, p.z), "pool centre is lava");
  }
  assert.equal(I.lavaAt(V.x + 120, V.z + 300), null);
  assert.equal(I.lavaAt(0, 0), null, "heartland never lava");
});

test("Run 330: hot vents lift only over lava and fade to zero at the cap height", () => {
  const p = I.LAVA_POOLS[0];
  const s = I.poolSurfY(p);
  const surf = (x, z) => (Math.hypot(x - p.x, z - p.z) < 0.5 ? s : I.islandMacro(x, z) + 1);
  assert.ok(I.ventLift(p.x, s + 3, p.z, surf) > 10, "strong lift low over the pool");
  assert.ok(I.ventLift(p.x, s + I.VENT_CAP_POOL * 0.8, p.z, surf) < I.ventLift(p.x, s + 3, p.z, surf), "weaker higher up");
  assert.equal(I.ventLift(p.x, s + I.VENT_CAP_POOL + 1, p.z, surf), 0, "nothing past the cap");
  assert.equal(I.ventLift(p.x + 60, s + 3, p.z + 60, surf), 0, "nothing away from vents");
  const lake = I.craterLakeY();
  assert.ok(I.ventLift(V.x, lake + 5, V.z, surf) > 10, "crater lifts too");
  assert.equal(I.ventLift(V.x, lake + I.VENT_CAP_CRATER + 1, V.z, surf), 0);
});

test("Run 330: no grass, pines or snow on the volcano; ash paint instead", () => {
  const y = I.islandMacro(V.x + 150, V.z - 100);
  assert.ok(I.islandLush(V.x + 150, V.z - 100, y) < 0.05);
  const pt = I.islandPaint(V.x + 150, V.z - 100, y, 0.3);
  assert.ok(pt.ash > 0.9 && pt.snow < 0.01);
  assert.ok(!I.islandPines(I.islandMacro, true).some((t) => Math.hypot(t.x - V.x, t.z - V.z) < V.r * 0.9));
});

test("Run 334 VOLCANO_LOOK: crags stand clear of lava, block the hero, and some sides stay walkable", () => {
  const crags = I.volcanoCrags();
  assert.ok(crags.length >= 10, `crags ${crags.length}`);
  for (const c of crags) {
    assert.equal(I.lavaAt(c.x, c.z), null, "no crag in lava");
    assert.ok(Math.hypot(c.x - V.x, c.z - V.z) < V.r, "on the volcano");
    assert.ok(I.collideVolcanoCrags(c.x + 0.1, c.z), "solid");
  }
  assert.equal(I.collideVolcanoCrags(0, 0), null);
  // At least a quarter of the radial lines up the cone have no cliff steeper than the walk limit.
  let ok = 0, n = 0;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
    n++;
    let worst = 0;
    for (let d = V.r; d > V.crater + 2; d -= 1.5) {
      const h0 = I.islandMacro(V.x + Math.cos(a) * d, V.z + Math.sin(a) * d);
      const h1 = I.islandMacro(V.x + Math.cos(a) * (d - 1.5), V.z + Math.sin(a) * (d - 1.5));
      worst = Math.max(worst, (h1 - h0) / 1.5);
    }
    if (worst < 1.6) ok++;
  }
  assert.ok(ok >= n / 4, `walkable sides ${ok}/${n}`);
});

test("Run 334 VOLCANO_LOOK: rock next to lava is scorched; far rock is not", () => {
  const f = I.LAVA_FLOWS[0];
  const d = 150;
  const a = I.lavaFlowAngle(f, d);
  assert.ok(I.lavaHeat(V.x + Math.cos(a) * d, V.z + Math.sin(a) * d) > 0.9);
  assert.equal(I.lavaHeat(V.x + 600, V.z), 0);
  assert.ok(I.lavaFlowHalf(V.crater + 5, f) < I.lavaFlowHalf(f.end - 10, f), "thin drip at the top, wide at the bottom");
});

test("Run 335 HOPPER_LOOK: Cinder Hoppers live on the volcano's ash, clear of lava; two per place, spread out", async () => {
  writeFileSync(join(dir, "foes.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/regionFoeRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText);
  const R = await import(pathToFileURL(join(dir, "foes.mjs")).href);
  for (const f of R.REGION_FOES.filter((f) => f.kind === "ember")) {
    assert.ok(I.volcanoW(f.x, f.z) > 0.9, "on ash");
    for (const p of I.LAVA_POOLS) assert.ok(Math.hypot(f.x - p.x, f.z - p.z) > p.r + R.FOE_LEASH_R, "lava out of reach");
  }
  for (const k of ["ember", "frost", "marsh", "dunes", "pine"]) {
    const list = R.REGION_FOES.filter((f) => f.kind === k);
    assert.equal(list.length, 2, k);
    assert.ok(Math.hypot(list[0].x - list[1].x, list[0].z - list[1].z) > 80, `${k} spread out`);
  }
});

test("Run 337 VOLCANO_DRIP: lava pours off the crater lip and off real banded ledges", () => {
  const lips = I.lavaDripLips();
  assert.ok(lips.length >= 12, `lips ${lips.length}`);
  let rim = 0, ledge = 0;
  for (const d of lips) {
    const dist = Math.hypot(d.x - V.x, d.z - V.z);
    assert.ok(dist < V.r, "on the volcano");
    assert.ok(d.h >= 1.7 && d.h <= 3.8, `h ${d.h}`);
    assert.ok(d.w > 0.6 && d.w < 11, `w ${d.w}`); // Run 341 WIDE_LAVA: rivers are ~2.5x wider
    assert.ok(I.lavaHeat(d.x, d.z) > 0.5, "on a flow");
    if (dist < V.crater + 8) rim++;
    else ledge++;
  }
  assert.ok(rim >= 5, `crater overflows ${rim}`);
  assert.ok(ledge >= 6, `banded ledges ${ledge}`);
});

test("Run 338: Ember Peak waystone stands on the ash, clear of lava and hoppers", async () => {
  writeFileSync(join(dir, "way.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/waystoneRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText);
  writeFileSync(join(dir, "foes2.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/regionFoeRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText);
  const W = await import(pathToFileURL(join(dir, "way.mjs")).href);
  const R = await import(pathToFileURL(join(dir, "foes2.mjs")).href);
  const ember = W.WAYSTONES.find((w) => w.id === "ember");
  assert.ok(ember, "ember stone");
  assert.ok(I.volcanoW(ember.x, ember.z) > 0.9, "on ash");
  assert.equal(I.lavaAt(ember.x, ember.z), null, "not in lava");
  for (const p of I.LAVA_POOLS) assert.ok(Math.hypot(ember.x - p.x, ember.z - p.z) > p.r + 8, "clear of lava pools");
  for (const f of R.REGION_FOES.filter((f) => f.kind === "ember")) {
    assert.ok(Math.hypot(ember.x - f.x, ember.z - f.z) >= 20, "clear of hoppers");
  }
});

test("Run 347 FAR_DRIP: hanging pours thicken with distance; drops grow around their own origin", () => {
  const art = readFileSync("src/game/world3d/island/volcanoArt.tsx", "utf8");
  // Same two merged meshes, no extra draw: thicken hanging lava from a mid / player distance (starts ~8 m).
  assert.match(art, /smoothstep\(8\.0, 40\.0, vDist\) \* 1\.2/);
  assert.match(art, /col \*= 1\.0 \+ 0\.75 \* smoothstep\(8\.0, 50\.0, vDist\)/);
  // Falling drops used to scale xz about the world origin (which is nowhere near Ember Peak).
  assert.match(art, /attribute vec3 aOrigin/);
  assert.match(art, /origin\.push\(x0, y0, z0\)/);
  assert.match(art, /g\.setAttribute\("aOrigin"/);
  assert.match(art, /float grow = 1\.0 \+ smoothstep\(8\.0, 40\.0, dist\) \* 4\.5/);
  assert.match(art, /fallen \+ rel \* grow/);
  assert.doesNotMatch(art, /p\.xz \*= 1\.0 \/ sqrt\(stretch\)/);
  // Still one drip mesh + one drop mesh; low tier still halves the drop count.
  assert.match(art, /const per = lite \? 1 : 2/);
  assert.match(art, /<mesh geometry=\{drips\}/);
  assert.match(art, /<mesh geometry=\{drops\}/);
});

test("Run 348 HEAT_SHIMMER: heat columns stay warm orange and fade, never pale white beams", () => {
  const art = readFileSync("src/game/world3d/island/volcanoArt.tsx", "utf8");
  const vs = art.slice(art.indexOf("const HEAT_VS"), art.indexOf("const HEAT_FS"));
  const fs = art.slice(art.indexOf("const HEAT_FS"), art.indexOf("function heatGeo"));
  // No pale cream/white at the top of the column (that read as sky beams).
  assert.doesNotMatch(fs, /1\.0, 0\.86, 0\.66/);
  assert.match(fs, /Run 348 HEAT_SHIMMER/);
  assert.match(fs, /vec3\(1\.0, 0\.36, 0\.04\)/);
  assert.match(fs, /vec3\(1\.0, 0\.5, 0\.1\)/);
  // Soft haze + ripples, lower intensity, real alpha (not opaque additive shafts).
  assert.match(fs, /shimmer/);
  assert.match(fs, /\* 0\.16 \* vFar/);
  assert.match(fs, /gl_FragColor = vec4\(col \* a, a\)/);
  // Distance fade starts sooner; a faint rising wobble, same column height.
  assert.match(vs, /smoothstep\(160\.0, 640\.0, -mvPosition\.z\)/);
  assert.match(vs, /sin\(uTime/);
  assert.match(art, /h: VENT_CAP_CRATER/);
  assert.match(art, /h: VENT_CAP_POOL/);
  // Pours and strands hang a little further so they read from a standing player view.
  assert.match(art, /lip.h \* 1\.35/);
  assert.match(art, /lip.h \* \(1\.05 \+ 0\.4 \* vh/);
});
