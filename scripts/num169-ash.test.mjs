// NUM-169: Ash uses the shared adult villager rig; sword, shield and elbows face correctly.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";

const root = process.cwd();
let server, model, pose, spec, outdoor;

before(async () => {
  const ctx = new Proxy(function () {}, {
    get(_, k) {
      if (k === "createImageData" || k === "getImageData") return (a, b) => ({ data: new Uint8ClampedArray(Math.max(4, (a.width ?? a) * (b ?? a.height ?? 1))) });
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
      if (k === Symbol.toPrimitive) return () => 0;
      return ctx;
    },
    apply() { return ctx; },
    set() { return true; },
  });
  globalThis.window ??= globalThis;
  globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/", hostname: "localhost" };
  globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {} };
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
  globalThis.addEventListener ??= () => {};
  globalThis.removeEventListener ??= () => {};
  globalThis.document ??= {
    createElement() { return { width: 1, height: 1, style: {}, getContext() { return ctx; }, toDataURL() { return ""; }, addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {} }; },
    addEventListener() {}, removeEventListener() {}, documentElement: { style: {} },
  };
  const { createServer } = await import("vite");
  server = await createServer({
    configFile: false, root, resolve: { alias: { "@": root + "/src" } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: "custom", logLevel: "error",
  });
  const ash = await server.ssrLoadModule("/src/game/world3d/ashFolk169.tsx");
  pose = await server.ssrLoadModule("/src/game/world3d/ashPose169.ts");
  const dialogue = await server.ssrLoadModule("/src/game/dialogue.ts");
  spec = ash.ashFolkSpec();
  outdoor = dialogue.npcById("ash").look;
  model = ash.makeAshFolkModel();
});

after(async () => { await server?.close(); });

// Parent indices of the shared FolkRig bones.
const parent = [-1, 0, 1, 1, 1, 3, 4, 5, 6, 0, 0, 9, 10, 11, 12];

function skeleton(cycle = null, walking = false, walk = 0, time = 0) {
  const p = pose.ashPose169({ walking, walk, time, cycle }, model.dims);
  const B = pose.ASH_BONE, K = model.K;
  const world = new THREE.Group(), r = new THREE.Group();
  world.add(r);
  r.scale.setScalar(K);
  const bones = parent.map((par, i) => {
    const b = new THREE.Bone();
    b.position.copy(model.built.rest[i]);
    if (par >= 0) b.position.sub(model.built.rest[par]);
    return b;
  });
  parent.forEach((par, i) => (par < 0 ? r : bones[par]).add(bones[i]));
  for (const [name, j] of [
    ["torso", B.torso], ["head", B.head], ["lArm", B.armL], ["rArm", B.armR],
    ["lFore", B.foreL], ["rFore", B.foreR], ["lLeg", B.legL], ["rLeg", B.legR],
    ["lShin", B.shinL], ["rShin", B.shinR], ["lFoot", B.footL], ["rFoot", B.footR],
  ]) bones[j].rotation.set(...p[name]);
  const grip = (hand, offset, rotation) => {
    const g = new THREE.Group();
    g.position.copy(offset);
    g.rotation.set(...rotation);
    g.scale.setScalar(1 / K);
    bones[hand].add(g);
    return g;
  };
  const sword = grip(B.handR, model.grips.right, p.sword);
  const shield = grip(B.handL, model.grips.left, p.shield);
  world.updateMatrixWorld(true);
  const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z));
  return { p, bones, B, sword, shield, at };
}

test("Ash matches outdoor Ash and wears his navy training outfit on the adult villager body", () => {
  assert.equal(spec.kid, false);
  assert.equal(spec.hair, outdoor.hair);
  assert.equal(spec.hairStyle, outdoor.hairStyle);
  assert.equal(spec.skin, outdoor.skin);
  assert.equal(spec.outer, "#1f2a3a");
  assert.equal(spec.shirt, "#1f2a3a");
  assert.equal(spec.hat, null);
  const src = readFileSync(new URL("../src/game/world3d/ashTraining143.tsx", import.meta.url), "utf8");
  assert.match(src, /<AshFolk169 motion=/);
  assert.doesNotMatch(src, /<LushSkull|<capsuleGeometry/);
});

