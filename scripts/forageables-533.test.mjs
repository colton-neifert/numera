// NUM-8 FORAGE (Run 533, Kal 2026-12-09: "Fill the world with forageables: many kinds of mushrooms, flowers, apples,
// bananas, berries and more", Materials and Food tabs): wild clusters matched to the ground all over the island,
// picked with the action button, each item in the right Backpack tab with its own picture, saved with the game.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const F = await import("./src/game/world3d/forageRules.ts");
const G = await import("./src/game/world3d/lush/grid.ts");
const W = await import("./src/game/world3d/lush/waterRuns.ts");
const FI = await import("./src/game/world3d/field.ts");
const I = await import("./src/game/world3d/island/islandShape.ts");
const P = await import("./src/game/pantry.ts");
const L = await import("./src/game/loot.ts");
const T = await import("./src/game/world3d/traderRules.ts");
const out = { kinds: {}, bad: [], n: 0, biomes: {}, areas: {}, quadrants: [0, 0, 0, 0] };
for (let i = -72; i <= 72; i++) for (let j = -72; j <= 72; j++) {
  for (const s of F.forageCell(i, j)) {
    out.n++;
    const area = Math.floor(s.x / F.FORAGE_AREA) + "," + Math.floor(s.z / F.FORAGE_AREA);
    out.areas[area] = (out.areas[area] || 0) + 1;
    out.quadrants[(s.x < 0 ? 0 : 1) + (s.z < 0 ? 0 : 2)]++;
    out.kinds[s.kind] = (out.kinds[s.kind] || 0) + 1;
    const g = s.y - G.sampleH(s.x, s.z);
    const ws = W.waterSurfaceAt(s.x, s.z);
    if (Math.abs(g) > 1e-6 || s.y < FI.WATER_Y + 0.3 || s.y < I.SEA_Y + 1.6 || (ws != null && ws > s.y - 0.6) || F.forageBlocked(s.x, s.z) || Math.hypot(s.x - FI.VX, s.z - FI.VZ) < FI.VR)
      out.bad.push(s);
    const gr = F.forageGround(s.x, s.z);
    const tag = gr.snow > 0.35 ? "snow" : gr.pine > 0.4 ? "pine" : gr.dry > 0.4 ? "dry" : gr.coast > 0.5 ? "coast" : gr.rocky > 0.4 ? "rocky" : gr.forest > 0.4 ? "forest" : "meadow";
    (out.biomes[tag] ??= {})[s.kind] = 1;
  }
}
const sample = F.forageNear(0, 0, 440)[0];
const si = sample ? Math.floor(sample.x / F.FORAGE_CELL) : 3, sj = sample ? Math.floor(sample.z / F.FORAGE_CELL) : 4;
const before = JSON.stringify(F.forageCell(si, sj));
F.resetForage();
out.again = !!sample && before === JSON.stringify(F.forageCell(si, sj));
// pick one of each kind
const got = { pantry: {}, part: {}, apple: 0, mushroom: 0 };
const sink = { addPantry: (id, n = 1) => (got.pantry[id] = (got.pantry[id] || 0) + n), addPart: (id, n = 1) => (got.part[id] = (got.part[id] || 0) + n), addApple: () => got.apple++, addMushroom: () => got.mushroom++ };
const one = {};
for (let i = -72; i <= 72 && Object.keys(one).length < F.FORAGE_KINDS.length; i++) for (let j = -72; j <= 72; j++) for (const s of F.forageCell(i, j)) one[s.kind] ??= s;
out.pick = {};
for (const [k, s] of Object.entries(one)) {
  const near = F.nearestForage(s.x + 0.3, s.z);
  const took = F.takeForage(s, sink);
  const twice = F.takeForage(s, sink);
  const ripeAfter = F.forageRipe(s.id);
  const nearAfter = F.nearestForage(s.x + 0.3, s.z);
  F.stepForageTimers(F.FORAGE[k].regrow + 1);
  out.pick[k] = { offered: !!near, took, twice, ripeAfter, nearAfterId: nearAfter && nearAfter.id === s.id, regrew: F.forageRipe(s.id) };
}
out.got = got;
out.meadowWeights = F.forageWeights({ forest: 0, pine: 0, rocky: 0, meadow: 1, dry: 0, snow: 0, lake: 0, coast: 0 });
out.meta = Object.fromEntries(F.FORAGE_KINDS.map((k) => [k, F.FORAGE[k]]));
out.pantryIds = P.PANTRY_IDS;
out.partIds = L.PART_IDS;
out.pantryHp = Object.fromEntries(P.PANTRY_IDS.map((id) => [id, P.PANTRY[id].hp]));
out.normPantry = P.normPantry({ morel: 2, glowshroom: 1, puffball: 3, wildberry: 6, frostberry: 3, honeycomb: 1, chanterelle: 1, sunberry: 1, swiftMint: 1, honeyroot: 1, emberPepper: 1, meadowTruffle: 1, frostPlum: 1, riverTrout: 1, cloudberry: 1, sweetAcorn: 1, hearthPumpkin: 1, wildSage: 1 });
out.normParts = L.normParts({ sunblossom: 4, skybell: 2, mint: 1, acorn: 6, pinecone: 2 });
out.loot = { sun: L.isLootKind("sunblossom"), bone: L.isLootKind("bone") };
out.sell = T.SELL_PRICES;
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
const R = JSON.parse(raw.trim().split("\n").pop());

