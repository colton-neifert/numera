// Run 329 ROUND_CITY: Ringhold, the round walled city east of the ridge (pure data + collision checks).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "city-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "cityShape.mjs"), tx("src/game/world3d/cityShape.ts"));
const C = await import(pathToFileURL(join(dir, "cityShape.mjs")).href);
const read = (p) => readFileSync(p, "utf8");

function corners(h) {
  const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
  const out = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lx = (sx * h.w) / 2, lz = (sz * h.d) / 2;
    out.push({ x: h.x + lz * fx + lx * fz, z: h.z + lz * fz - lx * fx });
  }
  return out;
}
function insideBox(h, p, shrink = 0.05) {
  const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
  const rx = p.x - h.x, rz = p.z - h.z;
  const along = rx * fx + rz * fz, side = rx * fz - rz * fx;
  return Math.abs(along) < h.d / 2 - shrink && Math.abs(side) < h.w / 2 - shrink;
}
/** Walk from a to b in 0.25 m steps through collideCity; returns where he ended up. */
function walk(a, b, steps = 2000) {
  let x = a.x, z = a.z;
  for (let i = 0; i < steps; i++) {
    const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz);
    if (d < 0.3) break;
    const nx = x + (dx / d) * 0.25, nz = z + (dz / d) * 0.25;
    const c = C.collideCity(nx, nz);
    x = c ? c.x : nx;
    z = c ? c.z : nz;
  }
  return { x, z };
}

test("Ringhold is a real circle with lots of houses, all inside the wall and not overlapping", () => {
  const H = C.cityHouses();
  assert.ok(H.length >= 90, `tons of houses (${H.length})`);
  for (const h of H) {
    for (const p of corners(h)) assert.ok(Math.hypot(p.x - C.CITY.x, p.z - C.CITY.z) < C.WALL_IN - 0.3, `${h.id} inside the wall`);
    assert.ok(Math.hypot(h.x - C.CITY.x, h.z - C.CITY.z) > C.PLAZA_R, `${h.id} off the plaza`);
  }
  for (const h of H) for (const q of H) {
    if (h === q || Math.hypot(h.x - q.x, h.z - q.z) > 12) continue;
    for (const p of corners(q)) assert.ok(!insideBox(h, p, 0.1), `${q.id} corner inside ${h.id}`);
  }
  assert.ok(new Set(H.map((h) => h.id)).size === H.length);
  assert.equal(C.GATES.length, 2);
  assert.doesNotMatch(C.CITY_NAME, /veyr/i);
});

test("both gates are open lanes you can walk (or ride) through to the fountain", () => {
  for (const g of C.GATES) {
    const far = { x: C.CITY.x + Math.sin(g.a) * (C.APRON_R + 10), z: C.CITY.z + Math.cos(g.a) * (C.APRON_R + 10) };
    const plaza = { x: C.CITY.x + Math.sin(g.a) * (C.FOUNTAIN_R + 3), z: C.CITY.z + Math.cos(g.a) * (C.FOUNTAIN_R + 3) };
    const end = walk(far, plaza);
    assert.ok(Math.hypot(end.x - plaza.x, end.z - plaza.z) < 0.5, `${g.id} gate: reached the plaza (${end.x.toFixed(1)}, ${end.z.toFixed(1)})`);
    const back = walk(plaza, far);
    assert.ok(Math.hypot(back.x - far.x, back.z - far.z) < 0.5, `${g.id} gate: walked back out`);
  }
});

test("the wall is solid everywhere else (no way in over the fields)", () => {
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2 + 0.07;
    if (C.GATES.some((g) => Math.abs(C.angDiff(a, g.a)) < 0.3)) continue;
    const out = { x: C.CITY.x + Math.sin(a) * (C.CITY_R + 12), z: C.CITY.z + Math.cos(a) * (C.CITY_R + 12) };
    const tgt = { x: C.CITY.x + Math.sin(a) * (C.WALL_IN - 2), z: C.CITY.z + Math.cos(a) * (C.WALL_IN - 2) };
    const end = walk(out, tgt, 200);
    assert.ok(Math.hypot(end.x - C.CITY.x, end.z - C.CITY.z) > C.WALL_OUT, `blocked at angle ${a.toFixed(2)}`);
  }
});

test("the ring roads go all the way round without getting stuck", () => {
  for (const rr of C.RING_ROADS) {
    const r = (rr.r0 + rr.r1) / 2;
    let x = C.CITY.x + Math.sin(0.1) * r, z = C.CITY.z + Math.cos(0.1) * r;
    for (let k = 1; k <= 60; k++) {
      const a = 0.1 + (k / 60) * Math.PI * 2;
      const e = walk({ x, z }, { x: C.CITY.x + Math.sin(a) * r, z: C.CITY.z + Math.cos(a) * r }, 200);
      x = e.x;
      z = e.z;
    }
    const a = 0.1 + Math.PI * 2;
    assert.ok(Math.hypot(x - (C.CITY.x + Math.sin(a) * r), z - (C.CITY.z + Math.cos(a) * r)) < 1, `ring r ${r}`);
  }
});

test("enterable houses are wired into HOUSES and their doors are reachable from the street", () => {
  const E = C.cityEnterHouses();
  assert.ok(E.length >= 5);
  for (const h of E) {
    assert.equal(h.kit, "town");
    const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    const spot = { x: h.x + fx * (h.d / 2 + 0.45), z: h.z + fz * (h.d / 2 + 0.45) };
    assert.equal(C.collideCity(spot.x, spot.z), null, `${h.id} door step is clear`);
  }
  assert.match(read("src/game/world3d/house.tsx"), /\.\.\.cityEnterHouses\(\)/);
});

test("paved floor: no grass inside, flat ground, roads to both gates, away from the Far Tower", () => {
  for (let k = 0; k < 200; k++) {
    const a = k * 2.399, r = Math.sqrt(k / 200) * (C.WALL_IN - 0.5);
    const x = C.CITY.x + Math.sin(a) * r, z = C.CITY.z + Math.cos(a) * r;
    assert.ok(C.cityGroundCut(x, z));
    assert.equal(C.cityFlatten(x, z, 7), C.CITY_Y);
  }
  assert.ok(!C.cityGroundCut(C.CITY.x + 120, C.CITY.z));
  assert.equal(C.cityFlatten(C.CITY.x + 200, C.CITY.z, 7), 7);
  assert.ok(Math.hypot(C.CITY.x - -188, C.CITY.z - -12) > 400, "Far Tower clearing untouched");
  const field = read("src/game/world3d/field.ts");
  assert.match(field, /cityFlatten\(x, z, y\)/);
  assert.match(field, /roads to Ringhold's gates/);
  assert.match(read("src/game/world3d/lush/grid.ts"), /cityGroundCut\(x, z\)/);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /collideCity\(x, z\)/);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /<RoundCity \/>/);
});
