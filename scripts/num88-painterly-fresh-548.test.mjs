// Run 548 NUM-88 painterly world + fresh start: source/rule checks for the key fixes.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const src = (p) => readFileSync(p, "utf8");
const dir = mkdtempSync(join(tmpdir(), "num88-"));
async function load(p, name) {
  writeFileSync(join(dir, name + ".mjs"), ts.transpileModule(src(p), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, name + ".mjs")).href);
}
const fresh = await load("src/game/freshStart.ts", "fresh");
const toast = await load("src/game/toastFit.ts", "toast");
const town = await load("src/game/townKit.ts", "town");

test("throwing axes are gone from shop, backpack, kit and live state", () => {
  for (const p of ["src/game/world3d/castleYard.tsx", "src/game/components/Backpack.tsx", "src/game/kit.ts", "src/game/world3d/live.ts", "src/game/world3d/shopWares.tsx", "src/game/store.ts"]) {
    const s = src(p);
    assert.ok(!/hasThrowAxes\s*:\s*true/.test(s), p + " grants throwing axes");
    assert.ok(!/ThrownAxes/.test(s), p + " still has ThrownAxes");
    assert.ok(!/id:\s*["']axes["']/.test(s), p + " still lists axes");
  }
  assert.ok(!/function ThrownAxes/.test(src("src/game/world3d/WorldCanvas.tsx")));
});

test("old saves load safely without throwing axes", () => {
  const out = fresh.scrubRemovedGear({ hasThrowAxes: true, holding: "axes", coins: 5 });
  assert.equal("hasThrowAxes" in out, false);
  assert.equal(out.holding, "none");
  assert.equal(out.coins, 5);
  assert.equal(fresh.scrubRemovedGear({ holding: "sword" }).holding, "sword");
});

test("a new game starts fresh: plain creation state, no leaked gear, no functions", () => {
  const init = { heartsExtra: 0, heroOutfit: "", shirtOff: false, hasThrowAxes: true, nested: { a: 1 }, screen: "title", fn: () => 1 };
  const f = fresh.freshStateFrom(init);
  assert.equal(f.heartsExtra, 0);
  assert.equal(f.heroOutfit, "");
  assert.equal("hasThrowAxes" in f, false);
  assert.equal("screen" in f, false);
  assert.equal("fn" in f, false);
  f.nested.a = 9;
  assert.equal(init.nested.a, 1);
  const s = src("src/game/saves.ts");
  assert.match(s, /freshStateFrom\(/);
});

test("title screen always shows the clean starting outfit", () => {
  const w = fresh.heroWearShown({ wearSuit: "heat", heroOutfit: "royal", shirtOff: true, quests: { mask: 1 } }, true);
  assert.deepEqual([w.wearSuit, w.heroOutfit, w.shirtOff], ["", "", false]);
  const g = fresh.heroWearShown({ heroOutfit: "royal" }, false);
  assert.equal(g.heroOutfit, "royal");
  assert.match(src("src/game/screens/TitlePeak.tsx"), /FreshHero/);
});

test("whisper/toast box always fits on screen", () => {
  for (const vw of [320, 390, 768, 1280, 1920]) {
    assert.ok(toast.toastMaxWidth(vw) <= vw - 2 * toast.TOAST_MARGIN);
    const right = vw + 40, left = right - toast.toastMaxWidth(vw);
    const sh = toast.toastShiftX(left, right, vw);
    assert.ok(right + sh <= vw - toast.TOAST_MARGIN + 1e-6);
    assert.ok(left + sh >= toast.TOAST_MARGIN - 1e-6);
  }
  assert.equal(toast.toastShiftX(100, 400, 1280), 0);
});

test("spawn stands on top of the highest ground under the feet", () => {
  const slope = (x) => x * 2;
  assert.ok(fresh.standY(slope, 0, 0) >= 0.6);
  assert.ok(fresh.standY(() => 3, 0, 0) >= 3);
  assert.match(src("src/game/saves.ts"), /standY\(/);
});

test("Ash's Hall guide shows until the hero has both sword and shield", () => {
  const base = { hasSword: false, hasShield: false, hasHorse: false, gems: { emerald: false, ruby: false, sapphire: false }, worldsCleared: [], quests: {} };
  assert.equal(town.ashHallGuideOn(base), true);
  assert.equal(town.ashHallGuideOn({ ...base, hasSword: true }), true);
  assert.equal(town.ashHallGuideOn({ ...base, hasSword: true, hasShield: true }), false);
  const sign = src("src/game/world3d/ashHallGuide.tsx");
  assert.match(sign, /scale=\{\[-1, 1, 1\]\}/, "spawn-side sign face must be un-mirrored");
  assert.match(src("src/game/components/Minimap.tsx"), /ashHallGuideOn/);
});

test("Oakstead gate covers the home wood and Ash's Hall on the hill", () => {
  assert.ok(town.townOut(164, -343.2).out <= 0, "Ash's Hall is inside town");
  assert.ok(town.townOut(-25.8, -151).out <= 0, "home wood spawn is inside town");
});

test("Waystone Hollow has warm fill, crystal and lantern lights", () => {
  const s = src("src/game/world3d/waystone.tsx");
  assert.match(s, /function WaystoneLights/);
  assert.match(s, /<WaystoneLights \/>/);
  assert.match(s, /hemisphereLight/);
  assert.ok((s.match(/<pointLight/g) || []).length >= 4);
});

test("low/iPad keeps directional sun shadows unless ?noshadow", () => {
  const s = src("src/game/world3d/WorldCanvas.tsx");
  assert.ok(!/^\s*shadows=\{false\}/m.test(s), "Canvas shadows={false} would switch shadows back off");
  assert.match(s, /shadows=\{tier === "high" \? "soft" : "percentage"\}/);
  assert.match(src("src/game/world3d/lush/post.tsx"), /NO_SHADOWS/);
});

test("painterly world shading is installed", () => {
  assert.match(src("src/game/App.tsx"), /painterlyWorld/);
  assert.match(src("src/game/world3d/painterlyWorld.ts"), /installPainterlyWorld/);
});
