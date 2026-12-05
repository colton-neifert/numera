// Run 406 TEACH_REACH: a kid standing where a magic is taught can cast it right away (teach radius <= cast radius).
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "teach406-"));
async function load(name) {
  writeFileSync(
    join(dir, `${name}.mjs`),
    ts.transpileModule(readFileSync(`src/game/world3d/${name}.ts`, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  );
  return import(pathToFileURL(join(dir, `${name}.mjs`)).href);
}
const G = await load("growRules");
const L = await load("lightRules");
const D = await load("dashRules");
const S = await load("sparkRules");
const src = (f) => readFileSync(`src/game/world3d/${f}`, "utf8");

/** Every grid point within `r` of c where teach() says yes must also cast. */
function sweep(c, r, teach, cast) {
  let taught = 0;
  for (let dx = -r; dx <= r; dx += 0.25) for (let dz = -r; dz <= r; dz += 0.25) {
    const x = c.x + dx, z = c.z + dz;
    if (!teach(x, z)) continue;
    taught++;
    assert.ok(cast(x, z), `taught but cannot cast at (${x.toFixed(2)}, ${z.toFixed(2)})`);
  }
  assert.ok(taught > 0, "somewhere teaches");
}
const base = { hasMagic: true, knows: true, mp: 1 };

test("Run 406: Grow is taught only where it casts (the vine wall was taught at 5.2 m, cast at 4.6 m)", () => {
  for (const s of G.GROW_SITES) sweep(s, 7, G.canTeachGrowAt, (x, z) => G.canCastGrow({ ...base, x, z, quests: {} }).ok);
  const wall = G.growWallSite();
  assert.equal(G.canTeachGrowAt(wall.x + 4.9, wall.z), false, "4.9 m out no longer teaches");
});
test("Run 406: Light is taught only where it casts", () => {
  const site = { x: 10, z: -20 };
  sweep(site, 8, (x, z) => L.canTeachLightAt(x, z, site), (x, z) => L.canCastLight({ ...base, x, z, site, quests: {}, cleared: [] }).ok);
});
test("Run 406: Dash is taught only at a ravine edge where it casts", () => {
  sweep(D.GAP_CENTER, 10, D.canTeachDashAt, (x, z) => D.canCastDash({ ...base, x, z }).ok);
});
test("Run 406: Spark jump is taught only at the shelf foot where it casts", () => {
  sweep(S.FOOT, 10, S.canTeachSparkAt, (x, z) => S.canCastSpark({ ...base, x, z }).ok);
});
test("Run 406: each magic's teach call is gated by its canTeach check", () => {
  assert.match(src("growMagic.tsx"), /if \(canTeachGrowAt\(live\.x, live\.z\)\) teachGrowOnce\(\)/);
  assert.match(src("lightMagic.tsx"), /if \(canTeachLightAt\(live\.x, live\.z, site\)\) teachLightOnce\(\)/);
  assert.match(src("dashMagic.tsx"), /if \(canTeachDashAt\(live\.x, live\.z\)\) teachDashOnce\(\)/);
  assert.match(src("sparkMagic.tsx"), /if \(canTeachSparkAt\(live\.x, live\.z\)\) teachSparkOnce\(\)/);
});
