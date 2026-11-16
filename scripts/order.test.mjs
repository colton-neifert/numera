// Brief 20 phase 2 / run 234: jewel temple gates (pure). Run 234 moved WHEN they open to Payton's 8-temple order.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "order-"));
const tp = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
// Run 234: order.ts reads the 8-temple plan (templePlan.ts) for WHEN each jewel temple opens.
writeFileSync(join(dir, "templePlan.mjs"), tp("src/game/templePlan.ts"));
writeFileSync(join(dir, "o.mjs"), tp("src/game/order.ts").replace(/from "\.\/templePlan"/g, 'from "./templePlan.mjs"'));
const o = await import(pathToFileURL(join(dir, "o.mjs")).href);
const open = (cleared, q = {}) => o.JEWEL_ORDER.filter((w) => o.jewelOpen(w, cleared, q));

test("run 234: the jewel temples open on their turn in Payton's 8-temple order (Forest, Sun, Lake, Reed, Cinder)", () => {
  // Fresh save: none of the three jewel temples is open (Green Forest is first, and it is not a jewel temple).
  assert.deepEqual(open([]), []);
  assert.deepEqual(open([], { wayMet: 1 }), []); // meeting Garrow early does not open the shaft
  // Green Forest done -> Sun Hollow's roots open.
  assert.deepEqual(open(["grove"]), ["cavern"]);
  // + Sun Hollow + Blue Lake -> Reed Crypt (pond swirl).
  assert.deepEqual(open(["grove", "cavern", "lake"]), ["marsh", "cavern"]);
  // + Reed Crypt -> Cinder Pit, but only once Garrow has been met (his shaft is the only way in).
  const four = ["grove", "cavern", "lake", "marsh"];
  assert.ok(!o.jewelOpen("crater", four, {}));
  assert.ok(o.jewelOpen("crater", four, { wayMet: 1 }));
  assert.ok(o.craterTurn(four, {}));
  assert.ok(!o.craterTurn(["grove", "cavern", "lake"], {}));
  assert.ok(o.isJewelWorld("crater") && !o.isJewelWorld("grove"));
});

test("run 234: old saves keep their way in (tp8 flags / unlock index from the migration)", () => {
  // An old Brief-20 save that cleared Fire first (crater) and was told about water keeps both open.
  assert.ok(o.jewelOpen("crater", ["crater"], {}));
  assert.ok(o.jewelOpen("marsh", ["crater"], { tp8_open_marsh: 1 }));
  assert.ok(o.marshRevealed(["crater"], { tp8_open_marsh: 1 }));
  // Unlock index 4 (old save credited 4 steps) opens everything up to the Cinder Pit.
  assert.ok(o.cavernRevealed([], { tp8Unlock: 4 }));
  assert.ok(o.marshRevealed([], { tp8Unlock: 4 }));
  assert.ok(o.craterTurn([], { tp8Unlock: 4 }));
  assert.ok(!o.craterTurn([], { tp8Unlock: 3 }));
});

test("store, content and village use the plan order (source check)", () => {
  const store = readFileSync("src/game/store.ts", "utf8");
  assert.match(store, /isPlanTemple\(world\)/);
  assert.match(store, /migrateTemplePlan8/);
  const content = readFileSync("src/game/content.ts", "utf8");
  assert.match(content, /GEM_ORDER: GemId\[\] = \["ruby", "sapphire", "emerald"\]/);
  const village = readFileSync("src/game/world3d/village.tsx", "utf8");
  assert.doesNotMatch(village, /SealedCrag/);
  assert.doesNotMatch(village, /bombRock/);
});

test("phase 6/9a/11: sealed in uncleared jewel temples", () => {
  assert.equal(o.sealedIn("crater", []), true);
  assert.equal(o.sealedIn("crater", ["crater"]), false);
  assert.equal(o.sealedIn("marsh", ["marsh"]), false); // phase 9a seals the uncleared Reed Crypt too
  assert.equal(o.sealedIn("cavern", ["crater", "marsh"]), o.FOREST_BY_ROOTS); // phase 11
  assert.equal(o.sealedIn("cavern", ["crater", "marsh", "cavern"]), false);
});

