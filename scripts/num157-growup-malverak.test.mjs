// NUM-157 (Kal): the grow-up knockout happens in the King Malverak fight.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8");

test("the Malverak fight arms the knockout for the young hero and lets go outside it", () => {
  const lv = read("src/game/world3d/timeSkipLive.ts");
  assert.match(lv, /world === "keep" && MALV\.introSeen/);
  assert.match(lv, /function syncMalverakArm\(\)/);
  assert.match(lv, /!yearsGone\(g\.quests\)/);
  assert.match(lv, /tickTimeSkip[\s\S]{0,80}syncMalverakArm\(\)/);
  const st = read("src/game/store.ts");
  assert.match(st, /hp <= 0 && skipArm\.on && !yearsGone\(get\(\)\.quests\)[^]*?skipArm\.request = true/);
});

test("a young hero who beats Malverak is knocked down instead; Malverak stays standing", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /id === MALV_ID && hp <= 0 && malverakKnockdownIfYoung\(\)/);
  const lv = read("src/game/world3d/timeSkipLive.ts");
  assert.match(lv, /export function malverakKnockdownIfYoung\(\)[\s\S]{0,300}live\.foeHp\[MALV_ID\] = 1/);
  assert.match(lv, /skipRun\.reason === MALVERAK_SKIP_REASON[\s\S]{0,120}delete live\.foeHp\[MALV_ID\]/);
});

test("on the ground he looks at Malverak", () => {
  const lv = read("src/game/world3d/timeSkipLive.ts");
  assert.match(lv, /skipRun\.look = useGame\.getState\(\)\.currentWorld === "keep" \? \{ x: MALV\.x, z: MALV\.z \} : null/);
  assert.match(lv, /lx = skipRun\.look\.x;/);
});

test("no Pip, dragon or old oak brought back by this change", () => {
  const lv = read("src/game/world3d/timeSkipLive.ts");
  assert.ok(!/\bpip\b|dragon|old oak/i.test(lv));
});
