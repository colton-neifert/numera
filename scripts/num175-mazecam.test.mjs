// NUM-175: overhead bush maze camera (NUM-207 turned the corn maze into a bush maze).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

let server, M, R, SV;
before(async () => {
  globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
  globalThis.window = globalThis;
  globalThis.dispatchEvent ??= () => true;
  globalThis.addEventListener ??= () => {};
  globalThis.removeEventListener ??= () => {};
  globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
  const mem = {};
  globalThis.localStorage = { getItem(k) { return mem[k] ?? null; }, setItem(k, v) { mem[k] = String(v); }, removeItem(k) { delete mem[k]; }, clear() {} };
  const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
  server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  M = await server.ssrLoadModule("/src/game/world3d/mazeCamera.ts");
  R = await server.ssrLoadModule("/src/game/world3d/cornMazeRules.ts");
  SV = await server.ssrLoadModule("/src/game/saves.ts");
});
after(async () => { await server?.close(); });

const center = () => ({ world: "meadow", x: R.CORN_MAZE_CENTER.x, z: R.CORN_MAZE_CENTER.z, outdoors: true });
const outside = () => ({ ...center(), x: M.CORN_MAZE_AREA.minX - 3, z: R.START_ARCH_AT.z });
function tick(s, input, extra = {}, dt = 1) {
  const r = M.updateMazeCamera(s, { ...input, ...extra });
  M.advanceMazeCamera(s, dt);
  return r;
}
function active(s = M.createMazeCameraState(), input = center()) {
  assert.equal(tick(s, input), M.CORN_MAZE_AREA);
  assert.equal(s.progress, 1);
  return s;
}
function released(s) {
  assert.equal(s.active, null);
  assert.equal(s.shown, null);
  assert.equal(s.progress, 0);
}

test("camera rises on entering the bush maze, not in other worlds or indoors", () => {
  const s = M.createMazeCameraState();
  assert.equal(tick(s, outside()), null);
  released(s);
  const entrance = { ...outside(), x: M.CORN_MAZE_AREA.minX + 0.1 };
  assert.equal(tick(s, entrance, {}, 0), null, "border itself is not an entry");
  const inside = { ...entrance, x: M.CORN_MAZE_AREA.minX + 0.6 };
  assert.equal(tick(s, inside, {}, 0.25), M.CORN_MAZE_AREA);
  assert.ok(M.mazeBlend(s) > 0 && M.mazeBlend(s) < 1);
  tick(s, inside);
  assert.equal(s.progress, 1);

  for (const extra of [{ world: "marsh" }, { outdoors: false }, { cutscene: true }]) {
    const other = M.createMazeCameraState();
    assert.equal(tick(other, center(), extra), null);
    released(other);
  }
});

test("leaving the bush maze returns smoothly to the normal camera", () => {
  const s = M.createMazeCameraState();
  const at = (x) => ({ ...outside(), x: M.CORN_MAZE_AREA.minX + x });
  active(s, at(0.6));
  assert.equal(tick(s, at(-0.5)), M.CORN_MAZE_AREA, "small exit margin prevents flicker");
  assert.equal(tick(s, at(-1.2), {}, 0.4), null);
  assert.ok(s.shown && s.progress > 0 && s.progress < 1);
  tick(s, at(-2));
  released(s);
  active(s, at(1));
});

test("death, cutscenes and entering an interior release the overhead camera", () => {
  for (const [extra, reason] of [
    [{ dead: true }, "death"],
    [{ cutscene: true }, "cutscene"],
    [{ outdoors: false }, "world"],
    [{ world: "marsh" }, "world"],
  ]) {
    const s = active();
    assert.equal(M.updateMazeCamera(s, { ...center(), ...extra }), null);
    released(s);
    assert.equal(s.released, reason);
    assert.equal(s.hard, true);
    assert.equal(tick(s, center(), extra), null);
    released(s);
  }
});

