// NUM-206: the roof edge data matches the drawn roofs.

const store = new Map();
globalThis.location ??= { search: "?island=1", href: "http://localhost/?island=1", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
// detect-gpu (pulled in by the world modules) reads navigator at import.
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };

const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
// after(async () => { await server.close(); });

const H = await server.ssrLoadModule("/src/game/world3d/house.tsx"); const R = await server.ssrLoadModule("/src/game/world3d/roofEdge.ts");
const C = await server.ssrLoadModule("/src/game/world3d/cliffPlay.ts");
const {live} = await server.ssrLoadModule("/src/game/world3d/live.ts");
const ST = await server.ssrLoadModule("/src/game/world3d/staminaPlay.tsx");
const F = await server.ssrLoadModule("/src/game/world3d/field.ts");
const refill=()=>{ST.heroStam.cur=ST.heroStam.max;ST.heroStam.winded=false;};

const { default: assert } = await import("node:assert/strict");
const { test, after } = await import("node:test");
const NT = await server.ssrLoadModule("/src/game/world3d/newTownRules.ts");
const OS = await server.ssrLoadModule("/src/game/world3d/oakScatter.ts");
after(async () => { await server.close(); });

const custom = H.HOUSES.filter((h) => /^(nt|os)-/.test(h.id));
test("custom houses: climbing data matches the drawn Oakstead roofs", () => {
  assert.equal(custom.length, 18);
  for (const h of custom.filter((q) => q.id.startsWith("os-"))) {
    const o = OS.scatterById(h.id), s = R.roofShapeOf(h);
    for (const [x, z] of [[0, 0], [1, 1], [-1, -1], [0.5, -2]]) {
      const p = R.toWorld(s, h, x, z);
      const a = R.roofSurfaceAt(h, p.x, p.z), b = OS.scatterRoofY(o, p.x, p.z);
      assert.ok(Math.abs(a - b) < 0.02, h.id + " roof " + a + " vs " + b);
    }
  }
});

function climb(h, lx, lz, nlx, nlz, doorHeight = false) {
  const s = R.roofShapeOf(h);
  const p = R.toWorld(s, h, lx, lz), n = R.toWorld(s, { x: 0, z: 0 }, nlx, nlz);
  C.dropCliff(); live.climbing = null; live.climbCool = 0; live.raining = false; refill();
  live.x = p.x; live.z = p.z; live.y = Math.max(F.heightAt(p.x, p.z), s.baseY) + (doorHeight ? 2.2 : 0.1); live.grounded = false;
  let started = false;
  for (let i = 0; i < 4 && !started; i++) started = C.maybeStartSolid(.11, true, 1, -n.x, -n.z);
  if (!started) return "no start";
  let result = "climb", mantled = false, maxStep = 0, inner = 0;
  let prev = { x: live.x, y: live.y, z: live.z };
  for (let i = 0; i < 1200; i++) {
    refill(); result = C.tickCliff(1 / 60, 1, 0, false);
    const m = C.roofMantleNow();
    if (m) {
      mantled = true;
      for (const fr of [0.3, 0.55, 0.75, 0.97]) for (let k = -1; k < 8; k++) {
        const a = k * Math.PI / 4, rr = k < 0 ? 0 : .3;
        const x = live.x + Math.cos(a) * rr, z = live.z + Math.sin(a) * rr;
        const top = R.roofSurfaceAt(h, x, z);
        if (!(top > 0)) continue;
        const un = R.roofUnderAt(h, x, z), by = live.y + fr * 1.6;
        if (by > un + .01 && by < top - .01) inner = Math.max(inner, Math.min(by - un, top - by));
      }
    }
    if (mantled) maxStep = Math.max(maxStep, Math.hypot(live.x - prev.x, live.y - prev.y, live.z - prev.z));
    prev = { x: live.x, y: live.y, z: live.z };
    if (result !== "climb") break;
  }
  const issues = [];
  const surf = R.roofSurfaceAt(h, live.x, live.z);
  if (result !== "off") issues.push("end " + result);
  if (!mantled) issues.push("no mantle");
  if (!(surf > 0) || Math.abs(surf - live.y) > .05) issues.push("not on roof");
  const floor = H.roofAt(live.x, live.z, "meadow");
  if (Math.abs(floor - live.y) > .05) issues.push("floor " + (floor - live.y).toFixed(2));
  if (maxStep > .151) issues.push("step " + maxStep.toFixed(3));
  if (inner > .01) issues.push("inside roof " + inner.toFixed(3));
  for (const c of [H.collideHouses(live.x, live.z, "meadow"), NT.collideNewTown(live.x, live.z, live.y, F.heightAt)])
    if (c && Math.hypot(c.x - live.x, c.z - live.z) > .02) issues.push("collision");
  return issues.join(", ");
}

test("custom houses: actual front doors and door-height starts", () => {
  const fails = [];
  for (const h of custom) {
    const s = R.roofShapeOf(h);
    const nt = NT.TOWN_HOUSES.find((q) => q.id === h.id);
    const n = nt ? NT.sideDir(nt.door) : { x: 0, z: 1 };
    const dist = s.custom.parts[0].tower ? s.custom.parts[0].tower.wall : n.x ? s.w / 2 : s.d / 2;
    for (const high of [false, true]) {
      const issue = climb(h, n.x * (dist + .42), n.z * (dist + .42), n.x, n.z, high);
      if (issue) fails.push(h.id + (high ? " door height: " : " door: ") + issue);
    }
  }
  assert.deepEqual(fails, []);
});

test("custom houses: every exposed wall and wing", () => {
  const fails = [];
  let count = 0;
  for (const h of custom) {
    const s = R.roofShapeOf(h), parts = s.custom.parts;
    const walls = [...new Set(parts.map((p) => JSON.stringify(p.wall)))].map((q) => JSON.parse(q));
    for (const b of walls) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const f of [.2, .5, .8]) {
      if (parts[0].tower && f !== .5) continue;
      let x = nx ? (nx > 0 ? b.x1 : b.x0) : b.x0 + (b.x1 - b.x0) * f;
      let z = nz ? (nz > 0 ? b.z1 : b.z0) : b.z0 + (b.z1 - b.z0) * f;
      x += nx * .42; z += nz * .42;
      if (walls.some((o) => x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1)) continue;
      count++;
      const issue = climb(h, x, z, nx, nz);
      if (issue) fails.push(h.id + " (" + x.toFixed(2) + "," + z.toFixed(2) + ") dir " + nx + "," + nz + ": " + issue);
    }
  }
  console.log("wall climbs checked:", count);
  assert.ok(count > 150);
  assert.deepEqual(fails, []);
});
