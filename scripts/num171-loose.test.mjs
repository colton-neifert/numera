// NUM-171: the hero's everyday jeans and sleeves are loose, gather tightly at boots and wrists,
// carry sewn-on patches, and leave the shared villager and suit body unchanged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createServer } from "vite";

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const hp = await server.ssrLoadModule("/src/game/world3d/people/heroProposal.tsx");
const ts = await server.ssrLoadModule("/src/game/timeSkip.ts");
await server.close();

const G = hp.heroGeos();
const bodies = [
  { name: "static", B: G.body },
  { name: "rig", B: G.bodyRig },
].map((x) => ({ ...x, L: hp.looseHeroClothes(x.B) }));

function triangles(g, matrix = null) {
  const p = g.getAttribute("position"), ix = g.index;
  const n = ix ? ix.count : p.count;
  const verts = [];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    if (matrix) v.applyMatrix4(matrix);
    verts.push(v);
  }
  const out = [];
  for (let t = 0; t < n; t += 3) {
    out.push([0, 1, 2].map((o) => verts[ix ? ix.getX(t + o) : t + o]));
  }
  return out;
}

function slice(g, y) {
  const pts = [];
  for (const tri of triangles(g)) for (let e = 0; e < 3; e++) {
    const a = tri[e], b = tri[(e + 1) % 3];
    if ((a.y >= y) === (b.y >= y)) continue;
    const t = (y - a.y) / (b.y - a.y);
    pts.push(a.clone().lerp(b, t));
  }
  return pts;
}
const extent = (pts, axis) => Math.max(...pts.map((p) => p[axis])) - Math.min(...pts.map((p) => p[axis]));

test("loose jeans are clearly wider and deeper at thigh, knee and calf, but not huge", () => {
  for (const { name, B, L } of bodies) for (let i = 0; i < 2; i++) {
    for (const [label, part, y] of [
      ["thigh", "trousers", 0.65],
      ["knee", "trousers", 0.465],
      ["knee lower", "trousersLo", 0.445],
      ["calf", "trousersLo", 0.412],
    ]) {
      const a = slice(B.legs[i][part], y), b = slice(L.legs[i][part], y);
      assert.ok(a.length && b.length, `${name} leg${i} ${label} has a slice`);
      for (const axis of ["x", "z"]) {
        const ratio = extent(b, axis) / extent(a, axis);
        console.log(`# ${name} ${i} ${label} ${axis}: ${extent(a, axis).toFixed(4)} -> ${extent(b, axis).toFixed(4)} (${ratio.toFixed(2)})`);
        assert.ok(ratio > 1.15 && ratio < 1.7, `${name} leg${i} ${label} ${axis} ratio ${ratio.toFixed(3)}`);
      }
    }
    // Waist attachment remains close to the original.
    const top = slice(L.legs[i].trousers, 0.875), oldTop = slice(B.legs[i].trousers, 0.875);
    assert.ok(Math.abs(extent(top, "x") - extent(oldTop, "x")) < 0.012, "loose jeans stay under the waistband");
  }
});

test("gathered jean hems fit inside the boot cuff", () => {
  for (const { name, B, L } of bodies) for (let i = 0; i < 2; i++) {
    const l = B.legs[i], g = L.legs[i].trousersLo;
    const rad = (p) => Math.hypot(p.x - l.ank.x, p.z - l.ank.z);
    const puff = Math.max(...slice(g, 0.409).map(rad));
    for (let y = 0.115; y <= 0.373; y += 0.008) {
      const tp = slice(g, y);
      const bp = [...slice(l.shaft, y), ...slice(l.cuff, y)];
      assert.ok(tp.length && bp.length, `${name} leg${i} y=${y.toFixed(3)}`);
      const tr = Math.max(...tp.map(rad)), br = Math.min(...bp.filter((p) => rad(p) > 0.04).map(rad));
      assert.ok(tr < 0.04 && tr > 0.03, `${name} hem radius ${tr.toFixed(4)} at ${y.toFixed(3)}`);
      assert.ok(tr < br - 0.003, `${name} hem ${tr.toFixed(4)} inside boot ${br.toFixed(4)}`);
      assert.ok(puff > tr * 1.6, "fabric puffs above the tucked hem");
    }
  }
});

