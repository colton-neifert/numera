import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const child = `import { createRequire } from "node:module";
import { mkdtempSync, rmSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= {
  addEventListener() {}, removeEventListener() {},
  createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; },
  body: { appendChild() {} },
};
const mem = {};
globalThis.localStorage = {
  getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; }, clear() {},
};
const root = process.cwd();
const req = createRequire(root + "/package.json");
const cacheDir = mkdtempSync(join(tmpdir(), "rest-contact-"));
const { createServer } = await import(root + "/node_modules/vite/dist/node/index.js");
const s = await createServer({
  root, configFile: false, cacheDir, resolve: { tsconfigPaths: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: "custom", logLevel: "error",
  plugins: [{
    name: "expose-soldier-pose-for-rest-test",
    enforce: "pre",
    transform(code, id) {
      if (id.split("?")[0] === root + "/src/game/world3d/soldiers/Soldiers.tsx")
        return { code: code + "\\nexport { pose as __restTestPose, rigFor as __restTestRig };\\n", map: null };
    },
  }],
});
console.warn = () => {};

try {
  const f = await s.ssrLoadModule("/src/game/world3d/people/folkRig.tsx");
  const sp = await s.ssrLoadModule("/src/game/world3d/people/folkSpec.ts");
  const rules = await s.ssrLoadModule("/src/game/world3d/npcLifeRules.ts");
  const field = await s.ssrLoadModule("/src/game/world3d/field.ts");
  const rc = await s.ssrLoadModule("/src/game/world3d/people/restContact.ts");
  const THREE = req("three");
  const J = f.FOLK_BONES, PARENT = f.FOLK_PARENT;

  function makeRig(spec) {
    const built = f.buildFolk(spec);
    const bones = built.rest.map((p, j) => {
      const b = new THREE.Bone();
      b.position.copy(p);
      if (PARENT[j] >= 0) b.position.sub(built.rest[PARENT[j]]);
      return b;
    });
    bones.forEach((b, j) => { if (PARENT[j] >= 0) bones[PARENT[j]].add(b); });
    const skel = new THREE.Skeleton(bones, built.rest.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
    const place = new THREE.Group();
    place.add(bones[0]);
    const K = f.FOLK_SCALE * spec.scale;
    place.scale.setScalar(K);
    const meshes = [];
    for (const [name, g] of Object.entries(built.geos)) {
      if (!g) continue;
      const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
      mesh.name = name;
      mesh.bind(skel, new THREE.Matrix4());
      place.add(mesh);
      meshes.push(mesh);
    }
    // The same visible and hidden facial parts and hands as a sleeping villager.
    for (const j of [J.mouth, J.mSmile, J.mFrown, J.mO]) bones[j].scale.setScalar(j === J.mouth ? 1 : 1e-4);
    for (const j of [J.openL, J.openR]) bones[j].scale.setScalar(1);
    for (const j of [J.fistL, J.fistR]) bones[j].scale.setScalar(1e-4);
    bones[J.eyes].scale.set(1, 0.12, 1);
    const reset = () => {
      for (const b of bones) b.quaternion.identity();
      place.position.set(0, -built.soleY * K + 0.005, 0);
      place.quaternion.identity();
    };
    reset();
    return { built, bones, place, meshes, K, reset, skel };
  }

  function updateSkin(scene, r) {
    scene.updateMatrixWorld(true);
    r.skel.update();
    for (const m of r.meshes) {
      m.bindMatrixInverse.copy(m.matrixWorld).invert();
    }
  }

  function dominant(g, i) {
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    let j = si.getX(i), best = sw.getX(i);
    for (let k = 1; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w > best) { best = w; j = si.getComponent(i, k); }
    }
    return j;
  }

  function measure(outer, r, gap) {
    updateSkin(outer, r);
    const lows = { back: Infinity, hips: Infinity, head: Infinity, heelL: Infinity, heelR: Infinity };
    let lowest = Infinity, lowestPart = "", count = 0;
    const v = new THREE.Vector3();
    const rest = r.built.rest;
    const hidden = new Set([J.mSmile, J.mFrown, J.mO, J.fistL, J.fistR]);
    for (const m of r.meshes) {
      const g = m.geometry, p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const j = dominant(g, i);
        if (hidden.has(j)) continue;
        m.getVertexPosition(i, v);
        v.applyMatrix4(m.matrixWorld);
        const d = gap(v);
        if (!Number.isFinite(d)) throw new Error("non-finite posed vertex");
        count++;
        if (d < lowest) {
          lowest = d;
          lowestPart = m.name + ":" + (Object.entries(J).find(([, n]) => n === j)?.[0] ?? j);
        }
        const t = (p.getY(i) - rest[J.torso].y) / Math.max(0.001, rest[J.head].y - rest[J.torso].y);
        let part = null;
        if (j === J.torso && t >= 0.45 && t <= 0.95) part = "back";
        else if ((j === J.torso && t <= 0.22) || j === J.root || j === J.skirt) part = "hips";
        else if (j === J.head) part = "head";
        else if (j === J.footL) part = "heelL";
        else if (j === J.footR) part = "heelR";
        if (part && d < lows[part]) lows[part] = d;
      }
    }
    return { ...lows, lowest, lowestPart, count };
  }

  const angle = THREE.MathUtils.degToRad(10);
  const gradient = Math.tan(angle);
  const results = [];
  const look = { tunic: "#8c5238", hair: "#5a3a22", skin: "#e2b28a", pants: "#4e4234", boots: "#333333", kit: "sweater" };
  for (const [size, extra, kid] of [
    ["child", {}, true], ["normal", {}, false], ["large", { size: 1.3, build: "heavy", wide: 1.15 }, false],
  ]) {
    const spec = sp.folkSpec({ ...look, ...extra }, "rest-test-" + size, kid, "villager");
    const cases = [];
    for (const kind of ["fire", "nap", "bed"]) {
      for (const slope of ["flat", "10deg"]) {
        const gx = slope === "flat" ? 0 : gradient * 0.8;
        const gz = slope === "flat" ? 0 : -gradient * 0.6;
        const base = kind === "bed" ? rc.COTTAGE_MATTRESS_TOP : 0;
        cases.push({
          name: size + "-" + kind + "-" + slope, kind, slope, x: 2, z: -1.5, yaw: 0.6, gx, gz,
          ground: (x, z) => base + gx * (x - 2) + gz * (z + 1.5),
          normalY: slope === "flat" ? 1 : Math.cos(angle),
        });
      }
    }
    for (const [name, fx, fz, x, z] of [["oak", 72, -292, 74.1, -291.2], ["pond", -90, -169, -88, -168.3]]) {
      const st = rules.createLoungerState(fx, fz, x, z, 0, 0, true);
      cases.push({ name: size + "-" + name, kind: "fire", slope: "terrain", x, z, fx, fz, yaw: st.yaw + 0.55, ground: field.heightAt, normalY: 1 });
    }
    for (const c0 of cases) {
      const r = makeRig(spec);
      const outer = new THREE.Group(), lift = new THREE.Group();
      const middle = c0.kind === "bed" ? new THREE.Group() : outer;
      if (middle !== outer) outer.add(middle);
      middle.add(lift);
      lift.add(r.place);
      const c = rc.createRestContact(c0.kind, { current: outer });
      c.place = r.place; c.K = r.K; c.soleY = r.built.soleY;
      c.table = rc.restTable(r.built, PARENT, r.K, c0.kind);
      const gap = v => (v.y - c0.ground(v.x, v.z)) * c0.normalY;
      const setFrame = u => {
        rc.beginRestFrame(c, r.place);
        r.reset();
        const y = c0.ground(c0.x, c0.z);
        outer.position.set(c0.x, y, c0.z);
        outer.rotation.set(0, c0.yaw, 0);
        c.active = u > 0; c.u = u;
        if (c0.kind !== "bed") rc.setRestGround(c, c0.x, c0.z, c0.yaw, c0.ground);
        else {
          middle.rotation.set(-u * Math.PI * 0.48, 0, 0);
          middle.position.set(0, u * 0.14, u * 0.35);
          if (c0.slope === "10deg") rc.setRestGround(c, c0.x, c0.z, c0.yaw, c0.ground);
          c.surfaceY = y; c.yaw = c0.yaw; c.shiftZ = u * 0.35;
        }
        if (c.active) rc.applyRestLimbs(c0.kind, u, r.bones, 0, r.built.rest, c.table);
        rc.resolveRestContact(c);
      };

      setFrame(1);
      const settled = measure(outer, r, gap);
      results.push({ name: c0.name, kind: c0.kind, slope: c0.slope, settled });
    }
  }

  const soldiers = [];
  const sol = await s.ssrLoadModule("/src/game/world3d/soldiers/Soldiers.tsx");
  const defs = await s.ssrLoadModule("/src/game/world3d/soldiers/soldierDefs.ts");
  const brain = await s.ssrLoadModule("/src/game/world3d/soldiers/soldierBrain.ts");
  const soldierGround = await s.ssrLoadModule("/src/game/world3d/soldiers/soldierGround.ts");
  const seen = new Set();
  for (const camp of defs.CAMPS) {
    const unit = brain.makeSoldier(camp, 0, 1);
    const key = unit.kind + ":" + unit.tier + ":" + (unit.variant ?? "");
    if (seen.has(key)) continue;
    seen.add(key);
    const rig = sol.__restTestRig(unit);
    for (const state of ["fall", "char", "sit", "sleep"]) {
      for (const slope of ["flat", "10deg"]) {
        const outer = new THREE.Group(), inner = new THREE.Group();
        inner.scale.setScalar(brain.soldierScale(unit));
        outer.add(inner);
        const p = { inner };
        for (const name of ["body", "head", "armL", "armR", "legL", "legR"]) {
          p[name] = new THREE.Group();
          p[name].position.set(...rig.at[name]);
          const mesh = new THREE.Mesh(rig[name], new THREE.MeshBasicMaterial());
          mesh.name = name;
          p[name].add(mesh);
        }
        inner.add(p.body, p.legL, p.legR);
        p.body.add(p.head, p.armL, p.armR);
        const gx = slope === "flat" ? 0 : gradient * 0.8;
        const gz = slope === "flat" ? 0 : -gradient * 0.6;
        const ground = (x, z) => gx * x + gz * z;
        const yaw = 0.6;
        outer.position.set(0, 0, 0);
        outer.rotation.y = yaw;
        const u = { s: { ...unit, st: state, age: 10, spd: 0, knockY: 0, kbPhase: 0 }, p, seed: 1 };
        sol.__restTestPose(u, 0);
        soldierGround.groundRestingSoldier(u, outer, ground);
        outer.updateMatrixWorld(true);
        const parts = {};
        const v = new THREE.Vector3();
        let finite = true;
        inner.traverse(o => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          let lowest = Infinity;
          for (let i = 0; i < pos.count; i++) {
            o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
            const d = (v.y - ground(v.x, v.z)) * (slope === "flat" ? 1 : Math.cos(angle));
            if (!Number.isFinite(d)) finite = false;
            if (d < lowest) lowest = d;
          }
          if (pos.count) parts[o.name] = lowest;
        });
        soldiers.push({ name: key + "-" + state + "-" + slope, kind: unit.kind, state, slope, parts, finite });
      }
    }
  }

  writeSync(3, JSON.stringify({ results, soldiers }));
} finally {
  await s.close();
  rmSync(cacheDir, { recursive: true, force: true });
}
process.exit(0);
`;

