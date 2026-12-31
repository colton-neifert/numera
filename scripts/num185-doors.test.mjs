import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { extract, jiti, read } from "./helpers-num185-render.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const mod = (p) => jiti.import(root + "src/game/world3d/" + p);
const T = await mod("newTownRules.ts");
const F = await mod("newTownFolk.ts");
const K = await mod("kneeBallRules.ts");
const L = await mod("townHouseList.ts");
const P = await mod("townPlans.ts");
const terrain = await mod("field.ts");

const live = {};
const HOUSES = T.newTownHouses();
const H = extract("src/game/world3d/house.tsx",
  ["doorOutSpot", "doorInWalk", "houseSize", "houseLive", "OAKSTEAD_ACTIVE", "tryHouse", "nearestDoor"],
  {
    live, HOUSES, ...T,
    doorOutSpotOf: L.doorOutSpot, doorInWalkOf: L.doorInWalk, doorPosOf: L.doorPos,
    atFrontDoor: L.atFrontDoor, townExitSpot: P.townExitSpot,
  });

// Run the game's actual door transition block.
const file = "src/game/world3d/WorldCanvas.tsx";
const source = read(file);
const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let transition = null;
function visit(n) {
  if (ts.isIfStatement(n) && n.expression.getText(ast) === "live.doorUse && !live.shopDoor") transition = n;
  ts.forEachChild(n, visit);
}
visit(ast);
assert.ok(transition, "door transition exists");
const code = ts.transpileModule(transition.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const env = {
  live, HOUSES, dt: 0.5, doorInWalk: H.doorInWalk, doorOutSpot: H.doorOutSpot,
  heightAt: terrain.heightAt, sfx: { doorClose() {}, thud() {} }, clearShots() {},
  vy: { current: 0 }, duskspireReturn: false,
};
const tick = new Function(...Object.keys(env), code).bind(null, ...Object.values(env));

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, msg + ": " + a + " != " + b);
function pointDistance(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}
const field = K.kneeBallHome();
const bales = K.goalStacks(field).map((b) => K.toWorld(field, b.u, b.v));

function blocked(x, z) {
  if (!T.inTown(x, z, 30)) return "outside town";
  if (T.collideNewTown(x, z)) return "house or well";
  for (const t of T.TOWN_TREES) if (Math.hypot(x - t.x, z - t.z) < 0.42 * t.s + 0.42) return "tree";
  for (const [x0, z0, x1, z1] of T.TOWN_FENCES) if (pointDistance({ x, z }, { x: x0, z: z0 }, { x: x1, z: z1 }) < 0.54) return "fence";
  for (const g of T.TOWN_GARDENS) if (x > g.x0 - .42 && x < g.x1 + .42 && z > g.z0 - .42 && z < g.z1 + .42) return "garden";
  for (const b of bales) if (Math.hypot(x - b.x, z - b.z) < K.STACK_R + .42) return "hay bale";
  if (Math.hypot(x - F.HOOP_POST.x, z - F.HOOP_POST.z) < .8) return "hoop post";
  return null;
}

// Flood fill on a half-metre grid from the entrance road.
const step = 0.5, ox = 224, oz = 350, nx = 370, nz = 440;
const reached = new Uint8Array(nx * nz);
{
  const idx = (i, j) => j * nx + i;
  const si = (228 - ox) / step, sj = (452 - oz) / step;
  const queue = new Int32Array(nx * nz);
  let head = 0, tail = 0;
  queue[tail++] = idx(si, sj);
  reached[idx(si, sj)] = 1;
  while (head < tail) {
    const cur = queue[head++];
    const i = cur % nx, j = Math.floor(cur / nx);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const k = idx(a, b);
      if (reached[k]) continue;
      if (blocked(ox + a * step, oz + b * step)) continue;
      reached[k] = 1;
      queue[tail++] = k;
    }
  }
}

test("there are thirteen new town doors", () => assert.equal(T.TOWN_HOUSES.length, 13));

