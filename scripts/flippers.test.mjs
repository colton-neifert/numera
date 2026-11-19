// Run 249: Blue Lake's Swim Flippers (temple plan tool), the woods-lake swim height fix, and the sunken chest.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "flippers-"));
const src = readFileSync("src/game/flippers.ts", "utf8");
writeFileSync(join(dir, "flippers.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const F = await import(pathToFileURL(join(dir, "flippers.mjs")).href);

const read = (f) => readFileSync(f, "utf8");
const puzzles = read("src/game/world3d/puzzles.ts");
const canvas = read("src/game/world3d/WorldCanvas.tsx");
const items = read("src/game/items.ts");
const hero = read("src/game/world3d/AuthoredHero.tsx");
const field = read("src/game/world3d/field.ts");
const secrets = read("src/game/world3d/secrets.tsx");
const sunken = read("src/game/world3d/sunkenChest.tsx");
const pack = read("src/game/components/Backpack.tsx");

test("flippers are a new quest flag: old saves and new games start without them", () => {
  assert.equal(F.FLIPPERS_QUEST, "flippers");
  assert.equal(F.hasFlippers(undefined), false);
  assert.equal(F.hasFlippers({}), false);
  assert.equal(F.hasFlippers({ templePlan8: 1 }), false);
  assert.equal(F.hasFlippers({ flippers: 1 }), true);
});

test("they are found in a big chest in the Blue Lake temple; the old Boomerang chest is untouched", () => {
  assert.match(puzzles, /chests: \[\.\.\.prizeChests\("l", 0, "boom"\), \{ id: "lfl", x: -18\.2, z: roomZ\(6\), need: "none", coins: 0, item: "flippers" \}\]/);
  assert.match(puzzles, /"windcutter", "flippers"[^\]]*\]\);/); // big chest (Run 254: more big tools may follow)
  assert.match(canvas, /item === "flippers"[\s\S]{0,300}g\.setQuest\(FLIPPERS_QUEST, 1\);\s*revealItem\("flippers", true\);/);
  assert.match(canvas, /hasFlippers\(g\.quests\)\) \{\s*g\.addCoins\(OWNED_CHEST_RUPEES\)/); // a second chest pays rupees
  assert.match(items, /flippers: \{ title: "You got the Swim Flippers!"/);
  assert.match(pack, /name: "Swim Flippers"/);
});

test("swimming: faster with flippers; diving sinks toward the bed only with them, and floats back up", () => {
  assert.equal(F.swimSpeedMul(false), 1);
  assert.ok(F.swimSpeedMul(true) > 1.2);
  let d = 0;
  for (let i = 0; i < 100; i++) d = F.stepDiveDepth(d, 0.05, true, false, 3.8);
  assert.equal(d, 0, "no flippers: a dive is only a dip");
  for (let i = 0; i < 100; i++) d = F.stepDiveDepth(d, 0.05, true, true, 3.8);
  assert.ok(Math.abs(d - (3.8 - F.BED_GAP)) < 1e-9, "flippers: down to just above the bed");
  for (let i = 0; i < 200; i++) d = F.stepDiveDepth(d, 0.05, true, true, 30);
  assert.ok(d <= F.FLIPPER_MAX_DEPTH);
  const one = F.stepDiveDepth(d, 0.05, false, true, 30);
  assert.ok(one < d && one > d - 1, "letting go rises smoothly");
  assert.match(canvas, /0\.42 \* swimSpeedMul\(hasFlippers\(useGame\.getState\(\)\.quests\)\)/);
  assert.match(canvas, /stepDiveDepth\(diveDepth\.current, dt, live\.under, flip, swimBase - terrain\)/);
  assert.match(canvas, /Flippers would let you dive deep\./);
});

test("the woods lake: swim at the surface (not along the 3.6 m deep bed)", () => {
  assert.match(field, /export function mainPondSwimY\(x: number, z: number\): number \| null/);
  assert.match(canvas, /live\.swim = \(\(inMainLake \? mainSwim != null : wet > 0\.62\) \|\| inMoat \|\| poolSwim\)/);
  assert.match(canvas, /const swimBase = swimSurf\.current != null \? swimSurf\.current - MAIN_SWIM_SINK : 0\.22;/);
  // diving deep must not trip the "walked into a wall" snap-back
  assert.match(canvas, /diveDepth\.current < 0\.3 && ground - live\.y > 0\.85/);
});

test("flippers show on the skinned feet only while swimming (hero mesh untouched)", () => {
  assert.match(hero, /<Fragment key=\{f\.key\}>\s*\{createPortal\(\s*<group quaternion=\{f\.inv\} scale=\{f\.s\}>\s*<HeroFlippers \/>/);
  assert.match(read("src/game/world3d/flipperModel.tsx"), /live\.swim && !live\.house && hasFlippers/);
  assert.match(hero, /const GLB = "\/game\/hero-skinned\.glb\?v=197";/);
});

test("the sunken chest on the lake bed: a deep dive (or the drained lake) opens it, once", () => {
  assert.match(secrets, /worldId === "meadow" \? <SunkenChest \/> : null/);
  assert.match(sunken, /SUNKEN_KEY = "secret:sunken"/);
  assert.match(sunken, /d < 1\.5 && live\.y < bed \+ 1\.4/);
  assert.match(sunken, /grantHeartContainer\(SUNKEN_HEART\)/);
});
