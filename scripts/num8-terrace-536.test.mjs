// NUM-8 Run 536 TERRACE_STAIRS: varied wooden and stone stairs on the terraced village houses (Oakstead hill, Hearth
// town, Oddwick, the quiet street, the Market horseshoe, the old Hearth terraces), smooth stair ramps, and the boxy
// farmyard fence round the Oakstead farmhouse removed, with no trapping pockets left round the audited terraces.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");

const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const ST = await import("./src/game/world3d/terraceStairStyles.ts");
const G = await import("./src/game/world3d/terraceStairGeom.ts");
const O = await import("./src/game/world3d/oakHill.ts");
const S = await import("./src/game/world3d/siteHill.ts");
const M = await import("./src/game/world3d/marketHill.ts");
const TW = await import("./src/game/world3d/terraceWalls.ts");
const FI = await import("./src/game/world3d/field.ts");
const TR = await import("./src/game/world3d/terraceWalls.ts");
const H0 = FI.heightAt;
const H = H0;
const out = {};
out.styles = {
  oak: O.OAK_STAIRS.map((s) => ST.OAK_STAIR_STYLE[s.id] ?? null),
  village: ST.HILL_STAIR_STYLE.village, magic: ST.HILL_STAIR_STYLE.magic, haunt: ST.HILL_STAIR_STYLE.haunt,
  mkt: ST.MKT_STAIR_STYLE, hearth: ST.HEARTH_STAIR_STYLE, all: ST.STAIR_STYLES,
};
out.counts = { oak: O.OAK_STAIRS.length, hills: Object.fromEntries(S.HILL_KINDS.map((k) => [k, S.HILL_STAIRS.filter((s) => s.kind === k).length])), mkt: M.MKT_HOUSES.length };
const flights = [];
O.OAK_STAIRS.forEach((s, i) => flights.push({ id: "oak:" + s.id, style: ST.OAK_STAIR_STYLE[s.id], ox: s.x, oz: 0, dx: 0, dz: 1, u0: s.zPath, u1: s.zTop, half: s.half, n: 12, seed: i + 1 }));
S.HILL_TERRACES.forEach((t, ti) => { const st = S.HILL_STAIRS[ti]; flights.push({ id: t.kind + ":" + t.i, style: ST.HILL_STAIR_STYLE[t.kind][t.i], ox: st.x, oz: 0, dx: 0, dz: 1, u0: st.zPath, u1: st.zTop, half: st.half, n: 8, seed: ti + 11 }); });
M.MKT_HOUSES.forEach((hs) => flights.push({ id: "mkt:" + hs.i, style: ST.MKT_STAIR_STYLE[hs.i], ox: 5400, oz: 5300, dx: hs.ox, dz: hs.oz, u0: M.MKT_GEOM.PLAZA - 0.4, u1: M.MKT_GEOM.FRONT_R, half: M.MKT_GEOM.STAIR_HALF, n: Math.max(4, Math.round(hs.rise / 0.3)), seed: hs.i + 21 }));
flights.push(
  { id: "hearth:0", style: ST.HEARTH_STAIR_STYLE[0], ox: 0, oz: (-108.4 - 105.2) / 2, dx: -1, dz: 0, u0: 46, u1: 56, half: 1.6, n: 14, seed: 41, lift: TR.terraceLift },
  { id: "hearth:1", style: ST.HEARTH_STAIR_STYLE[1], ox: (-68.6 - 65.2) / 2, oz: 0, dx: 0, dz: 1, u0: -102, u1: -93, half: 1.7, n: 12, seed: 42, lift: TR.terraceLift },
  { id: "hearth:2", style: ST.HEARTH_STAIR_STYLE[2], ox: (-68 - 64) / 2, oz: 0, dx: 0, dz: 1, u0: -74.5, u1: -81.5, half: 2.0, n: 14, seed: 43, lift: TR.terraceLift },
  { id: "hearth:3", style: ST.HEARTH_STAIR_STYLE[3], ox: (-91.3 - 88.7) / 2, oz: 0, dx: 0, dz: 1, u0: -78, u1: -72.2, half: 1.3, n: 12, seed: 44, lift: TR.terraceLift },
);
out.flights = flights.map((f) => {
  const L = Math.abs(f.u1 - f.u0), dir = Math.sign(f.u1 - f.u0);
  const at = (u) => [f.ox + f.dx * u, f.oz + f.dz * u];
  const H = (x, z) => H0(x, z) + (f.lift ? f.lift(x, z) : 0);
  const N = Math.ceil(L / 0.2);
  const hs = [];
  for (let k = 0; k <= N; k++) { const [x, z] = at(f.u0 + dir * (L * k) / N); hs.push(H(x, z)); }
  let maxJump = 0, back = 0;
  for (let k = 1; k < hs.length; k++) { maxJump = Math.max(maxJump, Math.abs(hs[k] - hs[k - 1])); if (hs[k] < hs[k - 1] - 0.03) back++; }
  let cross = 0;
  for (let k = 0; k <= N; k++) { const u = f.u0 + dir * (L * k) / N; const [x, z] = at(u); const a = H(x - f.dz * f.half * 0.8, z + f.dx * f.half * 0.8), b = H(x + f.dz * f.half * 0.8, z - f.dx * f.half * 0.8); cross = Math.max(cross, Math.abs(a - b)); }
  const pcs = G.stairPieces(f);
  let lo = Infinity, hi = -Infinity, treads = 0;
  const nn = Math.max(3, f.n);
  for (let k = 0; k < nn; k++) {
    const u = f.u0 + dir * ((k + 0.5) * L) / nn;
    const [x, z] = at(u);
    const g = H(x, z);
    let top = -Infinity;
    // pieces whose centre lies on this tread along the climb and inside the walking width
    for (const p of pcs) {
      const du = (p.p[0] - f.ox) * f.dx + (p.p[2] - f.oz) * f.dz;
      const dv = -(p.p[0] - f.ox) * f.dz + (p.p[2] - f.oz) * f.dx;
      if (Math.abs(du - u) < (L / nn) * 0.5 + 0.01 && Math.abs(dv) < f.half - 0.05) top = Math.max(top, p.p[1] + (p.shape === "log" ? p.s[0] : p.s[1] / 2));
    }
    if (top > -Infinity) { treads++; lo = Math.min(lo, top - g); hi = Math.max(hi, top - g); }
  }
  return { id: f.id, style: f.style, rise: hs[hs.length - 1] - hs[0], maxJump, back, cross, treads, n: nn, lo, hi, pieces: pcs.length };
});

