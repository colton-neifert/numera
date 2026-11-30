// Run 358: every Ringhold house is enterable and each interior has a style (pure data).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "hs-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "cityShape.mjs"), tx("src/game/world3d/cityShape.ts"));
writeFileSync(join(dir, "interiorStyle.mjs"), tx("src/game/world3d/interiorStyle.ts"));
const C = await import(pathToFileURL(join(dir, "cityShape.mjs")).href);
const S = await import(pathToFileURL(join(dir, "interiorStyle.mjs")).href);

test("all city houses are enterable, with unique ids and a clear door step", () => {
  const all = C.cityHouses(), E = C.cityEnterHouses();
  assert.equal(E.length, all.length);
  assert.ok(E.length >= 90);
  assert.equal(new Set(E.map((h) => h.id)).size, E.length);
  for (const h of E) {
    assert.equal(h.kit, "town");
    const spot = { x: h.x + Math.sin(h.yaw) * (h.d / 2 + 0.45), z: h.z + Math.cos(h.yaw) * (h.d / 2 + 0.45) };
    assert.equal(C.collideCity(spot.x, spot.z), null, `${h.id} door step is clear`);
  }
});
test("interior styles: at least 6 used, includes brick, drywall and wood, neighbours differ", () => {
  const used = new Set();
  const all = C.cityHouses();
  for (const h of all) used.add(S.interiorStyleIdOf(h.id));
  assert.ok(used.size >= 6, [...used].join());
  for (const k of ["brick", "drywall", "wood"]) assert.ok(used.has(k), k);
  let same = 0;
  for (let i = 1; i < all.length; i++) if (all[i].band === all[i - 1].band && S.interiorStyleIdOf(all[i].id) === S.interiorStyleIdOf(all[i - 1].id)) same++;
  assert.ok(same < all.length * 0.1, `neighbours with the same style: ${same}`);
});
test("house.tsx wires the style context", () => {
  const h = readFileSync("src/game/world3d/house.tsx", "utf8");
  assert.match(h, /RoomStyleCtx\.Provider/);
  assert.match(h, /interiorStyleOf\(id\)/);
});
