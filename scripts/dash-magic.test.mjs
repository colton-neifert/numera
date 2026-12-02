// Run 391 DASH: Dash is a real C-skill, the meter refills smoothly, and the ravine in front of the
// blue-lit arch stays shut until a nearby Dash bursts you across. That is the only walk-in way onward.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "dash-"));
writeFileSync(
  join(dir, "g.mjs"),
  ts.transpileModule(readFileSync("src/game/world3d/dashRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText,
);
const D = await import(pathToFileURL(join(dir, "g.mjs")).href);

const buttons = readFileSync("src/game/cButtons.ts", "utf8");
const skills = readFileSync("src/game/skills.ts", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const art = readFileSync("src/game/world3d/dashMagic.tsx", "utf8");

test("Run 391: Dash is appended to C items so old save slot codes stay put", () => {
  const m = buttons.match(/export const C_ITEMS = \[([^\]]+)\]/);
  assert.ok(m, "C_ITEMS list");
  const items = m[1].split(",").map((s) => s.replace(/["'\s]/g, "")).filter(Boolean);
  assert.equal(items.at(-1), "spark");
  assert.equal(items.indexOf("freeze"), 10, "freeze stays the 11th item (code 11)");
  assert.equal(items.indexOf("grow"), 11, "grow stays the 12th item (code 12)");
  assert.equal(items.indexOf("light"), 12, "light stays the 13th item (code 13)");
  assert.equal(items.indexOf("dash"), 13, "dash is the 14th item (code 14)");
});

test("Run 391: the ravine stays shut until Dash crosses, and old clears stay open", () => {
  assert.equal(D.dashWayOpen({}, []), false);
  assert.equal(D.dashWayOpen({ [D.dashQuestKey()]: 0 }, []), false);
  assert.equal(D.dashWayOpen({ [D.dashQuestKey()]: 1 }, []), true);
  assert.equal(D.dashWayOpen({}, ["lake"]), true, "already finished that path stays open");
  const mid = { id: D.DASH_SITE_ID, fromX: 0, fromZ: 0, toX: 1, toZ: 0, yaw: 0, y: 0, t: D.DASH_S * 0.4 };
  assert.equal(D.dashWayOpen({}, [], mid), false);
  assert.equal(D.dashWayOpen({}, [], { ...mid, t: D.DASH_S }), true);
  assert.match(canvas, /<DashMagic \/>/);
  assert.match(canvas, /collideDashGap\(/);
});

test("Run 391: Dash only spends at a gap pad, and the burst covers the ravine", () => {
  const base = { hasMagic: true, knows: true, mp: 1, x: D.NEAR_PAD.x, z: D.NEAR_PAD.z };
  const ok = D.canCastDash(base);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.ok(Math.hypot(ok.dest.to.x - D.FAR_PAD.x, ok.dest.to.z - D.FAR_PAD.z) < 0.01);
  }
  assert.equal(D.canCastDash({ ...base, hasMagic: false }).reason, "no-magic");
  assert.equal(D.canCastDash({ ...base, knows: false }).reason, "unknown");
  assert.equal(D.canCastDash({ ...base, mp: 0.2 }).reason, "empty");
  assert.equal(D.canCastDash({ ...base, x: 0, z: 0 }).reason, "no-site");
  assert.equal(D.canCastDash({ ...base, casting: true }).reason, "busy");
  const path = D.dashPath({ fromX: D.NEAR_PAD.x, fromZ: D.NEAR_PAD.z, toX: D.FAR_PAD.x, toZ: D.FAR_PAD.z, y: 0 }, D.DASH_S);
  assert.equal(path.u, 1);
  assert.ok(Math.hypot(path.x - D.FAR_PAD.x, path.z - D.FAR_PAD.z) < 1e-9);
  const mid = D.dashPath({ fromX: D.NEAR_PAD.x, fromZ: D.NEAR_PAD.z, toX: D.FAR_PAD.x, toZ: D.FAR_PAD.z, y: 0 }, D.DASH_S * 0.5);
  assert.ok(mid.hop > 0.7, "mid-dash hops over the ravine");
  const span = Math.hypot(D.NEAR_PAD.x - D.FAR_PAD.x, D.NEAR_PAD.z - D.FAR_PAD.z);
  assert.ok(span > 6, `gap span ${span} is longer than a normal hop`);
});

test("Run 391: the magic meter refills smoothly, and the closed ravine blocks a walk", () => {
  const a = D.refillMp(0, 0);
  const b = D.refillMp(0, 10);
  const c = D.refillMp(0, 20);
  const d = D.refillMp(0, 40);
  const e = D.refillMp(0, 80);
  assert.equal(a, 0);
  assert.ok(b > a && c > b && d > c, "steady rise");
  assert.ok(Math.abs(b * 2 - c) < 1e-9, "linear in time");
  assert.equal(d, 1);
  assert.equal(e, 1, "clamped");
  assert.match(skills, /dash: \{ name: "Dash"/);
  assert.match(skills, /live\.mp = Math\.min\(1, \(live\.mp \?\? 0\) \+ dt \/ MAGIC_REFILL_S\)/);
  const mid = D.alongPoint(D.GAP_ALONG, 0);
  const hit = D.collideDashGap(mid.x, mid.z, false, false);
  assert.ok(hit, "closed gap blocks the middle");
  const openMid = D.collideDashGap(mid.x, mid.z, true, false);
  assert.equal(openMid, null, "plank is walkable down the middle");
  const side = D.alongPoint(D.GAP_ALONG, D.GAP_LEN * 0.5);
  assert.ok(D.collideDashGap(side.x, side.z, true, false), "sides stay blocked after the plank");
  assert.equal(D.collideDashGap(mid.x, mid.z, false, true), null, "dash itself is not blocked");
});

test("Run 391: Dash pose leans FORWARD on a -z facing hero, arms trailing", () => {
  assert.ok(D.DASH_POSE.torso < 0, "torso pitch is forward");
  assert.ok(D.DASH_POSE.root < 0, "root pitch is forward");
  assert.ok(D.DASH_POSE.arm < 0, "arms trail behind");
  assert.ok(D.dashCastPose(D.DASH_S * 0.4) > 0.9);
  assert.equal(D.dashCastPose(0), 0);
  assert.equal(D.dashCastPose(D.DASH_S + 0.4), 0);
  assert.match(actors, /DASH_POSE/);
  assert.match(actors, /dashCastPose/);
});

test("Run 391c: the pit is a real cut and the pads stay on the bank", () => {
  assert.equal(D.dashGapCover(D.GAP_CENTER.x, D.GAP_CENTER.z), 1);
  assert.ok(D.dashGapCover(D.NEAR_PAD.x, D.NEAR_PAD.z) < 0.05, "near pad is not in the cut");
  assert.ok(D.dashGapCover(D.FAR_PAD.x, D.FAR_PAD.z) < 0.05, "far pad is not in the cut");
  assert.ok(D.inDashPit(D.GAP_CENTER.x, D.GAP_CENTER.z));
  assert.ok(!D.inDashPit(D.NEAR_PAD.x, D.NEAR_PAD.z));
  const y0 = 4;
  assert.equal(D.dashGapCut(D.GAP_CENTER.x, D.GAP_CENTER.z, y0), y0 - D.PIT_DEPTH);
  assert.equal(D.dashGapCut(D.NEAR_PAD.x, D.NEAR_PAD.z, y0), y0);
  assert.ok(D.onDashPlank(D.GAP_CENTER.x, D.GAP_CENTER.z));
  const bank = D.alongPoint(D.GAP_ALONG, D.GAP_LEN * 0.5);
  assert.ok(!D.onDashPlank(bank.x, bank.z));
  assert.match(art, /PIT_DEPTH/);
  assert.doesNotMatch(art, /Opaque pit lid/);
  assert.match(art, /open \? \(/);
});
