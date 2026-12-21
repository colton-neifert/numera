import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORLD3D = path.join(ROOT, "src/game/world3d");

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(p);
  }
  return out;
}

const files = walk(WORLD3D);

test("NUM-101: no reversed smoothstep(edge0 >= edge1) calls in world3d shaders (GLSL ES 3.00 / Metal UB)", () => {
  const numeric = /smoothstep\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,/g;
  const symbolic = /smoothstep\(\s*([a-zA-Z_]\w*)\s*,\s*\1\s*-\s*[0-9.]+\s*,/g;
  const bad = [];
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    let m;
    while ((m = numeric.exec(src))) {
      const e0 = parseFloat(m[1]);
      const e1 = parseFloat(m[2]);
      if (e0 >= e1) bad.push(`${path.relative(ROOT, f)}: ${m[0]}`);
    }
    while ((m = symbolic.exec(src))) {
      bad.push(`${path.relative(ROOT, f)}: ${m[0]}`);
    }
  }
  assert.deepEqual(bad, [], `Found reversed smoothstep calls:\n${bad.join("\n")}`);
});

test("NUM-101: Fresnel pow(1.0 - max(dot(...), 0.0), exp) calls clamp base with max(0.0, ...)", () => {
  const unguarded = /pow\(\s*1\.0\s*-\s*max\(\s*dot\(/g;
  const bad = [];
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    if (unguarded.test(src)) bad.push(path.relative(ROOT, f));
    unguarded.lastIndex = 0;
  }
  assert.deepEqual(bad, [], `Found unguarded Fresnel pow() calls in: ${bad.join(", ")}`);
});

test("NUM-101: painterlyWorld guards cross(dFdx, dFdy) before normalize()", () => {
  const src = fs.readFileSync(path.join(WORLD3D, "painterlyWorld.ts"), "utf8");
  assert.doesNotMatch(src, /normalize\(\s*cross\(\s*dFdx\(vPaintW\)/);
  assert.match(src, /dot\(pwC,\s*pwC\)\s*>\s*1e-12/);
});

test("NUM-101: WorldCanvas resets gfxReady on tier change and avoids deprecated PCFSoftShadowMap", () => {
  const src = fs.readFileSync(path.join(WORLD3D, "WorldCanvas.tsx"), "utf8");
  assert.match(src, /subscribeQuality\(\(q\)\s*=>\s*\{[\s\S]*?setGfxReady\(false\);[\s\S]*?setTier\(q\);/);
  assert.match(src, /if\s*\(nextTier\s*!==\s*tier\)\s*\{[\s\S]*?setGfxReady\(false\);/);
  assert.doesNotMatch(src, /PCFSoftShadowMap/);
});

test("NUM-101: memShare resets material-sharing tables on renderer dispose/forceContextLoss", () => {
  const src = fs.readFileSync(path.join(WORLD3D, "memShare.ts"), "utf8");
  assert.match(src, /export function resetMaterialShare\(\)/);
  assert.match(src, /restoreAll\(\);\s*resetMaterialShare\(\);/);
});
