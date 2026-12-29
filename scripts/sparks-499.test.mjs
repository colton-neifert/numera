import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SPARK_BURSTS, sparkBurst, sparkAlpha } from "../src/game/world3d/sparkLook.ts";

const fx = readFileSync(new URL("../src/game/world3d/fx.tsx", import.meta.url), "utf8");

test("spark bursts: many fast streaks, short life (NUM-111: bigger, a bit longer)", () => {
  const h = sparkBurst("hit");
  assert.ok(h.count >= 14, "many streaks: " + h.count);
  assert.ok(h.lifeMax <= 0.4, "short life");
  assert.ok(h.speedMin >= 6, "fly out fast");
});

test("wooden shield spark is tiny; metal shield burst is big and bright", () => {
  const w = SPARK_BURSTS.woodShield, m = SPARK_BURSTS.metalShield, h = SPARK_BURSTS.hit;
  assert.ok(w.count < h.count && w.len < h.len && w.lifeMax <= h.lifeMax);
  assert.ok(m.count > h.count && m.bright > h.bright && m.len > h.len);
});

test("no slow fading: full brightness until the last part of the life, then quick drop", () => {
  assert.equal(sparkAlpha(0), 1);
  assert.equal(sparkAlpha(0.5), 1);
  assert.equal(sparkAlpha(0.7), 1);
  assert.ok(sparkAlpha(0.85) < 0.6);
  assert.equal(sparkAlpha(1), 0);
});

test("hit sparks: pooled draw calls, NUM-111 impact star + glow, streaks arc down with gravity", () => {
  const block = fx.slice(fx.indexOf("function HitSparks()"), fx.indexOf("function NightStars()"));
  assert.equal(block.split("<instancedMesh").length - 1, 3, "streaks + impact star + soft glow, all pooled");
  assert.ok(!block.includes("sparkleGeo"), "no old star sprite");
  assert.ok(!fx.includes("kind = 2"), "no star-burst rays");
  assert.ok(!fx.includes("f.kind = 1"), "no core flash sprite");
  assert.ok(fx.includes("function impactStarGeo()"), "NUM-111 6-point impact star");
  assert.ok(fx.includes("t.kind = 1;"), "sparkAt spawns the impact star");
  assert.ok(fx.includes("if (s.kind === 3) s.vy -= dt * SPARK_GRAVITY;"), "wood chips fall");
  assert.ok(fx.includes("else s.vy -= dt * SPARK_ARC_GRAVITY;"), "NUM-111: spark streaks arc down");
  assert.ok(!/new THREE\.|\]\s*;\s*\/\/ alloc/.test(fx.slice(fx.indexOf("export function sparkAt"), fx.indexOf("export function crackAt"))), "sparkAt allocates nothing");
});

test("shield hits pick tiny (wood) or big burst + clang (metal)", () => {
  const sol = readFileSync(new URL("../src/game/world3d/soldiers/Soldiers.tsx", import.meta.url), "utf8");
  assert.ok(sol.includes('soldierGuardSound(s.kind, sh) === "metal" ? "metalShield" : "woodShield"'));
  assert.ok(sol.includes('foeClip("sword-clang"'));
  const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  assert.ok(wc.includes("heroShieldSpark("));
});
