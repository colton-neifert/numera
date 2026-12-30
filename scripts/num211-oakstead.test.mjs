// Ten scattered Oakstead houses: clear sites, solid walls, and a walkable way to every door.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const loaderURL = new URL("./_tsxload.mjs", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(
  'import { resolve, load as loadBase } from ' + JSON.stringify(loaderURL) + ';' +
  'export { resolve };' +
  'export async function load(url, ctx, next) {' +
  ' const r = await loadBase(url, ctx, next);' +
  ' if (url.startsWith("data:text/javascript,") && decodeURIComponent(url).includes("export const useGame =")) {' +
  '   return { format: "module", source: decodeURIComponent(url.slice(url.indexOf(",") + 1)) + " export const worldUnlocked = () => true;", shortCircuit: true };' +
  ' }' +
  ' if (typeof r.source === "string" || r.source instanceof Uint8Array) {' +
  '   const src = typeof r.source === "string" ? r.source : new TextDecoder().decode(r.source);' +
  '   if (src.includes("import.meta.env")) return { ...r, source: src.replaceAll("import.meta.env", "({DEV:false,PROD:true})") };' +
  ' }' +
  ' return r;' +
  '}'
));
const quiet = console.warn;
console.warn = () => {};
const L = (p) => import(new URL("../src/game/" + p, import.meta.url).href);
const F = await L("world3d/field.ts");
const O = await L("world3d/oakHill.ts");
const S = await L("world3d/oakScatter.ts");
const E = await L("world3d/oakScatterEntry.ts");
const P = await L("world3d/oakScatterPaths.ts");
const H = await L("world3d/house.tsx");
const V = await L("world3d/village.tsx");
const { NPCS } = await L("dialogue.ts");
const { live } = await L("world3d/live.ts");
const { collideCornMaze } = await L("world3d/cornMazeRules.ts");
const { collideWalls } = await L("world3d/walls.tsx");
const T = await L("world3d/terraces.tsx");
const { houseLift } = await L("world3d/years.tsx");
const { WALK_GRADE } = await L("world3d/cliffClimb.ts");
const Trails = await L("world3d/OakScatterTrails.tsx");
after(() => { console.warn = quiet; });

const houses = S.OAK_SCATTER;
const near = (x, z) => x > -10 && x < 290 && z > -490 && z < -240;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function project(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0;
  return [a[0] + dx * t, a[1] + dz * t];
}
const segDist = (p, a, b) => dist(p, project(p, a, b));
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function segmentsDist(a, b, c, d) {
  const c1 = cross(a, b, c), c2 = cross(a, b, d), c3 = cross(c, d, a), c4 = cross(c, d, b);
  if (c1 * c2 < 0 && c3 * c4 < 0) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}
