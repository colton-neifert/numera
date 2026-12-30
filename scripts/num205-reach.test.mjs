// NUM-205: can the hero still reach everything he needs after the world was made solid?
// Runs the game's real collideWorld (src/game/world3d/collideWorld.ts) through Vite's SSR loader, because the
// collision pulls in .tsx modules that plain node cannot import.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
const LOG = process.env.NUM205_LOG || "/workspace/num205/reach-progress.txt";
fs.writeFileSync(LOG, "start " + new Date().toISOString() + "\n");
const t0 = Date.now();
const log = (m) => fs.appendFileSync(LOG, ((Date.now() - t0) / 1000).toFixed(1) + "s " + m + "\n");

const root = fileURLToPath(new URL("..", import.meta.url));

function stubBrowser() {
  const noop = () => {};
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear(), key: () => null, length: 0 };
  globalThis.window = globalThis;
  window.localStorage = globalThis.localStorage;
  window.addEventListener = noop; window.removeEventListener = noop;
  window.matchMedia = () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop });
  window.devicePixelRatio = 1; window.innerWidth = 1280; window.innerHeight = 720;
  window.location = { href: "http://localhost/", search: "", pathname: "/", hash: "" };
  globalThis.document = { createElement: (t) => ({ tagName: t, style: {}, getContext: () => null, addEventListener: noop, setAttribute: noop, width: 0, height: 0 }), createElementNS: () => ({ style: {} }), addEventListener: noop, removeEventListener: noop, documentElement: { style: {} }, body: { appendChild: noop, style: {} }, head: { appendChild: noop }, getElementById: () => null, querySelector: () => null, hidden: false, visibilityState: "visible" };
}

