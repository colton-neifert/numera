// NUM-162: New Numeria World Map (Kal Dec 28) — multi-landmass geography, The Middle Sound, named islands,
// big northern snow region, blocking mountain ridges, Duskspire Keep + purple ghostly spear guards, and Alderhaven village.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;

const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const I = await import("./src/game/world3d/island/islandShape.ts");
const W = await import("./src/game/world3d/island/waystoneRules.ts");
const M = await import("./src/game/worldMapRules.ts");
const D = await import("./src/game/world3d/duskspireCastleRules.ts");
const A = await import("./src/game/world3d/alderhavenRules.ts");
const R = await import("./src/game/world3d/raftSail.ts");

const out = {};

// 1. Land on the left, water through the middle (The Middle Sound), more land on the right
out.westLand = I.islandMacro(-2350, -300) > I.SEA_Y + 3;
out.middleWaterNorth = I.islandMacro(1930, 320) < I.SEA_Y - 2;
out.middleWaterSouth = I.islandMacro(1930, -760) < I.SEA_Y - 2;
out.middleNavigable = I.seaOpen(1930, -760) && !!R.seaWater(1930, -760) && !R.seaWater(1930, -760).edge;
out.eastLand = I.islandMacro(2850, -300) > I.SEA_Y + 3 && I.islandMacro(3000, 400) > I.SEA_Y + 3;

// 2. Named islands exist as real dry land surrounded by sea
out.islands = I.NAMED_ISLANDS.map((is) => ({
  id: is.id,
  name: is.name,
  centerY: +I.islandMacro(is.x, is.z).toFixed(2),
  westSea: I.islandMacro(is.x - is.rx * 1.45, is.z) < I.SEA_Y - 1,
  eastSea: I.islandMacro(is.x + is.rx * 1.45, is.z) < I.SEA_Y - 1,
  snow: +I.snowW(is.x, is.z).toFixed(3),
}));

// 3. Snow is a whole big northern area (not a tiny dusting on a peak), and NOT on Numeria Island
out.snowArea = [
  I.snowW(-200, 2450),
  I.snowW(-800, 2600),
  I.snowW(500, 2500),
  I.snowW(-200, 3200),
];
out.duskspireSnow = I.snowW(D.DUSKSPIRE.x, D.DUSKSPIRE.z);

// 4. Blocking little mountain ridges rise sharply with a walkable pass
out.stonetoothPeak = I.islandMacro(3220, -610);
out.stonetoothPass = I.islandMacro(3180, -110);
out.ironbarkPeak = I.islandMacro(-2520, 480);

// 5. Duskspire Keep covers almost all of Numeria Island, has solid walls, open gatehouse, Great Hall door, and purple ghostly spear guards
out.dusk = {
  coverageX: +(D.DUSKSPIRE.wallHalfX / I.NAMED_ISLANDS[0].rx).toFixed(2),
  northWallBlocked: !!D.collideDuskspireCastle(D.DUSKSPIRE.x, D.DUSKSPIRE.z + D.DUSKSPIRE.wallHalfZ),
  gateOpen: D.collideDuskspireCastle(D.DUSKSPIRE.x - D.DUSKSPIRE.wallHalfX, D.DUSKSPIRE.z) === null,
  kiteOver: D.collideDuskspireCastle(D.DUSKSPIRE.x, D.DUSKSPIRE.z, D.DUSKSPIRE.y + 30) === null,
  doorNear: D.nearDuskspireDoor(D.DUSKSPIRE.doorX, D.DUSKSPIRE.doorZ),
  guardCount: D.GHOST_GUARD_SPOTS.length,
};

// Test guard combat -> fall over -> purple cloud + boom!
const guards = D.createGhostGuards();
const g0 = guards[0];
const spot0 = D.GHOST_GUARD_SPOTS[0];
D.damageGhostGuard(g0, g0.x - 2, g0.z, 1); g0.hitCd = 0;
D.damageGhostGuard(g0, g0.x - 2, g0.z, 1); g0.hitCd = 0;
D.damageGhostGuard(g0, g0.x - 2, g0.z, 1);
const fell = g0.phase === "fall";
let boomed = false;
for (let k = 0; k < 20; k++) {
  D.stepGhostGuard(g0, spot0, 0, 0, false, 0.05);
  if (g0.boomPending) boomed = true;
}
const clouded = g0.phase === "cloud" || g0.phase === "gone";
for (let k = 0; k < 30; k++) D.stepGhostGuard(g0, spot0, 0, 0, false, 0.05);
out.guardDeath = { fell, boomed, clouded, gone: g0.phase === "gone" };