const edges = (poly) => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
function inside(poly, p) {
  let pos = false, neg = false;
  for (const [a, b] of edges(poly)) {
    const c = cross(a, b, p);
    if (c > 1e-8) pos = true;
    if (c < -1e-8) neg = true;
  }
  return !(pos && neg);
}
const pointPoly = (p, poly) => inside(poly, p) ? 0 : Math.min(...edges(poly).map(([a, b]) => segDist(p, a, b)));
function segPoly(a, b, poly) {
  if (inside(poly, a) || inside(poly, b)) return 0;
  return Math.min(...edges(poly).map(([c, d]) => segmentsDist(a, b, c, d)));
}
const polyDist = (a, b) => inside(a, b[0]) || inside(b, a[0]) ? 0 : Math.min(...edges(a).map(([p, q]) => segPoly(p, q, b)));
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const world = (h, lx, lz) => { const p = S.localToWorld(h, lx, lz); return [p.x, p.z]; };
const box = (h, b) => [world(h, b.lx0, b.lz0), world(h, b.lx1, b.lz0), world(h, b.lx1, b.lz1), world(h, b.lx0, b.lz1)];
function footprint(h) {
  const walls = h.shape === "tower"
    ? [Array.from({ length: 32 }, (_, i) => world(h, Math.cos(i * Math.PI / 16) * (h.w / 2 + .25), Math.sin(i * Math.PI / 16) * (h.w / 2 + .25)))]
    : S.scatterLocalBoxes(h).map((b) => box(h, b));
  return [...walls, ...E.scatterEntry(h).blocks.map((b) => box(h, b))];
}
const sites = new Map(houses.map((h) => [h.id, footprint(h)]));
function samples(h, step = .5) {
  const out = [];
  const boxes = [...S.scatterLocalBoxes(h), ...E.scatterEntry(h).blocks];
  for (const b of boxes) {
    const nx = Math.max(1, Math.ceil((b.lx1 - b.lx0) / step)), nz = Math.max(1, Math.ceil((b.lz1 - b.lz0) / step));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const p = world(h, b.lx0 + (b.lx1 - b.lx0) * i / nx, b.lz0 + (b.lz1 - b.lz0) * j / nz);
      if (sites.get(h.id).some((poly) => inside(poly, p))) out.push(p);
    }
  }
  return out;
}
const water = (x, z) => F.standingInWater(x, z) || F.wildPondQ(x, z) < 1;
const paths = [];
for (const r of F.PATH_RUNS) for (let i = 1; i < r.pts.length; i++) {
  const a = r.pts[i - 1], b = r.pts[i];
  if (Math.max(a[0], b[0]) < -20 || Math.min(a[0], b[0]) > 300 || Math.max(a[1], b[1]) < -500 || Math.min(a[1], b[1]) > -230) continue;
  paths.push({ a, b, half: r.half });
}
function nearest(p, list = paths) {
  let best = { d: Infinity, p: null, half: 0 };
  for (const s of list) {
    const q = project(p, s.a, s.b), d = dist(p, q);
    if (d < best.d) best = { d, p: q, half: s.half };
  }
  return best;
}
const village = O.OAK_PATH.slice(1).map((b, i) => ({ a: O.OAK_PATH[i], b, half: O.OAK_PATH_HALF }));
const fences = V.allFenceRuns().filter((s) => near(s.ax, s.az) || near(s.bx, s.bz));
const npcs = NPCS.filter((n) => !n.indoor && (!n.world || n.world === "meadow") && near(n.x, n.z));
const stand = (x, z) => {
  const y = E.scatterTerrain(x, z);
  return y + T.terraceLift(x, z) + houseLift(x, z);
};
const rocks = F.ROCKS.filter((r) => near(r.x, r.z) && !F.rockGone(r.x, r.z));

function resolve(x, z, y) {
  Object.assign(live, { x, z, y });
  let p = { x, z };
  for (const fn of [
    (a, b) => H.collideHouses(a, b, "meadow"),
    (a, b) => V.collideVillage(a, b),
    (a, b) => collideCornMaze(a, b),
    (a, b) => collideWalls(a, b),
    (a, b) => T.collideTerrace(a, b),
  ]) {
    const hit = fn(p.x, p.z);
    if (hit) p = { x: hit.x, z: hit.z };
  }
  return p;
}
/** Walk straight toward a point in short steps, keeping the hero's actual standing height. */
function walk(from, to) {
  let p = [...from], y = stand(...p), why = "";
  const n = Math.max(1, Math.ceil(dist(from, to) / .2));
  for (let i = 1; i <= n; i++) {
    const q = i === n ? [...to] : [from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n];
    const c = resolve(q[0], q[1], y);
    const at = [c.x, c.z];
    if (dist(at, q) > .06) { why = "collision"; p = at; break; }
    if (water(...q)) { why = "water"; break; }
    const rock = rocks.find((r) => Math.hypot(r.x - q[0], r.z - q[1]) < F.rockRadius(r.s) * .92);
    if (rock) { why = "rock"; break; }
    const ny = stand(...q), step = dist(p, q);
    const entry = E.scatterEntryAt(...p) !== null || E.scatterEntryAt(...q) !== null;
    if (Math.abs(ny - y) > (entry ? .46 : Math.max(.08, step * WALK_GRADE))) { why = "steep " + ny.toFixed(2) + " from " + y.toFixed(2); break; }
    p = q; y = ny;
  }
  return { ok: !why, p, why };
}