for (const h of T.TOWN_HOUSES) {
  test(h.name + ": walk to the door, enter, and leave outside facing away", () => {
    const hut = HOUSES.find((q) => q.id === h.id);
    const d = T.doorSpot(h), f = T.sideDir(h.door);
    Object.keys(live).forEach((k) => delete live[k]);
    Object.assign(live, { house: null, doorUse: null, x: d.x, z: d.z, y: terrain.heightAt(d.x, d.z) });

    const out = H.doorOutSpot(hut);
    close(out.x, d.x + f.x * 1.4, h.id + " exit x");
    close(out.z, d.z + f.z * 1.4, h.id + " exit z");
    const gi = Math.round((out.x - ox) / step), gj = Math.round((out.z - oz) / step);
    const gx = ox + gi * step, gz = oz + gj * step;
    assert.ok(reached[gj * nx + gi], h.id + " cannot be reached from the entrance road");

    for (let along = 0.6; along <= 6.001; along += 0.2) {
      for (const side of [-0.75, 0, 0.75]) {
        const x = d.x + f.x * along - f.z * side;
        const z = d.z + f.z * along + f.x * side;
        assert.equal(blocked(x, z), null, h.id + " blocked at " + along + "," + side);
      }
    }

    H.tryHouse(out.x, out.z, "meadow");
    assert.equal(live.nearHouse, h.id, h.id + " entry prompt");
    for (const side of ["+x", "-x", "+z", "-z"]) {
      if (side === h.door) continue;
      const o = T.sideDir(side);
      const half = o.x ? h.w / 2 : h.d / 2;
      const wx = h.x + o.x * (half + 1.4), wz = h.z + o.z * (half + 1.4);
      if (h.id === "nt-cross") continue;
      H.tryHouse(wx, wz, "meadow");
      assert.notEqual(live.nearHouse, h.id, h.id + " entry through wrong side " + side);
    }

    live.x = out.x; live.z = out.z;
    live.doorUse = { id: h.id, t: 0, dir: "in", opened: false };
    for (let i = 0; i < 4 && live.doorUse; i++) tick();
    assert.equal(live.doorUse, null);
    assert.equal(live.house, h.id);
    close(live.x, hut.x, "inside x");
    close(live.z, hut.z, "inside z");

    const inner = P.townExitSpot(hut);
    live.x = inner.x; live.z = inner.z;
    H.tryHouse(live.x, live.z, "meadow");
    assert.equal(live.nearExit, true, h.id + " inside exit prompt");
    live.doorUse = { id: h.id, t: 0, dir: "out", opened: true };
    for (let i = 0; i < 4 && live.doorUse; i++) tick();
    assert.equal(live.doorUse, null);
    assert.equal(live.house, null);
    close(live.x, out.x, "left x");
    close(live.z, out.z, "left z");
    close(live.y, terrain.heightAt(out.x, out.z), "standing on ground");
    assert.equal(blocked(live.x, live.z), null);
    close(-Math.sin(live.yaw), f.x, "facing away x");
    close(-Math.cos(live.yaw), f.z, "facing away z");
  });
}

test("villagers only use their own house door, and nobody stands in a doorway", () => {
  for (const h of T.TOWN_HOUSES) {
    const zone = F.doorApproach(h);
    for (const v of F.TOWN_VILLAGERS) {
      for (const day of v.day) assert.equal(F.segmentBox(day, day, zone), null, v.name + " day spot blocks " + h.id);
      const routes = [];
      for (const day of v.day) routes.push(F.nightRoute(v, day));
      for (let i = 0; i < v.day.length && v.day.length > 1; i++) {
        const a = F.nodeIndex(v.day[i]), b = F.nodeIndex(v.day[(i + 1) % v.day.length]);
        const g = F.townGraph();
        routes.push(F.graphPath(a, b).nodes.map((n) => g.nodes[n]));
      }
      if (v.home !== h.id) {
        for (const r of routes) for (let i = 1; i < r.length; i++) {
          assert.equal(F.segmentBox(r[i - 1], r[i], zone), null, v.name + " crosses " + h.id + " door");
        }
      }
    }
  }

  // Simulate a full evening and morning, including residents returning to daytime spots.
  for (const v of F.TOWN_VILLAGERS) {
    const s = F.createVillager(v, false);
    for (let t = 0; t < 600; t += 0.25) {
      F.stepVillager(s, 0.25, t < 240);
      if (s.mode === "inside") continue;
      for (const h of T.TOWN_HOUSES) {
        if (h.id === v.home) continue;
        assert.equal(F.segmentBox(s.pos, s.pos, F.doorApproach(h)), null, v.name + " blocks " + h.id + " at " + t);
      }
    }
  }
});

test("knee ball bales and benches leave all eight doors clear", () => {
  for (const h of T.TOWN_HOUSES) {
    const z = F.doorApproach(h);
    const gap = (p) => Math.hypot(Math.max(z.x0 - p.x, 0, p.x - z.x1), Math.max(z.z0 - p.z, 0, p.z - z.z1));
    for (const b of bales) assert.ok(gap(b) > K.STACK_R + 0.42, "hay bale blocks " + h.id);
    for (const b of T.KNEEBALL_BENCHES) assert.ok(gap(b) > 2, "bench blocks " + h.id);
  }
});