test("a teleport holds the release through repeated updates in the same frame", () => {
  for (const kind of ["explicit", "distance", "interrupt"]) {
    const s = active();
    const dest = kind === "distance" ? { ...center(), x: center().x + 10 } : { ...center(), x: center().x + 1 };
    if (kind === "interrupt") M.interruptMazeCamera(s, "teleport");
    else assert.equal(M.updateMazeCamera(s, { ...dest, teleport: kind === "explicit" }), null);
    released(s);
    for (let n = 0; n < 3; n++) {
      assert.equal(M.updateMazeCamera(s, dest), null, kind);
      released(s);
    }
    assert.equal(M.advanceMazeCamera(s, 1), 0);
    released(s);
    // A destination inside the maze may rise again on the following frame.
    active(s, dest);
  }
  const s = active();
  M.interruptMazeCamera(s, "teleport");
  M.advanceMazeCamera(s, 1);
  tick(s, outside());
  released(s);
});

test("new game, loading a save and Continue release the overhead camera", () => {
  const s = M.mazeCamera;
  const actions = [
    ["new game", () => SV.startNew(0, "Kal", "g23", "boy")],
    ["load", () => SV.loadSlot(0)],
    ["continue", () => SV.continueSlot()],
    ["saved place", () => SV.enterSavedPlace()],
  ];
  SV.startNew(0, "Kal", "g23", "boy");
  M.advanceMazeCamera(s, 1);
  for (const [name, action] of actions) {
    SV.writeActive(true);
    active(s);
    action();
    released(s);
    assert.equal(s.released, "load", name);
    assert.equal(M.updateMazeCamera(s, center()), null, name);
    assert.equal(M.updateMazeCamera(s, center()), null, name);
    M.advanceMazeCamera(s, 1);
    released(s);
    active(s);
    M.advanceMazeCamera(s, 1);
    M.interruptMazeCamera(s, "load");
    M.advanceMazeCamera(s, 1);
  }
});

async function cameraFor(frame, width, height, fov = 50) {
  const THREE = await import("three");
  const cam = new THREE.PerspectiveCamera(fov, width / height, 0.1, 2000);
  cam.position.set(frame.position.x, frame.position.y, frame.position.z);
  cam.up.set(frame.up.x, frame.up.y, frame.up.z);
  cam.lookAt(frame.target.x, frame.target.y, frame.target.z);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return { THREE, cam };
}

test("movement follows the screen directions of the overhead camera", async () => {
  const a = M.CORN_MAZE_AREA;
  const frame = M.mazeFrame(a, { fov: 50, aspect: 16 / 9, viewportHeight: 720 }, 0);
  const { THREE, cam } = await cameraFor(frame, 1280, 720);
  const from = new THREE.Vector3(frame.target.x, frame.target.y, frame.target.z).project(cam);
  for (const [throttle, steer, dx, dy] of [
    [1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, -1, 0], [0, -1, 1, 0],
    [1, 1, -1, 1], [1, -1, 1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1],
  ]) {
    const m = M.mazeMovement(a, throttle, steer);
    const to = new THREE.Vector3(frame.target.x + m.x, frame.target.y, frame.target.z + m.z).project(cam);
    const sx = to.x - from.x, sy = to.y - from.y;
    if (dx === 0) assert.ok(Math.abs(sx) < 1e-6); else assert.equal(Math.sign(sx), dx);
    if (dy === 0) assert.ok(Math.abs(sy) < 1e-6); else assert.equal(Math.sign(sy), dy);
  }
  const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  assert.match(wc, /const move = mazeMovement\(maze, throttle, steer\)/);
});

