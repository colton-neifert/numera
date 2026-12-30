import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { createRequire } from "node:module";

const root = fileURLToPath(new URL("..", import.meta.url));
const REGIONS = [
  ["frostreach", -210, 2460],
  ["frostreach south", -300, 2250],
  ["eastreach", 3330, 1230],
  ["dunes", 300, -150],
  ["desert", 900, -300],
  ["west grass", -3300, 0],
];

let R, F, T, W;
before(async () => {
  const store = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.window = {
    location: { search: "?island=1", href: "http://localhost/", origin: "http://localhost", pathname: "/" },
    localStorage: store, sessionStorage: store, addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    devicePixelRatio: 1, innerWidth: 1024, innerHeight: 768, navigator: { userAgent: "node" },
  };
  globalThis.localStorage = store;
  globalThis.sessionStorage = store;
  const tsPath = pathToFileURL(createRequire(join(root, "package.json")).resolve("typescript")).href;
  const loader = 
    "import {existsSync,readFileSync} from 'node:fs';\n" +
    "import {fileURLToPath} from 'node:url';\n" +
    "import ts from " + JSON.stringify(tsPath) + ";\n" +
    "const root=" + JSON.stringify(root) + ";\n" +
    "export async function resolve(spec,ctx,next){\n" +
    " if(spec.startsWith('@/')) spec='file://'+root+'src/'+spec.slice(2);\n" +
    " if(spec.startsWith('.')||spec.startsWith('/')||spec.startsWith('file:')){\n" +
    "  const base=new URL(spec,ctx.parentURL); const p=fileURLToPath(base);\n" +
    "  for(const ext of ['', '.ts','.tsx','/index.ts','.js']) if(/\\.(ts|tsx|js)$/.test(p+ext)&&existsSync(p+ext)) return next(base.href+ext,ctx);\n" +
    " }\n return next(spec,ctx);\n}\n" +
    "export async function load(url,ctx,next){\n" +
    " if(url.startsWith('file:')&&/\\.tsx?$/.test(url)){\n" +
    "  const out=ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{fileName:fileURLToPath(url),compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});\n" +
    "  return {format:'module',source:out.outputText.replaceAll('import.meta.env','({DEV:false,PROD:true})'),shortCircuit:true};\n" +
    " }\n return next(url,ctx);\n}\n";
  register("data:text/javascript;base64," + Buffer.from(loader).toString("base64"), import.meta.url);
  const load = (p) => import(pathToFileURL(join(root, "src/game/world3d", p)).href);
  R = await load("wildRockRules.ts");
  F = await load("field.ts");
  T = await load("newTownRules.ts");
  W = await load("island/waystoneRules.ts");
});

after(() => {
  if (R) R.clearWildRockSolids();
  setImmediate(() => process.exit(process.exitCode ?? 0));
});

function oldCount(gx, gz) {
  const hash = (i, j, k) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const counts = [0, 0, 0];
  for (let i = Math.floor((gx - 100) / 6); i <= Math.ceil((gx + 100) / 6); i++)
    for (let j = Math.floor((gz - 100) / 6); j <= Math.ceil((gz + 100) / 6); j++) {
      const x = (i + 0.15 + hash(i, j, 1) * 0.7) * 6;
      const z = (j + 0.15 + hash(i, j, 2) * 0.7) * 6;
      if (Math.hypot(x - gx, z - gz) > 100) continue;
      if (F.wildBumpAt(x, z) < 0.6 || F.castleFieldD(x, z) < F.CASTLE_FIELD.r + 8 || T.inTown(x, z, 6)) continue;
      if (F.heightAt(x, z) < 0.6) continue;
      const slope = Math.hypot(F.heightAt(x + 1.5, z) - F.heightAt(x - 1.5, z), F.heightAt(x, z + 1.5) - F.heightAt(x, z - 1.5)) / 3;
      if (hash(i, j, 3) > 0.2 + F.wildRock(x, z, slope) * 0.8) continue;
      const sh = Math.floor(hash(i, j, 4) * 3);
      if (counts[sh] < 260) counts[sh]++;
    }
  return counts.reduce((a, b) => a + b, 0);
}

const groups = () => REGIONS.flatMap(([, x, z]) => R.wildRockGroupsNear(x, z));

