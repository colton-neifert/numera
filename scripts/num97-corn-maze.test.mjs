// NUM-97 / NUM-207: Farmer Barnaby's 30-second Bush Maze & Giant Glowing Sword reward.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");

const probe = String.raw`
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
const _mem = {}; globalThis.localStorage = { getItem(k) { return _mem[k] ?? null; }, setItem(k, v) { _mem[k] = String(v); }, removeItem(k) { delete _mem[k]; }, clear() {} };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };
const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });

const R = await server.ssrLoadModule("/src/game/world3d/cornMazeRules.ts");
const A = await server.ssrLoadModule("/src/game/world3d/cornMazeActs.ts");
const G = await server.ssrLoadModule("/src/game/heroGear.ts");
const I = await server.ssrLoadModule("/src/game/components/itemIcons76.ts");
const S = await server.ssrLoadModule("/src/game/store.ts");
const SV = await server.ssrLoadModule("/src/game/saves.ts");
const L = await server.ssrLoadModule("/src/game/world3d/live.ts");
const D = await server.ssrLoadModule("/src/game/dialogue.ts");
const F = await server.ssrLoadModule("/src/game/world3d/field.ts");

const out = {};

// 1. Maze connectivity, shortest-path solve time, turns, and terrain safety
const path = R.solveCornMazePath();
out.pathLen = path.length;
out.metrics = R.cornMazeMetrics(R.CORN_MAZE_HERO_RUN_SPEED);
// Check terrain under maze is dry & gentle
let minY = Infinity, maxY = -Infinity, wet = false;
for (let r = 0; r < R.CORN_MAZE_ROW_COUNT; r++) {
  for (let c = 0; c < R.CORN_MAZE_COLS; c++) {
    const p = R.cellCenter(c, r);
    const y = F.heightAt(p.x, p.z);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (F.standingInWater(p.x, p.z, y)) wet = true;
  }
}
out.terrain = { spanY: +(maxY - minY).toFixed(2), wet };

// 2. Solid wall collision
const wallCell = R.cellCenter(0, 0); // '#' wall cell
const openCell = R.cellCenter(1, 1); // '.' open lane
const pushedWall = R.collideCornMaze(wallCell.x, wallCell.z, 0.52);
const pushedOpen = R.collideCornMaze(openCell.x, openCell.z, 0.52);
const wallBox = R.cellBox(0, 0);
const outsideWallAfterPush = pushedWall
  ? (pushedWall.x <= wallBox.minX || pushedWall.x >= wallBox.maxX || pushedWall.z <= wallBox.minZ || pushedWall.z >= wallBox.maxZ)
  : false;
out.collision = {
  blockedWall: Boolean(pushedWall),
  outsideWallAfterPush,
  openLaneClear: pushedOpen === null,
};

// 3. Giant Glowing Sword appended at END of ALL_GEAR without shifting existing indices + has custom icon
const swordIdx = G.GEAR_IDS.indexOf("giant_glowing_sword");
const prevLastIdx = G.GEAR_IDS.indexOf("crimson_tri_bow");
const sword = G.GEAR["giant_glowing_sword"];
const icon = I.ITEM_ICONS_76[I.gearIconId("giant_glowing_sword")] ?? null;
out.sword = {
  idx: swordIdx,
  isLast: swordIdx === G.GEAR_IDS.length - 1,
  afterCrimsonTriBow: swordIdx === prevLastIdx + 1,
  name: sword?.name,
  attack: sword?.attack,
  rarity: sword?.rarity,
  glow: sword?.glow,
  hasIcon: Boolean(icon),
};

// 4. Timer start, anti-cheese kite block, win under 30s, no duplicate on replay, timeout retry, and clean resets
SV.startNew(0, "Kal", "g23", "boy");
A.startCornMazeRun();
out.afterStart = {
  active: L.live.cornMazeActive,
  left: L.live.cornMazeLeft,
  atStartArch: Math.hypot(L.live.x - R.MAZE_RUN_SPAWN.x, L.live.z - R.MAZE_RUN_SPAWN.z) < 0.01,
};

// Anti-cheese: gliding gets packed immediately during active run
L.live.gliding = true;
L.live.paused = false;
L.live.talking = false;
L.live.doorMath = false;
L.live.house = null;
L.live.dungeon = false;
L.live.passedOut = false;
A.stepCornMazeRun(0.5, "meadow");
out.kiteBlocked = L.live.gliding === false && L.live.cornMazeActive === true;

// Win under 30s
L.live.x = R.FINISH_ARCH_AT.x;
L.live.z = R.FINISH_ARCH_AT.z;
L.live.y = F.heightAt(L.live.x, L.live.z);
A.stepCornMazeRun(19.5, "meadow");
const qWin1 = S.useGame.getState().quests ?? {};
out.win1 = {
  active: L.live.cornMazeActive,
  wonFlag: qWin1.cornMazeWon,
  bestMs: qWin1.cornMazeBestMs,
  swordCount: G.gearCount(qWin1, "giant_glowing_sword"),
  equipped: G.equippedGear(qWin1, "melee"),
  bannerKind: L.live.cornMazeBanner?.kind,
};

// Replay and win faster -> updates best time WITHOUT duplicating the sword!
A.startCornMazeRun();
L.live.x = R.FINISH_ARCH_AT.x;
L.live.z = R.FINISH_ARCH_AT.z;
L.live.y = F.heightAt(L.live.x, L.live.z);
A.stepCornMazeRun(16.0, "meadow");
const qWin2 = S.useGame.getState().quests ?? {};
out.win2 = {
  swordCount: G.gearCount(qWin2, "giant_glowing_sword"),
  bestMs: qWin2.cornMazeBestMs,
};

// Timeout after 30s -> ends run cleanly & lets player retry
A.startCornMazeRun();
A.stepCornMazeRun(30.5, "meadow");
out.timeout = {
  active: L.live.cornMazeActive,
  left: L.live.cornMazeLeft,
  bannerKind: L.live.cornMazeBanner?.kind,
};

// Retry works cleanly after timeout
A.startCornMazeRun();
out.retryWorks = L.live.cornMazeActive === true && L.live.cornMazeLeft === R.CORN_MAZE_LIMIT_S;

// Reset on death (sendHomeFromDeath via hurt to 0)
S.useGame.setState({ hp: 1 });
S.useGame.getState().hurtField(10, true);
out.resetOnDeath = L.live.cornMazeActive === false && L.live.cornMazeLeft === 0;

// Reset on startNew
A.startCornMazeRun();
SV.startNew(0, "Kal", "g23", "boy");
out.resetOnStartNew = L.live.cornMazeActive === false && L.live.cornMazeLeft === 0;

// Reset on loadSlot
SV.writeActive(true);
A.startCornMazeRun();
SV.loadSlot(0);
out.resetOnLoadSlot = L.live.cornMazeActive === false && L.live.cornMazeLeft === 0;

// Reset on leaving farm area
A.startCornMazeRun();
L.live.x = 0;
L.live.z = -108;
L.live.y = F.heightAt(0, -108);
A.stepCornMazeRun(0.1, "meadow");
out.resetOnLeaveArea = L.live.cornMazeActive === false && L.live.cornMazeLeft === 0;

// 5. Farmer Barnaby NPC dialogue
const farmer = (D.NPCS ?? []).find((n) => n.id === "corn_farmer");
const preLines = farmer ? farmer.lines({ name: "Kal", quests: {} }) : [];
out.farmer = {
  exists: Boolean(farmer),
  name: farmer?.name,
  world: farmer?.world,
  challengeLine: preLines[0]?.text ?? "",
  hasStartAct: Boolean(preLines[0]?.picks?.some((p) => p.act === "corn-maze-start")),
};

const B = await server.ssrLoadModule("/src/game/world3d/bushMaze.ts");
const BF = await server.ssrLoadModule("/src/game/world3d/bushMazeFloor.ts");
const bush = B.createBushMaze();
try {
  const after = farmer ? farmer.lines({ name: "Kal", quests: { cornMazeWon: 1 } }) : [];
  out.bush = {
    meshes: [bush.bodyMesh.name, bush.leafMesh.name],
    continuous: !bush.bodyMesh.isInstancedMesh && !bush.leafMesh.isInstancedMesh,
    triangles: [bush.bodyMesh, bush.leafMesh].map((m) => m.geometry.getAttribute("position").count / 3),
    pathMown: path.every(({ col, row }) => {
      const p = R.cellCenter(col, row);
      return BF.bushMazeMown(p.x, p.z) > 0.99;
    }),
    gearText: G.CORN_MAZE_GEAR.map((g) => g.powerText ?? ""),
    rewardText: after.map((l) => l.text),
  };
} finally {
  bush.dispose();
}

console.log("__NUM97__" + JSON.stringify(out));
await server.close();
`;