test("loose full sleeves gather into a snug wrist cuff under the bracer", () => {
  for (const { name, B, L } of bodies) for (let i = 0; i < 2; i++) {
    const a = B.arms[i], l = L.arms[i];
    const upperOld = extent(slice(a.upper, 1.04), "x"), upperNew = extent(slice(l.upper, 1.04), "x");
    assert.ok(upperNew > upperOld * 1.35 && upperNew < upperOld * 2.3, `upper sleeve ${upperOld} -> ${upperNew}`);
    const axis = a.wr.clone().sub(a.el);
    const len2 = axis.lengthSq();
    const project = (p) => {
      const v = p.clone().sub(a.el);
      const t = v.dot(axis) / len2;
      return { t, r: v.addScaledVector(axis, -t).length() };
    };
    const pts = (g) => {
      const p = g.getAttribute("position");
      return Array.from({ length: p.count }, (_, k) => project(new THREE.Vector3().fromBufferAttribute(p, k)));
    };
    const fore = pts(l.fore), bracer = pts(l.bracer);
    const middle = fore.filter((p) => p.t > 0.2 && p.t < 0.45);
    assert.ok(middle.length > 0);
    assert.ok(Math.min(...middle.map((p) => p.r)) > 0.046, `${name} forearm sleeve is full`);
    const end = fore.filter((p) => p.t >= 0.99 && p.r > 0.001);
    assert.ok(end.length >= 12, "wrist has an end ring");
    for (const p of end) assert.ok(p.r > 0.025 && p.r < 0.037, name + " sleeve end radius " + p.r.toFixed(4));
    // Every sleeve vertex inside the bracer stays within its leather.
    for (const p of fore.filter((q) => q.t >= Math.min(...bracer.map((b) => b.t)) + 0.04)) {
      const u = (p.t - 0.71) / (1.07 - 0.71);
      const br = 0.043 - 0.005 * u;
      assert.ok(p.r < br - 0.003, `${name} sleeve ${p.r.toFixed(4)} through bracer ${br.toFixed(4)}`);
    }
    assert.ok(Math.max(...fore.map((p) => p.t)) <= 1.001, "sleeve does not cover the hand");
  }
});

function posedLeg(B, L, i, age, thighX, shinX) {
  const l = B.legs[i];
  const AB = ts.AGE_BUILD[age];
  const hip = hp.legPt(l.hip.clone());
  hip.x *= AB.hip;
  const knee = hp.legPt(l.knee.clone());
  knee.x += l.hip.x * (AB.hip - 1);

  const root = new THREE.Group();
  root.position.copy(hip);
  const side = i === 0 ? -1 : 1;
  root.rotation.set(thighX, 0, -side * 0.035);
  const space = (parent, joint) => {
    const scale = new THREE.Group();
    scale.scale.set(AB.leg, 1, AB.leg);
    const back = new THREE.Group();
    back.position.copy(joint).negate();
    const leg = new THREE.Group();
    leg.scale.set(1, hp.LEG_K, 1);
    parent.add(scale); scale.add(back); back.add(leg);
    return leg;
  };
  const thighSpace = space(root, hip);
  const shin = new THREE.Group();
  shin.position.copy(knee).sub(hip);
  shin.rotation.x = shinX;
  root.add(shin);
  const shinSpace = space(shin, knee);
  root.updateMatrixWorld(true);

  const parts = [
    ...triangles(L.legs[i].trousers, thighSpace.matrixWorld),
    ...L.legs[i].patches.flatMap((p) => triangles(p.cloth, thighSpace.matrixWorld)),
    ...triangles(L.legs[i].trousersLo, shinSpace.matrixWorld),
    ...triangles(L.legs[i].kneeCap, shinSpace.matrixWorld),
  ];
  return { parts, side };
}

test("loose legs never cross each other while walking or running, at ages 8 and 15", () => {
  const { B, L } = bodies[1];
  for (const age of ["young", "teen"]) for (const gait of ["walk", "run", "sprint"]) {
    const stride = 0.55 * (gait === "sprint" ? 1.55 : gait === "run" ? 1.28 : 1);
    const kneeLift = gait === "sprint" ? 1.05 : gait === "run" ? 0.78 : 0.66;
    let minGap = Infinity;
    for (let k = 0; k < 12; k++) {
      const ph = (k / 12) * Math.PI * 2;
      const ce = Math.sin(ph), step = Math.cos(ph);
      const legs = [-1, 1].map((side, i) => {
        const sw = -side * ce * stride;
        const thigh = sw > 0 ? sw * 1.12 : sw * 0.42;
        const air = Math.max(0, -side * step), plant = Math.max(0, side * step);
        return posedLeg(B, L, i, age, thigh, -(air * kneeLift + plant * 0.28));
      });
      let leftMax = -Infinity, rightMin = Infinity;
      for (const tri of legs[0].parts) for (const p of tri) if (p.x > leftMax) leftMax = p.x;
      for (const tri of legs[1].parts) for (const p of tri) if (p.x < rightMin) rightMin = p.x;
      // Triangle interiors cannot extend beyond the extreme vertices, so this plane separates the whole legs.
      minGap = Math.min(minGap, rightMin - leftMax);
    }
    console.log(`# ${age} ${gait} minimum leg gap ${minGap.toFixed(4)}`);
    assert.ok(minGap > 0.005, `${age} ${gait}: leg gap ${minGap.toFixed(4)}`);
  }
});

