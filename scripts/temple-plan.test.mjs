// Run 234: Payton's 8-temple plan (docs/temple-plan.md) - order gate + old-save migration (pure).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "tp8-"));
writeFileSync(join(dir, "t.mjs"), ts.transpileModule(readFileSync("src/game/templePlan.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const T = await import(pathToFileURL(join(dir, "t.mjs")).href);
const ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];
const DROPPED = ["waste", "keep", "fen", "hollow", "vault", "echo"];
const openList = (c, q = {}) => T.TEMPLE_ORDER.filter((w) => T.templeOpen(w, c, q));

test("Payton's order, names, tools and bosses", () => {
  assert.deepEqual([...T.TEMPLE_ORDER], ORDER);
  assert.equal(T.TEMPLE_COUNT, 8);
  assert.deepEqual([...T.DROPPED_TEMPLES].sort(), [...DROPPED].sort());
  assert.equal(T.TEMPLE_NAME.grove, "Green Forest");
  assert.equal(T.TEMPLE_NAME.spire, "Clock Tower");
  assert.ok(T.TEMPLE_TOOLS.ridge.includes("Grappling Hook"));
  assert.equal(T.TEMPLE_BOSS.grave, "Silly Skeleton King");
  assert.equal(T.TEMPLE_BOSS.spire, "Giant Robot Owl");
  for (const w of ORDER) assert.ok(T.TEMPLE_WHERE[w].length > 10 && T.TEMPLE_WHERE[w].length < 100, w);
});

test("new game: one after another", () => {
  assert.deepEqual(openList([]), ["grove"]);
  let c = [];
  for (let i = 0; i < ORDER.length; i++) {
    assert.equal(T.nextTemple(c), ORDER[i]);
    assert.deepEqual(openList(c), ORDER.slice(0, i + 1));
    c = [...c, ORDER[i]];
  }
  assert.equal(T.nextTemple(c), null);
  assert.ok(T.allTemplesDone(c));
  assert.equal(T.templesCleared(c), 8);
  // dropped temples and the arena are never plan temples
  for (const w of [...DROPPED, "arena", "meadow"]) assert.equal(T.templeOpen(w, [], {}), false);
});

test("migration: fresh / empty save", () => {
  const q = T.migrateTemplePlan8([], {}, {});
  assert.equal(q.templePlan8, 1);
  assert.equal(q.tp8Unlock, undefined);
  assert.equal(q.foundPip, undefined);
  assert.deepEqual(openList([], q), ["grove"]);
  // missing / null fields never throw
  assert.equal(T.migrateTemplePlan8(undefined, undefined, undefined).templePlan8, 1);
});

test("migration runs once and never removes anything", () => {
  const q0 = { ash: 5, wayMet: 3, heard_marsh: 1, rp_crater: 1 };
  const q1 = T.migrateTemplePlan8(["crater"], q0, { ruby: true });
  for (const [k, v] of Object.entries(q0)) assert.equal(q1[k], v, k);
  assert.equal(q1.templePlan8, 1);
  const q2 = T.migrateTemplePlan8(["crater", "marsh", "cavern", "grove"], q1, {});
  assert.equal(q2, q1); // already migrated: untouched (same object)
});

test("migration: kept + dropped clears count as story credit, min(8)", () => {
  // Old Brief-20 save: Fire, Water, Sun, Castle done (3 kept + 1 dropped = 4) -> Cinder Pit index 4 reachable.
  const c = ["meadow", "crater", "marsh", "cavern", "keep"];
  const q = T.migrateTemplePlan8(c, { wayMet: 3 }, { ruby: true, sapphire: true, emerald: true });
  assert.equal(q.tp8Unlock, 4);
  // grove (0) and lake (2) open even though never cleared; crater/marsh/cavern stay cleared
  for (const w of ["grove", "cavern", "lake", "marsh", "crater"]) assert.ok(T.templeOpen(w, c, q), w);
  assert.ok(!T.templeOpen("ridge", c, q));
  assert.ok(T.templeOpen("grave", c, q)); // the one before it (Cinder Pit) is cleared
  // Old save that beat 11 old temples is not sent back to temple 1.
  const eleven = ["crater", "marsh", "cavern", "keep", "grove", "lake", "grave", "waste", "echo", "ridge", "spire"];
  const q11 = T.migrateTemplePlan8(eleven, {}, {});
  assert.equal(q11.tp8Unlock, 7);
  assert.deepEqual(openList(eleven, q11), ORDER);
  assert.equal(T.nextTemple(["crater", "marsh", "cavern", "keep", "grove", "lake", "grave"]), "ridge");
  // Dropped pickups (touched, not cleared) also count.
  const qp = T.migrateTemplePlan8([], { rp_waste: 1, rp_echo: 1 }, {});
  assert.equal(qp.tp8Unlock, 2);
});

test("migration: any mix of worldsCleared loads and stays continuable", () => {
  const all = [...ORDER, ...DROPPED];
  // every subset of a representative 10-world pool (1024 saves)
  const pool = ["grove", "cavern", "lake", "marsh", "crater", "grave", "keep", "waste", "echo", "vault"];
  for (let mask = 0; mask < 1 << pool.length; mask++) {
    const c = pool.filter((_, i) => mask & (1 << i));
    const q = T.migrateTemplePlan8(c, { wayMet: mask & 1 ? 1 : 0 }, { ruby: c.includes("crater") });
    // kept clears stay cleared/open
    for (const w of c) if (ORDER.includes(w)) assert.ok(T.templeOpen(w, c, q), `${w} in ${c}`);
    // continuable: the next temple (if any) is open
    const nt = T.nextTemple(c);
    if (nt) assert.ok(T.templeOpen(nt, c, q), `next ${nt} shut for ${c}`);
    // Crown Cave beaten = Pip already found
    assert.equal(T.foundPip(q), c.includes("vault"));
  }
  // and with everything cleared
  const qa = T.migrateTemplePlan8(all, {}, {});
  assert.ok(T.foundPip(qa));
  assert.equal(T.nextTemple(all), null);
});

test("migration keeps doors that were already open the old way (legacy gate)", () => {
  // Met Garrow (Fire open the old way), nothing cleared: crater stays enterable.
  const q = T.migrateTemplePlan8([], { wayMet: 1 }, {});
  assert.equal(q.tp8_open_crater, 1);
  assert.ok(T.templeOpen("crater", [], q));
  // Told about water: marsh stays open.
  const q2 = T.migrateTemplePlan8(["crater"], { wayMet: 3, heard_marsh: 1 }, { ruby: true });
  assert.equal(q2.tp8_open_marsh, 1);
  // Old second arc: keep cleared -> grove open; grove cleared -> lake open (crater already cleared).
  assert.ok(T.legacyUnlocked("grove", ["keep"], {}, {}));
  assert.ok(T.legacyUnlocked("lake", ["keep", "grove", "crater"], {}, {}));
  assert.ok(!T.legacyUnlocked("ridge", ["keep"], {}, {}));
  assert.ok(T.legacyUnlocked("ridge", ["echo"], {}, {}));
  // A new game that meets Garrow early (after the cut) gets no legacy crater flag: migration already ran.
  const fresh = T.migrateTemplePlan8([], {}, {});
  const after = T.migrateTemplePlan8([], { ...fresh, wayMet: 1 }, {});
  assert.equal(after.tp8_open_crater, undefined);
  assert.ok(!T.templeOpen("crater", [], after));
});

test("pickup of Crown Cave also counts as Pip found (doc step 5)", () => {
  assert.ok(T.foundPip(T.migrateTemplePlan8([], { rp_vault: 1 }, {})));
  assert.ok(!T.foundPip(T.migrateTemplePlan8(["echo"], {}, {})));
});

test("wiring: saves, store and new files use the migration (source check)", () => {
  const saves = readFileSync("src/game/saves.ts", "utf8");
  assert.equal((saves.match(/migrateTemplePlan8\(data\.worldsCleared/g) ?? []).length, 2); // loadSlot + continueSlot
  assert.match(saves, /quests: \{ templePlan8: 1 \}/); // emptySave / new file
  const store = readFileSync("src/game/store.ts", "utf8");
  assert.match(store, /quests: migrateTemplePlan8\(p\.worldsCleared/); // persist merge
  assert.match(store, /quests: \{ templePlan8: 1 \}/);
  // Garrow's shaft cine waits for the Cinder Pit's turn; Sapphire is not woken by this pass.
  const way = readFileSync("src/game/world3d/waystone.tsx", "utf8");
  assert.match(way, /craterTurn\(g\.worldsCleared, g\.quests\)/);
  // No WorldId removed (old saves inside a dropped temple still load).
  const types = readFileSync("src/game/types.ts", "utf8");
  for (const w of DROPPED) assert.match(types, new RegExp(`"${w}"`));
});