test("wild rocks are about one third of the previous scatter", () => {
  let old = 0, now = 0;
  for (const [name, x, z] of REGIONS) {
    const a = oldCount(x, z);
    const b = R.wildRockGroupsNear(x, z).reduce((n, g) => n + g.rocks.length, 0);
    console.log(name + ": " + a + " -> " + b + " (" + (b / a).toFixed(3) + ")");
    assert.ok(a > 0 && b > 0, name);
    assert.ok(b / a > 0.23 && b / a < 0.44, name + " ratio " + b / a);
    old += a; now += b;
  }
  assert.ok(now / old > 0.27 && now / old < 0.4, "overall ratio " + now / old);
});

test("rocks form deterministic groups with open ground between them", () => {
  assert.equal(R.WILD_ROCK_CELL, 22);
  let cells = 0, occupied = 0;
  for (const [, x, z] of REGIONS) {
    const ci = Math.floor(x / 22), cj = Math.floor(z / 22);
    for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) {
      cells++;
      if (R.wildRockCell(i, j)) occupied++;
    }
  }
  assert.ok(occupied / cells > 0.3 && occupied / cells < 0.7, "occupied " + occupied / cells);

  let triples = 0, close = 0;
  for (const g of groups()) {
    const big = g.rocks.filter((r) => r.role === "big");
    assert.equal(big.length, 1);
    const b = big[0];
    assert.ok(b.height >= 1.2 && b.height <= 2.2);
    const mid = g.rocks.filter((r) => r.role === "middle");
    const small = g.rocks.filter((r) => r.role === "small");
    assert.ok(mid.length <= 2 && small.length <= 4);
    if (mid.length >= 1 && small.length >= 2) triples++;
    for (const m of mid) assert.ok(Math.hypot(m.x - b.x, m.z - b.z) < b.radius + m.radius, "middle stone leans against big one");
    for (const s of small) assert.ok(Math.hypot(s.x - b.x, s.z - b.z) <= 3.0001);
    if (small.length >= 2) {
      const vx = small.reduce((n, s) => n + (s.x - b.x) / Math.hypot(s.x - b.x, s.z - b.z), 0);
      const vz = small.reduce((n, s) => n + (s.z - b.z) / Math.hypot(s.x - b.x, s.z - b.z), 0);
      assert.ok(Math.hypot(vx, vz) / small.length > 0.5, "small stones lie on one side");
    }
    const rocks = g.rocks;
    for (const a of rocks) {
      const nearest = Math.min(...rocks.filter((o) => o !== a).map((o) => Math.hypot(o.x - a.x, o.z - a.z)));
      if (nearest < 3.5) close++;
    }
  }
  const gs = groups();
  assert.ok(triples / gs.length > 0.85, "most groups are complete");
  const rocks = gs.flatMap((g) => g.rocks);
  assert.ok(close / rocks.length > 0.9, "rocks have near neighbours inside their group");

  // Variance of counts in small squares is high for clusters and low for an even sprinkle.
  const frost = R.wildRockGroupsNear(-210, 2460).flatMap((g) => g.rocks);
  const bins = Array(100).fill(0);
  for (const r of frost) {
    const i = Math.floor((r.x + 210 + 70) / 14), j = Math.floor((r.z - 2460 + 70) / 14);
    if (i >= 0 && i < 10 && j >= 0 && j < 10) bins[j * 10 + i]++;
  }
  const mean = bins.reduce((a, b) => a + b, 0) / bins.length;
  const variance = bins.reduce((a, b) => a + (b - mean) ** 2, 0) / bins.length;
  assert.ok(bins.filter((n) => n === 0).length > 35, "plenty of open ground");
  assert.ok(variance / mean > 2, "clustered distribution");

  const a = R.wildRockGroupsNear(-210, 2460);
  assert.deepEqual(R.wildRockGroupsNear(-210, 2460), a);
  const overlap = R.wildRockGroupsNear(-180, 2460);
  const byId = new Map(a.map((g) => [g.id, g]));
  for (const g of overlap) if (byId.has(g.id)) assert.deepEqual(g, byId.get(g.id));
});

