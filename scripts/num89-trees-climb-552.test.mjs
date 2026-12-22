// NUM-89 Run 552 TREES_CLIMB: grove tip-and-fall, LushTree/LushForest trunk solids, full-height branch climbing + perch,
// climb hysteresis & steep drop, kite on the stamina wheel, grounded crown banners, boot rims / hair tuck, NPC push-out.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");
const dir = mkdtempSync(join(tmpdir(), "num89-"));
const load = async (name, path) => {
  writeFileSync(join(dir, name + ".mjs"), ts.transpileModule(src(path), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText);
  return import(pathToFileURL(join(dir, name + ".mjs")).href);
};
const W = "src/game/world3d/";

test("1 grove: chopped apple-grove trees tip and fall, leave a stump and drop wood bundles", () => {
  const n = src(W + "n64.tsx");
  assert.match(n, /export function groveFallPose/);
  assert.match(n, /groveFalls\.set\(k, \{ t: 0, dx: dx \/ dl, dz: dz \/ dl/);
  assert.match(n, /dropBundle\(/);
  assert.match(n, /name="groveStump"/);
  assert.doesNotMatch(n, /rotation=\{\[down \? 1\.42 : 0/, "no one-frame snap to lying flat");
  assert.match(src(W + "TreeChopFx.tsx"), /chopFx\.mounted\+\+/);
});

test("2 solid trunks: LushForest and LushTree register into treeSolids; duplicates switched off", () => {
  const l = src(W + "lush/trees.tsx");
  assert.match(l, /treeSolids\.set\(key, solidList\)/);
  assert.match(l, /treeSolids\.set\(key, \[\{ x: _sp\.x, z: _sp\.z, r,/);
  assert.match(src(W + "meadowArt.tsx"), /solidKey="broad"/);
  assert.doesNotMatch(src(W + "meadowArt.tsx"), /treeSolids\.set\("broad"/);
  assert.match(src(W + "meadowVariety.tsx"), /solidKey="varietyTrees"/);
  assert.doesNotMatch(src(W + "meadowVariety.tsx"), /treeSolids\.set\("varietyTrees"/);
  assert.match(src(W + "towerClearingArt.tsx"), /clearingSolids\(\[\], ruins\)/);
  assert.match(src(W + "towerClearingArt.tsx"), /solidKey="towerClearingTrees"/);
  assert.match(src(W + "n64.tsx"), /<LushTree solid=\{false\}/);
  // felled grove trees lose their height (no perch) and are skipped by collision via fallenTrees
  assert.match(src(W + "n64.tsx"), /if \(sol\) sol\.h = 0/);
});

test("3 full-height tree climbing onto a walkable branch ring", () => {
  const cp = src(W + "cliffPlay.ts");
  assert.doesNotMatch(cp, /heightAt\(t\.x, t\.z\) \+ 4\.2, kind: "tree"/);
  assert.match(cp, /return \{ top: treeBranchTop\(t\), kind: "tree" \}/);
  assert.match(cp, /live\.treePerches = \(live\.treePerches \?\? 0\) \+ 1/);
  const f = src(W + "field.ts");
  assert.match(f, /export function treeBranchPerch/);
  assert.match(f, /export const BRANCH_K = 0\.52/);
  assert.match(src(W + "WorldCanvas.tsx"), /branchFloor\(live\.x, live\.z, live\.y, lo\)/);
});

test("4 climbing: hysteresis, entry push, cooldown, stamina, steep drop and slide", async () => {
  const C = await load("cliffClimb", W + "cliffClimb.ts");
  assert.equal(C.CLIMB_EXIT_K, 0.75);
  assert.ok(C.CLIMB_ENTER_K >= 1);
  assert.ok(C.CLIMB_PUSH_MIN > 0.3);
  assert.ok(C.CLIMB_REGRAB_S > 0.5);
  assert.ok(C.DRAIN_PER_M < 0.045 && C.DRAIN_HANG < 0.012, "climbing stamina is more generous");
  assert.ok(Math.abs(C.SLIDE_GRADE - Math.tan((52 * Math.PI) / 180)) < 1e-9);
  assert.deepEqual(C.slopeSlide(1.0, 1, 0, 1 / 60), { dx: 0, dz: 0 }, "walkable slopes do not slide");
  const s = C.slopeSlide(3, 1, 0, 1 / 60);
  assert.ok(s.dx < 0, "steeper than 52 deg slides downhill (away from uphill +x)");
  // a face that ends at a slope between 0.75 and 0.92 of the walk grade stays a climb (no flicker)
  const cc = src(W + "cliffClimb.ts");
  assert.match(cc, /at\.g <= WALK_GRADE \* CLIMB_EXIT_K/);
  const cp = src(W + "cliffPlay.ts");
  assert.match(cp, /live\.climbCool = CLIMB_REGRAB_S/);
  assert.match(cp, /throttle < CLIMB_PUSH_MIN/);
  const wc = src(W + "WorldCanvas.tsx");
  assert.match(wc, /live\.x -= ux \* DROP_PUSH/);
  assert.match(wc, /slopeSlide\(gr\.g, gr\.ux, gr\.uz, dt\)/);
  const L = src(W + "climbLimbs.ts");
  assert.match(L, /export function smoothPole/);
  assert.match(L, /REACH_K/);
});

test("5 kite: uses the green stamina wheel, about 1/20 wheel per second (NUM-132), no kite meter", async () => {
  const G = await load("glideRules", W + "glideRules.ts");
  assert.ok(Math.abs(G.kiteStaminaCost(1, false) - 1 / 20) < 1e-9);
  assert.equal(G.kiteStaminaCost(1, true), 0);
  assert.equal(G.kiteStaminaCost(0, false), 0);
  const wc = src(W + "WorldCanvas.tsx");
  assert.match(wc, /spendStamina\(heroStam, kiteStaminaCost\(/);
  assert.doesNotMatch(wc, /kiteDrain\(/);
  assert.doesNotMatch(src("src/game/screens/OverworldScreen.tsx"), /kite-meter/);
});

test("6 banners: the four crown banners hang from grounded poles", () => {
  const b = src(W + "castleBanners.tsx");
  assert.match(b, /const gy = heightAt\(b\.x, b\.z\)/);
  assert.match(b, /gy - BANNER_POLE_SINK/);
  assert.doesNotMatch(b, /top: 12\.8/);
  assert.doesNotMatch(b, /top: 22\.2/);
});

test("7 hero polish and solid villagers", async () => {
  assert.match(src(W + "people/heroProposal.tsx"), /\[0\.034, 0\.371\], \[0\.046, 0\.374\], \[0\.054, 0\.375\]/);
  assert.match(src(W + "people/heroOutfitKit.tsx"), /\[rt \* 0\.72, yt - 0\.002\]/);
  assert.match(src(W + "people/heroOutfitKit.tsx"), /export function kitTucksHair/);
  assert.match(src(W + "people/heroProposal.tsx"), /kitTucksHair\(useKitId\(\)\)/);
  assert.match(src(W + "people/heroProposal.tsx"), /0\.0035 \* \(1 - sm\(0, 0\.3, t\)\)/);
  const S = await load("splitCoopRules", W + "splitCoopRules.ts");
  assert.equal(S.NPC_BUMP_R, 0.62);
  const o = S.npcPushOut(0.2, 0, [{ x: 0, z: 0 }]);
  assert.ok(o.pushed);
  assert.ok(Math.abs(Math.hypot(o.x, o.z) - 0.62) < 1e-6, "pushed out to the bump radius");
  const far = S.npcPushOut(3, 3, [{ x: 0, z: 0 }]);
  assert.equal(far.pushed, false);
  const on = S.npcPushOut(0, 0, [{ x: 0, z: 0 }, null]);
  assert.ok(on.pushed && Number.isFinite(on.x));
  assert.match(src(W + "WorldCanvas.tsx"), /npcPushOut\(live\.x, live\.z, Object\.values\(live\.npcPos\), NPC_BUMP_R\)/);
  assert.match(src(W + "splitCoopRules.ts"), /export function pushP2FromNpcs/); assert.match(src(W + "coopBuddy.tsx"), /pushP2FromNpcs\(next, Object\.values\(live\.npcPos\), collide\)/);
  assert.match(src(W + "coopBuddy.tsx"), /Object\.values\(live\.npcPos\)/);
});