function pockets(name, X0, Z0, X1, Z1, solids, step = 0.45) {
  const g = 0.25, nx = Math.ceil((X1 - X0) / g), nz = Math.ceil((Z1 - Z0) / g);
  const blocked = new Uint8Array(nx * nz), hs = new Float32Array(nx * nz);
  const loc = solids.filter((s) => s.x1 > X0 && s.x0 < X1 && s.z1 > Z0 && s.z0 < Z1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = X0 + i * g, z = Z0 + j * g, k = i * nz + j; hs[k] = H(x, z);
    for (const w of loc) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) { blocked[k] = 1; break; }
  }
  const seen = new Int32Array(nx * nz).fill(-1); const comps = [];
  for (let s0 = 0; s0 < nx * nz; s0++) {
    if (blocked[s0] || seen[s0] >= 0) continue;
    const id = comps.length, st = [s0]; seen[s0] = id; let cnt = 0, edge = false, bb = [1e9, -1e9, 1e9, -1e9];
    while (st.length) {
      const c = st.pop(); cnt++; const i = Math.floor(c / nz), j = c % nz;
      if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) edge = true;
      bb = [Math.min(bb[0], i), Math.max(bb[1], i), Math.min(bb[2], j), Math.max(bb[3], j)];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const k = a * nz + b; if (seen[k] >= 0 || blocked[k]) continue;
        if (Math.abs(hs[c] - hs[k]) < step) { seen[k] = id; st.push(k); }
      }
    }
    comps.push({ id, cnt, edge, bb });
  }
  const main = comps.reduce((a, b) => (b.cnt > a.cnt ? b : a));
  const found = comps.filter((c) => c.id !== main.id && !c.edge && c.cnt > 4 && (c.bb[1] - c.bb[0]) * g > 0.6 && (c.bb[3] - c.bb[2]) * g > 0.6)
    .map((c) => ({ cnt: c.cnt, x: [X0 + c.bb[0] * g, X0 + c.bb[1] * g], z: [Z0 + c.bb[2] * g, Z0 + c.bb[3] * g] }));
  return { name, found };
}
const box = (x0, x1, z0, z1, pad) => ({ x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad });
const solids = [];
for (const w of O.OAK_WALLS) solids.push(box(w.x0, w.x1, w.z0, w.z1, 0.3));
for (const w of S.HILL_WALLS) solids.push(box(w.x0, w.x1, w.z0, w.z1, 0.3));
for (const b of [...TW.WALLS, ...TW.COTTAGES]) solids.push(box(b.x - b.hx, b.x + b.hx, b.z - b.hz, b.z + b.hz, 0.42));
for (const t of [...O.OAK_TERRACES, ...S.HILL_TERRACES]) solids.push(box(t.x - t.w / 2, t.x + t.w / 2, t.z - t.d / 2, t.z + t.d / 2, 0.42));
const village = (await import("node:fs")).readFileSync("./src/game/world3d/village.tsx", "utf8");
const farmSrc = village.slice(village.indexOf("export function allFenceRuns"), village.indexOf("function collideFenceSeg"));
const farmFenced = /fx - 6\.2/.test(farmSrc);
out.farmFenced = farmFenced;
const farmSolids = solids.slice();
if (farmFenced) {
  const fx = O.OAK_HOUSE_AT.farm.x, fz = O.OAK_HOUSE_AT.farm.z;
  farmSolids.push(box(fx - 6.2, fx + 6.2, fz - 6.4, fz - 6.4, 0.42), box(fx - 6.2, fx - 6.2, fz - 6.4, fz + 5.8, 0.42), box(fx + 6.2, fx + 6.2, fz - 6.4, fz + 5.8, 0.42), box(fx - 6.2, fx + 6.2, fz + 5.8, fz + 5.8, 0.42));
}
out.pockets = [
  pockets("oak", 20, -440, 240, -270, farmSolids),
  pockets("hearth-town", 30, 500, 100, 560, solids),
  pockets("oddwick", -530, -260, -460, -190, solids),
  pockets("quiet-street", -510, -560, -445, -490, solids),
];
{
  const fx = O.OAK_HOUSE_AT.farm.x, fz = O.OAK_HOUSE_AT.farm.z;
  // Run 551: the farmhouse is wider now; probe 0.6 m past its side walls (was a fixed 6.0 m for the 10.8 m house).
  const fo = O.OAK_HOUSE_SIZE.farm.w / 2 + 0.6;
  out.farmSides = [-1, 1].map((s) => !farmSolids.some((w) => fx + s * fo > w.x0 && fx + s * fo < w.x1 && fz > w.z0 && fz < w.z1));
}
console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
const R = JSON.parse(raw.trim().split("\n").pop());

