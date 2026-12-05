// Run 177 DUNGEON_GRAPH: Cinder Pit / Reed Crypt room graphs diverge from the old flat hall.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "jewel-"));
mkdirSync(join(dir, "w"));
const tr = (src, out, fix = (s) => s) =>
  writeFileSync(
    join(dir, out),
    fix(
      ts.transpileModule(readFileSync(src, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
      }).outputText,
    ),
  );
tr("src/game/world3d/dungeonLayout.ts", "w/dungeonLayout.mjs");
tr("src/game/world3d/jewelGraph.ts", "w/jewelGraph.mjs", (s) =>
  s.replace('"./dungeonLayout"', '"./dungeonLayout.mjs"').replace(/import type .*?;\n/, ""),
);
const d = await import(pathToFileURL(join(dir, "w/dungeonLayout.mjs")).href);
const j = await import(pathToFileURL(join(dir, "w/jewelGraph.mjs")).href);

test("Cinder Pit room graph: forge alcove + narrow fire bridge choke", () => {
  assert.equal(d.CRATER_SHAPE.length, d.FIRE_ROOMS);
  assert.ok(d.CRATER_SHAPE[3].west > 0, "bowl hall has west forge alcove");
  assert.equal(d.CRATER_SHAPE[7].halfW, 11, "fire bridge is a narrow choke");
  assert.ok(d.CRATER_SHAPE[2].halfW >= 32, "climb balcony still fits in room 2");
  const walls = d.craterWalls();
  assert.ok(walls.length > 20);
  const span = d.dungeonSpan("crater");
  assert.ok(span.x > 48, "forge alcove pushes past hall half");
});

test("Reed Crypt room graph: east dock + wide current room", () => {
  assert.equal(d.MARSH_SHAPE.length, 12);
  assert.ok(d.MARSH_SHAPE[1].east > 0, "floating path has east dock");
  assert.ok(d.MARSH_SHAPE[4].halfW >= 36, "current room is wide");
  const walls = d.marshWalls();
  assert.ok(walls.length > 20);
});

test("reed lanes pull opposite ways", () => {
  const west = j.reedFlow(j.REED_LANES[0].x, j.REED_Z);
  const east = j.reedFlow(j.REED_LANES[1].x, j.REED_Z);
  assert.ok(west && west.vz < 0, "west lane pulls north (−Z)");
  assert.ok(east && east.vz > 0, "east lane pulls south (+Z)");
  assert.equal(j.reedFlow(0, j.REED_Z), null, "deck has no current");
});

test("reed deck is one step up from the swim lanes", () => {
  const STEP = 0.85;
  const POOL_BED = -0.78;
  assert.ok(j.REED_DECK.top - POOL_BED < STEP, "swim → deck must be under the hero step limit");
  assert.ok(j.REED_DECK.top >= 0, "deck is not below the hall floor");
});

test("Magma chicane + reed channel + root weave partitions exist", () => {
  assert.equal(j.jewelPartWalls("crater").length, 4);
  assert.ok(j.jewelHoles("crater").length >= 4, "cross gaps + magma trench + fire bridge lake");
  assert.ok(j.jewelLavaPools("crater").length >= 6);
  assert.ok(j.onBridgeStrip(0, j.BRIDGE_Z - 8));
  assert.equal(j.onBridgeStrip(9.5, j.BRIDGE_Z - 8), false);
  assert.ok(j.onMagmaPad(j.MAGMA_PADS[0].x, j.MAGMA_PADS[0].z));
  assert.equal(j.onMagmaPad(0, 0), false);
  assert.ok(j.jewelPartWalls("marsh").length >= 4);
  assert.equal(j.jewelHoles("marsh").length, 2);
  assert.equal(j.weavePartWalls().length, 7, "root weave stubs + trunk + vine buttress");
  assert.equal(j.canopyPartWalls().length, 5, "4 trunks + center hedge");
  assert.ok(j.jewelPartWalls("cavern").length >= 12, "root weave + vine buttress + canopy trunks");
  assert.equal(j.WEAVE_MARKS.length, 3);
  assert.equal(j.WEAVE_ROOM, 3);
  for (const m of j.WEAVE_MARKS) for (const w of j.weavePartWalls()) assert.ok(Math.abs(m.x - w.x) > w.w / 2 || Math.abs(m.z - w.z) > w.d / 2, `weave mark (${m.x},${m.z}) is inside a root wall`);
  assert.equal(j.VINE_HI.rise, 3.25);
  assert.ok(j.VINE_CHEST.y >= 3);
  assert.equal(j.CANOPY_ROOM, 8);
  assert.equal(j.CANOPY_BRIDGES.length, 2);
  assert.equal(j.CANOPY_TRUNKS.length, 4);
});