const FOOD = ["morel", "glowshroom", "puffball", "wildberry", "frostberry", "honeycomb", "chanterelle", "sunberry", "swiftMint", "honeyroot", "emberPepper", "meadowTruffle", "frostPlum", "riverTrout", "cloudberry", "sweetAcorn", "hearthPumpkin", "wildSage"]; // NUM-106 adds 12 more wild foods
const MATS = ["sunblossom", "skybell", "mint", "acorn", "pinecone"];

test("NUM-246 forage: every kind still grows on the island, but wild finds are rare and spread out", () => {
  for (const k of Object.keys(R.meta)) assert.ok((R.kinds[k] ?? 0) >= 2, k + " grows (" + (R.kinds[k] ?? 0) + ")");
  assert.ok(R.n >= 100 && R.n <= 300, "wild forage is rare but still spread across the island (" + R.n + ")");
  assert.ok(Object.values(R.areas).every((n) => n === 1), "at most one wild find in each large area");
  assert.ok(R.quadrants.every((n) => n >= 10), "every quarter of the island has wild finds: " + R.quadrants);
  assert.equal(R.again, true, "the same cell always grows the same plants");
});

test("NUM-8 forage: kinds match the ground (pines, snow, dry/coast, meadow)", () => {
  const b = R.biomes;
  for (const tag of ["pine", "snow", "meadow", "dry"]) assert.ok(b[tag], tag + " ground has forageables");
  assert.ok(b.pine.pinecone && (b.pine.heartShroom || b.pine.puffball || b.pine.morel), "pines: pinecones and mushrooms");
  assert.ok(b.snow.frostberry, "snow: frostberry bushes");
  assert.ok(!b.snow.banana && !b.snow.sunblossom, "no bananas or sunblossoms in the snow");
  assert.ok(R.meadowWeights.sunblossom > 0 && R.meadowWeights.skybell > 0 && R.meadowWeights.wildberry > 0, "meadow: flowers and berry bushes grow here");
  for (const k of ["sunblossom", "skybell", "wildberry"]) assert.ok((R.kinds[k] ?? 0) > 0, k + " still grows");
  assert.ok(b.dry.banana || (b.coast && b.coast.banana), "bananas in warm dry land / by the coast");
});

test("NUM-8 forage: every plant sits on the drawn ground, never buried, in water, on a path or in the village", () => {
  assert.equal(R.bad.length, 0, JSON.stringify(R.bad.slice(0, 3)));
});

