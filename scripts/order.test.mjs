// Brief 20 phase 2: jewel temple order (pure): Fire (crater) -> Water (marsh) -> Forest (cavern); old saves keep working.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "order-"));
writeFileSync(join(dir, "o.mjs"), ts.transpileModule(readFileSync("src/game/order.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const o = await import(pathToFileURL(join(dir, "o.mjs")).href);
const open = (cleared, q = {}) => o.JEWEL_ORDER.filter((w) => o.jewelOpen(w, cleared, q));

test("order is Fire, Water, Forest", () => {
  assert.deepEqual([...o.JEWEL_ORDER], ["crater", "marsh", "cavern"]);
});

test("fresh save: only Fire is open (Water and Forest are hidden)", () => {
  assert.deepEqual(open([]), o.FIRE_NEEDS_WAYSTONE ? [] : ["crater"]);
  assert.deepEqual(open([], { wayMet: 1 }), ["crater"]);
  assert.equal(o.nextJewelTemple([]), "crater");
  assert.equal(o.mapTemple([], { wayMet: 1 }), "crater");
});

test("each cleared temple opens the next, one at a time", () => {
  assert.deepEqual(open(["crater"]), ["crater", "marsh"]);
  assert.deepEqual(open(["crater", "marsh"]), ["crater", "marsh", "cavern"]);
  assert.equal(o.nextJewelTemple(["crater"]), "marsh");
  assert.equal(o.mapTemple(["crater"], {}), "marsh");
  assert.equal(o.nextJewelTemple(["crater", "marsh", "cavern"]), null);
  assert.equal(o.mapTemple(["crater", "marsh", "cavern"], {}), null);
});

test("old save that cleared Sun Hollow first keeps it open; Fire open; Water waits for Fire", () => {
  const c = ["meadow", "cavern"];
  assert.ok(o.jewelOpen("cavern", c, { wayMet: 1 }));
  assert.ok(o.jewelOpen("crater", c, { wayMet: 1 }));
  assert.ok(!o.jewelOpen("marsh", c, { wayMet: 1 }));
  assert.equal(o.nextJewelTemple(c), "crater");
});

test("old save with Water cleared but not Fire: Water stays enterable, Forest opens", () => {
  const c = ["marsh"];
  assert.ok(o.jewelOpen("marsh", c, {}));
  assert.ok(o.jewelOpen("cavern", c, {}));
  assert.equal(o.nextJewelTemple(c), "crater");
});

test("heard_ flags open a temple early; heard() follows cleared", () => {
  assert.ok(o.jewelOpen("marsh", [], { heard_marsh: 1 }));
  assert.ok(o.heard("marsh", ["crater"], {}));
  assert.ok(!o.heard("cavern", ["crater"], {}));
  assert.ok(o.heard("cavern", ["crater", "marsh"], {}));
  assert.ok(o.isJewelWorld("crater") && !o.isJewelWorld("grove"));
});

test("store, content and village use the new order (source check)", () => {
  const store = readFileSync("src/game/store.ts", "utf8");
  assert.match(store, /isJewelWorld\(world\)\) return jewelOpen/);
  const content = readFileSync("src/game/content.ts", "utf8");
  assert.match(content, /FIRST_ARC: WorldId\[\] = \["meadow", "crater", "marsh", "cavern", "keep"\]/);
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

test("phase 8: the water reveal waits for Garrow's talk after the ride up", () => {
  // fresh path: fell (wayMet 2), rode the lift up (crater cleared) -> not yet revealed; talk due
  assert.equal(o.marshRevealed(["crater"], { wayMet: 2 }), false);
  assert.equal(o.riseTalkDue({ ruby: true }, ["crater"], { wayMet: 2 }), true);
  // Garrow's talk: wayMet 3 + heard_marsh
  assert.equal(o.marshRevealed(["crater"], { wayMet: 3, heard_marsh: 1 }), true);
  assert.equal(o.riseTalkDue({ ruby: true }, ["crater"], { wayMet: 3, heard_marsh: 1 }), false);
  // old saves that cleared Fire the old way count as told
  assert.equal(o.marshRevealed(["crater"], {}), true);
  assert.equal(o.marshRevealed(["crater"], { wayMet: 1 }), true);
  assert.equal(o.marshRevealed(["cavern", "crater", "marsh"], {}), true);
  // nothing cleared: hidden
  assert.equal(o.marshRevealed([], { wayMet: 2 }), false);
  assert.equal(o.riseTalkDue({}, [], { wayMet: 2 }), false);
});

test("phase 9a: sealed in the Reed Crypt until it is cleared", () => {
  assert.equal(o.sealedIn("marsh", ["crater"]), o.MARSH_BY_POND);
  assert.equal(o.sealedIn("marsh", ["crater", "marsh"]), false);
  assert.equal(o.sealedIn("crater", []), o.FIRE_NEEDS_WAYSTONE);
  assert.equal(o.sealedIn("cavern", []), o.FOREST_BY_ROOTS); // phase 11: sealed even before Water, once FOREST_BY_ROOTS
});

test("phase 11: forest reveal waits for Garrow's third talk after Water", () => {
  assert.equal(o.cavernRevealed(["marsh"], {}, { sapphire: true }), false); // talk due
  assert.equal(o.forestTalkDue({ sapphire: true }, ["marsh"], {}), true);
  assert.equal(o.cavernRevealed(["marsh"], { heard_cavern: 1 }, { sapphire: true }), true);
  assert.equal(o.forestTalkDue({ sapphire: true }, ["marsh"], { heard_cavern: 1 }), false);
  assert.equal(o.cavernRevealed(["marsh", "cavern"], {}, { sapphire: true, emerald: true }), true);
  // old save / no gems arg: marsh cleared counts as revealed
  assert.equal(o.cavernRevealed(["marsh"], {}), true);
  assert.equal(o.cavernRevealed([], {}), false);
});

test("phase 13 old-save matrix: field open / dungeons shut until Waystone; bombRock crag gone; no sealed entrance renders", () => {
  // Case 2: old save, nothing cleared, standing in the field — Fire shut until wayMet; Water/Forest shut.
  assert.deepEqual(open([]), []);
  assert.deepEqual(open([], { wayMet: 0 }), []);
  assert.ok(!o.jewelOpen("crater", [], {}));
  assert.ok(!o.jewelOpen("marsh", [], {}));
  assert.ok(!o.jewelOpen("cavern", [], {}));
  // After meeting Garrow: Fire opens, others still shut
  assert.deepEqual(open([], { wayMet: 1 }), ["crater"]);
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