function volume(g) {
  let v = 0;
  for (const [a, b, c] of triangles(g)) v += a.dot(new THREE.Vector3().crossVectors(b, c)) / 6;
  return v;
}

test("loose clothing geometry is finite and wound outward", () => {
  for (const { name, L } of bodies) for (let i = 0; i < 2; i++) {
    const a = L.arms[i], l = L.legs[i];
    const all = { upper: a.upper, fore: a.fore, bracer: a.bracer, trousers: l.trousers, trousersLo: l.trousersLo, kneeCap: l.kneeCap };
    for (const p of l.patches) {
      all[p.name] = p.cloth;
      all[p.name + " stitches"] = p.stitches;
    }
    for (const [key, g] of Object.entries(all)) {
      for (const attr of ["position", "normal"]) {
        const arr = g.getAttribute(attr).array;
        let ok = true;
        for (let k = 0; k < arr.length; k++) if (!Number.isFinite(arr[k])) { ok = false; break; }
        assert.ok(ok, `${name} ${i} ${key} ${attr} is finite`);
      }
      if (!["knee", "thigh", "back"].includes(key)) assert.ok(volume(g) > 0, `${name} ${i} ${key} outward`);
    }
  }
});

test("three sewn patches lie flush on one side of the knee", () => {
  for (const { name, B, L } of bodies) {
    const patches = L.legs.flatMap((l, i) => l.patches.map((p) => ({ p, i, l })));
    assert.deepEqual(patches.map((x) => x.p.name).sort(), ["back", "knee", "thigh"]);
    const knee = patches.find((x) => x.p.name === "knee"), thigh = patches.find((x) => x.p.name === "thigh");
    assert.notEqual(knee.i, thigh.i);
    for (const { p, i, l } of patches) {
      const mesh = new THREE.Mesh(l.trousers, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      mesh.updateMatrixWorld(true);
      const ray = new THREE.Raycaster();
      const leg = B.legs[i];
      for (const [kind, g] of [["cloth", p.cloth], ["stitches", p.stitches]]) {
        const pos = g.getAttribute("position");
        for (let k = 0; k < pos.count; k += 3) {
          const v = new THREE.Vector3().fromBufferAttribute(pos, k);
          assert.ok(v.y > leg.knee.y + 0.02, `${name} ${p.name} stays above the knee joint`);
          const c = leg.hip.clone().lerp(leg.knee, (leg.hip.y - v.y) / (leg.hip.y - leg.knee.y));
          c.y = v.y;
          const d = v.clone().sub(c).normalize();
          ray.set(c, d);
          const hits = ray.intersectObject(mesh, false);
          assert.ok(hits.length, `${p.name} projects onto trousers`);
          const off = v.distanceTo(c) - Math.max(...hits.map((h) => h.distance));
          assert.ok(off > -0.0005 && off < 0.007, `${name} ${p.name} ${kind} offset ${off.toFixed(4)}`);
          if (kind === "cloth") assert.ok(off > 0, `${name} ${p.name} sinks into trousers: ${off.toFixed(4)}`);
        }
      }
    }
  }
});

test("villagers and suited heroes keep the original body geometry", () => {
  for (const { B, L } of bodies) {
    assert.equal(hp.looseHeroClothes(B), L);
    for (let i = 0; i < 2; i++) {
      assert.notEqual(B.legs[i].trousers, L.legs[i].trousers);
      assert.notEqual(B.arms[i].upper, L.arms[i].upper);
      assert.equal(B.legs[i].patches, undefined);
    }
  }
  const src = readFileSync(new URL("../src/game/world3d/people/heroProposal.tsx", import.meta.url), "utf8");
  assert.match(src, /const id = useKitId\(\);\s*return id \? null : looseHeroClothes\(B\);/);
  const folk = readFileSync(new URL("../src/game/world3d/people/folkRig.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(folk, /looseHeroClothes|heroLooseClothes/);
});
