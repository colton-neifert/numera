import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import ts from "typescript";
import { readFileSync } from "node:fs";

// Pull the real h3/n3/subdivideRock source out of rockMat.ts (the module itself drags in the whole game).
function loadSubdivide() {
  const src = readFileSync(new URL("../src/game/world3d/rockMat.ts", import.meta.url), "utf8");
  const a = src.indexOf("function h3(");
  const b = src.indexOf("\n}\n", src.indexOf("export function subdivideRock(")) + 3;
  assert.ok(a > 0 && b > a, "found subdivideRock in rockMat.ts");
  const js = ts.transpileModule(src.slice(a, b).replace("export function", "function"), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  return new Function("THREE", js + "\nreturn subdivideRock;")(THREE);
}
const subdivideRock = loadSubdivide();

// Run 496 BOOT_STALL: the typed-array subdivideRock must give the exact same geometry as the old
// number[] version (kept here as the reference), just without the boot-time garbage.
function h3(x, y, z, s) { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return v - Math.floor(v); }
function n3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => h3(xi + i, yi + j, zi + k, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
function oldSubdivide(geo, o) {
  const amp = o.amp ?? 2.5, f = o.freq ?? 0.05;
  let P = Array.from(geo.getAttribute("position").array);
  const cA = geo.getAttribute("color");
  let C = cA ? Array.from(cA.array) : null;
  for (let l = 0; l < (o.levels ?? 1); l++) {
    const np = [], nc = [];
    for (let t = 0; t < P.length; t += 9) {
      const v = (i, A) => [A[t + i * 3], A[t + i * 3 + 1], A[t + i * 3 + 2]];
      const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const tri = (A) => { const a = v(0, A), b = v(1, A), c = v(2, A), ab = m(a, b), bc = m(b, c), ca = m(c, a); return [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca].flat(); };
      np.push(...tri(P));
      if (C) nc.push(...tri(C));
    }
    P = np; if (C) C = nc;
  }
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    const k = o.ground ? Math.min(1, Math.max(0, (y - o.ground(x, z) - 1) / 10)) : 1;
    if (k <= 0) continue;
    const q = (s) => n3(x * f, y * f, z * f, s) + 0.45 * n3(x * f * 2.7, y * f * 2.7, z * f * 2.7, s + 7);
    P[i] = x + q(1) * amp * k; P[i + 1] = y + q(2) * amp * 0.6 * k; P[i + 2] = z + q(3) * amp * k;
    if (C) { const d = 1 + q(4) * 0.07; C[i] *= d; C[i + 1] *= d; C[i + 2] *= d; }
  }
  return { P: new Float32Array(P), C: C ? new Float32Array(C) : null };
}
function sample(seed) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pos = [], col = [];
  for (let i = 0; i < 60 * 9; i++) { pos.push((r() - 0.5) * 40); col.push(r()); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

test("subdivideRock no longer builds number[] / spread pushes", () => {
  const src = readFileSync(new URL("../src/game/world3d/rockMat.ts", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export function subdivideRock("), src.indexOf("\n}\n", src.indexOf("export function subdivideRock(")));
  assert.ok(body.includes("Float64Array"));
  assert.ok(!body.includes("push(..."), "no spread pushes");
  assert.ok(!body.includes(".flat()"));
});

test("subdivideRock (typed arrays) matches the old version exactly", () => {
  for (const o of [{ levels: 2, amp: 0.48, freq: 0.45, ground: (x, z) => Math.sin(x) * 2 - 6 + z * 0.1 }, { levels: 1, amp: 0.34, freq: 0.45 }, { levels: 0 }]) {
    const ref = oldSubdivide(sample(7), o);
    const got = subdivideRock(sample(7), o);
    assert.deepEqual(got.getAttribute("position").array, ref.P);
    assert.deepEqual(got.getAttribute("color").array, ref.C);
  }
});

test("field ledges build their hi meshes lazily, one per frame, nearest first", () => {
  const src = readFileSync(new URL("../src/game/world3d/fieldLedgeArt.tsx", import.meta.url), "utf8");
  assert.match(src, /FIELD_LEDGES\.map\(\(L\) => \(\{ hi: null as THREE\.BufferGeometry \| null, lo: cliffMesh\(\[L\], low, "lo"\) \}\)\)/);
  assert.ok(!/hi: cliffMesh\(\[L\], low, "hi"\)/.test(src), "no eager hi build at mount");
  assert.match(src, /new THREE\.Mesh\(g\.hi \?\? g\.lo, cliffMat\)/);
  assert.match(src, /if \(want >= 0\) \{\s*const g = cliffMesh\(\[FIELD_LEDGES\[want\]!\], low, "hi"\);/);
  assert.match(src, /const HI_PREBUILD = \d+;/);
});
