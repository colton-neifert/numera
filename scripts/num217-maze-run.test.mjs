import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

let server, R, C;
before(async () => {
  const root = process.cwd();
  const { createServer } = await import(root + "/node_modules/vite/dist/node/index.js");
  server = await createServer({ configFile: false, root, resolve: { alias: { "@": root + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  R = await server.ssrLoadModule("/src/game/world3d/cornMazeRules.ts");
  C = await server.ssrLoadModule("/src/game/world3d/mazeCamera.ts");
});
after(async () => { await server?.close(); });

function runner() {
  const timer = R.beginCornMazeState(R.createCornMazeState());
  const camera = C.createMazeCameraState();
  let pos = { x: R.MAZE_RUN_SPAWN.x, z: R.MAZE_RUN_SPAWN.z };
  const events = [];
  const update = (dt) => {
    assert.equal(R.collideCornMaze(pos.x, pos.z), null, "hero hit a hedge at " + pos.x + "," + pos.z);
    const result = R.stepCornMazeState(timer, dt, pos.x, pos.z);
    if (result !== "running" && result !== "idle") events.push({ result, x: pos.x, z: pos.z });
    C.updateMazeCamera(camera, { world: "meadow", x: pos.x, z: pos.z, outdoors: true });
    C.advanceMazeCamera(camera, dt);
  };
  update(1);
  assert.equal(C.mazeBlend(camera), 1);
  return {
    timer, camera, events,
    get pos() { return pos; },
    walk(points, onStep = () => {}) {
      for (const target of points) {
        const from = { ...pos };
        const distance = Math.hypot(target.x - from.x, target.z - from.z);
        const n = Math.ceil(distance / 0.4);
        for (let i = 1; i <= n; i++) {
          pos = { x: from.x + (target.x - from.x) * i / n, z: from.z + (target.z - from.z) * i / n };
          update(distance / n / R.CORN_MAZE_HERO_RUN_SPEED);
          onStep();
        }
      }
    },
    wait(dt) { update(dt); },
  };
}
const solved = () => R.solveCornMazePath().map((c) => R.cellCenter(c.col, c.row));
const outsideStart = () => ({ x: R.START_ARCH_AT.x - 3, z: R.START_ARCH_AT.z });
const outsideFinish = () => ({ x: R.FINISH_ARCH_AT.x + 3, z: R.FINISH_ARCH_AT.z });
function settle(run) {
  run.wait(1);
  assert.equal(run.camera.active, null);
  assert.equal(run.camera.shown, null);
  assert.equal(C.mazeBlend(run.camera), 0);
  assert.equal(run.timer.active, false);
}

test("loose wild rocks stay out of the bush maze", () => {
  const c = R.CORN_MAZE_CENTER;
  assert.deepEqual({ x: c.x, z: c.z }, { x: 424, z: 450 });
  for (let col = 0; col < R.CORN_MAZE_COLS; col++) {
    for (let row = 0; row < R.CORN_MAZE_ROW_COUNT; row++) {
      const p = R.cellCenter(col, row);
      assert.equal(R.wildRockInBushMaze(p.x, p.z), true);
    }
  }
  for (const p of [R.START_ARCH_AT, R.FINISH_ARCH_AT, { x: c.x + 22, z: c.z + 22 }]) {
    assert.equal(R.wildRockInBushMaze(p.x, p.z), true);
  }
  for (const [dx, dz] of [[-30, 0], [30, 0], [0, -30], [0, 30]]) {
    assert.equal(R.wildRockInBushMaze(c.x + dx, c.z + dz), false);
  }
  const source = readFileSync(new URL("../src/game/world3d/wildRocks.tsx", import.meta.url), "utf8");
  const skip = source.indexOf("if (wildRockInBushMaze(px, pz)) continue;");
  assert.ok(skip >= 0 && skip < source.indexOf("meshes.current[sh]!.setMatrixAt"));
});

test("walking the solved maze stops the timer at the finish and restores the camera outside", () => {
  const run = runner();
  const path = solved();
  assert.ok(path.length > 2);
  run.walk(path.slice(0, -1), () => {
    assert.equal(run.timer.active, true);
    assert.equal(run.camera.active, C.CORN_MAZE_AREA);
    assert.ok(run.timer.left > 0 && run.timer.left < R.CORN_MAZE_LIMIT_S);
  });
  run.walk([path.at(-1), outsideFinish()]);
  assert.deepEqual(run.events.map((e) => e.result), ["won"]);
  assert.ok(R.reachedCornMazeFinish(run.events[0].x, run.events[0].z));
  const elapsed = run.timer.elapsed;
  assert.ok(elapsed > 0 && elapsed < R.CORN_MAZE_LIMIT_S);
  settle(run);
  assert.equal(run.timer.elapsed, elapsed);
  assert.equal(run.timer.outcome, "won");
});

test("walking back out of the Start Arch stops the timer and restores the camera", () => {
  const run = runner();
  run.walk(solved().slice(0, 3));
  assert.equal(run.camera.active, C.CORN_MAZE_AREA);
  run.walk([...solved().slice(0, 3).reverse(), R.START_ARCH_AT, outsideStart()]);
  assert.deepEqual(run.events.map((e) => e.result), ["cancelled"]);
  settle(run);
  assert.equal(run.timer.elapsed, 0);
});

test("after time runs out the timer stays stopped and leaving restores the camera", () => {
  for (const towardFinish of [false, true]) {
    const run = runner();
    run.wait(1);
    run.wait(R.CORN_MAZE_LIMIT_S);
    assert.deepEqual(run.events.map((e) => e.result), ["timeout"]);
    assert.equal(run.timer.active, false);
    assert.equal(run.timer.left, 0);
    const elapsed = run.timer.elapsed;
    // Kal asked for the overhead camera until the hero leaves the maze.
    assert.equal(run.camera.active, C.CORN_MAZE_AREA);
    run.walk(towardFinish ? [...solved(), outsideFinish()] : [R.START_ARCH_AT, outsideStart()]);
    settle(run);
    assert.equal(run.timer.elapsed, elapsed);
    assert.equal(run.timer.outcome, "timeout");
  }
});
