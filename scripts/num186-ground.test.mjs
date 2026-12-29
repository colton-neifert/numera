// NUM-186: knee ball stands on level terrain; the hero reaches it and the nearby town doors on foot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const legacy = process.env.NUM186_LEGACY_TERRAIN === "1";
if (!legacy) {
  globalThis.window = { location: { search: "?island=1" }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
}
const jiti = createJiti(fileURLToPath(import.meta.url), { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const T = await jiti.import("../src/game/world3d/newTownRules.ts");
const W = await jiti.import("../src/game/world3d/field.ts");
const R = await jiti.import("../src/game/world3d/kneeBallRules.ts");
const S = await jiti.import("../src/game/world3d/slopeMove.ts");

const F = T.KNEEBALL_FIELD;
const h = W.heightAt;
const WALK = Math.tan((43 * Math.PI) / 180);
const grade = (x, z) => Math.hypot(h(x + 0.5, z) - h(x - 0.5, z), h(x, z + 0.5) - h(x, z - 0.5));

function blocked(x, z) {
  if (T.collideNewTown(x, z)) return true;
  for (const b of R.goalStacks(F)) {
    const p = R.toWorld(F, b.u, b.v);
    if (Math.hypot(x - p.x, z - p.z) < R.STACK_R + 0.4) return true;
  }
  for (const g of T.TOWN_GARDENS) if (x > g.x0 - 0.4 && x < g.x1 + 0.4 && z > g.z0 - 0.4 && z < g.z1 + 0.4) return true;
  return false;
}

function walk(from, to) {
  const len = Math.hypot(to.x - from.x, to.z - from.z);
  const n = Math.max(1, Math.ceil(len / 0.4));
  const dx = (to.x - from.x) / n, dz = (to.z - from.z) / n;
  let x = from.x, z = from.z;
  for (let i = 0; i < n; i++) {
    const nx = x + dx, nz = z + dz;
    if (blocked(nx, nz)) return { ok: false, why: "blocked at " + nx.toFixed(1) + "," + nz.toFixed(1) };
    if (S.steepAhead(h, x, z, dx, dz) || Math.abs(h(nx, nz) - h(x, z)) > WALK * Math.hypot(dx, dz) + 1e-6)
      return { ok: false, why: "too steep at " + x.toFixed(1) + "," + z.toFixed(1) };
    x = nx; z = nz;
  }
  return { ok: true, x, z };
}

test("the whole knee ball field and its 4 m margin are level ground", () => {
  const level = h(F.x, F.z);
  for (let x = F.x - F.w / 2 - 4; x <= F.x + F.w / 2 + 4; x += 1) {
    for (let z = F.z - F.d / 2 - 4; z <= F.z + F.d / 2 + 4; z += 1) {
      assert.ok(Math.abs(h(x, z) - level) <= 0.02, "uneven at " + x + "," + z + ": " + h(x, z));
    }
  }
  if (!legacy) assert.ok(level > 23 && level < 27, "level is near the middle of the original hillside: " + level);
});

test("hero can walk onto the field from all four sides", () => {
  const routes = [
    ["west", [{ x: 244, z: 420 }, { x: 306, z: 408 }, { x: 326, z: 398 }]],
    ["east", [{ x: F.x + F.w / 2 + 40, z: F.z + 3 }, { x: F.x + 24, z: F.z + 3 }]],
    ["north", [{ x: 350, z: F.z + F.d / 2 + 42 }, { x: 350, z: F.z + 12 }]],
    ["south", [{ x: F.x + 6, z: F.z - F.d / 2 - 45 }, { x: F.x + 6, z: F.z - 12 }]],
  ];
  for (const [name, pts] of routes) {
    let end;
    for (let i = 1; i < pts.length; i++) {
      end = walk(pts[i - 1], pts[i]);
      assert.ok(end.ok, name + " segment " + i + ": " + end.why);
    }
    assert.ok(R.insideField(F, end.x, end.z), name + " ends on the field");
  }
});

test("the ground around the field never exceeds the hero's walking slope", () => {
  let max = 0, at = "";
  for (let x = F.x - F.w / 2 - 24; x <= F.x + F.w / 2 + 24; x += 2) {
    for (let z = F.z - F.d / 2 - 24; z <= F.z + F.d / 2 + 24; z += 2) {
      const g = grade(x, z);
      if (g > max) { max = g; at = x + "," + z; }
    }
  }
  assert.ok(max <= WALK, "slope " + max.toFixed(3) + " at " + at);
  // Every side continues outward over gently blended ground.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let s = 0; s <= 30; s += 1) {
      const x = F.x + dx * (F.w / 2 + 4 + s) + (dz ? 6 : 0);
      const z = F.z + dz * (F.d / 2 + 4 + s) + (dx ? 3 : 0);
      assert.ok(grade(x, z) <= WALK, "transition too steep at " + x + "," + z + ": " + grade(x, z));
    }
  }
});

test("nearby houses stand on level ground and all their doors are reachable from the field or waystone", () => {
  const level = h(F.x, F.z);
  // Grid flood fill from the middle of the field, through walkable ground.
  const step = 1.5, x0 = 225, z0 = 360, nx = 125, nz = 135;
  const key = (i, j) => j * nx + i;
  const seen = new Uint8Array(nx * nz);
  const si = Math.round((F.x - x0) / step), sj = Math.round((F.z - 6 - z0) / step);
  const queue = [[si, sj]];
  seen[key(si, sj)] = 1;
  for (let q = 0; q < queue.length; q++) {
    const [i, j] = queue[q];
    const x = x0 + i * step, z = z0 + j * step;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nj = j + b;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz || seen[key(ni, nj)]) continue;
      const nx0 = x0 + ni * step, nz0 = z0 + nj * step;
      if (blocked(nx0, nz0)) continue;
      if (Math.abs(h(nx0, nz0) - h(x, z)) / step > WALK) continue;
      seen[key(ni, nj)] = 1;
      queue.push([ni, nj]);
    }
  }
  const reached = (x, z) => {
    const ci = Math.round((x - x0) / step), cj = Math.round((z - z0) / step);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      if (i >= 0 && j >= 0 && i < nx && j < nz && seen[key(i, j)]) return true;
    }
    return false;
  };
  for (const house of T.TOWN_HOUSES) {
    const b = T.houseBounds(house);
    for (const x of [b.x0, house.x, b.x1]) for (const z of [b.z0, house.z, b.z1]) {
      assert.ok(Math.abs(h(x, z) - level) < 0.05, house.id + " uneven at " + x + "," + z + ": " + h(x, z));
    }
    const d = T.doorSpot(house), f = T.sideDir(house.door);
    const x = d.x + f.x * 2, z = d.z + f.z * 2;
    assert.equal(T.collideNewTown(x, z), null, house.id + " door blocked");
    assert.ok(Math.abs(h(x, z) - level) < 0.1, house.id + " doorstep");
    assert.ok(reached(x, z), house.id + " door unreachable");
  }
  assert.ok(Math.abs(h(300, 430) - level) < 0.02, "waystone level");
  assert.ok(reached(300, 430 - 4.5), "waystone arrival unreachable");
});

