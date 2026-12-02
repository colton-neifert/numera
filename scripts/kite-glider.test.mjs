// Run 332 KITE_GLIDER: the hero's glider is a pop-out wooden kite (no metal, no box/ball primitives).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const geo = readFileSync("src/game/world3d/kiteGeo.ts", "utf8");
const art = readFileSync("src/game/world3d/kiteGlider.tsx", "utf8");
const hero = readFileSync("src/game/world3d/AuthoredHero.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const audio = readFileSync("src/game/audio.ts", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");

test("the kite is a wooden spine plus two opposite cross spars, with cloth between", () => {
  assert.match(geo, /export function spineGeo/);
  assert.match(geo, /export function crossSparGeo\(side: -1 \| 1\)/);
  assert.match(geo, /export function clothPanelGeo/);
  assert.match(geo, /export function hemGeo/);
  assert.match(geo, /export function handleBarGeo/);
  assert.match(geo, /export function lineGeo/);
  assert.match(geo, /export function tailFlagGeo/);
  assert.match(geo, /CLOTH_NAVY/);
  assert.match(geo, /CLOTH_CHARCOAL/);
  assert.match(geo, /CLOTH_GOLD/);
  // Run 340: dark cloth (navy / charcoal), not the old bright red / gold / aqua.
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
  for (const name of ["CLOTH_NAVY", "CLOTH_CHARCOAL"]) {
    const c = geo.match(new RegExp(`export const ${name} = "(#[0-9a-fA-F]+)"`))?.[1];
    assert.ok(c && lum(c) < 0.2, `${name} is dark`);
  }
  assert.doesNotMatch(geo, /CLOTH_RED|CLOTH_TEAL|#4ae8d2/);
  assert.match(geo, /WOOD/);
});

test("kite parts are swept, lathed, or shaped — no box, ball, or cylinder primitives, and no metal", () => {
  for (const src of [geo, art]) {
    assert.doesNotMatch(src, /BoxGeometry|SphereGeometry|boxGeometry|sphereGeometry|CylinderGeometry|cylinderGeometry|IcosahedronGeometry|ConeGeometry|coneGeometry/i);
    assert.doesNotMatch(src, /kind:\s*"metal"/);
    assert.doesNotMatch(src, /BIKE_CHROME|BIKE_STEEL|#c5ccd4|#5c636a/);
  }
  assert.match(geo, /TubeGeometry|LatheGeometry|ExtrudeGeometry|BufferGeometry/);
  assert.match(art, /kind: "wood"/);
  assert.match(art, /kind: "cloth"/);
  assert.match(art, /kind: "leather"/);
});

test("the kite pops open with a snap ease, folds away on landing, and rustles a fabric snap", () => {
  assert.match(geo, /export function kiteSnapEase/);
  assert.match(geo, /export function kiteFoldEase/);
  assert.match(geo, /KITE_OPEN_T/);
  assert.match(geo, /KITE_FOLD_T/);
  assert.match(art, /sfx\.kiteSnap\(\)/);
  assert.match(audio, /kiteSnap:/);
  assert.match(audio, /soft fabric snap/);
  // No metal clang on open.
  const snap = audio.slice(audio.indexOf("kiteSnap:"), audio.indexOf("kiteSnap:") + 280);
  assert.doesNotMatch(snap, /clang|metal|steel/i);
});

test("the kite is mounted on the hero's back and he holds the wooden bar while gliding", () => {
  assert.match(hero, /import \{ KiteGlider \} from "\.\/kiteGlider"/);
  assert.match(hero, /<KiteGlider \/>/);
  const pose = actors.slice(actors.indexOf("if (hero && live.gliding && !act)"), actors.indexOf("if (hero && live.gliding && !act)") + 1200);
  // Run 378: arms nearly straight up on the bar, not the old forward reach (1.72) or airplane T-pose (lz ±1.2).
  assert.match(pose, /Run 378/);
  assert.match(pose, /setArms\(2\.88, 0\.02, 0\.16, 2\.88, -0\.02, -0\.16\)/);
  assert.doesNotMatch(pose, /setArms\(1\.72,/);
  assert.doesNotMatch(pose, /setArms\(-0\.28, 0\.18, 1\.2/);
});

test("this pass does not rewrite glide physics or the updraft hook", () => {
  assert.match(canvas, /useGame\.getState\(\)\.hasGlider/);
  assert.match(canvas, /live\.gliding = true/);
  // Flight step and vent lift stay in WorldCanvas; the kite is look + sound only.
  assert.doesNotMatch(art, /live\.updraft/);
  assert.doesNotMatch(geo, /live\.updraft/);
  assert.doesNotMatch(art, /vy\.current/);
  assert.doesNotMatch(geo, /vy\.current/);
});

test("the open canopy is a flat hang-glider overhead, nose slightly up, with a handle under it", () => {
  assert.match(geo, /export const KITE_OPEN_TILT = -Math\.PI \/ 2 \+ 0\.28/);
  assert.match(geo, /export const KITE_OPEN_POS/);
  assert.match(geo, /export const KITE_HANDLE_POS/);
  assert.match(art, /KITE_OPEN_TILT/);
  assert.match(art, /ref=\{handle\}/);
  // Handle is a sibling of the sail so the flat tilt does not hide the bar.
  const handleAt = art.indexOf("{/* Wooden handle bar under the canopy");
  const deployOpen = art.indexOf("ref={deploy}");
  assert.ok(handleAt > deployOpen, "handle comes after the sail group");
});

test("look and copy stay original — no Nintendo names, no Skybelt metal wings", () => {
  for (const src of [geo, art]) {
    assert.doesNotMatch(src, /paraglider|sailcloth|loftwing|nintendo|zelda|hylian|korok|revali/i);
    assert.doesNotMatch(src, /Skybelt|skybelt/);
  }
});

test("snap ease pops past 1 then settles; fold eases down to 0", () => {
  const opts = { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } };
  const start = geo.indexOf("export const KITE_OPEN_T");
  const end = geo.indexOf("function tube(");
  const chunk = geo.slice(start, end).replaceAll("export ", "");
  const out = ts.transpileModule(chunk, opts).outputText;
  const fn = new Function(`${out}\nreturn { kiteSnapEase, kiteFoldEase, KITE_OPEN_T, KITE_FOLD_T };`);
  const { kiteSnapEase, kiteFoldEase, KITE_OPEN_T, KITE_FOLD_T } = fn();
  assert.equal(kiteSnapEase(0), 0);
  assert.ok(kiteSnapEase(0.15) > 0.2 && kiteSnapEase(0.15) < 0.85);
  assert.ok(kiteSnapEase(0.5) > 1, "already overshooting by mid-open");
  assert.ok(kiteSnapEase(0.62) > 1, "mid-snap overshoots so the cloth pops");
  assert.ok(Math.abs(kiteSnapEase(1) - 1) < 1e-6);
  assert.equal(kiteFoldEase(0), 1);
  assert.ok(kiteFoldEase(0.5) < 0.8 && kiteFoldEase(0.5) > 0.1);
  assert.equal(kiteFoldEase(1), 0);
  assert.ok(KITE_OPEN_T <= 0.3 && KITE_OPEN_T >= 0.15);
  assert.ok(KITE_FOLD_T <= 0.4 && KITE_FOLD_T >= 0.2);
});

test("Run 378: the kite is noticeably bigger and still wears the gold Oakstead mark on its cloth", () => {
  const sc = Number(geo.match(/export const KITE_SCALE = ([0-9.]+)/)?.[1]);
  assert.ok(sc >= 0.9 && sc <= 1.15, `scale ${sc}`);
  assert.match(art, /KITE_SCALE/);
  assert.match(art, /emblemTex/);
  assert.match(art, /emblemPlaneGeo\(true\)/);
  assert.match(geo, /export function emblemPlaneGeo/);
  assert.match(readFileSync("src/game/world3d/dekuShield.tsx", "utf8"), /export function emblemTex/);
  assert.match(readFileSync("src/game/world3d/dekuShield.tsx", "utf8"), /spiral that grows into a/);
});