test("whole rocks stay off paths, stations, doors and bridges and out of water", () => {
  const gs = groups();
  const grounds = new Set();
  for (const g of gs) {
    const items = [...g.rocks];
    if (g.drift) items.push(g.drift);
    for (const r of items) {
      assert.equal(R.wildRockBlock(r.x, r.z, r.radius), null);
      const points = [[r.x, r.z]];
      for (let k = 0; k < 8; k++) points.push([r.x + Math.cos(k * Math.PI / 4) * r.radius, r.z + Math.sin(k * Math.PI / 4) * r.radius]);
      for (const [x, z] of points) {
        assert.equal(F.pathU(x, z), 0, "path at " + x + "," + z);
        assert.ok(F.heightAt(x, z) >= 0.6 && !F.standingInWater(x, z) && !F.inIslandSea(x, z), "water at " + x + "," + z);
        assert.ok(F.wildBumpAt(x, z) >= 0.6);
      }
      for (const w of W.WAYSTONES) assert.ok(Math.hypot(r.x - w.x, r.z - w.z) > 5.5);
    }
    for (const r of g.rocks) {
      grounds.add(r.ground);
      assert.equal(r.ground, R.wildRockGround(r.x, r.z));
    }
    if (g.drift) assert.equal(g.rocks[0].ground, "snow");
  }
  assert.deepEqual([...grounds].sort(), ["other", "sand", "snow"]);

  for (const run of F.PATH_RUNS) {
    const [a, b] = run.pts;
    assert.equal(R.wildRockBlock((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), "path");
  }
  for (const w of W.WAYSTONES) assert.ok(["path", "station"].includes(R.wildRockBlock(w.x, w.z)), "station " + w.id);
  for (const x of [F.STREAM_BRIDGE.x0, (F.STREAM_BRIDGE.x0 + F.STREAM_BRIDGE.x1) / 2, F.STREAM_BRIDGE.x1])
    assert.ok(R.wildRockBlock(x, F.STREAM_BRIDGE.z), "bridge at " + x);
  assert.ok(R.wildRockBlock(F.PAINT_DOOR.x, F.PAINT_DOOR.z));
});

test("chipped stones are closed, flat-shaded shapes sunk 25 to 40 percent into the ground", () => {
  assert.equal(R.CHIPPED_STONES.length, 7);
  for (const s of R.CHIPPED_STONES) {
    assert.ok(s.cuts >= 5 && s.cuts <= 8);
    assert.ok(s.positions.length > 0);
    const key = (p) => p.map((v) => Math.round(v * 1e4)).join(",");
    const edges = new Map();
    let signed = 0;
    for (let i = 0; i < s.positions.length; i += 9) {
      const p = [0, 1, 2].map((k) => s.positions.slice(i + k * 3, i + k * 3 + 3));
      const [a, b, c] = p;
      signed += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      for (let k = 0; k < 3; k++) {
        const e = [key(p[k]), key(p[(k + 1) % 3])].sort().join("|");
        edges.set(e, (edges.get(e) ?? 0) + 1);
        assert.deepEqual(s.normals.slice(i, i + 3), s.normals.slice(i + k * 3, i + k * 3 + 3));
      }
    }
    assert.ok(signed > 0, "faces point outward");
    assert.ok([...edges.values()].every((n) => n === 2), "stone is closed");
  }

  let sloped = 0;
  for (const r of groups().flatMap((g) => g.rocks)) {
    const s = R.CHIPPED_STONES[r.shape];
    const bottom = [r.x, r.y, r.z];
    const top = R.rockPoint(r, [0, 1, 0]);
    const up = R.rotateRock(r.quaternion, [0, 1, 0]);
    const fraction = (F.heightAt(r.x, r.z) - bottom[1]) / (top[1] - bottom[1]);
    assert.ok(fraction >= 0.25 - 1e-6 && fraction <= 0.4 + 1e-6, "burial " + fraction);
    if (up[1] < 0.99) sloped++;
    for (const p of s.vertices) {
      if (p[1] > 1e-6) continue;
      const w = R.rockPoint(r, p);
      assert.ok(w[1] < F.heightAt(w[0], w[2]), "underside exposed at " + w.join(","));
    }
  }
  assert.ok(sloped > 20, "includes sloped ground");
});

test("collision circles match the loaded rocks and disappear out of range", () => {
  const sentinel = [{ x: 0, z: 0, r: 1 }];
  F.treeSolids.set("num210-unrelated", sentinel);
  try {
    const first = R.wildRockGroupsNear(-210, 2460);
    R.syncWildRockSolids(first);
    const check = (gs) => {
      const expected = new Map();
      for (const g of gs) {
        const circles = [];
        for (const r of g.rocks) {
          const cs = R.wildRockCircles(r);
          if (r.height < 0.7) assert.equal(cs.length, 0);
          else {
            assert.ok(cs.length >= 1 && cs.length <= 3);
            for (const c of cs) {
              assert.ok(c.r > 0 && c.h > 0);
              assert.ok(Math.hypot(c.x - r.x, c.z - r.z) < r.radius);
              assert.ok(Math.hypot(c.x - r.x, c.z - r.z) + c.r <= r.radius + 0.35);
            }
            for (let k = 1; k < cs.length; k++)
              assert.ok(Math.hypot(cs[k].x - cs[k - 1].x, cs[k].z - cs[k - 1].z) < cs[k].r + cs[k - 1].r);
            if (r.shape === 0) {
                const poly = R.wildRockOutline(r);
                // Fit follows the actual outline; elongated stones use more than one circle.
                let longest = 0;
                for (const a of poly) for (const b of poly) longest = Math.max(longest, Math.hypot(a[0] - b[0], a[1] - b[1]));
                let area = 0;
                for (let i = 0; i < poly.length; i++) {
                  const a = poly[i], b = poly[(i + 1) % poly.length];
                  area += a[0] * b[1] - b[0] * a[1];
                }
                const meanWidth = Math.abs(area) / 2 / longest;
                if (longest / meanWidth > 2.1) assert.ok(cs.length >= 2, "long stone uses several circles");
              }
          }
          circles.push(...cs);
        }
        if (circles.length) expected.set("wildRocks:" + g.id, circles);
      }
      const actual = new Map([...F.treeSolids].filter(([k]) => k.startsWith("wildRocks:")));
      assert.deepEqual(actual, expected);
    };
    check(first);
    R.syncWildRockSolids(first);
    check(first);
    const moved = R.wildRockGroupsNear(-150, 2460);
    R.syncWildRockSolids(moved);
    check(moved);
    const movedIds = new Set(moved.map((g) => g.id));
    const gone = first.filter((g) => !movedIds.has(g.id));
    assert.ok(gone.length > 0);
    for (const g of gone) assert.equal(F.treeSolids.has("wildRocks:" + g.id), false);
    R.syncWildRockSolids(R.wildRockGroupsNear(900, -300));
    for (const g of first) assert.equal(F.treeSolids.has("wildRocks:" + g.id), false);
    R.clearWildRockSolids();
    assert.equal([...F.treeSolids.keys()].filter((k) => k.startsWith("wildRocks:")).length, 0);
    assert.equal(F.treeSolids.get("num210-unrelated"), sentinel);
  } finally {
    F.treeSolids.delete("num210-unrelated");
    R.clearWildRockSolids();
  }
});

test("wild rock shapes are distinct broken stones with broad bases and no level tops", () => {
  const signatures = new Set();
  for (const [index, s] of R.CHIPPED_STONES.entries()) {
    signatures.add(JSON.stringify(s.positions));
    assert.ok(Math.min(s.hx, s.hz) / Math.max(s.hx, s.hz) > 0.6, s.name + " is not a thin blade");
    const width = 2 * Math.max(s.hx, s.hz);
    const peak = s.vertices.reduce((a, b) => a[1] > b[1] ? a : b);
    assert.ok(Math.hypot(peak[0], peak[2]) > 0.08, s.name + " has an offset high point");
    const low = s.vertices.filter((p) => p[1] >= 0.24 && p[1] <= 0.40);
    const high = s.vertices.filter((p) => p[1] >= 0.82);
    const spread = (ps) => Math.max(...ps.map((p) => p[0])) - Math.min(...ps.map((p) => p[0]))
      + Math.max(...ps.map((p) => p[2])) - Math.min(...ps.map((p) => p[2]));
    assert.ok(spread(low) > spread(high) * 1.2, s.name + " is wider at the bottom");
    const areas = [];
    for (let i = 0; i < s.positions.length; i += 9) {
      const ps = [0, 1, 2].map((k) => s.positions.slice(i + 3 * k, i + 3 * k + 3));
      const n = s.normals.slice(i, i + 3);
      if (ps.some((p) => p[1] > 0.001)) assert.ok(Math.abs(n[1]) < 0.995, s.name + " has no level top");
      if (Math.max(...ps.map((p) => p[1])) <= 0.25) continue;
      for (let k = 0; k < 3; k++) {
        const a = ps[k], b = ps[(k + 1) % 3];
        assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) <= width * 0.36, s.name + " facet too wide");
      }
      const [a, b, c] = ps;
      const u = b.map((v, k) => v - a[k]), v = c.map((v, k) => v - a[k]);
      areas.push(Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2);
    }
    assert.ok(Math.max(...areas) / Math.min(...areas) > 3, "mixed facet sizes " + index);

    // Snow is a closed lump with real volume, and leaves the lower rock exposed.
    assert.ok(s.snow.positions.length > 0);
    let volume = 0;
    const edges = new Map();
    const key = (p) => p.map((v) => Math.round(v * 1e4)).join(",");
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < s.snow.positions.length; i += 9) {
      const ps = [0, 1, 2].map((k) => s.snow.positions.slice(i + 3 * k, i + 3 * k + 3));
      const [a, b, c] = ps;
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      for (const p of ps) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      for (let k = 0; k < 3; k++) {
        const e = [key(ps[k]), key(ps[(k + 1) % 3])].sort().join("|");
        edges.set(e, (edges.get(e) ?? 0) + 1);
      }
    }
    assert.ok(volume > 0.01, s.name + " snow has thickness");
    assert.ok(maxY > 1.05, "snow stands above the summit");
    assert.ok(minY > 0.48, "lower rock stays exposed");
    assert.ok([...edges.values()].every((n) => n === 2), "snow lump is closed");
  }
  assert.equal(signatures.size, 7);
});

