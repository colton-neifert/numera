// Run 390 LIGHT: Light is a real C-skill, the meter refills smoothly, and the Mossy Hollow root mouth
// stays dark until a nearby Light parts the veil. That is the only walk-in way onward.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "light-"));
writeFileSync(
  join(dir, "g.mjs"),
  ts.transpileModule(readFileSync("src/game/world3d/lightRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText,
);
const L = await import(pathToFileURL(join(dir, "g.mjs")).href);

const buttons = readFileSync("src/game/cButtons.ts", "utf8");
const skills = readFileSync("src/game/skills.ts", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const roots = readFileSync("src/game/world3d/rootArch.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");

test("Run 390: Light is appended to C items so old save slot codes stay put", () => {
  const m = buttons.match(/export const C_ITEMS = \[([^\]]+)\]/);
  assert.ok(m, "C_ITEMS list");
  const items = m[1].split(",").map((s) => s.replace(/["'\s]/g, "")).filter(Boolean);
  assert.equal(items.indexOf("freeze"), 10, "freeze stays the 11th item (code 11)");
  assert.equal(items.indexOf("grow"), 11, "grow stays the 12th item (code 12)");
  assert.equal(items.indexOf("light"), 12, "light stays the 13th item (code 13)");
  assert.equal(items.at(-1), "spark");
});

test("Run 390: the island root mouth stays dark until Light parts the veil", () => {
  const mouth = L.lightMouth();
  assert.ok(Math.abs(mouth.x - 59.8) < 0.01 && Math.abs(mouth.z - -225) < 0.01, "matches the Mossy Hollow east wall");
  assert.equal(L.lightWayOpen({}, []), false);
  assert.equal(L.lightWayOpen({ [L.lightQuestKey()]: 0 }, []), false);
  assert.equal(L.lightWayOpen({ [L.lightQuestKey()]: 1 }, []), true);
  assert.equal(L.lightWayOpen({}, ["cavern"]), true, "already finished that path stays open");
  const mid = { id: L.LIGHT_SITE_ID, x: mouth.x, z: mouth.z, y: 0, t: L.LIGHT_CAST_S * 0.4 };
  assert.equal(L.lightWayOpen({}, [], mid), false);
  assert.equal(L.lightWayOpen({}, [], { ...mid, t: L.LIGHT_CAST_S }), true);
  assert.match(roots, /lightWayOpen\(/);
  assert.match(canvas, /<LightMagic \/>/);
});

test("Run 390: Light only spends at a dark mouth in reach", () => {
  const site = L.lightMouth();
  const base = { hasMagic: true, knows: true, mp: 1, x: site.x, z: site.z, site, quests: {}, cleared: [] };
  assert.equal(L.canCastLight(base).ok, true);
  assert.equal(L.canCastLight({ ...base, hasMagic: false }).reason, "no-magic");
  assert.equal(L.canCastLight({ ...base, knows: false }).reason, "unknown");
  assert.equal(L.canCastLight({ ...base, mp: 0.2 }).reason, "empty");
  assert.equal(L.canCastLight({ ...base, x: site.x + 40, z: site.z }).reason, "no-site");
  assert.equal(L.canCastLight({ ...base, quests: { [L.lightQuestKey()]: 1 } }).reason, "lit");
  assert.equal(L.canCastLight({ ...base, cleared: ["cavern"] }).reason, "lit");
});

test("Run 390: the magic meter refills smoothly, and Light uses it", () => {
  const a = L.refillMp(0, 0);
  const b = L.refillMp(0, 10);
  const c = L.refillMp(0, 20);
  const d = L.refillMp(0, 40);
  const e = L.refillMp(0, 80);
  assert.equal(a, 0);
  assert.ok(b > a && c > b && d > c, "steady rise");
  assert.ok(Math.abs(b * 2 - c) < 1e-9, "linear in time");
  assert.equal(d, 1);
  assert.equal(e, 1, "clamped");
  assert.match(skills, /light: \{ name: "Light"/);
  assert.match(skills, /live\.mp = Math\.min\(1, \(live\.mp \?\? 0\) \+ dt \/ MAGIC_REFILL_S\)/);
  assert.match(skills, /id === "light"/);
});

test("Run 390: Light casting pose bows and reaches FORWARD on a -z facing hero", () => {
  assert.ok(L.LIGHT_POSE.torso < 0, "torso pitch is forward");
  assert.ok(L.LIGHT_POSE.root < 0, "root pitch is forward");
  assert.ok(L.LIGHT_POSE.arm > 0, "arms reach in front");
  assert.equal(L.lightCastPose(0), 0);
  assert.equal(L.lightCastPose(L.LIGHT_CAST_S + 0.4), 0);
  const mid = L.lightCastPose(L.LIGHT_CAST_S * 0.5);
  assert.ok(mid > 0.98 && mid <= 1, `hold ${mid}`);
  assert.match(actors, /lightCastPose\(live\.lightCast\.t\)/);
  assert.match(actors, /LIGHT_POSE\.torso/);
  assert.match(actors, /LIGHT_POSE\.arm/);
});