test("shared rig: positive x moves hanging limbs forward, negative x leans forward", () => {
  const down = new THREE.Vector3(0, -1, 0);
  assert.ok(down.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.5).z < 0);
  assert.ok(new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.2).z < 0);
  assert.ok(down.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.2).x > 0);
  assert.ok(new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.2).z < 0);
});

for (const [name, cycle] of [["ready", null], ["contact", 0.5], ["follow-through", 0.55]]) {
  test(name + ": hands, shield and sword tip are in front; elbows bend naturally", () => {
    const s = skeleton(cycle);
    const chest = s.at(s.bones[s.B.torso]);
    const rh = s.at(s.sword), lh = s.at(s.shield);
    const shield = s.at(s.shield, 0, 0, pose.ASH_SHIELD_OFFSET);
    const tip = s.at(s.sword, 0, pose.ASH_SWORD_TIP, 0);
    for (const [label, v] of Object.entries({ rh, lh, shield, tip })) {
      assert.ok(v.z < chest.z - 0.16, name + " " + label + ": " + JSON.stringify(v.toArray()));
    }
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(s.shield.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(s.shield.matrixWorld);
    assert.ok(normal.z < -0.98, "shield faces the dummy");
    assert.ok(up.y > 0.98, "shield emblem is upright");
    for (const side of ["L", "R"]) {
      const sh = s.at(s.bones[s.B["arm" + side]]);
      const el = s.at(s.bones[s.B["fore" + side]]);
      const hand = side === "L" ? lh : rh;
      const bend = el.clone().sub(sh).angleTo(hand.clone().sub(el));
      assert.ok(bend > 0.15 && bend < 2.5, side + " elbow bend " + bend);
      const line = hand.clone().sub(sh).normalize();
      const offset = el.clone().sub(sh);
      offset.addScaledVector(line, -offset.dot(line));
      assert.ok(offset.y < 0.02 && offset.x * (side === "R" ? 1 : -1) > -0.02, side + " elbow points the wrong way");
    }
    if (name === "ready") {
      assert.ok(tip.y > rh.y + 0.2 && tip.z < rh.z - 0.2, "ready blade points forward and up");
    } else {
      assert.ok(tip.y < rh.y, "strike blade cuts downward");
      assert.ok(s.p.torso[0] < 0, "torso leans into the strike");
    }
  });
}

test("wind-up raises the sword over the shoulder and the cut reaches the dummy at contact", () => {
  const w = skeleton(0.349999);
  assert.ok(w.at(w.bones[w.B.handR]).y > w.at(w.bones[w.B.armR]).y);
  const c = skeleton(0.5);
  let touched = false;
  for (let i = 0; i <= 40; i++) {
    const v = c.at(c.sword, 0, 0.1 + 0.88 * i / 40, 0);
    const body = (v.x / 0.42) ** 2 + ((v.y - 1.12) / 0.5) ** 2 + ((v.z + 1.25) / 0.37) ** 2;
    const head = (v.x / 0.29) ** 2 + ((v.y - 1.8) / 0.3) ** 2 + ((v.z + 1.25) / 0.28) ** 2;
    if (body <= 1 || head <= 1) touched = true;
  }
  assert.ok(touched, "blade touches the dummy at the existing contact time");
});

test("whole cycle and walking stay finite; walking arms oppose their legs; cape and tails trail behind", () => {
  const all = [];
  for (let i = 0; i < 100; i++) all.push(skeleton(i / 100, false, 0, i * 0.1));
  for (let i = 0; i < 20; i++) all.push(skeleton(null, true, i / 20 * Math.PI * 2, i * 0.1));
  for (const s of all) {
    for (const b of s.bones) assert.ok(b.matrixWorld.elements.every(Number.isFinite));
    assert.ok(s.p.cape < 0 && s.p.tails < 0);
    assert.ok(s.p.lShin[0] <= 0 && s.p.rShin[0] <= 0);
  }
  const a = skeleton(null, true, Math.PI / 2), b = skeleton(null, true, -Math.PI / 2);
  assert.ok(a.p.lLeg[0] > 0 && a.p.rLeg[0] < 0);
  assert.ok(a.at(a.sword).z < b.at(b.sword).z);
  assert.ok(a.at(a.shield).z > b.at(b.shield).z);
});

test("headband is one continuous band above the eyebrows with a centre-back knot and two tails", () => {
  const p = model.headband.attributes.position;
  const head = model.built.rest[pose.ASH_BONE.head];
  const brows = model.built.geos.brow.attributes.position;
  let browTop = -Infinity;
  for (let i = 0; i < brows.count; i++) browTop = Math.max(browTop, brows.getY(i));
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) / model.K + head.y > browTop);
  const first = new THREE.Vector3().fromBufferAttribute(p, 0);
  const last = new THREE.Vector3().fromBufferAttribute(p, 96);
  assert.ok(first.distanceTo(last) < 1e-6);
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < 96; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i), n = new THREE.Vector3().fromBufferAttribute(p, i + 1);
    assert.ok(v.distanceTo(n) < 0.03);
    minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z);
  }
  assert.ok(minZ < 0 && maxZ > 0);
  assert.ok(Math.abs(model.knot.x) < 1e-6 && model.knot.z > 0);
  assert.equal(model.tails.length, 2);
  for (const t of model.tails) {
    const tp = t.attributes.position;
    assert.ok(tp.getY(tp.count - 1) < -0.1);
  }
});