test("ten differently shaped houses stand clear of houses, paths, walls, stairs, fences, water and villagers", () => {
  assert.equal(houses.length, 10);
  assert.equal(new Set(houses.map((h) => h.id)).size, 10);
  assert.ok(new Set(houses.map((h) => h.shape)).size >= 7, "houses should have different shapes");
  const obstacles = [];
  for (const s of paths) obstacles.push({ name: "path", a: s.a, b: s.b, r: s.half });
  for (const h of H.HOUSES) {
    if ((h.world ?? "meadow") !== "meadow" || !H.houseLive(h) || S.OAK_SCATTER_IDS.has(h.id) || !near(h.x, h.z)) continue;
    const { w, d } = H.houseSize(h);
    obstacles.push({ name: "house " + h.id, poly: box({ ...h, yaw: h.yaw ?? 0 }, { lx0: -w / 2, lx1: w / 2, lz0: -d / 2, lz1: d / 2 }) });
  }
  for (const t of O.OAK_TERRACES) obstacles.push({ name: "terrace " + t.id, poly: rect(t.x0, t.x1, t.z0, t.z1) });
  for (const w of O.OAK_WALLS) obstacles.push({ name: "wall " + w.ti, poly: rect(w.x0, w.x1, w.z0, w.z1) });
  for (const s of O.OAK_STAIRS) obstacles.push({ name: "stair " + s.id, poly: rect(s.x - s.half, s.x + s.half, Math.min(s.zTop, s.zPath), Math.max(s.zTop, s.zPath)) });
  for (const w of T.WALLS) obstacles.push({ name: "field wall", poly: rect(w.x - w.hx, w.x + w.hx, w.z - w.hz, w.z + w.hz) });
  for (const [i, s] of fences.entries()) obstacles.push({ name: "fence " + i, a: [s.ax, s.az], b: [s.bx, s.bz], r: .15 });
  const people = [
    ...npcs.map((n) => ({ name: "villager " + n.id, x: n.x, z: n.z })),
    ...O.OAK_NPC_SLOTS.map((n, i) => ({ name: "villager slot " + i, x: n.x, z: n.z })),
  ];
  for (const n of people) obstacles.push({ name: n.name, a: [n.x, n.z], b: [n.x, n.z], r: .5 });
  for (const n of npcs) for (let i = 1; i < (n.route?.length ?? 0); i++)
    obstacles.push({ name: "villager route " + n.id, a: [n.route[i - 1].x, n.route[i - 1].z], b: [n.route[i].x, n.route[i].z], r: .5 });
  for (const y of P.OAK_YARDS) obstacles.push({ name: "yard " + y.house, a: [y.x, y.z], b: [y.x, y.z], r: y.kind === "barrel" ? .45 : .48 });

  const bad = new Set();
  houses.forEach((h, i) => {
    for (const poly of sites.get(h.id)) {
      for (const o of obstacles) {
        const pts = o.poly ?? [o.a, o.b];
        // Skip obstacles whose bounding box is far from this house; long paths are checked exactly.
        if (Math.max(...pts.map((p) => p[0])) + (o.r ?? 0) < h.x - 25 || Math.min(...pts.map((p) => p[0])) - (o.r ?? 0) > h.x + 25 ||
            Math.max(...pts.map((p) => p[1])) + (o.r ?? 0) < h.z - 25 || Math.min(...pts.map((p) => p[1])) - (o.r ?? 0) > h.z + 25) continue;
        const hit = o.poly ? polyDist(poly, o.poly) <= 1e-6 : segPoly(o.a, o.b, poly) <= o.r;
        if (hit) bad.add(h.id + ": " + o.name);
      }
      for (const q of houses.slice(i + 1)) {
        if (Math.hypot(h.x - q.x, h.z - q.z) > 45) continue;
        if (sites.get(q.id).some((other) => polyDist(poly, other) < 1)) bad.add(h.id + ": house " + q.id);
      }
    }
    for (const [x, z] of samples(h)) {
      if (water(x, z)) bad.add(h.id + ": water at " + x.toFixed(1) + "," + z.toFixed(1));
      if (collideCornMaze(x, z)) bad.add(h.id + ": maze wall");
      live.y = E.scatterTerrain(x, z);
      if (collideWalls(x, z)) bad.add(h.id + ": climbing wall");
    }
  });
  assert.deepEqual([...bad], []);
});