test("whole maze and hero fit on every screen, including while leaving or jumping", async () => {
  const a = M.CORN_MAZE_AREA;
  const screens = [[1280, 720], [1920, 1080], [2560, 1080], [1024, 768], [844, 390], [390, 844], [360, 640], [320, 568]];
  const heroes = [
    { x: R.CORN_MAZE_CENTER.x, y: 2, z: R.CORN_MAZE_CENTER.z },
    { x: R.START_ARCH_AT.x, y: 1, z: a.minZ - 0.85 },
    { x: R.FINISH_ARCH_AT.x, y: 3, z: a.maxZ + 0.85 },
    { x: a.minX + 1, y: 3 + a.top + 4, z: a.maxZ - 1 },
  ];
  for (const [width, height] of screens) {
    for (const hero of heroes) {
      const frame = M.mazeFrame(a, { fov: 50, aspect: width / height, viewportHeight: height }, 1, 3, hero);
      const { THREE, cam } = await cameraFor(frame, width, height);
      const safe = M.mazeSafeArea(height, width / height);
      const points = [hero, { ...hero, y: hero.y + 2 }];
      for (const x of [a.minX, a.maxX]) for (const z of [a.minZ, a.maxZ]) for (const y of [1, 3 + a.top]) points.push({ x, y, z });
      for (const p of points) {
        const q = new THREE.Vector3(p.x, p.y, p.z).project(cam);
        const label = `${width}x${height}: ${JSON.stringify(p)} -> ${JSON.stringify({ x: q.x, y: q.y, z: q.z })}`;
        assert.ok(q.x >= safe.left - 1e-6 && q.x <= safe.right + 1e-6, label);
        assert.ok(q.y >= safe.bottom - 1e-6 && q.y <= safe.top + 1e-6, label);
        assert.ok(q.z > -1 && q.z < 1, label);
      }
    }
  }
});

test("maze framing fills wide screens and fits 16:9, 4:3 and 19.5:9", async () => {
  const F = await server.ssrLoadModule("/src/game/world3d/field.ts");
  const a = M.CORN_MAZE_AREA;
  let min = Infinity, max = -Infinity;
  for (let c = 0; c < R.CORN_MAZE_COLS; c++) for (let r = 0; r < R.CORN_MAZE_ROW_COUNT; r++) {
    const p = R.cellCenter(c, r);
    const y = F.heightAt(p.x, p.z);
    min = Math.min(min, y); max = Math.max(max, y);
  }
  const screens = [
    { name: "16:9", width: 1280, height: 720, wide: true },
    { name: "16:9 full HD", width: 1920, height: 1080, wide: true },
    { name: "4:3 iPad", width: 1024, height: 768, wide: false },
    { name: "4:3 larger iPad", width: 1180, height: 885, wide: false },
    { name: "19.5:9 landscape iPhone", width: 844, height: 390, wide: true },
    { name: "19.5:9 larger iPhone", width: 932, height: 430, wide: true },
  ];
  for (const sc of screens) {
    const frame = M.mazeFrame(a, { fov: 50, aspect: sc.width / sc.height, viewportHeight: sc.height }, min, max);
    const { THREE, cam } = await cameraFor(frame, sc.width, sc.height);
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    for (const x of [a.minX, a.maxX]) for (const z of [a.minZ, a.maxZ]) {
      for (const y of [min, max + R.CORN_MAZE_WALL_H]) {
        const q = new THREE.Vector3(x, y, z).project(cam);
        left = Math.min(left, (q.x + 1) / 2); right = Math.max(right, (q.x + 1) / 2);
        bottom = Math.min(bottom, (q.y + 1) / 2); top = Math.max(top, (q.y + 1) / 2);
        assert.ok(Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z > -1 && q.z < 1, sc.name + " whole maze visible");
      }
    }
    let ml = left, mr = right, mb = bottom, mt = top;
    for (const x of [a.minX - 1.1, a.maxX + 1.1]) for (const z of [a.minZ - 1.1, a.maxZ + 1.1]) {
      for (const y of [min, max + a.top]) {
        const q = new THREE.Vector3(x, y, z).project(cam);
        ml = Math.min(ml, (q.x + 1) / 2); mr = Math.max(mr, (q.x + 1) / 2);
        mb = Math.min(mb, (q.y + 1) / 2); mt = Math.max(mt, (q.y + 1) / 2);
      }
    }
    const label = sc.name + " " + JSON.stringify({ left, right, bottom, top, ml, mr, mb, mt });
    const span = mt - mb;
    if (sc.wide) {
      assert.ok(span >= 0.87 && span <= 0.92, label);
    } else {
      assert.ok(span >= 0.8 && span <= 0.9, label);
      assert.ok(ml >= 0.075 && mr <= 0.925, label);
    }
    assert.ok(ml >= 0.15 || !sc.wide, label);
    // Corner hearts (top-left) and minimap (bottom-right) remain outside the wide-screen maze.
    if (sc.wide) {
      assert.ok(left > 0.19, label);
      assert.ok(right < 0.81, label);
    }
    assert.ok(ml >= 0 && mr <= 1 && mb >= 0 && mt <= 1, label);
    const look = new THREE.Vector3(frame.target.x - frame.position.x, frame.target.y - frame.position.y, frame.target.z - frame.position.z).normalize();
    assert.ok(look.y < -0.99, sc.name + " camera looks down from above");
  }
});

