// Run 177 BACKFLIP_REAL: the locked-on backflip pose curve (pure, heroFlip.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "flip-"));
writeFileSync(join(dir, "f.mjs"), ts.transpileModule(readFileSync("src/game/world3d/heroFlip.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const f = await import(pathToFileURL(join(dir, "f.mjs")).href);
const air = (u) => f.backflipPose(f.FLIP_PRE + f.FLIP_AIR * u);

test("snappy: crouch + air + landing well under a second", () => {
  assert.ok(f.FLIP_PRE <= 0.1);
  assert.ok(Math.abs(f.FLIP_AIR - 0.55) < 0.01);
  assert.ok(f.FLIP_PRE + f.FLIP_AIR + f.FLIP_LAND < 1.05);
});

test("crouch: knees bend and the body drops with both boots on the ground", () => {
  const p = f.backflipPose(f.FLIP_PRE * 0.99);
  assert.equal(p.phase, "crouch");
  assert.ok(p.lShin < -1.2 && p.rShin < -1.2, "knees bent");
  assert.ok(p.drop > 0.1, "body drops");
  assert.ok(Math.abs(p.lFoot) < 1e-6 && Math.abs(p.rFoot) < 1e-6, "boots planted");
});

test("spin: a full backward turn, done before touchdown, monotonic", () => {
  let last = -1;
  for (let u = 0; u <= 1.0001; u += 0.02) {
    const s = air(Math.min(u, 0.999)).spin;
    assert.ok(s >= last - 1e-9);
    last = s;
  }
  assert.ok(Math.abs(air(0.9).spin - Math.PI * 2) < 1e-6, "upright for the last stretch");
  assert.ok(air(0.45).spin > 2.5 && air(0.45).spin < 4.2, "over the top mid-arc");
});

test("mid-air: legs apart, LEFT knee tucked higher than the right", () => {
  for (const u of [0.35, 0.45, 0.55]) {
    const p = air(u);
    assert.ok(p.lThigh[0] > p.rThigh[0] + 0.5, `left thigh higher at ${u}`);
    assert.ok(p.lShin < p.rShin - 0.5, `left knee bent more at ${u}`);
    assert.ok(p.lThigh[2] < -0.2 && p.rThigh[2] > 0.15, `legs apart at ${u}`);
  }
});

test("arms swing: back in the crouch, overhead on the push, round through the tuck, out to land", () => {
  assert.ok(f.backflipPose(f.FLIP_PRE * 0.99).lArm[0] < -0.5);
  assert.ok(air(0.15).lArm[0] > 2.0);
  assert.ok(air(0.45).lArm[0] > 0.6 && air(0.45).lArm[0] < 2.0);
  assert.ok(air(0.98).lArm[2] < -0.9 && air(0.98).rArm[2] > 0.9);
});

test("landing: left boot reaches lower first, right lands FLIP_RFOOT later, then a small knee-bend give", () => {
  const pre = air(0.999);
  assert.ok(pre.rFoot - pre.lFoot > 0.12, "right boot well above the left at contact");
  const l0 = f.backflipPose(0, 0);
  assert.equal(l0.phase, "landL");
  assert.ok(Math.abs(l0.lFoot) < 1e-6, "left boot on the ground");
  assert.ok(l0.rFoot > 0.12, "right still up");
  const lMid = f.backflipPose(0, f.FLIP_RFOOT * 0.5);
  assert.ok(lMid.rFoot > 0.01 && lMid.rFoot < l0.rFoot, "right coming down");
  const r = f.backflipPose(0, f.FLIP_RFOOT + 0.001);
  assert.equal(r.phase, "landR");
  assert.ok(Math.abs(r.rFoot) < 0.01, "right boot down");
  let maxDrop = 0;
  for (let t = f.FLIP_RFOOT; t < f.FLIP_LAND; t += 0.01) maxDrop = Math.max(maxDrop, f.backflipPose(0, t).drop);
  assert.ok(maxDrop > 0.05 && maxDrop < 0.16, `small knee bend (${maxDrop.toFixed(3)} m)`);
  const end = f.backflipPose(0, f.FLIP_LAND);
  assert.equal(end.phase, "done");
  assert.ok(end.drop < 0.01 && Math.abs(end.lThigh[0] - 0.06) < 0.02, "back to standing");
});
