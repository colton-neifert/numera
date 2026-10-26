// Run 154 OOT_CHESTS: big chests heave then hop, small ones kick; lids, beams and the reveal follow the timings.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "chest-"));
const src = readFileSync("src/game/world3d/chestFeel.ts", "utf8").replace(/^import .*live.*$/m, "const live = { chestOpen: null };");
writeFileSync(join(dir, "c.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const C = await import(pathToFileURL(join(dir, "c.mjs")).href);

test("big chest: slow heave, beams before the reveal, a hop with legs out, find held up last", () => {
  const T = C.CHEST_TIMES.big;
  assert.equal(C.lidOpen("big", 0), 0);
  assert.ok(C.lidOpen("big", (T.lid0 + T.lid1) / 2) > 0.3 && C.lidOpen("big", (T.lid0 + T.lid1) / 2) < 0.7, "the lid rises slowly");
  assert.ok(C.lidOpen("big", T.lid1) > 0.99);
  assert.ok(T.beams < T.reveal && C.beamAmt("big", T.reveal) > 0.9 && C.beamAmt("big", T.end) < 0.05);
  const hop = C.bigChestPose(1.575);
  assert.ok(hop.hop > 0.35 && hop.splay > 0.5, "mid-hop the hero is off the ground with his legs out");
  assert.equal(C.bigChestPose(0.2).hop, 0);
  assert.ok(C.bigChestPose(1.2).arm > 2, "both hands up with the lid");
  assert.ok(T.reveal < T.end - 2);
});

test("small chest: a kick pops the lid open quickly", () => {
  const T = C.CHEST_TIMES.small;
  const kick = C.smallChestPose(0.34);
  assert.ok(kick.legR > 1, "the right leg swings forward into the chest");
  assert.ok(C.smallChestPose(0.7).legR < 0.05, "and comes back");
  assert.ok(C.lidOpen("small", T.lid1) > 1, "the lid pops a little past open");
  assert.ok(Math.abs(C.lidOpen("small", T.lid1 + 1.5) - 1) < 0.02, "then settles");
  assert.ok(T.reveal < 1 && T.reveal < C.CHEST_TIMES.big.reveal);
});

test("kinds default to small", () => {
  assert.equal(C.chestKindOf(null), "small");
  assert.equal(C.chestKindOf({ kind: "big" }), "big");
});
