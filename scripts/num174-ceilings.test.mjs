import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as moduleApi from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import React from "react";
import * as THREE from "three";
import ts from "typescript";

// Keep the loader inside this committed test so a clean checkout can run it.
const rootUrl = pathToFileURL(path.resolve("package.json")).href;
const STORE_STUB = "const s = { quests: {}, gems: {}, worldsCleared: [], gemsPlaced: [], heroOutfit: '', wearSuit: '' }; export const worldUnlocked = () => true; export const useGame = Object.assign((f) => (f ? f(s) : s), { getState: () => s, setState: (p) => Object.assign(s, typeof p === 'function' ? p(s) : p), subscribe: () => () => {} });";
const hooks = moduleApi.registerHooks({
  resolve(spec, ctx, next) {
    if ((spec.startsWith(".") || spec.startsWith("/")) && ctx.parentURL?.startsWith("file:")) {
      const base = new URL(spec, ctx.parentURL);
      const p = fileURLToPath(base);
      for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
        if (/\/src\/game\/store\.ts$/.test(p + ext) && existsSync(p + ext)) return { url: "data:text/javascript," + encodeURIComponent(STORE_STUB), shortCircuit: true };
        if (/\.(ts|tsx)$/.test(p + ext) && existsSync(p + ext)) return next(base.href + ext, ctx);
      }
    }
    try { return next(spec, ctx); }
    catch (e) {
      if (!spec.startsWith(".") && !spec.startsWith("/") && !spec.includes(":")) return next(spec, { ...ctx, parentURL: rootUrl });
      throw e;
    }
  },
  load(url, ctx, next) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("/node_modules/")) {
      const file = fileURLToPath(url);
      const source = readFileSync(file, "utf8").split("import.meta.env").join("({DEV:false,PROD:true})");
      return { format: "module", shortCircuit: true, source: ts.transpileModule(source, { fileName: file, compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText };
    }
    if (url.startsWith("file:") && /\.(jpg|png|webp|glb|mp3|ogg|svg)$/.test(url)) return { format: "module", source: "export default '';", shortCircuit: true };
    return next(url, ctx);
  },
});

