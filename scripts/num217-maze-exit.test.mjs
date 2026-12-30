import { test } from "node:test";
import assert from "node:assert/strict";

test("walking back out through the Start Arch ends a bush maze run", async () => {
  const root = process.cwd();
  const { createServer } = await import(root + "/node_modules/vite/dist/node/index.js");
  const server = await createServer({ configFile: false, root, resolve: { alias: { "@": root + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  try {
    const R = await server.ssrLoadModule("/src/game/world3d/cornMazeRules.ts");
    const s = R.beginCornMazeState(R.createCornMazeState());
    const start = R.START_ARCH_AT, finish = R.FINISH_ARCH_AT;
    assert.equal(R.stepCornMazeState(s, 1, R.MAZE_RUN_SPAWN.x, R.MAZE_RUN_SPAWN.z), "running");
    assert.equal(s.left, R.CORN_MAZE_LIMIT_S - 1);
    assert.equal(R.stepCornMazeState(s, 0.1, start.x - 0.2, start.z), "running");
    assert.equal(R.stepCornMazeState(s, 0.1, start.x - 1, start.z), "cancelled");
    assert.deepEqual(s, { active: false, left: 0, elapsed: 0, outcome: "cancelled" });
    R.beginCornMazeState(s);
    assert.equal(R.stepCornMazeState(s, 2, finish.x + 0.5, finish.z), "won");
    assert.equal(s.active, false);
    assert.equal(R.stepCornMazeState(s, 2, finish.x + 2, finish.z), "idle");
    assert.equal(s.elapsed, 2);
  } finally {
    await server.close();
  }
});