test("every house has solid walls on all sides and foundations buried in the ground", () => {
  for (const h of houses) {
    const g = S.scatterGround(h), foot = E.scatterFooting(h);
    assert.ok(foot.bottom < foot.top, h.id);
    for (const b of S.scatterLocalBoxes(h)) {
      const faces = h.shape === "tower"
        ? Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [Math.sin(a) * (h.w / 2 + .25), Math.cos(a) * (h.w / 2 + .25), Math.sin(a), Math.cos(a)]; })
        : [
          [(b.lx0 + b.lx1) / 2, b.lz0, 0, -1], [(b.lx0 + b.lx1) / 2, b.lz1, 0, 1],
          [b.lx0, (b.lz0 + b.lz1) / 2, -1, 0], [b.lx1, (b.lz0 + b.lz1) / 2, 1, 0],
        ];
      for (const [lx, lz, nx, nz] of faces) {
        // A wing's inner face joins the main block.
        const out = world(h, lx + nx * 1.4, lz + nz * 1.4);
        if (S.inScatterFootprint(h, ...world(h, lx + nx * .1, lz + nz * .1))) continue;
        let p = out;
        const dir = [-Math.cos(h.yaw) * nx - Math.sin(h.yaw) * nz, Math.sin(h.yaw) * nx - Math.cos(h.yaw) * nz];
        for (let k = 0; k < 14; k++) {
          const q = [p[0] + dir[0] * .2, p[1] + dir[1] * .2];
          Object.assign(live, { x: p[0], z: p[1], y: g.floor });
          const c = H.collideHouses(q[0], q[1], "meadow");
          p = c ? [c.x, c.z] : q;
          assert.ok(!S.inScatterFootprint(h, p[0], p[1], -.01), h.id + " wall lets the hero through at " + lx + "," + lz);
        }
        const inner = world(h, lx - nx * .1, lz - nz * .1);
        live.y = g.floor;
        const c0 = H.collideHouses(...inner, "meadow");
        assert.ok(c0 && !S.inScatterFootprint(h, c0.x, c0.z, -.01), h.id + " inside wall is solid");
        for (let edge = 0; edge <= 1; edge += .25) {
          const q = h.shape === "tower" ? world(h, lx, lz)
            : nx ? world(h, lx, b.lz0 + (b.lz1 - b.lz0) * edge) : world(h, b.lx0 + (b.lx1 - b.lx0) * edge, lz);
          assert.ok(foot.bottom <= E.scatterTerrain(...q) + .01, h.id + " foundation floats at " + q.map((v) => v.toFixed(1)));
        }
      }
      const centre = world(h, (b.lx0 + b.lx1) / 2, (b.lz0 + b.lz1) / 2);
      live.y = g.floor;
      const c = H.collideHouses(...centre, "meadow");
      assert.ok(c && !S.inScatterFootprint(h, c.x, c.z, -.01), h.id + " pushes the hero out");
    }
  }
});

test("the hero can walk from the nearest village path along each trail to its door", (t) => {
  const bad = [];
  for (const h of houses) {
    const trail = P.OAK_FOOTPATHS.find((p) => p.id === h.id);
    assert.ok(trail, h.id + " has a trail");
    const e = E.scatterEntry(h);
    const door = S.scatterDoor(h, .9);
    const endDoor = [door.x, door.z];
    // Follow the trail, then go straight up the middle of the entrance and stop at the door.
    const inward = [...trail.pts].reverse().filter(([x, z]) => S.worldToLocal(h, x, z).lz >= h.d / 2 + .9);
    const startLocal = S.worldToLocal(h, ...inward.at(-1));
    for (let lz = startLocal.lz - .5; lz > h.d / 2 + .9; lz -= .5) inward.push(world(h, 0, lz));
    inward.push(endDoor);

    for (let i = 1; i < inward.length; i++) {
      const r = walk(inward[i - 1], inward[i]);
      if (!r.ok) { bad.push(h.id + ": trail " + r.why + " near " + inward[i].map((v) => v.toFixed(1))); break; }
    }
    const end = trail.pts.at(-1);
    const target = nearest(end, village).p;
    const doorPath = nearest(endDoor, village);
    const begin = doorPath.p;
    // Try the shortest walk first; otherwise find a way around obstacles between the path and the trail.
    const starts = [begin, target];
    let route = null;
    for (const s of starts) if (walk(s, end).ok) { route = [s, end]; break; }
    if (!route) {
      const grid = 1, x0 = Math.min(begin[0], end[0]) - 20, z0 = Math.min(begin[1], end[1]) - 20;
      const x1 = Math.max(begin[0], end[0]) + 20, z1 = Math.max(begin[1], end[1]) + 20;
      const key = (i, j) => i + "," + j;
      const si = Math.round(end[0] - x0), sj = Math.round(end[1] - z0);
      const nodes = new Map([[key(si, sj), { i: si, j: sj, prev: null }]]);
      const queue = [[si, sj]];
      let found = null;
      for (let n = 0; n < queue.length && !found; n++) {
        const [i, j] = queue[n], p = [x0 + i * grid, z0 + j * grid];
        const onPath = nearest(p, village);
        if (onPath.d <= .8 && walk(p, onPath.p).ok) { found = { key: key(i, j), path: onPath.p }; break; }
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const a = i + di, b = j + dj, k = key(a, b);
          if (nodes.has(k) || x0 + a > x1 || z0 + b > z1 || a < 0 || b < 0) continue;
          const q = [x0 + a * grid, z0 + b * grid];
          // Leave room for the hero and never use the entrance steps as a side entrance.
          if (water(...q)) { nodes.set(k, null); continue; }
          if (!walk(p, q).ok) continue;
          nodes.set(k, { i: a, j: b, prev: key(i, j) });
          queue.push([a, b]);
        }
      }
      if (found) {
        route = [found.path];
        for (let k = found.key; k; k = nodes.get(k).prev) { const n = nodes.get(k); route.push([x0 + n.i, z0 + n.j]); }
        route.push(end);
        if (!walk([x0 + si, z0 + sj], end).ok) route = null;
      }
    }
    if (!route) bad.push(h.id + ": no walkable route from the nearest village path");
    else if (!bad.some((b) => b.startsWith(h.id + ":"))) t.diagnostic(h.id + " door reachable; village path " + doorPath.d.toFixed(1) + " m from door, " + (route.length === 2 ? "direct" : route.length + " navigation points"));
    assert.ok(e.end >= h.d / 2);
  }
  assert.deepEqual(bad, []);
});

