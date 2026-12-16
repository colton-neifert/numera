import assert from "node:assert/strict";
import { describe, it } from "node:test";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Transpile the pure modules (extensionless imports) into a temp dir.
const dir = mkdtempSync(join(tmpdir(), "wmap-"));
const out = (src, name, fix = (x) => x) => {
  writeFileSync(
    join(dir, name),
    fix(ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText),
  );
};
out("src/game/world3d/island/waystoneRules.ts", "waystoneRules.mjs");
out("src/game/worldMapRules.ts", "worldMapRules.mjs", (x) => x.replace(/["']\.\/world3d\/island\/waystoneRules["']/, '"./waystoneRules.mjs"'));
out("src/game/padMap.ts", "padMap.mjs");
const { MAP_BOUNDS, canOpenMap, mapMarkers, mapStations, stationNearCursor, worldToMap } = await import(pathToFileURL(join(dir, "worldMapRules.mjs")).href);
const { WAYSTONES } = await import(pathToFileURL(join(dir, "waystoneRules.mjs")).href);
const { PAD, emptySample, freshHolds, mapPadFrame } = await import(pathToFileURL(join(dir, "padMap.mjs")).href);

function sample(buttons = {}, axes = [0, 0, 0, 0]) {
  const pressed = [];
  for (const [k, v] of Object.entries(buttons)) pressed[PAD[k]] = v;
  return { connected: true, buttons: pressed, axes };
}
const idle = () => sample();

describe("NUM-54 View map: pad toggle", () => {
  it("View (button 8) in the field asks for the map, not the old camera align", () => {
    const t = mapPadFrame(idle(), sample({ VIEW: true }), "field", 100, freshHolds(), false);
    assert.deepEqual(t.actions.filter((a) => a.type === "map" || a.type === "camAlign"), [{ type: "map" }]);
  });
  it("holding View does not repeat", () => {
    const t = mapPadFrame(sample({ VIEW: true }), sample({ VIEW: true }), "field", 200, freshHolds(), false);
    assert.equal(t.actions.filter((a) => a.type === "map").length, 0);
  });
  it("while the map is open, View or B closes it and A travels", () => {
    for (const b of ["VIEW", "B", "MENU"]) {
      const t = mapPadFrame(idle(), sample({ [b]: true }), "menu", 100, freshHolds(), false, false, true);
      assert.deepEqual(t.actions, [{ type: "map" }], b);
    }
    const a = mapPadFrame(idle(), sample({ A: true }), "menu", 100, freshHolds(), false, false, true);
    assert.deepEqual(a.actions, [{ type: "mapGo" }]);
  });
  it("while the map is open the sticks and D-pad move the cursor and the hero does not move", () => {
    const t = mapPadFrame(idle(), sample({ LEFT: true }, [-0.8, 0.5, 1, 1]), "menu", 100, freshHolds(), false, false, true);
    const mv = t.actions.find((a) => a.type === "mapMove");
    assert.ok(mv && mv.x === -0.8 && mv.y === 0.5);
    assert.deepEqual(t.move, { steer: 0, throttle: 0 });
    assert.equal(t.actions.some((a) => a.type === "nav" || a.type === "jump"), false);
    const d = mapPadFrame(idle(), sample({ DOWN: true }), "menu", 100, freshHolds(), false, false, true);
    assert.deepEqual(d.actions.find((a) => a.type === "mapMove"), { type: "mapMove", x: 0, y: 1 });
  });
  it("View does nothing new in menus (map closed)", () => {
    const t = mapPadFrame(idle(), sample({ VIEW: true }), "menu", 100, freshHolds(), false);
    assert.equal(t.actions.some((a) => a.type === "map"), false);
  });
  it("emptySample exists", () => {
    assert.equal(emptySample().connected, false);
  });
});

describe("NUM-54 View map: awakened stations and spoiler-free markers", () => {
  it("no stations before any is awakened", () => {
    assert.deepEqual(mapStations({}), []);
    assert.deepEqual(mapStations(undefined), []);
  });
  it("only awakened stations show", () => {
    const q = { "way:oakstead": 1, "way:frost": 1, "way:marsh": 0 };
    assert.deepEqual(mapStations(q).map((s) => s.id).sort(), ["frost", "oakstead"]);
  });
  it("markers are only awakened stations and the hero, whatever else the quests hold", () => {
    const q = { "way:beach": 1, dungeonFound: 1, bossBeaten: 1, malverakSeen: 1, castleOpen: 1, keepFound: 1 };
    const m = mapMarkers(q, { x: 10, z: 20, yaw: 0.3 });
    assert.deepEqual(m.map((x) => x.kind), ["station", "hero"]);
    assert.equal(m[0].id, "beach");
    const text = JSON.stringify(m).toLowerCase();
    for (const bad of ["dungeon", "boss", "malverak", "castle", "keep"]) assert.equal(text.includes(bad), false, bad);
  });
  it("the cursor only picks awakened stations", () => {
    const q = { "way:oakstead": 1 };
    const oak = WAYSTONES.find((w) => w.id === "oakstead");
    const ring = WAYSTONES.find((w) => w.id === "ringhold");
    assert.equal(stationNearCursor(mapStations(q), oak.x + 50, oak.z, 260)?.id, "oakstead");
    assert.equal(stationNearCursor(mapStations(q), ring.x, ring.z, 260), null);
    assert.equal(stationNearCursor(mapStations({}), oak.x, oak.z, 260), null);
  });
  it("the whole island fits the map, north (-z) at the top", () => {
    for (const w of WAYSTONES) {
      const { u, v } = worldToMap(w.x, w.z);
      assert.ok(u > 0 && u < 1 && v > 0 && v < 1, w.id);
    }
    assert.ok(worldToMap(0, -1000).v < worldToMap(0, 1000).v);
    assert.ok(worldToMap(1000, 0).u > worldToMap(-1000, 0).u);
    assert.ok(MAP_BOUNDS.x0 < -4000 && MAP_BOUNDS.x1 > 3400 && MAP_BOUNDS.z0 < -1900 && MAP_BOUNDS.z1 > 3100);
  });
  it("the map opens only in calm play", () => {
    assert.equal(canOpenMap({}), true);
    assert.equal(canOpenMap({ paused: true }), false);
    assert.equal(canOpenMap({ talking: true }), false);
    assert.equal(canOpenMap({ cine: {} }), false);
    assert.equal(canOpenMap({ dungeon: true }), false);
  });
});
