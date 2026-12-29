// NUM-167: swept hero parts (and the hands, horse and bike built the same way) must be wound outward,
// so front-side materials draw the near surface. Inside-out lower trousers left the boot cuffs looking empty.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createServer } from "vite";

function signedVolume(g) {
  const p = g.getAttribute("position");
  const ix = g.index;
  const n = ix ? ix.count : p.count;
  const V = (a) => [p.getX(a), p.getY(a), p.getZ(a)];
  const c = [0, 0, 0];
  for (let j = 0; j < p.count; j++) { const v = V(j); for (let m = 0; m < 3; m++) c[m] += v[m] / p.count; }
  let vol = 0;
  for (let t = 0; t < n; t += 3) {
    const [a, b, d] = [0, 1, 2].map((o) => (ix ? ix.getX(t + o) : t + o));
    const A = V(a).map((q, m) => q - c[m]);
    const B = V(b).map((q, m) => q - c[m]);
    const D = V(d).map((q, m) => q - c[m]);
    const e = B.map((q, m) => q - A[m]);
    const f = D.map((q, m) => q - A[m]);
    const cr = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    vol += (A[0] * cr[0] + A[1] * cr[1] + A[2] * cr[2]) / 6;
  }
  return vol;
}

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const hp = await server.ssrLoadModule("/src/game/world3d/people/heroProposal.tsx");
const sb = await server.ssrLoadModule("/src/game/world3d/people/softBody.tsx");
const hg = await server.ssrLoadModule("/src/game/world3d/horseGeo.ts");
const bg = await server.ssrLoadModule("/src/game/world3d/bikeGeo.ts");
await server.close();

test("sweep with a cap at each end is wound outward", () => {
  const g = hp.sweep([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0, 1, 0)], () => 0.1, { segs: 8, n: 10, capStart: true, capEnd: true });
  assert.ok(signedVolume(g) > 0, `capped sweep volume ${signedVolume(g)}`);
  const ring = hp.sweep([0, 1, 2, 3, 4, 5].map((i) => new THREE.Vector3(Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5)), () => 0.05, { closed: true, segs: 24, n: 8 });
  assert.ok(signedVolume(ring) > 0, `closed sweep volume ${signedVolume(ring)}`);
});

test("closed hero leg, arm, hand, belt and hair parts have positive signed volume", () => {
  const G = hp.heroGeos();
  const bad = [];
  const check = (name, g) => { const v = signedVolume(g); if (!(v > 0)) bad.push(`${name}=${v.toExponential(2)}`); };
  for (const B of [G.body, G.bodyRig]) {
    const tag = B === G.body ? "body" : "bodyRig";
    for (let i = 0; i < 2; i++) {
      const l = B.legs[i];
      for (const k of ["trousers", "trousersLo", "foot", "sole", "tongue", "laces"]) check(`${tag}.legs.${i}.${k}`, l[k]);
      const a = B.arms[i];
      for (const k of ["upper", "fore", "bracer"]) if (a[k]) check(`${tag}.arms.${i}.${k}`, a[k]);
    }
    check(`${tag}.belt`, B.belt);
  }
  for (let i = 0; i < 2; i++) for (const k of ["hand", "fist", "mudra"]) check(`${k}.${i}`, G[k][i]);
  for (const h of [G.hair, G.hairTeen]) {
    h.locks.forEach((g, i) => check(`locks.${i}`, g));
    h.hiLocks.forEach((g, i) => check(`hiLocks.${i}`, g));
  }
  assert.deepEqual(bad, []);
});

test("horse and bike swept parts have positive signed volume", () => {
  const bad = [];
  for (const f of ["horseBodyGeo", "horseNeckGeo", "horseHeadGeo", "horseManeGeo", "horseTailGeo"]) {
    const v = signedVolume(hg[f]());
    if (!(v > 0)) bad.push(`${f}=${v.toExponential(2)}`);
  }
  for (const k of ["fairing", "belly", "tank", "seat", "engine"]) {
    const v = signedVolume(bg.bikeGeos[k]);
    if (!(v > 0)) bad.push(`bike.${k}=${v.toExponential(2)}`);
  }
  for (const side of [1, -1]) {
    const v = signedVolume(sb.handGeo(side, true, true));
    if (!(v > 0)) bad.push(`hand${side}=${v.toExponential(2)}`);
  }
  assert.deepEqual(bad, []);
});
