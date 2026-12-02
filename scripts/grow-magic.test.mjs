// Run 389 GROW: Grow is a real C-skill, the meter refills smoothly, and the quiet crack stays shut
// until a nearby Grow wakes the wilted thicket into a living arch.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "grow-"));
writeFileSync(
  join(dir, "g.mjs"),
  ts.transpileModule(readFileSync("src/game/world3d/growRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText,
);
const G = await import(pathToFileURL(join(dir, "g.mjs")).href);

const buttons = readFileSync("src/game/cButtons.ts", "utf8");
const skills = readFileSync("src/game/skills.ts", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");

test("Run 389: Grow is appended to C items so old save slot codes stay put", () => {
  const m = buttons.match(/export const C_ITEMS = \[([^\]]+)\]/);
  assert.ok(m, "C_ITEMS list");
  const items = m[1].split(",").map((s) => s.replace(/["'\s]/g, "")).filter(Boolean);
  assert.equal(items.indexOf("freeze"), 10, "freeze stays the 11th item (code 11)");
  assert.equal(items.indexOf("grow"), 11, "grow is the 12th item (code 12)");
  assert.ok(items.indexOf("grow") < items.length, "grow stays appended, not inserted");
});

test("Run 389: the quiet crack is blocked until Grow wakes the arch", () => {
  const site = G.GROW_SITES.find((s) => s.id === "grove-arch");
  assert.ok(site, "grove-arch site");
  assert.ok(Math.hypot(site.x - G.GROVE_MOUTH.x, site.z - G.GROVE_MOUTH.z) > 1.2, "thicket sits in front of the crack");
  assert.equal(G.groveWayOpen({}), false);
  assert.equal(G.groveWayOpen({ [G.growQuestKey("grove-arch")]: 0 }), false);
  assert.equal(G.groveWayOpen({ [G.growQuestKey("grove-arch")]: 1 }), true);
  const mid = { id: "grove-arch", x: site.x, z: site.z, y: 0, t: G.GROW_CAST_S * 0.4 };
  assert.equal(G.groveWayOpen({}, mid), false);
  const almost = { ...mid, t: G.GROW_CAST_S };
  assert.equal(G.groveWayOpen({}, almost), true);
  const asleep = G.thicketSolids(0);
  assert.equal(asleep.length, 1);
  assert.ok(asleep[0].r >= 1.5, "wilted thicket is a fat block");
  const open = G.thicketSolids(1);
  assert.equal(open.length, 2, "grown arch keeps two side stems");
  assert.ok(open.every((s) => s.r < 1), "the middle of the way is clear");
});

test("Run 389: Grow only spends at a sleeping plant in reach", () => {
  const site = G.GROW_SITES[0];
  const base = { hasMagic: true, knows: true, mp: 1, x: site.x, z: site.z, quests: {} };
  assert.equal(G.canCastGrow(base).ok, true);
  assert.equal(G.canCastGrow({ ...base, hasMagic: false }).reason, "no-magic");
  assert.equal(G.canCastGrow({ ...base, knows: false }).reason, "unknown");
  assert.equal(G.canCastGrow({ ...base, mp: 0.2 }).reason, "empty");
  assert.equal(G.canCastGrow({ ...base, x: site.x + 40, z: site.z }).reason, "no-site");
  assert.equal(G.canCastGrow({ ...base, quests: { [G.growQuestKey(site.id)]: 1 } }).reason, "grown");
});

test("Run 389: the magic meter refills smoothly, and Grow uses it", () => {
  const a = G.refillMp(0, 0);
  const b = G.refillMp(0, 10);
  const c = G.refillMp(0, 20);
  const d = G.refillMp(0, 40);
  const e = G.refillMp(0, 80);
  assert.equal(a, 0);
  assert.ok(b > a && c > b && d > c, "steady rise");
  assert.ok(Math.abs(b * 2 - c) < 1e-9, "linear in time");
  assert.equal(d, 1);
  assert.equal(e, 1, "clamped");
  assert.match(skills, /grow: \{ name: "Grow"/);
  assert.match(skills, /live\.mp = Math\.min\(1, \(live\.mp \?\? 0\) \+ dt \/ MAGIC_REFILL_S\)/);
  assert.match(skills, /id === "grow"/);
  assert.match(canvas, /groveWayOpen\(st\.quests, live\.growCast\)/);
  assert.match(canvas, /<GrowMagic \/>/);
});

test("Run 389: Grow progress eases out and finishes in a short cast", () => {
  assert.equal(G.growProgress(0), 0);
  assert.equal(G.growProgress(G.GROW_CAST_S), 1);
  assert.ok(G.GROW_CAST_S >= 0.8 && G.GROW_CAST_S <= 1.6);
  const mid = G.growProgress(G.GROW_CAST_S / 2);
  assert.ok(mid > 0.7 && mid < 1, `ease-out mid ${mid}`);
  assert.ok(G.growProgress(G.GROW_CAST_S * 0.25) < mid);
});

test("Run 389: a grown arch keeps leaves and flowers out of the doorway", () => {
  const awake = G.archLeafSpots(1);
  assert.ok(awake.some((s) => s.kind === "leaf"), "has leaves");
  assert.ok(awake.some((s) => s.kind === "flower"), "has flowers");
  for (const s of awake) {
    assert.equal(G.inArchDoorway(s.x, s.y), false, `${s.kind} at ${s.x.toFixed(2)},${s.y.toFixed(2)} sits in the door`);
  }
  assert.equal(G.archCrossBars(1).length, 0, "no crossing sticks once open");
  assert.ok(G.archCrossBars(0).length >= 1, "asleep thicket drapes sticks across the way");
});

test("Run 389: Grow casting pose bows and reaches FORWARD on a -z facing hero", () => {
  assert.ok(G.GROW_POSE.torso < 0, "torso pitch is forward");
  assert.ok(G.GROW_POSE.root < 0, "root pitch is forward");
  assert.ok(G.GROW_POSE.arm > 0, "arms reach in front");
  assert.equal(G.growCastPose(0), 0);
  assert.equal(G.growCastPose(G.GROW_CAST_S + 0.4), 0);
  const mid = G.growCastPose(G.GROW_CAST_S * 0.5);
  assert.ok(mid > 0.98 && mid <= 1, `hold ${mid}`);
  const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
  assert.match(actors, /growCastPose\(live\.growCast\.t\)/);
  assert.match(actors, /GROW_POSE\.torso/);
  assert.match(actors, /GROW_POSE\.arm/);
});