test("equipment attaches to the villager bones, and the shield reuses the hero's emblem", async () => {
  const src = readFileSync(new URL("../src/game/world3d/ashFolk169.tsx", import.meta.url), "utf8");
  const rig = readFileSync(new URL("../src/game/world3d/people/folkRig.tsx", import.meta.url), "utf8");
  assert.ok(rig.includes("b.name = `folk${j}`;"));
  const m = src.match(/\/(.+)\/\.test\(o\.name\)/);
  assert.ok(m, "bone matching expression");
  const re = new RegExp(m[1]);
  for (let j = 0; j < model.built.rest.length; j++) assert.ok(re.test("folk" + j), "matches folk" + j);
  for (const other of ["folk", "folkd", "folk1x", "other1", "ash-sword-169"]) assert.equal(re.test(other), false);
  assert.match(src, /if \(bones && bones\.length > 0\) \{/);
  const shields = await server.ssrLoadModule("/src/game/world3d/dekuShield.ts".replace(".ts", ".tsx"));
  const a = shields.heroShieldEmblem(), b = shields.heroShieldEmblem();
  assert.equal(a.geometry, b.geometry);
  assert.equal(a.texture, b.texture);
  assert.match(src, /const emblem = useMemo\(\(\) => heroShieldEmblem\(\), \[\]\);/);
  const p = model.shieldGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i));
    assert.ok(r <= 0.255 + 1e-6);
    if (r > 0.254) assert.ok(Math.abs(r - 0.255) < 1e-6);
  }
  const e = a.geometry.attributes.position;
  for (let i = 0; i < e.count; i++) {
    const x = e.getX(i) * model.emblemScale;
    const z = e.getZ(i) * model.emblemScale + model.front(0) + 0.004 - 0.031 * model.emblemScale;
    assert.ok(Math.abs(z - model.front(x) - 0.004) < 1e-5, "emblem lies just above the curved shield");
  }
});

test("feet point forward and the whole swing joins up smoothly", () => {
  for (const cycle of [null, 0, 0.2, 0.35, 0.5, 0.55, 0.85, 0.99]) {
    const s = skeleton(cycle);
    for (const foot of [s.B.footL, s.B.footR]) {
      const toe = new THREE.Vector3(0, 0, -1).transformDirection(s.bones[foot].matrixWorld);
      const up = new THREE.Vector3(0, 1, 0).transformDirection(s.bones[foot].matrixWorld);
      assert.ok(toe.z < -0.99, "toe forward " + JSON.stringify(toe.toArray()));
      assert.ok(up.y > 0.99, "sole flat");
    }
  }
  let prev = skeleton(0);
  for (let i = 1; i <= 200; i++) {
    const s = skeleton(i === 200 ? 0 : i / 200);
    for (const key of ["sword", "shield"]) {
      const d = s.at(s[key]).distanceTo(prev.at(prev[key]));
      assert.ok(d < 0.16, key + " jumps " + d + " at " + i / 200);
    }
    prev = s;
  }
});

