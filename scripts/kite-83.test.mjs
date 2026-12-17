// Run 514 (NUM-83, Kal t1441u): the kite glides ~20-25% slower than Run 451's 3.0, and the wind streaks behind the
// kite are soft, see-through wisps ("you can see through it a little") instead of solid drawn lines.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { GLIDE_SPEED_MUL } from "../src/game/world3d/glideRules.ts";

const read = (p) => readFileSync(p, "utf8");
const kite = read("src/game/world3d/kiteWindTrail.tsx");

/** Pull the exported pure constants/functions out of the .tsx module and run them. */
async function pureExports(src) {
  const keep = [];
  const re = /^export (?:const \w+[^=]*=[\s\S]*?;|function (?!KiteWindTrail)\w+[\s\S]*?^})/gm;
  for (const m of src.matchAll(re)) keep.push(m[0]);
  const js = ts.transpileModule(keep.join("\n"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
}

test("kite glide: horizontal speed is 20-25% slower than the old 3.0, still faster than running", () => {
  // Run 554A (NUM-95): eased again, 2.3 -> 1.6 (about 47% under the old 3.0).
  const cut = 1 - GLIDE_SPEED_MUL / 3.0;
  assert.ok(cut >= 0.4 && cut <= 0.5, `cut ${(cut * 100).toFixed(1)}%`);
  assert.ok(GLIDE_SPEED_MUL > 1.3, "still clearly faster than running");
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /live\.gliding \? GLIDE_SPEED_MUL : 1/);
});

test("kite streaks: translucent peak opacity, soft fade along the streak", async () => {
  const k = await pureExports(kite);
  assert.ok(k.KITE_TRAIL_OPACITY > 0.15 && k.KITE_TRAIL_OPACITY <= 0.45, `peak ${k.KITE_TRAIL_OPACITY} is see-through but visible`);
  assert.ok(Math.abs(k.kiteStreakAlpha(1, 1) - k.KITE_TRAIL_OPACITY) < 1e-9, "peak at the corner");
  assert.ok(k.kiteStreakAlpha(1, 1) < 0.5 * k.kiteStreakBright(1, 1), "much softer than the old solid streak");
  // monotonic fade from corner to tail, nothing left at the tail
  let prev = Infinity;
  for (let f = 1; f >= 0; f -= 0.05) {
    const a = k.kiteStreakAlpha(f, 1);
    assert.ok(a <= prev + 1e-12, `fades toward the tail at f=${f.toFixed(2)}`);
    assert.ok(a >= 0 && a <= k.KITE_TRAIL_OPACITY);
    prev = a;
  }
  assert.equal(k.kiteStreakAlpha(0, 1), 0);
  assert.equal(k.kiteStreakAlpha(1, 0), 0, "hidden when faded out");
  assert.equal(k.kiteStreakAlpha(-1, 1), 0);
  assert.ok(k.kiteStreakAlpha(1, 0.5) < k.kiteStreakAlpha(1, 1), "scaled by fade in/out");
  // soft (not linear) ends: slope is gentle right at the corner and near the tail
  assert.ok(k.kiteStreakAlpha(0.95, 1) > 0.97 * k.KITE_TRAIL_OPACITY, "soft shoulder near the corner");
  assert.ok(k.kiteStreakAlpha(0.05, 1) < 0.03 * k.KITE_TRAIL_OPACITY, "soft end at the tail");
});

test("kite streaks: soft edges, sky tint, thinner and tapered, alpha blending", async () => {
  const k = await pureExports(kite);
  assert.ok(k.KITE_TRAIL_HALF_W < 0.022, "thinner than the old 0.022");
  assert.ok(k.kiteStreakWidth(0) < k.kiteStreakWidth(0.5) && k.kiteStreakWidth(0.5) < k.kiteStreakWidth(1), "tapers to the tail");
  assert.ok(k.kiteStreakWidth(0) < 0.2, "tail comes to a point");
  const [r, g, b] = k.KITE_TRAIL_TINT;
  assert.ok(b > r && b >= g && r >= 0.75, "soft sky-tinted off-white");
  // RGBA vertex colours so edges can fade to zero alpha
  assert.match(kite, /new THREE\.BufferAttribute\(new Float32Array\(verts \* 4\), 4\)/);
  assert.match(kite, /col\.setXYZW\(v, KITE_TRAIL_TINT\[0\], KITE_TRAIL_TINT\[1\], KITE_TRAIL_TINT\[2\], 0\)/, "left edge alpha 0");
  assert.match(kite, /col\.setXYZW\(v \+ 2, KITE_TRAIL_TINT\[0\], KITE_TRAIL_TINT\[1\], KITE_TRAIL_TINT\[2\], 0\)/, "right edge alpha 0");
  assert.match(kite, /col\.setXYZW\(v \+ 1, KITE_TRAIL_TINT\[0\], KITE_TRAIL_TINT\[1\], KITE_TRAIL_TINT\[2\], alpha\)/, "middle carries the opacity");
  assert.match(kite, /blending: THREE\.NormalBlending/);
  assert.doesNotMatch(kite, /AdditiveBlending/);
  assert.match(kite, /transparent: true/);
  assert.match(kite, /depthWrite: false/);
});

test("kite streaks: still one pooled mesh, no per-frame allocations (iPad-safe)", () => {
  assert.equal((kite.match(/new THREE\.Mesh\(/g) ?? []).length, 1, "one mesh");
  const frame = kite.slice(kite.indexOf("useFrame("));
  assert.doesNotMatch(frame, /new (THREE\.|Array|Float32Array|Uint16Array|\[|\{)/, "no allocations inside the frame loop");
});
