// NUM-217: the bush maze stands east of New Town, entrance toward the town.
import { test } from "node:test";
import assert from "node:assert/strict";

const probe = String.raw`
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {}, clear() {} };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };
const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const R = await server.ssrLoadModule("/src/game/world3d/cornMazeRules.ts");
const F = await server.ssrLoadModule("/src/game/world3d/field.ts");
const T = await server.ssrLoadModule("/src/game/world3d/newTownRules.ts");
const C = await server.ssrLoadModule("/src/game/world3d/mazeCamera.ts");
const out = {};
out.center = R.CORN_MAZE_CENTER;
out.start = R.START_ARCH_AT;
out.finish = R.FINISH_ARCH_AT;

const foot = { x0: 424 - 26.5, x1: 424 + 23.5, z0: 450 - 24, z1: 450 + 26.5 };
let wet = false, minY = Infinity, maxY = -Infinity;
for (let x = foot.x0; x <= foot.x1; x += 2) for (let z = foot.z0; z <= foot.z1; z += 2) {
  const y = F.heightAt(x, z);
  minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  if (F.standingInWater(x, z, y)) wet = true;
}
out.wet = wet;
out.spanY = maxY - minY;

const houses = [];
for (const h of T.TOWN_HOUSES) {
  const b = T.houseBounds(h);
  if (b.x1 > foot.x0 && b.x0 < foot.x1 && b.z1 > foot.z0 && b.z0 < foot.z1) houses.push(h.id);
}
out.houses = houses;
const f = T.KNEEBALL_FIELD;
const fieldHit = f.x + f.w / 2 > foot.x0 && f.x - f.w / 2 < foot.x1 && f.z + f.d / 2 > foot.z0 && f.z - f.d / 2 < foot.z1;
out.fieldHit = fieldHit;
const trees = [...F.treeSpots(), ...T.TOWN_TREES].filter((t) => t.x > foot.x0 && t.x < foot.x1 && t.z > foot.z0 && t.z < foot.z1);
const rocks = F.rockSpots().filter((t) => t.x > foot.x0 && t.x < foot.x1 && t.z > foot.z0 && t.z < foot.z1);
out.trees = trees.map((t) => [t.x, t.z]);
out.rocks = rocks.map((t) => [t.x, t.z]);

// Path from town to the entrance stays walkable.
const pathPts = [[362, 466], [378, 464], [392, 466], [R.START_ARCH_AT.x, R.START_ARCH_AT.z]];
let blocked = null;
for (let i = 1; i < pathPts.length; i++) {
  const [ax, az] = pathPts[i - 1], [bx, bz] = pathPts[i];
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.6);
  for (let k = 0; k <= n; k++) {
    const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
    const y = F.heightAt(x, z);
    if (F.standingInWater(x, z, y)) blocked = ["water", x, z];
    const town = T.collideNewTown(x, z);
    if (town) blocked = ["house", x, z];
    // Stay outside the hedges until the arch itself.
    if (Math.hypot(x - R.START_ARCH_AT.x, z - R.START_ARCH_AT.z) > 1.2 && R.collideCornMaze(x, z, 0.4)) blocked = ["hedge", x, z];
  }
}
out.pathBlocked = blocked;

const solved = R.solveCornMazePath();
out.solved = solved.length;
let wallCross = false;
for (let i = 1; i < solved.length; i++) {
  const a = R.cellCenter(solved[i - 1].col, solved[i - 1].row);
  const b = R.cellCenter(solved[i].col, solved[i].row);
  for (let k = 0; k <= 8; k++) {
    const x = a.x + (b.x - a.x) * k / 8, z = a.z + (b.z - a.z) * k / 8;
    if (R.collideCornMaze(x, z, 0.35)) wallCross = true;
  }
}
out.wallCross = wallCross;
const wall = R.cellCenter(0, 0);
out.wallSolid = Boolean(R.collideCornMaze(wall.x, wall.z, 0.52));

const cam = C.createMazeCameraState();
const inside = R.cellCenter(1, 1);
C.updateMazeCamera(cam, { world: "meadow", x: inside.x, z: inside.z, outdoors: true });
out.camInside = Boolean(cam.active);
C.updateMazeCamera(cam, { world: "meadow", x: 300, z: 460, outdoors: true });
out.camOutside = Boolean(cam.active);
const old = C.createMazeCameraState();
C.updateMazeCamera(old, { world: "meadow", x: 148, z: -226, outdoors: true });
out.camOld = Boolean(old.active);
out.oldWall = Boolean(R.collideCornMaze(148, -226, 0.52));
out.oldInBounds = R.inCornMazeBounds(148, -226, 8);

console.log(JSON.stringify(out));
await server.close();
`;

test("bush maze moved to New Town", async () => {
  const { execFileSync } = await import("node:child_process");
  const raw = execFileSync(process.execPath, ["--input-type=module", "-e", probe], { encoding: "utf8", cwd: new URL("..", import.meta.url).pathname });
  const out = JSON.parse(raw.trim().split("\n").pop());
  assert.equal(out.center.x, 424);
  assert.equal(out.center.z, 450);
  assert.ok(out.start.x < out.center.x - 15, "entrance faces west toward New Town");
  assert.equal(out.wet, false);
  assert.ok(out.spanY < 0.2, "footprint is level, span " + out.spanY);
  assert.deepEqual(out.houses, []);
  assert.equal(out.fieldHit, false);
  assert.deepEqual(out.trees, []);
  assert.deepEqual(out.rocks, []);
  assert.equal(out.pathBlocked, null);
  assert.ok(out.solved > 2);
  assert.equal(out.wallCross, false);
  assert.equal(out.wallSolid, true);
  assert.equal(out.camInside, true);
  assert.equal(out.camOutside, false);
  assert.equal(out.camOld, false);
  assert.equal(out.oldWall, false);
  assert.equal(out.oldInBounds, false);
});
