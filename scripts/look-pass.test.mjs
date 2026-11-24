// Look pass (main game): guards for Payton's "this is the best pic I can get?" night shot by the east river.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

test("race gates are posts with a small ground glow, not giant hollow rings", () => {
  const s = read("src/game/world3d/mapleRace.tsx");
  assert.ok(!/torusGeometry args=\{\[1\.55/.test(s), "no 1.55 m torus gates");
  assert.match(s, /function RaceRing\([^]*cylinderGeometry/);
});

test("every points material uses a soft round sprite (no square points)", () => {
  const root = new URL("../src", import.meta.url).pathname;
  const bad = [];
  for (const f of walk(root)) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/<pointsMaterial\b[^>]*>/g)) if (!/\bmap=/.test(m[0])) bad.push(f);
  }
  assert.deepEqual(bad, []);
});

test("river water has no painted crest squiggles or white foam band", () => {
  const s = read("src/game/world3d/lush/water.tsx");
  assert.ok(!/float crest\b/.test(s));
  assert.ok(!/float foam\b/.test(s));
  assert.match(s, /pow\(1\.0 - cosV, 5\.0\)/, "Schlick fresnel");
});

test("east stream crossing is the timber footbridge on the banks", () => {
  const s = read("src/game/world3d/landmarks.tsx");
  assert.match(s, /<FootBridge \/>/);
  assert.ok(!/function StoneBridge/.test(s));
  const b = read("src/game/world3d/footBridge.tsx");
  assert.match(b, /streamBridgeDeck/);
});