test("Sun Hollow Vine Climb ledge sits in the east heart fork", () => {
  assert.ok(j.VINE_HI.x0 > 8 && j.VINE_HI.x1 < 20, "ledge on east fork");
  assert.ok(j.VINE_MID.rise < j.VINE_HI.rise, "mid step below high ledge");
  assert.ok(j.VINE_LAD.x < j.VINE_HI.x0 + 0.2, "vine ladder on west face");
  assert.equal(j.VINE_CHEST.y, j.VINE_HI.rise);
});

test("Canopy Walk bridges are mantle-height twin spans", () => {
  for (const b of j.CANOPY_BRIDGES) {
    assert.ok(b.top > 0.75 && b.top < 2.0, "mantle / low grab height");
    assert.ok(b.hz > 10, "long span between trunks");
  }
  assert.ok(j.CANOPY_TRUNKS.every((t) => Math.abs(Math.abs(t.z - j.CANOPY_Z) - 14.2) < 0.01));
});

test("Sun Hollow mid-path room graph: weave den / pad terrace / tight Three Suns / bow dais", () => {
  assert.equal(d.CAVERN_SHAPE[3].halfW, 28, "root weave den is wide");
  assert.equal(d.CAVERN_SHAPE[4].halfW, 24, "pad terrace");
  assert.equal(d.CAVERN_SHAPE[5].halfW, 18, "Three Suns is tight");
  assert.equal(d.CAVERN_SHAPE[6].halfW, 26, "bow dais");
  assert.ok(d.cavernWalls().length > 20);
});

test("Stone Crossing gaps fill when a block covers them", () => {
  assert.equal(j.CROSS_ROOM, 1);
  assert.equal(j.CROSS_GAPS.length, 2);
  assert.ok(j.jewelHoles("crater").length >= 4, "cross gaps + trench + bridge");
  const g0 = j.CROSS_GAPS[0];
  assert.equal(j.onCrossingFill(g0.x, g0.z, []), false, "empty gap is not safe");
  assert.ok(j.onCrossingFill(g0.x, g0.z, [{ x: g0.x, z: g0.z }]), "block on gap fills it");
  assert.equal(j.onCrossingFill(0, j.CROSS_Z, [{ x: g0.x, z: g0.z }]), false, "off-gap is not a fill");
  assert.ok(j.inCrossingGap(g0.x, g0.z));
});

test("Stone Crossing polish marks + start pads match gap colours", () => {
  assert.ok(j.CROSS_MARKS.length >= 4, "path chevrons toward plates");
  assert.equal(j.CROSS_STARTS.length, 2);
  assert.equal(j.CROSS_STARTS[0].color, j.CROSS_GAPS[0].color);
  assert.equal(j.CROSS_STARTS[1].color, j.CROSS_GAPS[1].color);
  assert.ok(j.CROSS_MARKS.every((m) => j.CROSS_GAPS.some((g) => g.color === m.color)));
});

test("jewel halfW helper matches shapes", () => {
  assert.equal(d.jewelHalfW("crater", 7), 11);
  assert.equal(d.jewelHalfW("marsh", 1), 32);
  assert.equal(d.jewelHalfW("cavern", 0), 18);
  assert.equal(d.jewelHalfW("grove", 0), null);
});