const src = (p) => readFileSync(p, "utf8");
const world = src("src/game/world3d/WorldCanvas.tsx");
const previousDocument = globalThis.document;
const ctx2d = new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
    if (k === "createImageData" || k === "getImageData") return () => ({ data: new Uint8ClampedArray(4 * 512 * 512), width: 512, height: 512 });
    return () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = {
  createElement: () => ({ width: 128, height: 128, style: {}, getContext: () => ctx2d, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {}, removeEventListener() {},
};
after(() => {
  if (previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
  hooks.deregister();
});

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const H = await load("src/game/world3d/house.tsx");
const { TreeHouse } = await load("src/game/world3d/treeHouse.tsx");
const D = await load("src/game/world3d/dollhouse.tsx");
const F = await load("src/game/world3d/field.ts");
const { live } = await load("src/game/world3d/live.ts");
const { TOWER_GALLERY, townPlanOf } = await load("src/game/world3d/townPlans.ts");

const eps = 1e-6;
const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
const structural = new Set(["HouseInteriorInner", "RoomShell", "InnInterior", "AshHall", "EateryInterior", "KeepHall", "JailCell", "TreeHouse"]);
const fiberStore = Object.assign(() => undefined, { getState: () => ({ internal: { subscribe() {} } }) });
const dispatcher = () => ({
  useState: (v) => [typeof v === "function" ? v() : v, () => {}],
  useRef: (v) => ({ current: v }),
  useMemo: (f) => f(),
  useCallback: (f) => f,
  useContext: (c) => c._currentValue ?? fiberStore,
  useEffect() {}, useLayoutEffect() {}, useInsertionEffect() {},
  useId: () => "ceiling-test",
});

function enter(h, base = 7.25) {
  live.dungeon = false;
  live.flat = false;
  live.house = h.id;
  live.houseY = base;
  live.x = h.x;
  live.z = h.z;
  return H.interiorFloorY(h.id);
}

/** Build the tagged ceilings from the components the game actually renders. */
function roomScene(h) {
  const scene = new THREE.Group();
  function walk(n, parent, tagged) {
    if (n == null || typeof n !== "object") return;
    if (Array.isArray(n)) { for (const c of n) walk(c, parent, tagged); return; }
    const p = n.props ?? {};
    if (typeof n.type === "function") {
      if (!structural.has(n.type.name)) return;
      const prev = internals.H;
      internals.H = dispatcher();
      let out;
      try { out = n.type(p); } finally { internals.H = prev; }
      walk(out, parent, tagged);
      return;
    }
    let cur = parent;
    const isTagged = tagged || Boolean(p.userData?.ceiling);
    if (n.type === "group" || n.type === "mesh") {
      cur = new THREE.Group();
      if (p.position) cur.position.set(...p.position);
      if (p.rotation) cur.rotation.set(...p.rotation);
      if (typeof p.scale === "number") cur.scale.setScalar(p.scale);
      else if (Array.isArray(p.scale)) cur.scale.set(...p.scale);
      if (p.userData) cur.userData = { ...p.userData };
      cur.visible = p.visible !== false;
      parent.add(cur);
      if (n.type === "mesh" && isTagged) {
        const kids = [p.children].flat(Infinity).filter(Boolean);
        const g = kids.find((k) => typeof k.type === "string" && k.type.endsWith("Geometry"));
        const m = kids.find((k) => typeof k.type === "string" && /Material$/.test(k.type));
        assert.ok(g && m, h.id + ": ceiling has geometry and a material");
        const upper = (s) => s[0].toUpperCase() + s.slice(1);
        const mp = { ...m.props };
        delete mp.children;
        delete mp.map;
        const mesh = new THREE.Mesh(new THREE[upper(g.type)](...(g.props.args ?? [])), new THREE[upper(m.type)](mp));
        mesh.name = g.type;
        mesh.userData = { ...cur.userData, hasMap: Boolean(m.props.map) };
        cur.add(mesh);
      }
    }
    walk(p.children, cur, isTagged);
  }
  if (h.id === "yours") walk(React.createElement(TreeHouse), scene, false);
  else walk(H.HouseInterior({ id: h.id }).props.children, scene, false);
  scene.updateMatrixWorld(true);
  return scene;
}

const rooms = new Map();
function getRoom(h, base = 7.25) {
  const floor = enter(h, base);
  let scene = rooms.get(h.id);
  // Tree house placement must be rebuilt if the terrain underneath changes.
  if (!scene) { scene = roomScene(h); rooms.set(h.id, scene); }
  return { scene, floor };
}
function upward(scene, x, y, z) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  return ray.intersectObject(scene, true);
}
function ceilingMeshes(scene) {
  const out = [];
  scene.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
}
function points(h) {
  const { hx, hz } = H.interiorHalf(h);
  const out = [[0, 0]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push([sx * (hx - 0.15), sz * (hz - 0.15)]);
  for (const s of [-1, 1]) out.push([s * (hx - 0.15), 0], [0, s * (hz - 0.15)]);
  const radius = h.id === "yours" ? 5.2 : h.id === "mill" ? H.interiorHalf(h).hx : 0;
  return out.map(([x, z]) => {
    const d = Math.hypot(x, z);
    return radius && d > radius - 0.15 ? [x / d * (radius - 0.15), z / d * (radius - 0.15)] : [x, z];
  });
}

function between(s, start, end) {
  const a = s.indexOf(start);
  assert.ok(a >= 0, "missing source: " + start);
  const b = s.indexOf(end, a + start.length);
  assert.ok(b > a, "missing source end: " + end);
  return s.slice(a, b);
}
const compile = (s) => ts.transpileModule(s, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;

const JUMP = Number(world.match(/const JUMP = ([\d.]+);/)?.[1]);
const GRAV = Number(world.match(/const GRAV = ([\d.]+);/)?.[1]);
const headCode = world.split("\n").find((l) => l.includes("live.y > indoorHeadLimit(")) ??
  between(world, "      // NUM-174 head limit", "      live.jumpStretch =");
const applyHead = new Function("live", "vy", "indoorHeadLimit", "HERO_HEAD_H", compile(headCode));
const gravityCode = between(world, "// Hops fly their own, floatier ballistic arc", "// Run 340: a kite that closes").replace(/\}\s*$/, "");
const integrate = new Function("live", "vy", "dt", "GRAV", "isJumpHeld", compile(
  "vy.current -= (live.hop ? live.hop.g : GRAV) * dt;" +
  gravityCode.slice(gravityCode.indexOf("// Hops (backflip")) +
  "\nlive.y += vy.current * dt;"
));

function jump(h, floor, { boosted = false, dt = 1 / 60, clamp = true } = {}) {
  const vy = { current: JUMP * (boosted ? 1.5 : 1) };
  live.y = floor;
  live.grounded = false;
  live.hop = null;
  live.ledgeDropT = 0;
  let apex = floor, hit = false, landed = false, frames = 0;
  for (; frames < Math.ceil(4 / dt); frames++) {
    integrate(live, vy, dt, GRAV, () => true);
    if (live.y <= floor) {
      live.y = floor; vy.current = 0; live.grounded = true;
    } else live.grounded = false;
    live.airVy = vy.current;
    if (clamp) {
      const before = live.y;
      applyHead(live, vy, H.indoorHeadLimit, H.HERO_HEAD_H);
      if (live.y < before) hit = true;
    }
    apex = Math.max(apex, live.y);
    if (live.grounded) { landed = true; break; }
  }
  return { rise: apex - floor, apex, hit, landed, frames };
}

test("every house interior renders a solid tagged ceiling over the whole room", () => {
  assert.ok(H.HOUSES.length > 100);
  for (const id of ["yours", "inn", "shop", "ash", "eatery", "mill", "keep-hall", "jail", "sum-shrine"]) assert.ok(H.HOUSES.some((h) => h.id === id), id);
  for (const h of H.HOUSES) {
    const { scene, floor } = getRoom(h);
    const c = H.interiorCeilingH(h.id);
    assert.ok(Number.isFinite(c) && c > 3, h.id + ": ceiling height");
    const meshes = ceilingMeshes(scene);
    const panels = meshes.filter((m) => m.name === "planeGeometry" || m.name === "circleGeometry");
    assert.equal(panels.length, 1, h.id + ": one ceiling panel");
    const panel = panels[0];
    assert.ok(Math.abs(panel.getWorldPosition(new THREE.Vector3()).y - (floor + c)) < eps, h.id + ": rendered height matches collision height");
    for (const m of meshes) {
      assert.ok(D.isCeiling(m), h.id + ": tagged");
      assert.equal(m.userData.noCamHit, true, h.id + ": ceiling excluded from camera raycasts");
      assert.equal(m.visible, true, h.id);
      assert.equal(m.material.transparent, false, h.id + ": opaque");
      assert.equal(m.material.opacity, 1, h.id);
    }
    assert.equal(panel.material.side, THREE.DoubleSide, h.id + ": ceiling is visible from below and above");
    for (const [x, z] of points(h)) {
      const hits = upward(scene, h.x + x, floor + 1, h.z + z);
      assert.ok(hits.some((hit) => hit.object === panel), h.id + ": ceiling covers " + [x, z].map((v) => v.toFixed(2)));
    }
    if (h.id !== "yours") assert.ok(panel.userData.hasMap, h.id + ": wooden ceiling");
  }
  assert.deepEqual(
    [H.interiorCeilingH("ring-a0"), H.interiorCeilingH("shop"), H.interiorCeilingH("ash"), H.interiorCeilingH("inn"), H.interiorCeilingH("magic0"), H.interiorCeilingH("eatery")],
    [4.8, 6.2, 6.2, 6.2, 6.2, 7.2],
  );
});

test("inn floors and its private room keep the same solid ceiling", () => {
  const inn = H.HOUSES.find((h) => h.id === "inn");
  try {
    for (const [floor, inRoom] of [[0, false], [1, false], [2, false], [1, true]]) {
      enter(inn);
      live.innFloor = floor; live.innInRoom = inRoom;
      const scene = roomScene(inn);
      const hits = upward(scene, inn.x + 1, H.interiorFloorY(inn.id) + 1, inn.z + 1);
      assert.ok(hits.some((x) => x.object.name === "planeGeometry" && D.isCeiling(x.object)), "inn floor " + floor);
      scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
  } finally { live.innFloor = 0; live.innInRoom = false; }
});

test("the dollhouse fades blocking walls but never fades or hides ceilings and beams", () => {
  // Run the real Dollhouse component across three seconds of frames.
  const refs = [];
  let refIndex = 0, frame;
  const fakeReact = { ...React, useRef: (v) => refs[refIndex++] ?? (refs[refIndex - 1] = { current: v }) };
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  const mods = {
    react: fakeReact,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    "@react-three/fiber": { useFrame: (f) => { frame = f; } },
    three: THREE,
    "./live": { live },
  };
  new Function("exports", "require", compile(src("src/game/world3d/dollhouse.tsx")))(exports, (id) => {
    assert.ok(id in mods, id);
    return mods[id];
  });
  for (const id of ["ring-a0", "magic0", "shop", "ash", "inn", "eatery", "mill", "keep-hall", "jail", "sum-shrine", "yours"]) {
    const h = H.HOUSES.find((x) => x.id === id);
    const { scene, floor } = getRoom(h);
    refs.length = 0; refIndex = 0;
    const element = exports.Dollhouse({ children: null });
    element.props.ref.current = scene;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 0.3), new THREE.MeshStandardMaterial());
    wall.position.set(h.x, floor + 2, h.z + 2);
    wall.updateMatrixWorld(true);
    // New room instance for the fade collection.
    scene.add(wall);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(h.x, floor + 1.3, h.z + 4);
    live.x = h.x; live.z = h.z; live.y = floor;
    try {
      for (let i = 0; i < 30; i++) frame({ camera }, 0.1);
      assert.ok(wall.material.opacity < 0.2, id + ": control wall still fades");
      for (const m of ceilingMeshes(scene).filter((m) => m !== wall)) {
        assert.equal(m.visible, true, id + ": ceiling visible");
        assert.equal(m.material.opacity, 1, id + ": ceiling opacity");
        assert.equal(m.material.transparent, false, id);
        assert.equal(m.material.depthWrite, true, id);
      }
    } finally {
      scene.remove(wall);
      wall.geometry.dispose();
      wall.material.dispose();
    }
  }
  assert.match(world, /<Dollhouse><HouseInterior id=\{houseId\} \/><\/Dollhouse>/);
});

test("the camera and hero stay below every ceiling, including high jumps", () => {
  assert.match(world, /if \(live\.house && !live\.shotCam\) clampHouseCam\(camera\)/);
  for (const h of H.HOUSES) {
    const { scene, floor } = getRoom(h);
    const c = H.interiorCeilingH(h.id);
    const limit = H.indoorHeadLimit(h.id);
    assert.ok(limit + H.HERO_HEAD_H < floor + c, h.id + ": head limit below ceiling");
    assert.ok(limit > floor + 1, h.id + ": standing hero is not trapped");

    const normal = jump(h, floor);
    const free = jump(h, floor, { clamp: false });
    assert.ok(normal.landed && live.grounded, h.id + ": normal jump lands");
    assert.equal(normal.hit, false, h.id + ": normal jump from the floor is unobstructed");
    assert.ok(Math.abs(normal.rise - free.rise) < eps, h.id);
    const boosted = jump(h, floor, { boosted: true, dt: 1 / 30 });
    assert.ok(boosted.landed, h.id + ": boosted jump comes back down");
    assert.ok(boosted.apex + H.HERO_HEAD_H <= floor + c + eps, h.id + ": boosted head stays under");
    const second = jump(h, floor);
    assert.ok(second.landed && second.rise > 1, h.id + ": can jump again");

    const { hx, hz } = H.interiorHalf(h);
    for (const [x, z] of [[0, 0], [hx * 2, hz * 2], [-hx * 2, hz * 2], [hx * 2, -hz * 2], [-hx * 2, -hz * 2]]) {
      const camera = { position: new THREE.Vector3(h.x + x, floor + c + 10, h.z + z) };
      H.clampHouseCam(camera);
      assert.ok(camera.position.y <= floor + c - 0.3 + eps, h.id + ": camera clears ceiling");
      const hits = upward(scene, camera.position.x, camera.position.y, camera.position.z);
      assert.ok(hits.length > 0 && hits[0].object && D.isCeiling(hits[0].object), h.id + ": camera is underneath ceiling");
    }
    const low = { position: new THREE.Vector3(h.x, floor + 2, h.z) };
    H.clampHouseCam(low);
    assert.equal(low.position.y, floor + 2, h.id + ": comfortable camera height unchanged");
  }
});

test("jumping on the inn's upper floors, stairs and tower galleries feels normal and lands safely", () => {
  assert.ok(JUMP > 0 && GRAV > 0);
  const inn = H.HOUSES.find((h) => h.id === "inn");
  const spots = [];
  for (const innFloor of [0, 1, 2]) {
    enter(inn);
    live.innFloor = innFloor; live.innInRoom = false;
    spots.push({ id: "inn", innFloor, x: 0, z: 3 });
  }
  spots.push({ id: "inn", innFloor: 1, x: 3.85, z: 0.2 }, { id: "inn", innFloor: 1, x: 2.55, z: -2.95 });
  for (const h of H.HOUSES) if (townPlanOf(h.id) === "tower" && H.interiorCeilingH(h.id) === H.TOWER_H) {
    spots.push({ id: h.id, x: 3.2, z: -1.5, gallery: true });
  }
  let sawInn = false, sawGallery = false;
  try {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const s of spots) {
      const h = H.HOUSES.find((x) => x.id === s.id);
      const base = enter(h);
      live.innFloor = s.innFloor ?? 0;
      live.innInRoom = false;
      live.x = h.x + s.x; live.z = h.z + s.z;
      live.y = base + (s.gallery ? TOWER_GALLERY.H : 0);
      const lift = H.innStairLift(h, live.x, live.z) + H.townGalleryLift(h, live.x, live.z);
      if (s.gallery) { assert.equal(lift, 2); sawGallery = true; }
      const floor = base + lift;
      const free = jump(h, floor, { dt, clamp: false });
      for (let repeat = 0; repeat < 2; repeat++) {
        const r = jump(h, floor, { dt });
        assert.equal(r.hit, false, s.id + ": upper-floor jump is natural");
        assert.ok(r.landed && live.grounded, s.id + ": lands");
        assert.ok(Math.abs(r.rise - free.rise) < eps, s.id + ": full jump height");
        assert.equal(r.frames, free.frames, s.id + ": same air time");
      }
      const high = jump(h, floor, { boosted: true, dt });
      assert.ok(high.landed && live.grounded && Math.abs(live.y - floor) < eps, s.id + ": boosted upper jump lands");
      assert.ok(high.apex + H.HERO_HEAD_H < base + H.interiorCeilingH(h.id));
      const camera = { position: new THREE.Vector3(h.x, floor + 3.05, h.z + 3) };
      H.clampHouseCam(camera);
      assert.ok(camera.position.y < base + H.interiorCeilingH(h.id));
      assert.ok(camera.position.y > floor + 2, s.id + ": upper camera remains above the hero's head");

      // Conservatively include a full 1.2 m upper level for every inn floor.
      if (s.id === "inn") {
        const elevated = jump(h, base + 1.2, { dt });
        assert.ok(elevated.landed && !elevated.hit, "inn at 1.2 m");
        sawInn = true;
      }
    }
    assert.ok(sawInn && sawGallery);
  } finally { live.innFloor = 0; live.innInRoom = false; }
});

test("tower partitions reach the raised ceiling", () => {
  const art = src("src/game/world3d/townPlanArt.tsx");
  assert.match(art, /const G = TOWER_GALLERY, CEIL = TOWER_ROOM_H,/);
  assert.equal(H.TOWER_H, 6.2);
  assert.match(art, /\(2\.77 \+ CEIL\) \/ 2/);
});

test("outdoor and non-house areas, including open-sky temples, are not given house ceilings", () => {
  for (const id of [null, "", "temple", "reed-crypt", "unknown"]) {
    assert.equal(H.interiorCeilingH(id), null);
    assert.equal(H.indoorHeadLimit(id), Infinity);
    live.house = id || null;
    const cam = { position: new THREE.Vector3(123, 456, 789) };
    H.clampHouseCam(cam);
    assert.deepEqual(cam.position.toArray(), [123, 456, 789]);
    live.y = 456;
    applyHead(live, { current: 5 }, H.indoorHeadLimit, H.HERO_HEAD_H);
    assert.equal(live.y, 456);
  }
  const h = H.HOUSES.find((x) => x.id === "yours");
  const floor = enter(h);
  assert.ok(Math.abs(floor - (F.heightAt(F.TREE_HOME.x, F.TREE_HOME.z) + F.TREE_HOUSE_H)) < eps);
  live.house = null;
});

test("camera candidates skip ceilings and beams but keep room walls", () => {
  const code = compile(between(world, "const CAM_CAND_R =", "function sightFree("));
  const camCands = new Function("THREE", "performance", "faded", code + "\nreturn camCands;")(THREE, performance, new Set());
  for (const id of ["ash", "cabin", "shop", "nt-long", "yours"]) {
    const h = H.HOUSES.find((x) => x.id === id);
    assert.ok(h, id);
    const { scene: room, floor } = getRoom(h);
    const scene = new THREE.Scene();
    scene.add(room);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 0.3), new THREE.MeshStandardMaterial());
    wall.position.set(h.x, floor + 1.5, h.z);
    scene.add(wall);
    try {
      scene.updateMatrixWorld(true);
      const candidates = camCands(scene, h.x, h.z);
      assert.ok(ceilingMeshes(room).length > 0, id);
      assert.equal(candidates.some((o) => D.isCeiling(o)), false, id + ": no ceiling camera candidates");
      assert.ok(candidates.includes(wall), id + ": walls remain camera candidates");
    } finally {
      scene.remove(room);
      wall.geometry.dispose();
      wall.material.dispose();
    }
  }
});