test("trails lie on dry ground, avoid houses and fade out on the ground", () => {
  assert.deepEqual(P.OAK_FOOTPATHS.map((p) => p.id).sort(), houses.map((h) => h.id).sort());
  const g = Trails.oakTrailGeometry();
  const pos = g.attributes.position, col = g.attributes.color;
  try {
    assert.ok(pos.count > 0);
    let worst = 0, lastError = "";
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const d = y - E.scatterTerrain(x, z);
      if (!Number.isFinite(d)) assert.fail("non-finite trail vertex");
      if (Math.abs(d) > Math.abs(worst)) { worst = d; lastError = x.toFixed(1) + "," + z.toFixed(1); }
      if (col.getW(i) > .1 && water(x, z)) assert.fail("trail in water at " + x.toFixed(1) + "," + z.toFixed(1));
    }
    assert.ok(worst >= -.001 && worst <= .08, "trail mesh is off the ground by " + worst + " at " + lastError);
    for (const p of P.OAK_FOOTPATHS) {
      const h = S.scatterById(p.id), e = E.scatterEntry(h);
      assert.ok(dist(p.pts[0], world(h, 0, e.end)) < .05, h.id + " trail starts at its entrance");
      const end = p.pts.at(-1);
      assert.ok(!water(...end), h.id + " trail ends in water");
      assert.ok(houses.every((q) => sites.get(q.id).every((poly) => pointPoly(end, poly) > .3)), h.id + " trail ends on a building");
      const tail = p.pts.at(-2), tailLen = dist(end, tail);
      assert.equal(P.oakFootpathU(end[0] + (end[0] - tail[0]) / tailLen * 1.2, end[1] + (end[1] - tail[1]) / tailLen * 1.2), 0, h.id + " trail fades out");
      const endVertices = [];
      const a = p.pts.at(-2), len = dist(a, end);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        if (Math.hypot(x - end[0], z - end[1]) < 1.1 && Math.abs(((x - end[0]) * (end[0] - a[0]) + (z - end[1]) * (end[1] - a[1])) / len) < .02)
          endVertices.push(col.getW(i));
      }
      assert.ok(endVertices.length >= 2, h.id + " drawn trail reaches its end");
      assert.ok(endVertices.every((alpha) => alpha < .01), h.id + " drawn trail ends invisibly");
      for (let i = 1; i < p.pts.length; i++) {
        const a0 = p.pts[i - 1], b0 = p.pts[i];
        for (const q of houses) if (q !== h && Math.hypot(q.x - h.x, q.z - h.z) < 60)
          assert.ok(sites.get(q.id).every((poly) => segPoly(a0, b0, poly) > .3), h.id + " trail crosses " + q.id);
        if (i > 2) for (const side of [-.4, 0, .4]) {
          const l = dist(a0, b0) || 1;
          const x = b0[0] - (b0[1] - a0[1]) / l * side, z = b0[1] + (b0[0] - a0[0]) / l * side;
          assert.ok(!water(x, z), h.id + " trail crosses water");
        }
        const slope = Math.abs(E.scatterTerrain(...b0) - E.scatterTerrain(...a0)) / dist(a0, b0);
        assert.ok(slope < .7, h.id + " trail is too steep: " + slope.toFixed(2));
      }
    }
  } finally { g.dispose(); }
});
