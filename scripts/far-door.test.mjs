// Run 235: Far Tower high door (pure helpers in farDoor.ts) + wiring checks (ring, cine whitelist, hints, mount).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "fd-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "templePlan.mjs"), tx("src/game/templePlan.ts"));
writeFileSync(join(dir, "farDoor.mjs"), tx("src/game/world3d/farDoor.ts").replace(/from "\.\.\/templePlan"/g, 'from "./templePlan.mjs"'));
const F = await import(pathToFileURL(join(dir, "farDoor.mjs")).href);
const ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];
const read = (p) => readFileSync(p, "utf8");

test("marks: one per plan temple; dropped temples don't count", () => {
  assert.equal(F.marksLit([]), 0);
  assert.equal(F.marksLit(["grove", "cavern", "lake"]), 3);
  assert.equal(F.marksLit(["waste", "keep", "fen", "hollow", "vault", "echo", "arena"]), 0);
  for (let i = 0; i < 8; i++) assert.equal(F.doorOpens(ORDER.slice(0, i)), false);
  assert.equal(F.doorOpens(ORDER), true);
  assert.equal(F.doorOpens([...ORDER].reverse()), true);
});

test("lines are short and kid-readable", () => {
  for (let i = 0; i <= 8; i++) {
    const l = F.farDoorLines(ORDER.slice(0, i));
    assert.ok(l.bubble.length <= 30, l.bubble);
    assert.ok(l.hint.length < 140, l.hint);
    if (i < 8) assert.match(l.bubble, new RegExp(`^Locked! ${i} of 8 marks glow\\.$`));
    else assert.equal(l.bubble, "All 8 marks glow! It opens!");
  }
  for (const a of [true, false]) for (const b of [true, false]) assert.ok(F.farDoorNearHint(a, b).length < 100);
});

test("geometry: ring outside the tower solid and in hook range of the door-side ground", () => {
  const ring = F.doorWorld(F.FD_RING_TARGET_R);
  const dr = Math.hypot(ring.x - F.FD_TOWER.x, ring.z - F.FD_TOWER.z);
  assert.ok(dr > 9.8, `ring target r ${dr}`);
  const stand = F.doorWorld(19);
  assert.ok(Math.hypot(stand.x - ring.x, stand.z - ring.z) < 22);
  // the door sits on the balcony, in front of the wall
  assert.ok(F.FD_BALCONY.r > F.wallR(F.FD_BALCONY.y));
  assert.ok(F.FD_RING_Y > F.FD_LOOK.bottom + F.FD_LOOK.height);
});

test("cutscene timing and skip", () => {
  const T = F.FD_TIMING;
  assert.ok(T.lift < T.line && T.line < T.drop && T.drop < T.end);
  assert.ok(T.end < 10);
  assert.equal(F.canSkipFarDoor(0.2), false);
  assert.equal(F.canSkipFarDoor(1), true);
  assert.equal(F.fdU(-1, 0, 1), 0);
  assert.equal(F.fdU(5, 0, 1), 1);
});

test("wiring: mounted, ring hooked, cine whitelisted, hints allowed, only new flags", () => {
  assert.match(read("src/game/world3d/meadowArt.tsx"), /<FarDoor\b/);
  const art = read("src/game/world3d/farDoorArt.tsx");
  assert.match(art, /setFieldRing\(\{ id: "farDoor"/);
  assert.match(art, /setQuest\(FD_SEEN_QUEST, 1\)/);
  assert.doesNotMatch(art, /sapphire/i);
  const hook = read("src/game/world3d/hookshot.tsx");
  assert.match(hook, /export function setFieldRing/);
  assert.match(hook, /onHit\(\)/);
  assert.match(read("src/game/world3d/waystone.tsx"), /"fardoor"/);
  assert.match(read("src/game/world3d/live.ts"), /"fardoor"/);
  const comp = read("src/game/companion.ts");
  assert.match(comp, /Run 235 Far Tower high door/);
  assert.equal(F.FD_SEEN_QUEST, "farDoorSeen");
  assert.equal(F.FD_OPEN_QUEST, "farDoorOpen");
});
