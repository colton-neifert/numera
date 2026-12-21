// Run 416 ALIVE_FOLK: villager chores, scare + flee, rescue prize once, meal speed timer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const R = () => import("../src/game/world3d/folkRules.ts");

test("416: chores cycle with a short stand between", async () => {
  const { choreAt } = await R();
  const list = ["dig", "sitGround", "sweep"];
  const seen = new Set();
  for (let t = 0; t < 200; t += 1) seen.add(choreAt(list, t, 0));
  for (const a of [...list, "idle"]) assert.ok(seen.has(a), a);
  assert.equal(choreAt([], 3, 0), "idle");
});

test("416: nearest threat inside the scare ring only", async () => {
  const { nearestThreat, SCARE_R } = await R();
  assert.equal(nearestThreat(0, 0, [{ x: SCARE_R + 1, z: 0 }]), null);
  const t = nearestThreat(0, 0, [{ x: 6, z: 0 }, { x: 3, z: 0 }]);
  assert.equal(t.x, 3);
});

test("416: flee runs away from the foe, and bends round home near the ring edge", async () => {
  const { fleeDir, FLEE_RING } = await R();
  const a = fleeDir(0, 0, { x: 2, z: 0 }, { x: 0, z: 0 });
  assert.ok(a.x < -0.99);
  const b = fleeDir(-FLEE_RING, 0, { x: -FLEE_RING + 2, z: 0 }, { x: 0, z: 0 });
  assert.ok(b.x > -0.5, "turned off the straight run-away line at the ring edge");
  assert.ok(Math.abs(Math.hypot(b.x, b.z) - 1) < 1e-6);
});

test("416: rescue phase: danger until the attackers fall, prize once", async () => {
  const { rescuePhase } = await R();
  assert.equal(rescuePhase("calm", 2, false, false), "calm");
  assert.equal(rescuePhase("calm", 2, true, false), "danger");
  assert.equal(rescuePhase("danger", 2, false, false), "danger");
  assert.equal(rescuePhase("danger", 0, false, false), "saved");
  assert.equal(rescuePhase("saved", 0, false, true), "thanked");
});

test("416: meal timer counts play seconds and labels m:ss", async () => {
  const { tickFast, fastLabel, MEAL } = await R();
  assert.equal(MEAL.fastS, 300);
  assert.ok(MEAL.hp >= 32);
  assert.equal(tickFast(1, 2), 0);
  assert.equal(tickFast(10, -1), 10);
  assert.equal(fastLabel(300), "5:00");
  assert.equal(fastLabel(59.2), "1:00");
  assert.equal(fastLabel(9), "0:09");
});

test("416: wiring: folk foes spawn even with monsters off, talk lines, prize once, meal speed", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  const ow = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
  const dlg = readFileSync("src/game/dialogue.ts", "utf8");
  const claim = readFileSync("src/game/world3d/folkClaim.ts", "utf8");
  assert.match(wc, /enemiesOn\(\) \? <Foes [^\n]*: worldId === "meadow" \? <FolkFoes /);
  assert.match(wc, /<FolkLife \/>/);
  assert.match(wc, /if \(\(live\.mealFastLeft \?\? 0\) > 0\) \{\s*live\.mealFastLeft = tickFast\(live\.mealFastLeft, dt\);\s*speedMag \*= MEAL\.mul;/);
  assert.match(wc, /folkDown\[spot\.prey!\] = DOWN_S;/);
  assert.match(dlg, /const folk = folkById\(id\);/);
  assert.match(ow, /const gift = claimFolk\(whoId\);/);
  assert.match(ow, /<MealBuff [\s\S]*?\/>/);
  // once only: the claim checks the saved quest and the "saved" phase before giving anything
  assert.match(claim, /folkPhase\[id\] !== "saved" \|\| folkClaimed\(id\)\) return "";/);
  assert.match(claim, /g\.setQuest\(`folk-\$\{id\}`, 1\);/);
});

test("416: folk sites sit outside Oakstead (foes never hunt inside the village ring)", async () => {
  const src = readFileSync("src/game/world3d/folkSites.ts", "utf8");
  const pts = [...src.matchAll(/x: (-?\d+), z: (-?\d+), yaw/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(pts.length >= 3);
  for (const [x, z] of pts) assert.ok(Math.hypot(x - 0, z + 108) > 64 + 12, `${x},${z} too close to the village`);
});

test("416: passers-by and rescued folk talks advance page by page and end (so the prize can fire)", () => {
  const ow = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
  const adv = ow.slice(ow.indexOf("function advanceTalk()"), ow.indexOf("function advanceTalk()") + 6000);
  assert.match(adv, /\(!who && !passerBy\(talkId\) && talkId !== "__letter__"\)\) return;/);
  assert.match(adv, /if \(!who && passerBy\(talkId\)\) \{ endTalk\(\); return; \}\s*setAskAgain\(true\);/);
});

test("416: thoughts fit the chore most of the time, else the place's words", async () => {
  const { pickThought } = await import("../src/game/world3d/folkRules.ts");
  const gen = ["We should have had more crops this season."];
  const doing = { dig: ["Dig, dig, dig..."] };
  assert.equal(pickThought(gen, doing, "dig", 0.1, 0.5), "Dig, dig, dig...");
  assert.equal(pickThought(gen, doing, "dig", 0.9, 0.5), gen[0]);
  assert.equal(pickThought(gen, doing, "sweep", 0.1, 0.99), gen[0]);
  assert.equal(pickThought([], undefined, "idle", 0.1, 0.1), "");
  const src = readFileSync("src/game/world3d/folkSites.ts", "utf8");
  assert.match(src, /We should have had more crops this season\./);
  assert.ok((src.match(/doing: \{/g) ?? []).length >= 3);
});

test("416: raiders stand off a knocked-down villager (no clipping)", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /\(folkDown\[spot\.prey!\] \?\? 0\) > 0 && pd < 1\.7/);
});
