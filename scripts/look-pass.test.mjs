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

test("open ground grows real blades (no base-only grassHug gate) with capped density per tier", () => {
  const s = read("src/game/world3d/lush/grass.tsx");
  assert.ok(!/grassHug\(x, z\)/.test(s), "open ground is no longer skipped");
  const dens = [...s.matchAll(/density: ([0-9.]+)/g)].map((m) => +m[1]);
  assert.ok(Math.max(...dens) <= 16, "density cap");
  const low = s.slice(s.indexOf("const TIERS_LOW"), s.indexOf("/** A clump"));
  for (const m of low.matchAll(/radius: ([0-9.]+)/g)) assert.ok(+m[1] <= 34, "iPad tier stays short-range");
  assert.match(s, /NIGHT_DESAT_GLSL/);
});

test("night sky draws a textured moon in the shader (no ball mesh) and the moonlight matches it", () => {
  const sky = read("src/game/world3d/lush/sky.tsx");
  assert.match(sky, /moonDir = normalize\(vec3\(0\.981, 0\.087, 0\.172\)\)/);
  assert.match(sky, /float seas/);
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /px \+ 0\.97 \* ml, py \+ 0\.31 \* ml, pz \+ 0\.171 \* ml/);
  const stars = wc.slice(wc.indexOf("function NightStars"), wc.indexOf("const PUSH_REACH"));
  assert.ok(!/sphereGeometry/.test(stars), "no sphere moon");
});

test("look pass 3: trees are tapered tubes + alpha leaf cards (no sphere lobes, no cone skirts)", () => {
  const kit = read("src/game/world3d/lush/treeKit.ts");
  const trees = read("src/game/world3d/lush/trees.tsx");
  for (const s of [kit, trees]) {
    assert.ok(!/SphereGeometry|ConeGeometry|CylinderGeometry/.test(s), "no primitive lobes / skirts / cylinders");
  }
  assert.match(kit, /export function leafAtlas/);
  assert.match(kit, /function leafCrown/);
  assert.match(kit, /function pineGeo\(seed: number, lite: boolean\)/);
  assert.match(trees, /alphaTest: 0\.4/);
  assert.match(trees, /map: leafAtlas\(\)/);
  assert.match(trees, /vBark\.z < 1\.5/, "procedural bark");
});

test("look pass 3: cliffs use the layered strata rock (moss on tops only) and boulders at the ridge foot", () => {
  const r = read("src/game/world3d/rockMat.ts");
  assert.match(r, /const ROCK_BODY/);
  assert.equal((r.match(/\+ ROCK_BODY\)/g) ?? []).length, 2, "both rock materials");
  assert.match(r, /float top = smoothstep\(0\.74, 0\.92, vRockN\.y\)/);
  assert.ok(!/float damp = /.test(r), "no face moss smudges");
  // look pass 3g: the only wet/moss below the tops is anchored to the real ground height (cliff feet), High only
  assert.match(r, /float footWet = inP \* /);
  assert.match(read("src/game/world3d/ridges.tsx"), /<RidgeFootBoulders \/>/);
});

test("look pass 3: horizon cumulus heaps in the sky, wood steps on the footbridge, iPad grass recovers", () => {
  assert.match(read("src/game/world3d/lush/sky.tsx"), /float heaps\(vec3 d, out float lit\)/);
  assert.match(read("src/game/world3d/field.ts"), /if \(onStreamBridge\(x, z\)\) return "wood";/);
  const post = read("src/game/world3d/lush/post.tsx");
  assert.match(post, /fps > 42 && !live\.house && atmo\.grass < 0\.55/);
  assert.match(read("src/game/world3d/lush/atmo.ts"), /const q = getQuality\(\);\s*live\.quality = q;/, "?quality= drives gfxLevel");
});