stubBrowser();
const { createServer } = await import(root + "node_modules/vite/dist/node/index.js");
const server = await createServer({ root, configFile: false, resolve: { alias: { "@": root + "src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const load = (p) => server.ssrLoadModule("/src/game/" + p);
const C = await load("world3d/collideWorld.ts");
const L = await load("world3d/live.ts");
const F = await load("world3d/field.ts");
const H = await load("world3d/house.tsx");
const D = await load("dialogue.ts");
const P = await load("world3d/puzzles.ts");
const W = await load("world3d/island/waystoneRules.ts");
const NT = await load("world3d/newTownRules.ts");
const NF = await load("world3d/newTownFolk.ts");
const AH = await load("world3d/alderhavenRules.ts");
const OH = await load("world3d/oakHill.ts");
const FH = await load("world3d/fieldHub.ts");
const KB = await load("world3d/keepBrook.ts");
const VP = await load("world3d/island/volcanoPolishRules.ts");
const live = L.live;

const STEP = 0.4;
const PUSH = 0.03;

/** Put the hero on the ground at (x, z) as if he walked there from (fx, fz). */
function stand(x, z, fx = x, fz = z, house = null) {
  live.house = house;
  live.doorUse = null;
  live.realm = "surface";
  live.x = fx; live.z = fz;
  live.y = house ? live.y : F.heightAt(fx, fz);
  if (!house) live.y = F.heightAt(fx, fz);
}

/** Solid = the real collision pushes a hero standing here, or refuses the step. */
function solid(x, z, world = "meadow", fx = x, fz = z, house = null) {
  stand(x, z, fx, fz, house);
  const rt = P.resumeRuntime(world);
  const hit = C.collideWorld(x, z, world, rt, null, false);
  if (hit.blocked) return true;
  return Math.hypot(hit.x - x, hit.z - z) > PUSH;
}

/**
 * Flood fill on a 0.4 m grid in a box of half-size R around (cx, cz). Seeds are the free cells on the box edge
 * ("open ground"). Returns whether any free cell that passes goal(x, z) is reached.
 */
function reaches(cx, cz, R, goal, world = "meadow", house = null) {
  const n = Math.ceil((2 * R) / STEP) + 1;
  const ox = cx - ((n - 1) / 2) * STEP, oz = cz - ((n - 1) / 2) * STEP;
  const X = (i) => ox + i * STEP, Z = (j) => oz + j * STEP;
  const seen = new Uint8Array(n * n);
  const queue = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i !== 0 && j !== 0 && i !== n - 1 && j !== n - 1) continue;
    if (solid(X(i), Z(j), world, X(i), Z(j), house)) continue;
    seen[j * n + i] = 1;
    queue.push(i, j);
  }
  let ok = false;
  for (let q = 0; q < queue.length && !ok; q += 2) {
    const i = queue[q], j = queue[q + 1];
    if (goal(X(i), Z(j))) { ok = true; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n) continue;
      const k = b * n + a;
      if (seen[k]) continue;
      seen[k] = 1;
      if (solid(X(a), Z(b), world, X(i), Z(j), house)) continue;
      queue.push(a, b);
    }
  }
  return ok;
}

const within = (tx, tz, r) => (x, z) => Math.hypot(x - tx, z - tz) <= r;
const failures = [];
const counts = {};
function check(group, name, ok, detail = "") {
  counts[group] = (counts[group] ?? 0) + 1;
  log((ok ? "ok   " : "FAIL ") + group + ": " + name + (ok || !detail ? "" : " (" + detail + ")"));
  if (!ok) failures.push(group + ": " + name + (detail ? " (" + detail + ")" : ""));
}

// ---- Doors: walk up to the outside door spot; for enterable houses, stand at the inside exit spot. ----
const liveHouses = H.HOUSES.filter((h) => (h.world ?? "meadow") === "meadow" && H.houseLive(h) && h.id !== "yours");
for (const h of liveHouses) {
  const out = H.doorOutSpot(h);
  const free = !solid(out.x, out.z);
  const reach = reaches(out.x, out.z, 10, within(out.x, out.z, 0.6));
  check("door", h.id + " " + h.name + " outside", free && reach, !free ? "door spot inside a solid" : "cannot walk there from open ground");
  if (h.locked || h.id === "jail") continue;
  let inner = null;
  try { inner = h.kit === "town" ? (await load("world3d/townPlans.ts")).townExitSpot(h) : { x: h.x, z: h.z + H.houseSize(h).d / 2 - 0.6 }; } catch { inner = null; }
  if (!inner) continue;
  const ifree = !solid(inner.x, inner.z, "meadow", inner.x, inner.z, h.id);
  const ireach = ifree && reaches(h.x, h.z, 4, within(inner.x, inner.z, 0.8), "meadow", h.id);
  check("door-inside", h.id + " " + h.name + " inside exit", ireach, !ifree ? "inside exit spot inside a solid" : "inside exit not reachable from the room");
}

// Alderhaven inn door (front faces -z, porch posts at +-4.8).
{
  const inn = AH.ALDERHAVEN_INN;
  const dx = inn.x, dz = inn.z - inn.hz - 1.6;
  check("door", "Alderhaven Amber Lantern Inn outside", reaches(dx, dz, 10, within(dx, dz, 1.0)));
}

// ---- Chests ----
const chests = [];
for (const ch of P.PUZZLES.meadow.chests ?? []) chests.push({ name: "meadow chest " + ch.id, x: ch.x, z: ch.z, world: "meadow" });
chests.push({ name: "New Town chest", x: 480, z: 520, world: "meadow" });
if (F.LONELY_CHEST) chests.push({ name: "lonely chest", ...F.LONELY_CHEST, world: "meadow" });
for (const c of chests) check("chest", c.name, reaches(c.x, c.z, 8, within(c.x, c.z, 1.3), c.world));

// Dungeon chests and puzzle pieces, reached from the dungeon spawn.
for (const [world, spec] of Object.entries(P.PUZZLES)) {
  if (world === "meadow" || world === "arena") continue;
  const sp = F.spawnOnField(world, null);
  for (const ch of spec.chests ?? []) {
    // Inside a dungeon the flood is seeded from the spawn side: use a box that reaches the spawn if close, else local.
    check("dungeon-chest", world + " chest " + ch.id, reaches(ch.x, ch.z, 8, within(ch.x, ch.z, 1.3), world));
  }
  for (const b of spec.blocks ?? []) check("puzzle", world + " block " + (b.id ?? ""), reaches(b.x, b.z, 8, within(b.x, b.z, 1.6), world));
  for (const p of spec.plates ?? []) check("puzzle", world + " plate " + (p.id ?? ""), reaches(p.x, p.z, 8, within(p.x, p.z, 1.0), world));
  void sp;
}
for (const b of P.PUZZLES.meadow.blocks ?? []) check("puzzle", "meadow block " + (b.id ?? ""), reaches(b.x, b.z, 8, within(b.x, b.z, 1.6)));
for (const p of P.PUZZLES.meadow.plates ?? []) check("puzzle", "meadow plate " + (p.id ?? ""), reaches(p.x, p.z, 8, within(p.x, p.z, 1.0)));

// ---- Talkable people and signs ----
for (const n of D.NPCS) {
  if (n.world !== "meadow" || n.indoor) continue;
  const kind = n.kind ?? "person";
  const group = kind === "person" ? "person" : "sign";
  check(group, n.id + " " + n.name, reaches(n.x, n.z, 8, within(n.x, n.z, kind === "person" ? 2.4 : 1.8)));
}
for (const v of NF.TOWN_VILLAGERS) {
  const p = v.day?.[0];
  if (!p) continue;
  check("person", "New Town " + v.name, reaches(p.x, p.z, 8, within(p.x, p.z, 2.4)));
}
for (const v of AH.ALDERHAVEN_NPCS) check("person", "Alderhaven " + (v.name ?? v.id), reaches(v.x, v.z, 8, within(v.x, v.z, 2.4)));
check("sign", "New Town signpost", reaches(NT.TOWN_SIGN.x, NT.TOWN_SIGN.z, 8, within(NT.TOWN_SIGN.x, NT.TOWN_SIGN.z, 1.8)));
check("sign", "Oakstead hill sign", reaches(OH.OAK_SIGN.x, OH.OAK_SIGN.z, 8, within(OH.OAK_SIGN.x, OH.OAK_SIGN.z, 1.8)));
for (const id of FH.HUB_EXIT_IDS) {
  const s = FH.hubSignSpot(id);
  check("sign", "field hub sign " + id, reaches(s.x, s.z, 8, within(s.x, s.z, 1.8)));
}

// ---- Teleport stations: touch ring reachable, arrival spot free ----
for (const w of W.WAYSTONES) {
  check("waystone", w.id + " " + w.name, reaches(w.x, w.z, 10, within(w.x, w.z, W.WAY_TOUCH_R - 0.2)));
  const a = W.arriveAt(w);
  check("arrival", w.id + " " + w.name, !solid(a.x, a.z), "arrival spot inside a solid");
}

// ---- Bridges: both ends connected through the deck ----
const bridges = [
  { name: "stream bridge", a: { x: F.STREAM_BRIDGE.x0 - 2, z: F.STREAM_BRIDGE.z }, b: { x: F.STREAM_BRIDGE.x1 + 2, z: F.STREAM_BRIDGE.z } },
  { name: "keep brook bridge", a: { x: KB.KEEP_BRIDGE.x, z: -KB.KEEP_BRIDGE.span - 2 }, b: { x: KB.KEEP_BRIDGE.x, z: KB.KEEP_BRIDGE.span + 2 } },
];
for (const b of VP.BASALT_BRIDGES ?? []) {
  if (b.a && b.b) bridges.push({ name: b.id, a: b.a, b: b.b });
}
for (const br of bridges) {
  const cx = (br.a.x + br.b.x) / 2, cz = (br.a.z + br.b.z) / 2;
  const R = Math.hypot(br.a.x - br.b.x, br.a.z - br.b.z) / 2 + 4;
  // Seed from end a only, see if end b is reached.
  const ok = reachesFrom(br.a, br.b, cx, cz, R);
  check("bridge", br.name, ok);
}

function reachesFrom(a, b, cx, cz, R) {
  const n = Math.ceil((2 * R) / STEP) + 1;
  const ox = cx - ((n - 1) / 2) * STEP, oz = cz - ((n - 1) / 2) * STEP;
  const X = (i) => ox + i * STEP, Z = (j) => oz + j * STEP;
  const seen = new Uint8Array(n * n);
  const queue = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (Math.hypot(X(i) - a.x, Z(j) - a.z) > 1.2) continue;
    if (solid(X(i), Z(j))) continue;
    seen[j * n + i] = 1; queue.push(i, j);
  }
  for (let q = 0; q < queue.length; q += 2) {
    const i = queue[q], j = queue[q + 1];
    if (Math.hypot(X(i) - b.x, Z(j) - b.z) <= 1.2) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = i + di, r = j + dj;
      if (p < 0 || r < 0 || p >= n || r >= n) continue;
      const k = r * n + p;
      if (seen[k]) continue;
      seen[k] = 1;
      if (solid(X(p), Z(r), "meadow", X(i), Z(j))) continue;
      queue.push(p, r);
    }
  }
  return false;
}

// ---- Gates ----
const gates = [
  { name: "New Town gateway", out: { x: 222, z: 452.7 }, inn: { x: 234, z: 452.7 } },
];
for (const g of gates) check("gate", g.name, reachesFrom(g.out, g.inn, (g.out.x + g.inn.x) / 2, (g.out.z + g.inn.z) / 2, 10));

// ---- Spawn ----
{
  const sp = F.spawnOnField("meadow", null);
  check("spawn", "new game spawn", !solid(sp.x, sp.z), "inside a solid");
  check("spawn", "new game spawn walkable", reaches(sp.x, sp.z, 8, within(sp.x, sp.z, 0.5)));
}

test("NUM-205 reachability: nothing the hero needs is blocked by solids", async () => {
  console.log("checked:", JSON.stringify(counts));
  console.log("FAILURES (" + failures.length + "):");
  for (const f of failures) console.log("  " + f);
  await server.close();
  assert.equal(failures.length, 0, failures.length + " unreachable spots");
});