// 6. Alderhaven Big Village: 1 hotel (only inn), 3 snack stands, boys playing catch, 2 original Numeria games, no Wingfeather/Pip/white-hair
const innCount = A.ALDERHAVEN_BUILDINGS.filter((b) => b.kind === "inn").length;
const snackCount = A.ALDERHAVEN_BUILDINGS.filter((b) => b.kind === "snack").length;
const allText = JSON.stringify({
  islands: I.NAMED_ISLANDS,
  ways: W.WAYSTONES,
  buildings: A.ALDERHAVEN_BUILDINGS,
  npcs: A.ALDERHAVEN_NPCS,
  games: A.ALDERHAVEN_GAMES,
}).toLowerCase();
out.alder = {
  innCount,
  snackCount,
  npcCount: A.ALDERHAVEN_NPCS.length,
  catchBoys: A.ALDERHAVEN_NPCS.filter((n) => n.role === "catch").length,
  starpeg: A.ALDERHAVEN_NPCS.filter((n) => n.role === "starpeg").length,
  pebbleRoll: A.ALDERHAVEN_NPCS.filter((n) => n.role === "pebbleRoll").length,
  innBlocked: !!A.collideAlderhaven(A.ALDERHAVEN_INN.x, A.ALDERHAVEN_INN.z),
  hasGlipwood: allText.includes("glipwood"),
  hasWingfeather: allText.includes("wingfeather") || allText.includes("skree") || allText.includes("aerwiar") || allText.includes("anniera"),
  hasWhiteHair: allText.includes("white hair"),
};

// 7. Spoiler-free world map markers
const mk = M.mapMarkers({ "way:duskspire": 1, "way:alderhaven": 1 }, { x: 0, z: 0, yaw: 0 });
out.mapText = JSON.stringify(mk).toLowerCase();
out.pass2 = {
  chains: I.ISLAND_CHAINS.length,
  ferries: D.SOUND_FERRIES.length,
  ferryNear: !!D.nearSoundFerry(D.SOUND_FERRIES[0].x, D.SOUND_FERRIES[0].z),
  innAct: A.alderhavenInteract(A.ALDERHAVEN_INN.x, A.ALDERHAVEN_INN.z - A.ALDERHAVEN_INN.hz - 1.5)?.kind,
  starAct: A.alderhavenInteract(A.ALDERHAVEN_GAMES.starpeg.courtX, A.ALDERHAVEN_GAMES.starpeg.courtZ)?.kind,
  rollAct: A.alderhavenInteract(A.ALDERHAVEN_GAMES.pebbleRoll.laneX, A.ALDERHAVEN_GAMES.pebbleRoll.laneZ)?.kind,
};

out.bookIsland = {
  place: (await import("./src/game/world3d/island/placeNames.ts")).placeAt(D.DUSKSPIRE.x, D.DUSKSPIRE.z),
  way: W.WAYSTONES.find((w) => w.id === "duskspire"),
  marker: mk.find((m) => m.x === 1858 && m.z === -220),
  ferries: D.SOUND_FERRIES.filter((f) => f.id === "ferry-west-sound" || f.id === "ferry-alderhaven"),
};

console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 1 << 24,
});
const R = JSON.parse(raw.trim().split("\n").pop());

test("NUM-162: land on the left, navigable Middle Sound water through the middle, more land on the right", () => {
  assert.equal(R.westLand, true);
  assert.equal(R.middleWaterNorth, true);
  assert.equal(R.middleWaterSouth, true);
  assert.equal(R.middleNavigable, true);
  assert.equal(R.eastLand, true);
});

test("NUM-162: five original named islands surrounded by real sea", () => {
  assert.equal(R.islands.length, 5);
  for (const is of R.islands) {
    assert.ok(is.centerY > 0, is.name + " center above sea");
    assert.equal(is.westSea, true, is.name + " sea on west");
    assert.equal(is.eastSea, true, is.name + " sea on east");
  }
});