test("phase 6: the Fire Temple is shorter and an old resume past its new back wall clamps to the last room", async () => {
  const d2 = mkdtempSync(join(tmpdir(), "layout-"));
  writeFileSync(join(d2, "l.mjs"), ts.transpileModule(readFileSync("src/game/world3d/dungeonLayout.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  const l = await import(pathToFileURL(join(d2, "l.mjs")).href);
  assert.ok(l.dungeonRoomCount("crater") < 14 && l.dungeonRoomCount("crater") >= 9);
  assert.equal(l.dungeonRoomCount("marsh"), 12);
  const last = l.roomZ(l.dungeonRoomCount("crater") - 1);
  // inside the shorter temple: untouched
  assert.deepEqual(l.clampResumeToRooms("crater", 6, l.roomZ(4)), { x: 6, z: l.roomZ(4) });
  // an old save in room 12 of the 14-room Cinder Pit: clamped into the last room
  const c = l.clampResumeToRooms("crater", 14, l.roomZ(12));
  assert.equal(c.x, 0);
  assert.ok(c.z > last - 8 && c.z < last + 20);
  // other temples keep their rooms
  assert.deepEqual(l.clampResumeToRooms("marsh", 3, l.roomZ(11)), { x: 3, z: l.roomZ(11) });
});

test("run 234: Garrow's old water / forest talks never fire out of order on the new trail", () => {
  // New order: Water (marsh) and Sun (cavern) are both done before Fire, so neither talk is due after the ride up.
  const five = ["grove", "cavern", "lake", "marsh", "crater"];
  assert.equal(o.riseTalkDue({ ruby: true, sapphire: true, emerald: true }, five, { wayMet: 2 }), false);
  assert.equal(o.forestTalkDue({ ruby: true, sapphire: true, emerald: true }, five, {}), false);
  assert.equal(o.marshRevealed([], {}), false);
  assert.equal(o.cavernRevealed([], {}), false);
  assert.equal(o.cavernRevealed(["grove"], {}), true);
});

test("phase 9a: sealed in the Reed Crypt until it is cleared", () => {
  assert.equal(o.sealedIn("marsh", ["crater"]), o.MARSH_BY_POND);
  assert.equal(o.sealedIn("marsh", ["crater", "marsh"]), false);
  assert.equal(o.sealedIn("crater", []), o.FIRE_NEEDS_WAYSTONE);
  assert.equal(o.sealedIn("cavern", []), o.FOREST_BY_ROOTS);
});

test("phase 13 old-save matrix: field open / dungeons shut until Waystone; bombRock crag gone; no sealed entrance renders", () => {
  // Case 2: old save, nothing cleared, standing in the field — Fire shut until wayMet; Water/Forest shut.
  assert.deepEqual(open([]), []);
  assert.deepEqual(open([], { wayMet: 0 }), []);
  assert.ok(!o.jewelOpen("crater", [], {}));
  assert.ok(!o.jewelOpen("marsh", [], {}));
  assert.ok(!o.jewelOpen("cavern", [], {}));
  // Run 234: meeting Garrow alone no longer opens Fire (it is 5th now); an old save keeps it via tp8_open_crater.
  assert.deepEqual(open([], { wayMet: 1 }), []);
  assert.deepEqual(open([], { wayMet: 1, tp8_open_crater: 1 }), ["crater"]);
  // Case 4: sealed crag / bombRock retired from the field (source); Fire needs the shaft
  assert.equal(o.FIRE_NEEDS_WAYSTONE, true);
  const village = readFileSync("src/game/world3d/village.tsx", "utf8");
  assert.doesNotMatch(village, /SealedCrag/);
  assert.doesNotMatch(village, /bombRock/);
  // Case: no sealed entrance renders — DungeonMouths only draws open mouths
  assert.match(village, /TEMPLE_GATES\.filter\(\(g\) => !noFieldArch\(g\.world\) && worldGateOpen/);
  assert.match(village, /SECRET_MOUTHS\.filter\(\(m\) => worldGateOpen/);
  assert.match(village, /ARC_MOUTHS\.filter\(\(g\) => worldGateOpen/);
  // Jewel temples have no field arches once their new entrances land
  assert.match(readFileSync("src/game/world3d/village.tsx", "utf8"), /noFieldArch/);
  const songs = readFileSync("src/game/songs.ts", "utf8");
  // Song of Storms no longer opens a crag into Fire
  assert.doesNotMatch(songs, /bombRock\s*=/);
});

test("phase 13 old-save: time skip untouched — Garrow uses his three-years line", () => {
  const dlg = readFileSync("src/game/dialogue.ts", "utf8");
  assert.match(dlg, /quests\?\.years \?\? 0\) >= 3 \? `There you are, \$\{name\}\. Three years/);
});

test("phase 13: owned temple chests pay rupees (source) and grantChestItem never re-grants", () => {
  const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(canvas, /chestItemAlreadyOwned\("bow"/);
  assert.match(canvas, /chestItemAlreadyOwned\("hook"/);
  assert.match(canvas, /OWNED_CHEST_RUPEES/);
  const puzzles = readFileSync("src/game/world3d/puzzles.ts", "utf8");
  // bow/sling/hook must NOT be short-circuited as already-looted solely for ownership (they pay instead)
  assert.doesNotMatch(puzzles, /ch\.item === "bow" && g\.hasBow/);
  assert.doesNotMatch(puzzles, /ch\.item === "hook" && \(g\.quests/);
});