test("every bone name Ash looks up exists in the actual villager rig", async () => {
  const ts = (await import("typescript")).default;
  const load = (name) => readFileSync(new URL("../src/game/world3d/" + name, import.meta.url), "utf8");
  const src = load("ashFolk169.tsx"), rig = load("people/folkRig.tsx");
  const parse = (name, text) => ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const all = (node, pred, out = []) => {
    if (pred(node)) out.push(node);
    ts.forEachChild(node, (child) => { all(child, pred, out); });
    return out;
  };
  const rs = parse("folkRig.tsx", rig), as = parse("ashFolk169.tsx", src);
  const definition = (name) => {
    const found = all(rs, (n) => ts.isVariableDeclaration(n) && n.name.getText(rs) === name);
    assert.ok(found.length, "rig defines " + name);
    return found[0].initializer.getText(rs).replace(/ as const$/, "");
  };
  const J = Function("return (" + definition("J") + ")")();
  const parents = Function("return (" + definition("PARENT") + ")")();
  const naming = all(rs, (n) => ts.isBinaryExpression(n) && n.left.getText(rs) === "b.name");
  assert.equal(naming.length, 1);
  const nameOf = Function("j", "return (" + naming[0].right.getText(rs) + ")");
  assert.equal(model.built.rest.length, parents.length);
  const bones = model.built.rest.map((rest, j) => {
    const bone = new THREE.Bone();
    bone.name = nameOf(j);
    bone.position.copy(rest);
    return bone;
  });
  const wrap = { current: new THREE.Group() };
  bones.forEach((bone, j) => {
    if (parents[j] >= 0) {
      bone.position.sub(model.built.rest[parents[j]]);
      bones[parents[j]].add(bone);
    } else wrap.current.add(bone);
  });

  // Run the component's real discovery callback against the named rig.
  const callbacks = all(as, (n) => ts.isArrowFunction(n) && n.body.getText(as).includes("const found:"));
  assert.equal(callbacks.length, 1);
  let found;
  const js = ts.transpileModule("const cb = " + callbacks[0].getText(as) + ";", {
    compilerOptions: { target: ts.ScriptTarget.ES2020 },
  }).outputText;
  Function("THREE", "wrap", "setBones", js + "\ncb();")(THREE, wrap, (v) => { found = v; });

  const references = all(as, (n) => ts.isPropertyAccessExpression(n) && n.expression.getText(as) === "B")
    .map((n) => n.name.text);
  assert.ok(references.length > 0);
  for (const name of new Set([...references, ...Object.keys(pose.ASH_BONE)])) {
    assert.ok(Object.hasOwn(pose.ASH_BONE, name), "undefined Ash bone name B." + name);
    assert.ok(Object.hasOwn(J, name), "villager rig has no bone named " + name);
    assert.equal(pose.ASH_BONE[name], J[name], name + " refers to the correct villager joint");
    const bone = wrap.current.getObjectByName(nameOf(pose.ASH_BONE[name]));
    assert.ok(bone?.isBone, "missing rig bone " + name);
    assert.equal(found[pose.ASH_BONE[name]], bone, "Ash discovers " + name);
  }
  for (const file of ["ashFolk169.tsx", "ashPose169.ts", "ashTraining143.tsx"]) {
    const text = load(file);
    for (const m of text.matchAll(/\b(?:ASH_BONE|pose\.ASH_BONE)\.(\w+)/g)) {
      assert.ok(Object.hasOwn(J, m[1]), file + ": missing bone " + m[1]);
      assert.ok(Object.hasOwn(pose.ASH_BONE, m[1]), file + ": undefined bone " + m[1]);
    }
    for (const m of text.matchAll(/getObjectByName\(\s*["'`](folk[^"'`]*)["'`]\s*\)/g)) {
      assert.ok(wrap.current.getObjectByName(m[1])?.isBone, file + ": missing bone " + m[1]);
    }
  }
});
