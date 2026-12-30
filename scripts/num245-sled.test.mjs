// NUM-245: bombs are gone. Cracked / weak things break with 3 weapon hits or one spear-flurry strike,
// and the old bomb buttons (keyboard B, gamepad LB) hold the shield.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "num245-smash-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const built = new Set();
function build(file) {
  file = resolve(file);
  if (!existsSync(file)) file += ".ts";
  const name = basename(file, ".ts") + ".mjs";
  if (built.has(name)) return "./" + name;
  built.add(name);
  let js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/from\s+["']([^"']+)["']/g, (whole, spec) => {
    if (spec === "three") return 'from "' + pathToFileURL(join(root, "node_modules/three/build/three.module.js")).href + '"';
    if (spec.startsWith("three/")) return 'from "' + pathToFileURL(join(root, "node_modules", spec)).href + '"';
    if (spec.startsWith(".")) return 'from "' + build(resolve(dirname(file), spec)) + '"';
    return whole;
  });
  writeFileSync(join(dir, name), js);
  return "./" + name;
}
const load = (name) => import(pathToFileURL(join(dir, build(join(root, "src/game", name)))).href);
const C = await load("sledCombo.ts");
const S = await load("world3d/freeSled.ts");
const { live } = await load("world3d/live.ts");
const world = (h = () => 0, collide = (x, z) => ({ x, z })) => ({ ground: (x, z) => h(x, z), collide });
function reset(w) {
  Object.assign(live, { x: 0, z: 0, y: w.ground(0, 0, 0), yaw: 0, speed: 0, grounded: true, hasShield: true, sled: null });
}
function run(w, seconds, input = { steer: 0, throttle: 0 }) {
  for (let t = 0; t < seconds && live.sled; t += 1 / 60) S.stepFreeSled(1 / 60, input, w, "meadow");
}

test("shield sled needs shield held, then jump, then the second button quickly", () => {
  C.resetSledCombo();
  C.sledComboJump(true, 0);
  assert.equal(C.sledComboFinish(true, 200), true);
  assert.equal(C.consumeSledCombo(), true);
  assert.equal(C.consumeSledCombo(), false);

  C.sledComboJump(false, 0);
  assert.equal(C.sledComboFinish(true, 100), false);
  C.sledComboJump(true, 0);
  assert.equal(C.sledComboFinish(true, C.SLED_COMBO_MS + 1), false);
  C.sledComboJump(true, 0);
  assert.equal(C.sledComboFinish(false, 100), false);
  assert.equal(C.consumeSledCombo(), false);

  const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  assert.match(src("src/game/input.ts"), /a\.type === "mountBurst"\) \{\s*if \(trySledCombo\(true\)\)/);
  assert.equal((src("src/game/components/ItemCluster.tsx").match(/if \(!trySledCombo\(\)\) queueSwing\(\)/g) ?? []).length, 1);
  assert.ok(src("src/game/input.ts").includes('if (!trySledCombo()) queueSwing();'));
  assert.ok(src("src/game/world3d/WorldCanvas.tsx").includes("startFreeSled(freeSledWorld, worldId)"));
});

test("shield sled rides flat ground, speeds up downhill, slows uphill and stops at walls", () => {
  const flat = world();
  reset(flat);
  assert.equal(S.startFreeSled(flat, "meadow"), true);
  run(flat, 1);
  assert.ok(live.z < -5);
  const flatZ = live.z;
  run(flat, 10);
  assert.equal(live.sled, null);
  assert.equal(live.grounded, true);

  const down = world((x, z) => z * 0.2); // forward is -z
  reset(down);
  S.startFreeSled(down, "meadow");
  run(down, 1);
  assert.ok(live.sledSpeed > 8);
  assert.ok(live.z < flatZ);

  const up = world((x, z) => -z * 0.2);
  reset(up);
  S.startFreeSled(up, "meadow");
  run(up, 1);
  assert.ok(live.sledSpeed < 8);
  assert.ok(live.z > flatZ);

  const wall = world(() => 0, (x, z) => ({ x, z: Math.max(-3, z) }));
  reset(wall);
  S.startFreeSled(wall, "meadow");
  run(wall, 2);
  assert.equal(live.sled, null);
  assert.ok(live.z >= -3);

  reset(flat);
  S.startFreeSled(flat, "meadow");
  run(flat, 0.5, { steer: 1, throttle: 0 });
  assert.ok(live.x < 0, "steering left turns toward -x when facing -z");
  run(flat, 2, { steer: 0, throttle: -1 });
  assert.equal(live.sled, null);
});