const root = fileURLToPath(new URL("..", import.meta.url));
let cached;
function result() {
  if (!cached) {
    const out = spawnSync(process.execPath, ["--input-type=module", "-"], {
      cwd: root, input: child, encoding: "utf8", maxBuffer: 16 << 20,
      stdio: ["pipe", "pipe", "pipe", "pipe"],
    });
    assert.equal(out.status, 0, (out.stderr || "") + (out.stdout || "") + (out.error ? String(out.error) : ""));
    cached = JSON.parse(out.output[3]);
  }
  return cached;
}

const cm = n => Number.isFinite(n) ? (n * 100).toFixed(1) + " cm" : String(n);

test("back, hips, head and heels of every sleeping villager rest on flat and 10 degree surfaces", t => {
  const rows = result().results.filter(r => r.slope !== "terrain");
  assert.equal(rows.length, 18);
  const failures = [];
  for (const r of rows) {
    const m = r.settled;
    t.diagnostic(r.name + ": " + ["back", "hips", "head", "heelL", "heelR", "lowest"].map(k => k + " " + cm(m[k])).join(", "));
    assert.ok(m.count > 0, r.name);
    for (const k of ["back", "hips"]) {
      if (!Number.isFinite(m[k]) || Math.abs(m[k]) > 0.03) failures.push(r.name + " " + k + " " + cm(m[k]));
    }
    for (const k of ["heelL", "heelR"]) {
      if (!Number.isFinite(m[k]) || m[k] > 0.06) failures.push(r.name + " " + k + " " + cm(m[k]));
    }
    if (!Number.isFinite(m.head)) failures.push(r.name + " head not measured");
    if (m.lowest < -0.03) failures.push(r.name + " " + m.lowestPart + " " + cm(m.lowest));
  }
  assert.deepEqual(failures, []);
});

