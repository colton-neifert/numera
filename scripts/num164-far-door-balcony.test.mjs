// NUM-164: the Far Tower high door can be tried from the balcony (walk into it / action button), unlit marks are dark,
// and online voice lets a player with the mic off still hear a friend.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "fd164-"));
const tx = (src) => ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "templePlan.mjs"), tx("src/game/templePlan.ts"));
writeFileSync(join(dir, "farDoor.mjs"), tx("src/game/world3d/farDoor.ts").replace(/from "\.\.\/templePlan"/g, 'from "./templePlan.mjs"'));
const F = await import(pathToFileURL(join(dir, "farDoor.mjs")).href);
const GY = 4.5;
const top = F.farBalconyTopY(GY);
const stand = { x: F.FD_TOWER.x + F.FD_STAND.x, z: F.FD_TOWER.z + F.FD_STAND.z };
const ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];

test("standing spot on the balcony is near the door, but not yet walked into it", () => {
  assert.equal(F.onBalconyNearFarDoor(stand.x, stand.z, top, GY), true);
  assert.equal(F.walkedIntoFarDoor(stand.x, stand.z), false);
});

test("walking in toward the door counts as trying it", () => {
  const inn = F.doorWorld(F.FD_BALCONY.r - 0.3);
  assert.equal(F.onBalconyNearFarDoor(inn.x, inn.z, top, GY), true);
  assert.equal(F.walkedIntoFarDoor(inn.x, inn.z), true);
});

test("on the ground below, or far away, the balcony door is not tried", () => {
  assert.equal(F.onBalconyNearFarDoor(stand.x, stand.z, GY, GY), false);
  const far = F.doorWorld(12);
  assert.equal(F.onBalconyNearFarDoor(far.x, far.z, top, GY), false);
});

test("door opens only with all 8; fewer gives a bubble with the count", () => {
  assert.equal(F.farDoorEnters(ORDER), true);
  assert.equal(F.farDoorEnters(ORDER.slice(0, 5)), false);
  assert.match(F.farDoorLines(ORDER.slice(0, 5)).bubble, /5 of 8/);
});

test("balcony try is wired: opens and enters with 8, bubble otherwise; unlit marks are dark", () => {
  const art = readFileSync("src/game/world3d/farDoorArt.tsx", "utf8");
  const fn = art.slice(art.indexOf("function BalconyDoorTry"), art.indexOf("export function FarDoor"));
  assert.match(fn, /consumeTalkOrSpare\(\)/);
  assert.match(fn, /walkedIntoFarDoor\(/);
  assert.match(fn, /roomWarp = \{ to: "tower"/);
  assert.match(fn, /farDoorLines\(cleared\)\.bubble/);
  assert.match(art, /<BalconyDoorTry \/>/);
  assert.match(art, /FD_MARK_OFF_DARK = "#1c1626"/);
  assert.doesNotMatch(art, /i < lit \? FD_LOOK\.markOn : FD_LOOK\.markOff/);
});

test("voice: listening does not need your own mic on", () => {
  const rules = readFileSync("src/game/online/onlineRules.ts", "utf8");
  assert.doesNotMatch(rules, /if \(!opts\.localMicOn \|\| !opts\.remoteMicOn/);
  const client = readFileSync("src/game/online/onlineClient.ts", "utf8");
  assert.doesNotMatch(client, /Only keep voice slots alive when both mics are on/);
  assert.match(client, /recvonly/);
  assert.match(client, /getUserMedia/);
});