test("NUM-8 forage: new foods are Food (heal hearts), new materials are Materials, both saved", () => {
  for (const id of FOOD) {
    assert.ok(R.pantryIds.includes(id), id + " is a pantry food (Food tab, Eat)");
    assert.ok(R.pantryHp[id] >= 2, id + " fills hearts");
    assert.ok(R.normPantry[id] > 0, id + " survives save / load");
  }
  for (const id of MATS) {
    assert.ok(R.partIds.includes(id), id + " is a Materials part");
    assert.ok(!R.pantryIds.includes(id), id + " is not food");
    assert.ok(R.normParts[id] > 0, id + " survives save / load");
    assert.ok(R.sell[id] > 0, id + " sells to traders");
  }
  assert.equal(R.loot.sun, false, "critters never drop flowers");
  assert.equal(R.loot.bone, true);
  for (const [k, m] of Object.entries(R.meta)) {
    if (m.tab === "food") assert.ok(m.give.pantry ? FOOD.includes(m.give.pantry) || m.give.pantry === "banana" : m.give.apple || m.give.mushroom, k);
    else assert.ok(MATS.includes(m.give.part), k + " gives a material");
  }
  const bp = readFileSync(root + "src/game/components/Backpack.tsx", "utf8");
  assert.match(bp, /MATERIAL_IDS = new Set<string>\(\["wood", "rock", ("seeds", )?\.\.\.PART_IDS\]/); // NUM-126: seeds are a material now
  assert.match(bp, /FOOD_IDS = new Set<string>\(\["apple", "mushroom",[^\n]*\.\.\.\(PANTRY_IDS as string\[\]\)\]\)/);
});

test("NUM-8 forage: picking gives the item once, the plant waits, then grows back", () => {
  for (const [k, p] of Object.entries(R.pick)) {
    assert.ok(p.offered, k + " is offered when he stands by it");
    assert.equal(p.took, true, k);
    assert.equal(p.twice, false, k + " can't be picked twice");
    assert.equal(p.ripeAfter, false, k);
    assert.ok(!p.nearAfterId, k + " is not offered again until it grows back");
    assert.equal(p.regrew, true, k + " grows back");
  }
  assert.ok(R.got.apple >= 1 && R.got.mushroom >= 1, "apples and heart mushrooms go to their old counters");
  assert.equal(R.got.pantry.wildberry, 3);
  assert.equal(R.got.pantry.banana, 2);
  assert.equal(R.got.part.acorn, 2);
  for (const id of [...FOOD]) assert.ok(R.got.pantry[id] >= 1, id);
  for (const id of MATS) assert.ok(R.got.part[id] >= 1, id);
});

test("NUM-8 forage: every new item has its own Backpack picture", () => {
  const src = readFileSync(root + "src/game/components/itemIcons76.ts", "utf8");
  for (const id of [...FOOD, ...MATS]) assert.match(src, new RegExp('add\\("' + id + '", '), id + " has a picture");
  const t = readFileSync(root + "scripts/forageables-533.test.mjs", "utf8");
  assert.ok(t.length > 0);
});

test("NUM-8 forage: drawn instanced and batched, mounted in the meadow, picked with the pickup prompt", () => {
  const f = readFileSync(root + "src/game/world3d/forage.tsx", "utf8");
  assert.match(f, /<instancedMesh/);
  assert.doesNotMatch(f, /castShadow/);
  assert.match(f, /offerPickup\(/);
  assert.match(f, /sfx\.pick\(\)/);
  assert.doesNotMatch(f, /sparkAt\(/); // NUM-123: no sword-style burst on pickup
  const w = readFileSync(root + "src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(w, /worldId === "meadow" && !inside \? <ForageWorld \/> : null/);
  assert.match(w, /if \(worldId === "meadow"\) stepForage\(dt\);/);
});