test("villagers resting on actual uneven ground stay above it", () => {
  const rows = result().results.filter(r => r.slope === "terrain");
  assert.equal(rows.length, 6);
  for (const r of rows) {
    const m = r.settled;
    assert.ok(Number.isFinite(m.lowest) && m.lowest >= -0.03, r.name + " " + m.lowestPart + " " + cm(m.lowest));
    for (const k of ["back", "hips"]) assert.ok(Math.abs(m[k]) <= 0.03, r.name + " " + k + " " + cm(m[k]));
    for (const k of ["heelL", "heelR"]) assert.ok(m[k] <= 0.06, r.name + " " + k + " " + cm(m[k]));
    assert.ok(Number.isFinite(m.head), r.name + " head not measured");
  }
});

test("defeated soldiers and soldiers on logs stay above the ground", () => {
  const rows = result().soldiers;
  assert.ok(rows.length > 0);
  const failures = [];
  for (const r of rows) {
    assert.ok(r.finite && Object.keys(r.parts).length > 0, r.name + " not measured");
    for (const [part, lowest] of Object.entries(r.parts)) {
      // Heads, armour and tails may sink slightly further than the rest of a soldier.
      const armoured = r.kind === "hollowknight" || (r.kind === "rustback" && part === "body");
      const tailed = part === "body" && (r.kind === "cinderjaw" || r.kind === "dunejackal");
      const limit = part === "head" || part === "tail" || /armou?r/i.test(part) || armoured || tailed ? -0.05 : -0.03;
      if (!Number.isFinite(lowest) || lowest < limit)
        failures.push(r.name + " " + part + " " + cm(lowest));
    }
  }
  assert.deepEqual(failures, []);
});