test("NUM-162: snow is a whole northern area, and Numeria Island is NOT a snow island", () => {
  for (const w of R.snowArea) assert.ok(w > 0.7, "deep snow across northern region: " + w);
  assert.equal(R.duskspireSnow, 0, "Numeria Island has zero snow");
});

test("NUM-162: blocking little mountain ridges rise sharply with a walkable pass", () => {
  assert.ok(R.stonetoothPeak > 75, "Stonetooth Ridge peak " + R.stonetoothPeak);
  assert.ok(R.stonetoothPass < 30, "Stonetooth Pass stays low " + R.stonetoothPass);
  assert.ok(R.ironbarkPeak > 70, "Ironbark Crags peak " + R.ironbarkPeak);
});

test("NUM-162: Duskspire Keep covers almost all of Numeria Island with purple ghostly spear guards", () => {
  assert.ok(R.dusk.coverageX >= 0.45, "castle covers most of the small island");
  assert.equal(R.dusk.northWallBlocked, true);
  assert.equal(R.dusk.gateOpen, true);
  assert.equal(R.dusk.kiteOver, true);
  assert.equal(R.dusk.doorNear, true);
  assert.equal(R.dusk.guardCount, 6);
  assert.deepEqual(R.guardDeath, { fell: true, boomed: true, clouded: true, gone: true });
});

test("NUM-162: Alderhaven big village has 1 inn, 3 snack stands, catch boys, 2 Numeria games, and original names", () => {
  assert.equal(R.alder.innCount, 1);
  assert.equal(R.alder.snackCount, 3);
  assert.equal(R.alder.catchBoys, 2);
  assert.equal(R.alder.starpeg, 2);
  assert.equal(R.alder.pebbleRoll, 2);
  assert.equal(R.alder.innBlocked, true);
  assert.equal(R.alder.hasGlipwood, false);
  assert.equal(R.alder.hasWingfeather, false);
  assert.equal(R.alder.hasWhiteHair, false);
});

test("NUM-162: world map markers stay spoiler-free", () => {
  for (const bad of ["dungeon", "boss", "malverak", "castle", "keep"]) {
    assert.equal(R.mapText.includes(bad), false, bad);
  }
});

test("NUM-162 Pass 2: coastal island chains, Middle Sound ferries, keep-hall exit return, and interactive Alderhaven inn/games", async () => {
  const { readFileSync } = await import("node:fs");
  const wc = readFileSync(root + "src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /duskspireReturn = true/);
  assert.match(wc, /hut\.id === "keep-hall" && duskspireReturn/);
  assert.match(wc, /nearSoundFerry/);
  assert.match(wc, /alderhavenInteract/);
  assert.ok(R.pass2.chains >= 6, "coastal island chains exist");
  assert.equal(R.pass2.ferries, 3);
  assert.equal(R.pass2.ferryNear, true);
  assert.equal(R.pass2.innAct, "inn");
  assert.equal(R.pass2.starAct, "starpeg");
  assert.equal(R.pass2.rollAct, "pebbleRoll");
});

test("NUM-235: the castle island is named Numeria Island on the map, area titles, and ferries", async () => {
  const { readFileSync } = await import("node:fs");
  const island = R.islands.find((is) => is.kind === undefined && is.id === "duskspire");
  assert.equal(island.name, "Numeria Island");
  assert.equal(R.bookIsland.way.name, "Numeria Island");
  assert.equal(R.bookIsland.place.name, "Numeria Island");
  assert.equal(R.bookIsland.place.id, "duskspire");
  assert.equal(R.bookIsland.marker.name, "Numeria Island");
  assert.equal(R.bookIsland.ferries.length, 2);
  for (const f of R.bookIsland.ferries) {
    assert.equal(f.label, "Sail to Numeria Island");
    assert.equal(f.destName, "Numeria Island");
  }
  const map = readFileSync(root + "src/game/components/WorldMapScreen.tsx", "utf8");
  assert.match(map, /NAMED_ISLANDS\.map\(\(is\) => \(\{ text: is\.name/);
  for (const file of ["src/game/world3d/island/waystoneRules.ts", "src/game/world3d/island/islandShape.ts", "src/game/world3d/duskspireCastleRules.ts"]) {
    assert.doesNotMatch(readFileSync(root + file, "utf8"), /Duskspire Isle/);
  }
});