test("companions lean into the main rock at different tilts without forming a row", () => {
  for (const g of groups()) {
    const b = g.rocks[0];
    const mids = g.rocks.filter((r) => r.role === "middle");
    assert.ok(mids.length >= 1 && mids.length <= 2);
    const tilts = [];
    for (const m of mids) {
      const up = R.rotateRock(m.quaternion, [0, 1, 0]);
      const terrain = R.rotateRock(R.slopeQuaternion(m.x, m.z, m.yaw, Math.max(0.6, m.height * 0.6)), [0, 1, 0]);
      const angle = Math.acos(Math.min(1, up[0] * terrain[0] + up[1] * terrain[1] + up[2] * terrain[2]));
      tilts.push(angle);
      const dx = b.x - m.x, dz = b.z - m.z;
      const inward = ((up[0] - terrain[0]) * dx + (up[2] - terrain[2]) * dz) / Math.hypot(dx, dz);
      assert.ok(inward > 0.05, "companion leans toward main rock: " + inward);
    }
    if (mids.length === 2) {
      const a = Math.atan2(mids[0].z - b.z, mids[0].x - b.x);
      const c = Math.atan2(mids[1].z - b.z, mids[1].x - b.x);
      const d = Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)));
      assert.ok(d > 0.9 && d < 2.7, "companions wrap around the main rock: " + d);
      assert.ok(Math.abs(tilts[0] - tilts[1]) > 0.005, "different tilts");
    }
    if (g.rocks[0].ground !== "snow") assert.equal(g.drift, null);
  }
});

test("collision circles follow the visible outlines of the new rocks", () => {
  let total = 0, wrong = 0;
  for (const g of groups()) for (const r of g.rocks) {
    const circles = R.wildRockCircles(r);
    if (!circles.length) continue;
    const poly = R.wildRockOutline(r);
    assert.ok(poly.length >= 3);
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      const x = r.x + i / 4 * r.radius, z = r.z + j / 4 * r.radius;
      let inside = true;
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k], b = poly[(k + 1) % poly.length];
        if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < -1e-8) { inside = false; break; }
      }
      const hit = circles.some((c) => Math.hypot(c.x - x, c.z - z) <= c.r);
      if (inside || hit) {
        total++;
        if (inside !== hit) wrong++;
      }
    }
  }
  assert.ok(total > 0);
  assert.ok(wrong / total < 0.20, "collision mismatch " + wrong / total);
});
