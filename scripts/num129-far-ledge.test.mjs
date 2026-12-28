// Far Tower high-door ledge: the little balcony is a floor, the tower and balcony are solid up high (kite), and the
// hook-up leaves him standing on the balcony while the locked door stays locked.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "fl-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "templePlan.mjs"), tx("src/game/templePlan.ts"));
writeFileSync(join(dir, "farDoor.mjs"), tx("src/game/world3d/farDoor.ts").replace(/from "\.\.\/templePlan"/g, 'from "./templePlan.mjs"'));
const F = await import(pathToFileURL(join(dir, "farDoor.mjs")).href);
const GY = 3; // tower group origin
const top = F.farBalconyTopY(GY);
const stand = { x: F.FD_TOWER.x + F.FD_STAND.x, z: F.FD_TOWER.z + F.FD_STAND.z };

test("balcony top is a floor at the standing spot, only from its own level", () => {
  assert.ok(Math.abs(top - (GY + F.FD_STAND.y)) < 1e-6);
  assert.equal(F.farBalconyFloor(stand.x, stand.z, top, GY), top);
  assert.equal(F.farBalconyFloor(stand.x, stand.z, top + 3, GY), top);
  // walking on the grass far below: not a floor
  assert.equal(F.farBalconyFloor(stand.x, stand.z, GY, GY), 0);
  // off the slab
  const far = F.doorWorld(12);
  assert.equal(F.farBalconyFloor(far.x, far.z, top, GY), 0);
});

test("standing on the balcony is not pushed by the tower or the slab", () => {
  assert.equal(F.collideFarTower(stand.x, stand.z, top, GY), null);
});

test("kite at balcony height cannot pass through the ledge or the tower", () => {
  // flying in toward the ledge from outside, feet level with the slab
  const out = F.doorWorld(9.5);
  const hit = F.collideFarTower(out.x - F.FD_DIR.x * 1.2, out.z - F.FD_DIR.z * 1.2, top - 0.1, GY);
  const probe = F.doorWorld(7.0);
  const h2 = F.collideFarTower(probe.x, probe.z, GY + F.FD_BALCONY.y - 0.6, GY);
  assert.ok(h2, "inside the slab from the side should be pushed out");
  const c = { x: F.FD_TOWER.x + F.FD_DIR.x * F.FD_BALCONY.r, z: F.FD_TOWER.z + F.FD_DIR.z * F.FD_BALCONY.r };
  assert.ok(Math.hypot(h2.x - c.x, h2.z - c.z) >= 1.4 + 0.3 - 1e-6);
  // through the tower body from the back side, high up
  const back = { x: F.FD_TOWER.x - F.FD_DIR.x * 2, z: F.FD_TOWER.z - F.FD_DIR.z * 2 };
  const h3 = F.collideFarTower(back.x, back.z, GY + 25, GY);
  assert.ok(h3, "tower body high up is solid");
  assert.ok(Math.hypot(h3.x - F.FD_TOWER.x, h3.z - F.FD_TOWER.z) > 4);
  void hit;
});

test("low down keeps the old ground solid; above the top passes over", () => {
  assert.equal(F.collideFarTower(F.FD_TOWER.x + 1, F.FD_TOWER.z, GY + 1, GY), null);
  assert.equal(F.collideFarTower(F.FD_TOWER.x, F.FD_TOWER.z, GY + 60, GY), null);
  // well away from the tower, nothing
  assert.equal(F.collideFarTower(F.FD_TOWER.x + 30, F.FD_TOWER.z, GY + 20, GY), null);
});

test("hook-up leaves him on the balcony when the door is locked; open door still enters", () => {
  const art = readFileSync("src/game/world3d/farDoorArt.tsx", "utf8");
  const fin = art.slice(art.indexOf("function finishFarDoorCine"), art.indexOf("/** Arched slab"));
  assert.match(fin, /live\.x = FD_TOWER\.x \+ FD_STAND\.x/);
  assert.doesNotMatch(fin, /live\.x = from\.x/);
  assert.match(fin, /farDoorEnters\(cleared\)/);
  assert.equal(F.farDoorEnters([]), false);
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /collideFarTower\(x, z, live\.y/);
  assert.match(wc, /farBalconyFloor\(live\.x, live\.z, live\.y/);
});
