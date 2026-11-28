// Run 330 REGION_FOES: island critters chase near home, stay leashed, and sit away from the waystones.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "rfoe-"));
const load = (src, name) => {
  writeFileSync(join(dir, name), ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, name)).href);
};
const R = await load("src/game/world3d/island/regionFoeRules.ts", "r.mjs");
const W = await load("src/game/world3d/island/waystoneRules.ts", "w.mjs");

test("Run 330: every island place has hoppers, none on top of a waystone", () => {
  for (const k of ["ember", "frost", "marsh", "dunes", "pine"]) assert.ok(R.REGION_FOES.filter((f) => f.kind === k).length >= 2, k);
  for (const f of R.REGION_FOES) for (const w of W.WAYSTONES) assert.ok(Math.hypot(f.x - w.x, f.z - w.z) > 20, `${f.kind} ${f.x},${f.z} near ${w.id}`);
});

test("Run 330: a hopper chases a nearby hero", () => {
  const home = R.REGION_FOES[0];
  const f = R.foeStart(home);
  const hx = home.x + 6, hz = home.z;
  const d0 = Math.hypot(hx - f.x, hz - f.z);
  for (let i = 0; i < 20; i++) R.foeStep(f, home, hx, hz, 0.05, () => 0.5);
  assert.ok(Math.hypot(hx - f.x, hz - f.z) < d0 - 1);
});

test("Run 330: a hopper never strays past its leash and ignores a far hero", () => {
  const home = R.REGION_FOES[3];
  const f = R.foeStart(home);
  let s = 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2000; i++) R.foeStep(f, home, home.x + 200, home.z, 0.05, rnd);
  assert.ok(Math.hypot(f.x - home.x, f.z - home.z) <= R.FOE_LEASH_R + 1e-6);
  assert.ok(Math.hypot(f.x - home.x, f.z - home.z) <= R.FOE_WANDER_R + 1);
});

test("Run 330: hop arc stays low and lands", () => {
  let max = 0;
  for (let h = 0; h < 10; h += 0.01) max = Math.max(max, R.hopY(h));
  assert.ok(max > 0.3 && max <= 0.46);
  assert.equal(R.hopY(Math.PI * 0.9), 0);
});

test("Run 337: a tongue flick extends then retracts, and is long enough to reach past a touch", () => {
  assert.equal(R.tongueReach(0), 0);
  assert.equal(R.tongueReach(R.TONGUE_FLICK), 0);
  const mid = R.tongueReach(R.TONGUE_FLICK * 0.4);
  assert.ok(mid >= R.TONGUE_MAX - 1e-6, `peak ${mid}`);
  assert.ok(mid > R.FOE_TOUCH_R, "tongue reaches farther than a body bump");
  assert.ok(R.tongueReach(R.TONGUE_FLICK * 0.2) > 0.4);
  assert.ok(R.tongueReach(R.TONGUE_FLICK * 0.8) > 0.2);
});
