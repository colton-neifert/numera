// NUM-8 VOLCANO_CORNER (Run 537): Ember Peak polish — basalt columns, charred boulders, magma cracks, basalt stepping
// bridges over lava rivers, the Basalt Arch and Cinder Cairn landmarks, and the lava-edge bounce-back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const FI = await import("./src/game/world3d/field.ts");
const I = await import("./src/game/world3d/island/islandShape.ts");
const P = await import("./src/game/world3d/island/volcanoPolishRules.ts");
const V = I.VOLCANO;
const H = FI.fieldHeight;
const slope = (x, z) => Math.hypot(H(x + 1.5, z) - H(x - 1.5, z), H(x, z + 1.5) - H(x, z - 1.5)) / 3;
const out = {};
// landmarks
out.marks = P.VOLCANO_MARKS.map((m) => {
  let s = 0; for (let a = 0; a < 6.28; a += 0.5) for (const r of [0, 3, 6]) s = Math.max(s, slope(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r));
  return { id: m.id, d: Math.hypot(m.x - V.x, m.z - V.z), lavaD: P.lavaDistance(m.x, m.z, 30), slope: s, h: H(m.x, m.z), vw: I.volcanoW(m.x, m.z), way: Math.hypot(m.x + 680, m.z - 820) };
});
const st = P.cairnStashSpot();
out.stash = { d: Math.hypot(st.x - -730, st.z - 640), lava: !!I.lavaAt(st.x, st.z), coins: P.CAIRN_STASH.coins };
// props
const cols = P.basaltColumnSpots(), boul = P.charredBoulders(), cracks = P.magmaCracks();
out.props = {
  cols: cols.length, boul: boul.length, cracks: cracks.length,
  colsOnLava: cols.filter((c) => P.lavaDistance(c.x, c.z, 5) < 4).length,
  boulOnLava: boul.filter((c) => I.lavaAt(c.x, c.z)).length,
  colsInZone: cols.filter((c) => Math.hypot(c.x - V.x, c.z - V.z) < V.r * 1.3).length,
  crackOnLava: cracks.filter((c) => c.pts.some((p) => P.lavaDistance(p.x, p.z, 3) < 2.5)).length,
  crackOnBridge: cracks.filter((c) => c.pts.some((p) => P.onBasaltBridge(p.x, p.z, 3))).length,
  colsOnBridge: cols.filter((c) => P.onBasaltBridge(c.x, c.z, 3)).length,
};
// bridges: walk across the centre line using heightAt; deck above lava; continuous; slope walkable
out.bridges = P.BASALT_BRIDGES.map((b) => {
  const r = { id: b.id, steps: 0, lavaUnder: 0, minClear: 99, maxRise: 0, deckNull: 0, ends: [] };
  let prev = null;
  for (let u = b.lo - b.ramp - 1.5; u <= b.hi + b.ramp + 1.5; u += 0.25) {
    const x = b.x + b.nx * u, z = b.z + b.nz * u;
    const y = FI.heightAt(x, z);
    const dk = P.basaltBridgeDeck(x, z);
    if (u > b.lo - b.ramp && u < b.hi + b.ramp && dk == null) r.deckNull++;
    if (I.lavaAt(x, z)) { r.lavaUnder++; const lavaTop = I.islandMacro(x, z) + 0.9; r.minClear = Math.min(r.minClear, y - lavaTop); }
    if (prev != null) r.maxRise = Math.max(r.maxRise, Math.abs(y - prev) / 0.25);
    prev = y; r.steps++;
  }
  for (const u of [b.lo - b.ramp - 1.5, b.hi + b.ramp + 1.5]) { const x = b.x + b.nx * u, z = b.z + b.nz * u; r.ends.push({ lava: !!I.lavaAt(x, z), dy: Math.abs(FI.heightAt(x, z) - H(x, z)) }); }
  // off the deck sideways: no overlay
  const sx = b.x - b.nz * (b.halfW + 1.5), sz = b.z + b.nx * (b.halfW + 1.5);
  r.sideOff = P.basaltBridgeDeck(sx, sz) == null;
  return r;
});
out.farDeck = P.basaltBridgeDeck(0, 0);
// bounce-back: step from each bank into shallow lava beside a bridge (off the deck). The south river runs
// diagonally, so scan the whole line across the river at each offset and take every bank -> lava edge on it.
out.bounce = [];
for (const b of P.BASALT_BRIDGES) {
  for (const v of [-6, -4.5, 4.5, 6]) {
    let prev = null;
    for (let u = -26; u <= 26; u += 0.25) {
      const x = b.x + b.nx * u - b.nz * v, z = b.z + b.nz * u + b.nx * v;
      if (P.onBasaltBridge(x, z, 1.5)) { prev = null; continue; }
      const lava = I.lavaAt(x, z);
      if (prev && !prev.lava && lava) {
        const bank = [prev.x, prev.z], lav = [x, z];
        const to = P.lavaBounceTarget(lav[0], lav[1], bank[0], bank[1]);
        const dot = to ? (to.x - lav[0]) * (bank[0] - lav[0]) + (to.z - lav[1]) * (bank[1] - lav[1]) : -1;
        out.bounce.push({ bridge: b.id, v, lavaDeep: !!lava.deep, ok: !!to && !I.lavaAt(to.x, to.z), near: to ? Math.hypot(to.x - lav[0], to.z - lav[1]) : 99, towardBank: dot > 0 });
      }
      prev = { x, z, lava: !!lava };
    }
  }
}
// trails: every segment of the shared trail lines, plus both bridge crossings, walkable (no lava off the decks, no cliffs, no props)
function walk(a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
  let bad = 0, prev = FI.heightAt(a.x, a.z);
  for (let i = 1; i <= n; i++) {
    const x = a.x + (b.x - a.x) * (i / n), z = a.z + (b.z - a.z) * (i / n);
    const y = FI.heightAt(x, z);
    if (I.lavaAt(x, z) && !P.onBasaltBridge(x, z)) bad++;
    if (y - prev > 0.5 * 1.6 + 0.03) bad++;
    if (P.collideVolcanoPolish(x, z)) bad++;
    prev = y;
  }
  return bad;
}
const lines = P.volcanoTrails();
out.trails = lines.map((ln) => ln.slice(1).map((p, i) => walk(ln[i], p)));
out.cross = P.BASALT_BRIDGES.map((b) => walk(P.bridgeApproach(b, 1), P.bridgeApproach(b, -1)));
// the cairn itself is reached from the trail end
out.cairnReach = Math.hypot(lines[1].at(-1).x - -730, lines[1].at(-1).z - 640);
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const o = JSON.parse(raw.trim().split("\n").pop());

