// Run 393 SPARK: Spark jump is a real C-skill, the meter refills smoothly, and the pond-bank
// shelf stays shut until a nearby Spark jump lands on top. That wakes the swirl, the only way onward.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "spark-"));
writeFileSync(
  join(dir, "g.mjs"),
  ts.transpileModule(readFileSync("src/game/world3d/sparkRules.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText,
);
const S = await import(pathToFileURL(join(dir, "g.mjs")).href);

const buttons = readFileSync("src/game/cButtons.ts", "utf8");
const skills = readFileSync("src/game/skills.ts", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const swirl = readFileSync("src/game/world3d/pondSwirl.tsx", "utf8");
const art = readFileSync("src/game/world3d/sparkMagic.tsx", "utf8");

test("Run 393: Spark jump is appended to C items so old save slot codes stay put", () => {
  const m = buttons.match(/export const C_ITEMS = \[([^\]]+)\]/);
  assert.ok(m, "C_ITEMS list");
  const items = m[1].split(",").map((s) => s.replace(/["'\s]/g, "")).filter(Boolean);
  assert.equal(items.at(-1), "spark");
  assert.equal(items.indexOf("dash"), 13, "dash stays the 14th item (code 14)");
  assert.equal(items.indexOf("spark"), 14, "spark is the 15th item (code 15)");
});

test("Run 393: the shelf stays shut until Spark jump lands, and old clears stay open", () => {
  assert.equal(S.sparkWayOpen({}, []), false);
  assert.equal(S.sparkWayOpen({ [S.sparkQuestKey()]: 0 }, []), false);
  assert.equal(S.sparkWayOpen({ [S.sparkQuestKey()]: 1 }, []), true);
  assert.equal(S.sparkWayOpen({}, ["marsh"]), true, "already finished that path stays open");
  assert.equal(S.sparkWayOpen({}, ["lake"]), false, "clearing the previous temple is not enough");
  const mid = { id: S.SPARK_SITE_ID, fromX: 0, fromZ: 0, toX: 0, toZ: 0, fromY: 0, toY: 3, yaw: 0, t: S.SPARK_S * 0.9 };
  assert.equal(S.sparkWayOpen({}, [], mid), true);
  assert.match(swirl, /sparkWayOpen/);
});

test("Run 393: Spark jump only spends at the foot pad, and the burst is higher than a normal hop", () => {
  const ok = S.canCastSpark({ hasMagic: true, knows: true, mp: 1, x: S.FOOT.x, z: S.FOOT.z });
  assert.equal(ok.ok, true);
  const no = S.canCastSpark({ hasMagic: true, knows: true, mp: 1, x: S.FOOT.x + 20, z: S.FOOT.z });
  assert.equal(no.ok, false);
  const empty = S.canCastSpark({ hasMagic: true, knows: true, mp: 0, x: S.FOOT.x, z: S.FOOT.z });
  assert.equal(empty.ok, false);
  // Normal hop: JUMP 8.8, GRAV 48 → v²/2g ≈ 0.81 m. The shelf is 3.3 m.
  const hopH = (8.8 * 8.8) / (2 * 48);
  assert.ok(hopH < 1, "normal hop is under a metre");
  assert.ok(S.SHELF_H > hopH * 3, "shelf is far above a normal hop");
  assert.ok(S.sparkPeakH() > S.SHELF_H + 2, "the mid-air peak is clearly above the shelf");
  const mid = S.sparkPath({ fromX: S.FOOT.x, fromZ: S.FOOT.z, toX: S.SHELF.x, toZ: S.SHELF.z, fromY: 4, toY: 4 + S.SHELF_H }, S.SPARK_S * 0.5);
  assert.ok(mid.y - 4 > S.SHELF_H + 1.5, "mid-cast is high over the shelf");
  assert.ok(Math.abs(mid.u - 0.5) < 0.02);
});

test("Run 393: the magic meter refills smoothly, and the closed shelf blocks a walk", () => {
  assert.match(skills, /spark: \{ name: "Spark jump"/);
  assert.match(skills, /live\.mp = Math\.min\(1, \(live\.mp \?\? 0\) \+ dt \/ MAGIC_REFILL_S\)/);
  const hit = S.collideSparkShelf(S.SHELF.x, S.SHELF.z, false, false);
  assert.ok(hit, "closed shelf blocks the top");
  assert.equal(S.collideSparkShelf(S.SHELF.x, S.SHELF.z, true, false), null, "open top is walkable");
  assert.equal(S.collideSparkShelf(S.SHELF.x, S.SHELF.z, false, true), null, "the jump itself is not blocked");
  const midZ = (S.FOOT.z + S.SHELF.z) / 2;
  const stairX = S.SHELF.x + S.SHELF_HALF + S.STAIR_HALF * 0.35;
  assert.ok(S.onSparkStairs(stairX, midZ));
  assert.equal(S.collideSparkShelf(stairX, midZ, true, false), null, "open stair is walkable");
});

test("Run 393: Spark pose reaches FORWARD and UP on a -z facing hero", () => {
  assert.ok(S.SPARK_POSE.torso < 0, "torso pitch is forward");
  assert.ok(S.SPARK_POSE.root < 0, "root pitch is forward");
  assert.ok(S.SPARK_POSE.arm > 0, "arms reach up and in front");
  assert.ok(S.SPARK_POSE.head > 0, "head looks up");
  assert.ok(S.sparkCastPose(S.SPARK_S * 0.4) > 0.9);
  assert.equal(S.sparkCastPose(0), 0);
  assert.equal(S.sparkCastPose(S.SPARK_S + 0.4), 0);
  assert.match(actors, /SPARK_POSE/);
  assert.match(actors, /sparkCastPose/);
  assert.match(art, /Spark jump/);
});