let data;
function getData() {
  if (!data) {
    const stdout = execFileSync(process.execPath, ["--input-type=module", "-e", probe], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
    const line = stdout.split("\n").find((l) => l.startsWith("__NUM97__"));
    assert.ok(line, "probe produced __NUM97__ output");
    data = JSON.parse(line.slice("__NUM97__".length));
  }
  return data;
}

test("NUM-97: Bush Maze grid is connected, non-trivial (12s < solve < 30s), with turns on dry flat terrain", () => {
  const d = getData();
  assert.ok(d.pathLen > 20, "maze has a connected path from Start Arch to Finish Arch");
  assert.ok(d.metrics.solveTimeS > 12, `solve time ${d.metrics.solveTimeS}s > 12s`);
  assert.ok(d.metrics.solveTimeS < 30, `solve time ${d.metrics.solveTimeS}s < 30s`);
  assert.ok(d.metrics.solveTimeS >= 18 && d.metrics.solveTimeS <= 26, `solve time ${d.metrics.solveTimeS}s in 18-26s sweet spot`);
  assert.ok(d.metrics.turns >= 10, `maze has winding turns (${d.metrics.turns})`);
  assert.equal(d.terrain.wet, false, "maze sits on dry meadow terrain");
  assert.ok(d.terrain.spanY <= 2.5, `terrain span ${d.terrain.spanY}m is gentle`);
});

test("NUM-97: Bush walls have solid collision and open lanes stay clear", () => {
  const d = getData();
  assert.equal(d.collision.blockedWall, true);
  assert.equal(d.collision.outsideWallAfterPush, true);
  assert.equal(d.collision.openLaneClear, true);
});

test("NUM-97: Giant Glowing Sword is appended at the END of ALL_GEAR without shifting indices and has custom icon", () => {
  const d = getData();
  assert.equal(d.sword.isLast, true, "giant_glowing_sword is appended at end of GEAR_IDS");
  assert.equal(d.sword.afterCrimsonTriBow, true, "no existing indices shifted");
  assert.equal(d.sword.name, "Giant Glowing Sword");
  assert.equal(d.sword.rarity, "mythical");
  assert.ok(d.sword.attack >= 4, "strong attack damage");
  assert.ok(d.sword.glow, "has golden glow color");
  assert.equal(d.sword.hasIcon, true, "has custom backpack icon");
});

test("NUM-97: 30s timer start, kite anti-cheese, win reward & auto-equip, replay without duplication, timeout & resets", () => {
  const d = getData();
  assert.equal(d.afterStart.active, true);
  assert.equal(d.afterStart.left, 30);
  assert.equal(d.afterStart.atStartArch, true);
  assert.equal(d.kiteBlocked, true, "kite/glider is blocked during active timed run");
  assert.equal(d.win1.active, false);
  assert.equal(d.win1.wonFlag, 1);
  assert.equal(d.win1.swordCount, 1);
  assert.equal(d.win1.equipped, "giant_glowing_sword");
  assert.equal(d.win1.bannerKind, "win");
  assert.equal(d.win2.swordCount, 1, "replaying does not duplicate the Giant Glowing Sword");
  assert.ok(d.win2.bestMs < d.win1.bestMs, "faster replay updates best time");
  assert.equal(d.timeout.active, false);
  assert.equal(d.timeout.left, 0);
  assert.equal(d.timeout.bannerKind, "timeout");
  assert.equal(d.retryWorks, true);
  assert.equal(d.resetOnDeath, true);
  assert.equal(d.resetOnStartNew, true);
  assert.equal(d.resetOnLoadSlot, true);
  assert.equal(d.resetOnLeaveArea, true);
});

test("NUM-97: Friendly Farmer Barnaby NPC greets with 30-second challenge and starts the timer", () => {
  const d = getData();
  assert.equal(d.farmer.exists, true);
  assert.equal(d.farmer.name, "Farmer Barnaby");
  assert.equal(d.farmer.world, "meadow");
  assert.match(d.farmer.challengeLine, /under 30 seconds.*something special/i);
  assert.equal(d.farmer.hasStartAct, true);
});

test("NUM-97: Top-center CornMazeHud & WorldCanvas hooks are wired cleanly", () => {
  const hud = read("src/game/components/Hud.tsx");
  const ov = read("src/game/screens/OverworldScreen.tsx");
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(hud, /export function CornMazeHud/);
  assert.match(ov, /<CornMazeHud hidden=/);
  assert.match(wc, /collideCornMaze/);
  assert.match(wc, /stepCornMazeRun/);
  assert.match(wc, /<CornMaze \/>/);
});

test("NUM-207: Farmer Barnaby's maze is one giant bush with mown paths and matching words", () => {
  const d = getData();
  assert.deepEqual(d.bush.meshes, ["bush-maze-body", "bush-maze-leaves"]);
  assert.equal(d.bush.continuous, true, "one continuous bush, not a row of separate bushes");
  assert.ok(d.bush.triangles.every((n) => n > 0), "bush body and leaves are both drawn");
  assert.equal(d.bush.pathMown, true, "every step of the solution follows a mown path");
  assert.match(d.farmer.challengeLine, /bush maze/i);
  assert.ok(d.bush.gearText.some((t) => /bush maze/i.test(t)));
  for (const t of [d.farmer.challengeLine, ...d.bush.gearText, ...d.bush.rewardText]) {
    assert.doesNotMatch(t, /\bcorn\b|golden stalks/i);
  }
  const view = read("src/game/world3d/CornMaze.tsx");
  assert.match(view, /createBushMaze/);
  assert.doesNotMatch(view, /cornMazeHedges|createCornHedges/);
});

