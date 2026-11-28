// Run 330 WAYSTONES: wake by touch, travel only between woken stones, saves without any stones still load.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "way-"));
writeFileSync(join(dir, "r.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/waystoneRules.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const R = await import(pathToFileURL(join(dir, "r.mjs")).href);

test("Run 330: one waystone per region, unique ids, far apart, no banned names", () => {
  const ids = new Set(R.WAYSTONES.map((w) => w.id));
  assert.equal(ids.size, R.WAYSTONES.length);
  assert.ok(R.WAYSTONES.length >= 8);
  for (const a of R.WAYSTONES) {
    assert.ok(!/veyr/i.test(a.name));
    for (const b of R.WAYSTONES) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 60, `${a.id}/${b.id}`);
  }
});

test("Run 330: old saves have no woken stones and no travel", () => {
  assert.deepEqual(R.wokenIds(undefined), []);
  assert.deepEqual(R.wokenIds({ templePlan8: 1 }), []);
  assert.deepEqual(R.destinations("oakstead", {}), []);
});

test("Run 330: travel only from a woken stone, only to other woken stones", () => {
  const q = { [R.wayKey("oakstead")]: 1, [R.wayKey("ember")]: 1, [R.wayKey("dunes")]: 1 };
  assert.deepEqual(R.destinations("oakstead", q).map((w) => w.id).sort(), ["dunes", "ember"]);
  assert.deepEqual(R.destinations("marsh", q), [], "standing at a sleeping stone");
  assert.deepEqual(R.destinations(null, q), []);
});

test("Run 330: you arrive beside the stone, not inside it", () => {
  for (const w of R.WAYSTONES) {
    const a = R.arriveAt(w);
    const d = Math.hypot(a.x - w.x, a.z - w.z);
    assert.ok(d > R.WAY_TOUCH_R - 0.01 || d >= 4, w.id);
    assert.equal(R.stoneNear(a.x, a.z, R.WAY_NEAR_R)?.id, w.id, "the Travel button is right there when you land");
  }
});

test("Run 338: the map lets you travel to any woken stone, even when you are not standing at one", () => {
  const q = { [R.wayKey("oakstead")]: 1, [R.wayKey("ember")]: 1, [R.wayKey("dunes")]: 1 };
  assert.deepEqual(R.mapDestinations(q).map((w) => w.id).sort(), ["dunes", "ember", "oakstead"]);
  assert.deepEqual(R.mapDestinations({}), []);
  assert.deepEqual(R.mapDestinations(undefined), []);
});