test("Run 536: every terraced house stair has a style, and each settlement mixes wooden and stone builds", () => {
  const { styles, counts } = R;
  assert.equal(styles.oak.length, counts.oak);
  assert.ok(styles.oak.every(Boolean), "every Oakstead flight has a style");
  for (const k of ["village", "magic", "haunt"]) {
    assert.equal(styles[k].length, counts.hills[k]);
    assert.ok(new Set(styles[k]).size >= 3, k + " cottages each have a different stair");
  }
  assert.equal(styles.mkt.length, counts.mkt);
  for (let i = 0; i < styles.mkt.length; i++) assert.notEqual(styles.mkt[i], styles.mkt[(i + 1) % styles.mkt.length], "Market neighbours differ");
  assert.equal(new Set(styles.hearth).size, 4, "old Hearth flights all differ");
  const all = [...styles.oak, ...styles.village, ...styles.magic, ...styles.haunt, ...styles.mkt, ...styles.hearth];
  for (const s of all) assert.ok(styles.all.includes(s), s);
  assert.ok(all.some((s) => s === "timber" || s === "logs"), "wooden stairs used");
  for (const s of ["fieldstone", "mossflag", "sandstone", "slate"]) assert.ok(all.includes(s), s + " used");
  assert.ok(new Set(styles.oak).size >= 4, "Oakstead uses at least 4 builds");
});

test("Run 536: stair ramps climb smoothly and the new treads sit just on the ramp", () => {
  assert.ok(R.flights.length >= 7 + 9 + 12 + 4);
  for (const f of R.flights) {
    assert.ok(f.rise > 0.8, f.id + " climbs (" + f.rise + ")");
    assert.equal(f.back, 0, f.id + " never dips on the way up");
    assert.ok(f.maxJump < 0.75, f.id + " no jump on the ramp (" + f.maxJump + ")");
    assert.ok(f.cross < 0.25, f.id + " level across (" + f.cross + ")");
    assert.ok(f.treads >= f.n - 1, f.id + " every tread drawn (" + f.treads + "/" + f.n + ")");
    assert.ok(f.lo > -0.02 && f.hi < 0.2, f.id + " tread tops near the ramp (" + f.lo + ".." + f.hi + ")");
  }
});

test("Run 536: the art files draw the varied stairs", () => {
  for (const p of ["oakHillArt.tsx", "siteHillArt.tsx", "marketHillArt.tsx", "terraces.tsx"]) {
    assert.match(read("src/game/world3d/" + p), /<TerraceStairs /, p);
  }
  assert.doesNotMatch(read("src/game/world3d/terraces.tsx"), /function Steps\(/);
});

test("Run 536: the boxy farmyard fence round the Oakstead farmhouse is gone; sheep pen and hen pen stay", () => {
  const v = read("src/game/world3d/village.tsx");
  const src = v.slice(v.indexOf("export function allFenceRuns"), v.indexOf("function collideFenceSeg"));
  assert.doesNotMatch(src, /fx - 6\.2/);
  assert.match(src, /const pen: FenceSeg\[\]/);
  assert.match(src, /ranchFenceRuns\(\)/);
  assert.equal(R.farmFenced, false);
  assert.deepEqual(R.farmSides, [true, true]);
});

test("Run 536: no trapping pockets round the audited terraces", () => {
  for (const p of R.pockets) assert.deepEqual(p.found, [], p.name + ": " + JSON.stringify(p.found));
});
