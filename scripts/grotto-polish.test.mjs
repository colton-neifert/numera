// Run 228: lever grotto polish (short lever, cozy nook, fixed grotto camera) and the talk-press fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GROTTO_AT, LEVER_AT, LEVER_LOOK, GROTTO_LOOK, grottoCam } from "../src/game/world3d/lakeLever.ts";

test("lever sits at the back wall, short and chunky, swinging side to side", () => {
  const d = Math.hypot(LEVER_AT.x - GROTTO_AT.x, LEVER_AT.z - GROTTO_AT.z);
  assert.ok(d > 1 && d < 1.5, String(d));
  assert.ok(LEVER_AT.z < GROTTO_AT.z, "lever is behind the hero's entry spot");
  assert.ok(LEVER_LOOK.handle <= 0.7, "handle must be short (was 1.35 and hit the ceiling)");
  assert.ok(LEVER_LOOK.handle + 0.5 < GROTTO_LOOK.ceilingY - 1, "lever stays well under the ceiling");
  assert.notEqual(Math.sign(LEVER_LOOK.tiltUp), Math.sign(LEVER_LOOK.tiltDown));
  const art = readFileSync("src/game/world3d/lakeLeverArt.tsx", "utf8");
  assert.match(art, /bar\.current\.rotation\.z = tiltRef\.current/);
  assert.match(art, /Warm lantern/);
  assert.match(art, /AdditiveBlending/);
  assert.doesNotMatch(art, /pointLight/, "no real lights in the nook (iPad perf)");
});

test("grotto camera only in the grotto, sits at the mouth and looks in", () => {
  assert.equal(grottoCam(GROTTO_AT.x, GROTTO_AT.z, 7, false), null);
  assert.equal(grottoCam(GROTTO_AT.x + 10, GROTTO_AT.z, 7, true), null);
  const c = grottoCam(GROTTO_AT.x, GROTTO_AT.z, 7, true);
  assert.ok(c);
  assert.ok(c.z > GROTTO_AT.z + 1.5, "camera is out at the mouth");
  assert.ok(c.y > 8 && c.y < 10);
  assert.ok(c.lz < c.z, "looks into the nook");
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /wallPathCam\(\) \?\? grottoCam\(live\.x, live\.z, live\.y, live\.cave\)/);
});

test("Pip's hideout and crystal cave no longer swallow every talk press", () => {
  const pip = readFileSync("src/game/world3d/pipHideoutArt.tsx", "utf8");
  assert.match(pip, /if \(!tapped && !inReach\) return;/);
  assert.match(pip, /const press = tapped \|\| consumeTalkOrSpare\(\);/);
  const cry = readFileSync("src/game/world3d/pipCrystalArt.tsx", "utf8");
  assert.match(cry, /if \(!\(dS < 2\.5 \|\| dC < 1\.6 \|\| dD < 1\.55 \|\| dE < 1\.6\)\) return;/);
});

test("Run 232: second lantern + moss in the grotto, treasure hints hold briefly (no blink)", () => {
  const art = readFileSync("src/game/world3d/lakeLeverArt.tsx", "utf8");
  assert.match(art, /flicker2/);
  assert.match(art, /mossHang/);
  const tr = readFileSync("src/game/world3d/lakeTreasureArt.tsx", "utf8");
  assert.match(tr, /hintHold/);
});

test("Run 233: grotto rocks are mossy green, treasure room has fill light", () => {
  const art = readFileSync("src/game/world3d/lakeLeverArt.tsx", "utf8");
  assert.match(art, /#5c7240/);
  const tr = readFileSync("src/game/world3d/lakeTreasureArt.tsx", "utf8");
  assert.match(tr, /Run 233: fill/);
});


test("Run 240: shorter lever, paved mossy floor, rock-and-moss mouth apron", () => {
  assert.ok(LEVER_LOOK.handle <= 0.45, "handle was still long enough to read as poking the ceiling");
  assert.equal(GROTTO_LOOK.floor, "#3a4a30");
  const art = readFileSync("src/game/world3d/lakeLeverArt.tsx", "utf8");
  assert.match(art, /mouthRocks/);
  assert.match(art, /mouthMoss/);
  assert.match(art, /slopePads/);
  assert.match(art, /Dark mossy underlay/);
  assert.doesNotMatch(art, /#5c6a4a/);
  assert.doesNotMatch(art, /#7a6e60/);
});
