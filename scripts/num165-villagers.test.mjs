// NUM-165 stage 2: villager fight-or-flee rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const probe = String.raw`
const V = await import("./src/game/world3d/villagerReact.ts");
const mk = (id, o = {}) => ({ id, kid: false, armed: V.isArmedVillager(id), exempt: V.isExemptVillager(id), ...o });
const out = {};
out.unarmed = V.chooseVillagerAct(mk("tallow"), 10, 1, 0, false, 0);
out.kid = V.chooseVillagerAct(mk("kid1", { kid: true, armed: true }), 10, 1, 0, false, 0);
out.exempt = V.chooseVillagerAct(mk("nora"), 5, 1, 0, false, 0);
const armedActs = [];
for (let scare = 0; scare < 40; scare++) armedActs.push(V.chooseVillagerAct(mk("flint"), 10, scare, 0, false, 0));
out.armedFight = armedActs.filter((a) => a === "fight").length;
out.armedFlee = armedActs.filter((a) => a === "flee").length;
out.capped = V.chooseVillagerAct(mk("flint"), 10, armedActs.indexOf("fight"), V.MAX_FIGHTERS, false, 0);
out.back = V.chooseVillagerAct(mk("tallow"), 99, 1, 0, true, 8);
out.done = V.chooseVillagerAct(mk("tallow"), 99, 1, 0, true, 0.5);
out.calm = V.chooseVillagerAct(mk("tallow"), 99, 1, 0, false, 0);
out.canDie = V.VILLAGERS_CAN_DIE;
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const out = JSON.parse(raw.trim().split("\n").pop());

test("NUM-165: unarmed villagers and children run away from a nearby enemy", () => {
  assert.equal(out.unarmed, "flee");
  assert.equal(out.kid, "flee");
});
test("NUM-165: story and quest people stay put", () => {
  assert.equal(out.exempt, "normal");
});
test("NUM-165: armed villagers sometimes fight and sometimes run", () => {
  assert.ok(out.armedFight > 5, "fights sometimes: " + out.armedFight);
  assert.ok(out.armedFlee > 5, "runs sometimes: " + out.armedFlee);
  assert.equal(out.capped, "flee");
});
test("NUM-165: everyone walks back once the danger is gone, then carries on", () => {
  assert.equal(out.back, "return");
  assert.equal(out.done, "normal");
  assert.equal(out.calm, "normal");
});
test("NUM-165: villagers never die", () => {
  assert.equal(out.canDie, false);
});