test("town paths are walkable and Wind Cliff keeps its shape", async () => {
  T.TOWN_PATHS.forEach((p, i) => {
    for (let j = 1; j < p.pts.length; j++) {
      const [ax, az] = p.pts[j - 1], [bx, bz] = p.pts[j];
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len);
      for (let k = 0; k < n; k++) {
        const x1 = ax + (bx - ax) * k / n, z1 = az + (bz - az) * k / n;
        const x2 = ax + (bx - ax) * (k + 1) / n, z2 = az + (bz - az) * (k + 1) / n;
        assert.ok(Math.abs(h(x2, z2) - h(x1, z1)) / (len / n) <= WALK, "path " + i + " too steep at " + x1.toFixed(1) + "," + z1.toFixed(1));
      }
    }
  });
  if (!legacy) {
    const I = await jiti.import("../src/game/world3d/island/islandShape.ts");
    assert.ok(h(I.WIND_CLIFF.x, I.WIND_CLIFF.z) > 70, "Wind Cliff top");
  }
});

if (!legacy) {
  test("the same field is level and reachable in the non-island world", () => {
    const env = { ...process.env, NUM186_LEGACY_TERRAIN: "1" };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ["--test", fileURLToPath(import.meta.url)], { env, encoding: "utf8", timeout: 120000 });
    assert.equal(r.status, 0, (r.stdout || "") + (r.stderr || ""));
  });
}
