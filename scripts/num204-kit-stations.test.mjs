// NUM-204: the opt-in test kit silently wakes every teleport station; without it nothing changes.
import { test, after } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };

const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
after(async () => { await server.close(); });

async function loadKit(value) {
  if (value === null) localStorage.removeItem("numera.kit");
  else localStorage.setItem("numera.kit", value);
  const mod = server.moduleGraph.getModuleById?.(process.cwd() + "/src/game/kit.ts");
  if (mod) server.moduleGraph.invalidateModule(mod);
  return server.ssrLoadModule("/src/game/kit.ts");
}

const OFF = await loadKit(null);
const ZERO = await loadKit("0");
const K = await loadKit("1");
const R = await server.ssrLoadModule("/src/game/world3d/island/waystoneRules.ts");
const M = await server.ssrLoadModule("/src/game/worldMapRules.ts");
const L = await server.ssrLoadModule("/src/game/world3d/live.ts");
const S = await server.ssrLoadModule("/src/game/store.ts");
const SV = await server.ssrLoadModule("/src/game/saves.ts");
const ids = () => R.WAYSTONES.map((w) => w.id);
const idOf = (list) => list.map((w) => w.id);

test("kit on wakes every waystone and every station is selectable from the map", () => {
  assert.equal(K.TEST_ALL_GEAR, true);
  L.live.cine = null;
  L.live.hint = "";
  const patch = K.kitExtrasPatch({ quests: {} });
  assert.ok(R.WAYSTONES.length > 0);
  assert.deepEqual(R.wokenIds(patch.quests), ids());
  assert.deepEqual(idOf(R.mapDestinations(patch.quests)), ids());
  assert.deepEqual(idOf(M.mapStations(patch.quests)), ids());
  for (const w of R.WAYSTONES) {
    assert.equal(patch.quests[R.wayKey(w.id)], 1, w.id);
    assert.equal(M.stationNearCursor(M.mapStations(patch.quests), w.x, w.z, M.MAP_HOVER_R)?.id, w.id);
  }
  assert.deepEqual(idOf(R.destinations(R.WAYSTONES[0].id, patch.quests)), ids().slice(1));
  assert.equal(L.live.cine, null);
  assert.equal(L.live.hint, "");
  assert.equal(patch.quests.wayWakeCine, undefined);
});

test("kit also wakes stations added later", () => {
  const future = { id: "future-town", name: "Future Town", x: 0, z: 0, yaw: 0 };
  R.WAYSTONES.push(future);
  try {
    assert.equal(K.kitExtrasPatch({}).quests["way:future-town"], 1);
  } finally {
    R.WAYSTONES.pop();
  }
});

test("kit off leaves quests and unvisited stations unchanged", () => {
  const input = { quests: { [R.wayKey(R.WAYSTONES[0].id)]: 1, ash: 2 } };
  const before = structuredClone(input);
  for (const mod of [OFF, ZERO]) {
    assert.equal(mod.TEST_ALL_GEAR, false);
    assert.equal(mod.kitExtrasPatch(input), null);
    assert.equal(mod.kitExtrasPatch({}), null);
  }
  assert.deepEqual(input, before);
  assert.deepEqual(idOf(R.mapDestinations(input.quests)), [R.WAYSTONES[0].id]);
  assert.deepEqual(R.mapDestinations({}), []);
});

test("previously saved kit files catch up without lowering existing progress", () => {
  const first = R.WAYSTONES[0];
  const quests = { ash: 99, hook: 7, bottleIn: 9, map_balloon: 4, customQuest: 12, [R.wayKey(first.id)]: 3 };
  const old = { ...SV.emptySave("Kal"), heroName: "Kal", kitGiven: true, quests };
  localStorage.setItem("numera-files-v2", JSON.stringify([{ empty: false, name: "Kal", hearts: 3, worlds: 0, hasSword: true, data: old }, { empty: true }, { empty: true }]));
  SV.loadSlot(0);
  const loaded = S.useGame.getState();
  assert.deepEqual(idOf(R.mapDestinations(loaded.quests)), [first.id]);
  const before = structuredClone(loaded.quests);
  Object.freeze(loaded.quests);
  const patch = K.kitExtrasPatch(loaded);
  assert.deepEqual(loaded.quests, before, "original quest object is not mutated");
  for (const [key, value] of Object.entries(before)) assert.ok(patch.quests[key] >= value, key);
  assert.deepEqual(idOf(R.mapDestinations(patch.quests)), ids());
  assert.deepEqual(K.kitExtrasPatch({ ...loaded, ...patch }).quests, patch.quests, "reapplying is stable");
});