test("rendered bush maze walls match collision walls and leave every lane open", async () => {
  const H = await server.ssrLoadModule("/src/game/world3d/bushMaze.ts");
  const D = await server.ssrLoadModule("/src/game/world3d/bushMazeFloor.ts");
  const THREE = await import("three");
  const hedges = H.createBushMaze();
  try {
    const body = hedges.bodyMesh, leaves = hedges.leafMesh;
    assert.ok(!body.isInstancedMesh && !leaves.isInstancedMesh, "one continuous bush, not repeated blocks");
    const walls = [];
    for (let r = 0; r < R.CORN_MAZE_ROW_COUNT; r++) for (let c = 0; c < R.CORN_MAZE_COLS; c++) {
      if (R.isWallCell(c, r)) walls.push({ c, r });
    }
    assert.equal(hedges.cells.length, walls.length);
    const seen = new Set(hedges.cells.map((cell) => cell.col + "," + cell.row));
    const inWall = (x, z, eps = 1e-4) => {
      const X0 = R.CORN_MAZE_CENTER.x - R.CORN_MAZE_HALF_W, Z0 = R.CORN_MAZE_CENTER.z - R.CORN_MAZE_HALF_D;
      const c0 = Math.floor((x - X0) / R.CORN_MAZE_CELL), r0 = Math.floor((z - Z0) / R.CORN_MAZE_CELL);
      for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (!R.isWallCell(c, r)) continue;
        const b = { minX: X0 + c * R.CORN_MAZE_CELL, maxX: X0 + (c + 1) * R.CORN_MAZE_CELL, minZ: Z0 + r * R.CORN_MAZE_CELL, maxZ: Z0 + (r + 1) * R.CORN_MAZE_CELL };
        if (x >= b.minX - eps && x <= b.maxX + eps && z >= b.minZ - eps && z <= b.maxZ + eps) return true;
      }
      return false;
    };
    for (const mesh of [body, leaves]) {
      const pos = mesh.geometry.getAttribute("position");
      for (let j = 0; j < pos.count; j++) {
        const loc = R.mazeWorldToLocal(pos.getX(j), pos.getZ(j));
        const x = R.CORN_MAZE_CENTER.x + loc.lx, z = R.CORN_MAZE_CENTER.z + loc.lz;
        // The solid bush matches collision exactly. Decorative leaves may overhang by at most 11 cm.
        let ok = inWall(x, z);
        if (!ok && mesh === leaves) {
          const X0 = R.CORN_MAZE_CENTER.x - R.CORN_MAZE_HALF_W, Z0 = R.CORN_MAZE_CENTER.z - R.CORN_MAZE_HALF_D;
          const c0 = Math.floor((x - X0) / R.CORN_MAZE_CELL), r0 = Math.floor((z - Z0) / R.CORN_MAZE_CELL);
          for (let r = r0 - 1; r <= r0 + 1 && !ok; r++) for (let c = c0 - 1; c <= c0 + 1 && !ok; c++) {
            if (!R.isWallCell(c, r)) continue;
            const minX = X0 + c * R.CORN_MAZE_CELL, minZ = Z0 + r * R.CORN_MAZE_CELL;
            const dx = Math.max(minX - x, 0, x - minX - R.CORN_MAZE_CELL);
            const dz = Math.max(minZ - z, 0, z - minZ - R.CORN_MAZE_CELL);
            ok = Math.hypot(dx, dz) <= 0.11 + 1e-4;
          }
        }
        assert.ok(ok, mesh.name + " vertex stays inside the collision walls");
      }
    }
    // Every cut face of every wall cell is drawn a fixed 9 cm inside the collision edge, behind the leaves.
    const pos = body.geometry.getAttribute("position");
    for (const { c, r } of walls) {
      const box = R.cellBox(c, r);
      // The entrance faces west: local +col is world -Z, and local +row is world +X.
      const inset = 0.09;
      const faces = [
        [!R.isWallCell(c + 1, r), "z", box.minZ + inset], [!R.isWallCell(c - 1, r), "z", box.maxZ - inset],
        [!R.isWallCell(c, r + 1), "x", box.maxX - inset], [!R.isWallCell(c, r - 1), "x", box.minX + inset],
      ];
      for (const [open, axis, at] of faces) {
        if (!open) continue;
        let hits = 0;
        for (let j = 0; j < pos.count; j++) {
          const v = axis === "x" ? pos.getX(j) : pos.getZ(j);
          const t = axis === "x" ? pos.getZ(j) : pos.getX(j);
          const lo = axis === "x" ? box.minZ : box.minX, hi = axis === "x" ? box.maxZ : box.maxX;
          if (Math.abs(v - at) < 1e-4 && t >= lo - 1e-4 && t <= hi + 1e-4) hits++;
        }
        assert.ok(hits >= 4, `cut face of wall ${c},${r} is drawn on the collision edge`);
      }
    }
    assert.ok(R.BUSH_MAZE_HEIGHT > 1.6 * 1.5, "bush is taller than the hero");
    for (let r = 0; r < R.CORN_MAZE_ROW_COUNT; r++) for (let c = 0; c < R.CORN_MAZE_COLS; c++) {
      const p = R.cellCenter(c, r);
      if (seen.has(c + "," + r)) {
        assert.ok(R.collideCornMaze(p.x, p.z, 0.01), "drawn wall blocks movement");
      } else {
        assert.equal(R.collideCornMaze(p.x, p.z, 0.52), null, "open lane remains walkable");
        assert.ok(D.bushMazeMown(p.x, p.z) > 0.99, "open lane has a mown-grass floor");
      }
    }
    // Outside the long outer walls, grass remains; short mown approaches lead through the gates.
    assert.equal(D.bushMazeMown(R.CORN_MAZE_CENTER.x - R.CORN_MAZE_HALF_W - 1, R.CORN_MAZE_CENTER.z), 0);
    assert.ok(D.bushMazeMown(R.START_ARCH_AT.x, R.START_ARCH_AT.z - 0.6) > 0.9);
    assert.ok(D.bushMazeMown(R.FINISH_ARCH_AT.x, R.FINISH_ARCH_AT.z + 0.6) > 0.9);
  } finally {
    hedges.dispose();
  }
});

test("NUM-207: no player-facing corn maze wording remains", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(f) && f !== "routeTree.gen.ts") files.push(p); } };
  walk("src");
  const bad = [];
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    for (const line of text.split("\n")) {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
      if (!/\bcorn[ -]?maze\b/i.test(line)) continue;
      const quoted = [...line.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)].map((q) => q[1] ?? q[2] ?? q[3]);
      if (/className|data-testid|^\s*import /.test(line)) continue; // CSS classes and test ids are not shown
      if (quoted.some((q) => /\bcorn[ -]?maze\b/i.test(q) && /\s/.test(q))) bad.push(f + ": " + line.trim());
    }
    if (/golden stalks/i.test(text)) bad.push(f + ": golden stalks");
  }
  assert.deepEqual(bad, []);
});
