// Run 558: Fallen Stick backpack / Quick-Select picture, and Player 2's sword hitting camp soldiers in split screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "run558-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
for (const f of ["foeWeapons", "soldierDefs", "archerRules", "soldierBrain"]) writeFileSync(join(dir, f + ".mjs"), out("src/game/world3d/soldiers/" + f + ".ts"));
const { CAMPS } = await import(pathToFileURL(join(dir, "soldierDefs.mjs")).href);
const B = await import(pathToFileURL(join(dir, "soldierBrain.mjs")).href);

test("fallen stick: gear-fallen_stick has its own wooden twig picture, not the default steel sword", () => {
  const src = readFileSync("src/game/components/itemIcons76.ts", "utf8");
  assert.match(src, /case "fallen_stick": d = fallenStick96\(\); break;/);
  const fn = src.slice(src.indexOf("function fallenStick96"), src.indexOf("function gearDraw"));
  assert.ok(fn.includes("P_WOODP"), "stick is wood coloured");
  assert.ok(!/STEEL/.test(fn), "stick is not steel");
});

test("p2 soldiers: Soldiers.tsx feeds Player 2's slash to camp soldiers", () => {
  const src = readFileSync("src/game/world3d/soldiers/Soldiers.tsx", "utf8");
  assert.match(src, /splitCoop\.p2Slash/);
  assert.match(src, /hitSoldierFrom\(s, p2\.x, p2\.z/);
  assert.match(src, /if \(!e\.byP2\) wearHit\(\)/);
});

test("p2 soldiers: hitSoldierFrom damages a soldier and knocks it away from Player 2", () => {
  const camp = CAMPS.find((c) => c.id === "rb1");
  const s = B.makeSoldier(camp, 0, 1.3);
  s.st = "chase"; s.alerted = true; s.hitCool = 0;
  s.yaw = Math.PI; // facing away from Player 2 (Player 2 stands on -z side), so no shield block
  const hp0 = s.hp;
  const ev = B.hitSoldierFrom(s, s.x, s.z - 1.5, 1);
  assert.ok(ev.some((e) => e.k === "struck"), JSON.stringify(ev));
  assert.equal(s.hp, hp0 - 1);
  assert.ok(s.kz > 0, "knocked away from Player 2 (+z)");
  // hit cooldown: a second hit right away does nothing
  assert.equal(B.hitSoldierFrom(s, s.x, s.z - 1.5, 1).length, 0);
});

test("p2 soldiers: a killing hit fells the soldier; dead soldiers take no more hits", () => {
  const camp = CAMPS.find((c) => c.id === "rb1");
  const s = B.makeSoldier(camp, 0, 1.3);
  s.st = "chase"; s.alerted = true; s.hitCool = 0; s.yaw = Math.PI; s.hp = 1;
  const ev = B.hitSoldierFrom(s, s.x, s.z - 1.5, 1);
  assert.ok(ev.some((e) => e.k === "died"), JSON.stringify(ev));
  assert.ok(B.isDead(s));
  assert.equal(B.hitSoldierFrom(s, s.x, s.z - 1.5, 1).length, 0);
});
