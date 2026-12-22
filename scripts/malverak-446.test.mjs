import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rd = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("keep boss is King Malverak (warden rules, own id)", () => {
  assert.match(rd("src/game/world3d/field.ts"), /id: "keep-malverak", kind: "warden"/);
  const tb = rd("src/game/world3d/templeBoss.tsx");
  assert.match(tb, /keep: \{ name: MALVERAK_NAME/);
  assert.match(tb, /worldId === "keep"\) return <MalverakBoss/);
});
test("all 8 temples open the keep; win sets malverakBeaten", () => {
  assert.match(rd("src/game/templePlan.ts"), /export function allTemplesClear/);
  assert.match(rd("src/game/store.ts"), /world === "keep"\) return hasAllCastleJewels\(gems\)/);
  assert.match(rd("src/game/world3d/village.tsx"), /castleTrapDoorOpen\(useGame\.getState\(\)\.gemsPlaced\)/);
  const wc = rd("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /setQuest\(MALVERAK_BEATEN, 1\)/);
  assert.match(wc, /includes\("keep-malverak"\)/);
});