test("Run 537: two volcanic landmarks stand on flat, walkable ash ground clear of lava", () => {
  assert.equal(o.marks.length, 2);
  for (const m of o.marks) {
    assert.ok(m.d > 150 && m.d < 460, m.id + " on the volcano flank/foot " + m.d);
    assert.ok(m.lavaD > 12, m.id + " clear of lava " + m.lavaD);
    assert.ok(m.slope < 0.3, m.id + " flat " + m.slope);
    assert.ok(m.h > 40 && m.vw > 0.8, m.id + " on volcanic ground");
    assert.ok(m.way < 220, m.id + " reachable from the Ember Peak waystone");
  }
  assert.ok(o.stash.d < 3 && !o.stash.lava && o.stash.coins > 0, "stash tucked by the cairn");
});

test("Run 537: basalt columns, charred boulders and magma cracks are placed on the ash, off lava and bridges", () => {
  assert.ok(o.props.cols >= 30, "columns " + o.props.cols);
  assert.ok(o.props.boul >= 25, "boulders " + o.props.boul);
  assert.ok(o.props.cracks >= 4, "cracks " + o.props.cracks);
  assert.equal(o.props.colsOnLava, 0);
  assert.equal(o.props.boulOnLava, 0);
  assert.equal(o.props.colsInZone, o.props.cols);
  assert.equal(o.props.crackOnLava, 0);
  assert.equal(o.props.crackOnBridge, 0);
  assert.equal(o.props.colsOnBridge, 0);
});

test("Run 537: basalt stepping bridges cross lava rivers on a raised deck with gentle ramps", () => {
  assert.equal(o.bridges.length, 2);
  for (const b of o.bridges) {
    assert.ok(b.lavaUnder > 10, b.id + " spans lava");
    assert.equal(b.deckNull, 0, b.id + " deck covers the span");
    assert.ok(b.minClear > 0.65, b.id + " deck above the lava surface " + b.minClear);
    assert.ok(b.maxRise < 1.6, b.id + " walkable slope " + b.maxRise);
    assert.ok(b.sideOff, b.id + " no deck beside it");
    for (const e of b.ends) assert.ok(!e.lava && e.dy < 0.05, b.id + " ends on safe ground");
  }
  assert.equal(o.farDeck, null);
});

test("Run 537: trails from the Ember Peak waystone reach the bridges and landmarks without lava or cliffs", () => {
  assert.equal(o.trails.length, 4);
  for (const ln of o.trails) for (const s of ln) assert.equal(s, 0, "trail segment blocked");
  for (const c of o.cross) assert.equal(c, 0, "bridge crossing blocked");
  assert.ok(o.cairnReach < 10, "trail ends by the Cinder Cairn");
});

test("Run 537: walking into shallow lava at its edge bounces back onto the bank", () => {
  assert.equal(o.bounce.filter((b) => b.bridge === "basalt-bridge-south").length >= 4, true, "south bridge edges sampled");
  assert.equal(o.bounce.filter((b) => b.bridge === "basalt-bridge-branch").length >= 4, true, "branch bridge edges sampled");
  for (const b of o.bounce) {
    assert.ok(!b.lavaDeep);
    assert.ok(b.ok, "bounce target is safe");
    assert.ok(b.near < 6, "bounce is short " + b.near);
    assert.ok(b.towardBank, "back toward where he came from");
  }
});

test("Run 537: iPad budget — instanced props, cached shaders, few draw calls, wired in", () => {
  const art = read("src/game/world3d/island/volcanoPolish.tsx");
  const inst = (art.match(/<instancedMesh/g) || []).length;
  const meshes = (art.match(/<mesh /g) || []).length;
  const points = (art.match(/<points /g) || []).length;
  assert.equal(inst, 3);
  assert.ok(inst + meshes + points <= 7, "draw calls " + (inst + meshes + points));
  assert.ok((art.match(/customProgramCacheKey = /g) || []).length >= 3, "unique program keys");
  assert.match(art, /rockMat\("rock"\)/);
  assert.match(art, /rockMat\("solid"\)/);
  assert.ok(!/new THREE\.PointLight|castShadow/.test(art));
  assert.match(read("src/game/world3d/island/islandArt.tsx"), /<VolcanoPolish \/>/);
  assert.match(read("src/game/world3d/field.ts"), /basaltBridgeDeck\(x, z\)/);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /collideVolcanoPolish\(x, z\)/);
  assert.match(read("src/game/world3d/island/volcanoArt.tsx"), /lavaBounceTarget\(/);
});
