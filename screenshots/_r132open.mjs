// Run 132: do the doors open in play? MODE=plain|locked|boss. Shoots the door shut, then does what a player does
// (steps on the switch / picks up the keys; hero teleported between rooms), shoots it open, then holds W through it.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const MODE = process.env.MODE || "plain";
const PLAN = {
  plain: { w: "spire", door: "spd", steps: [[22.4, 18, "switch"]] },
  locked: { w: "marsh", door: "wd3", steps: [[18.4, -48, "switch"], [-22.4, -112, "key"]] },
  boss: { w: "cavern", door: "cdBoss", steps: [[0, -616, "boss key"]] },
}[MODE];
const out = [];
const log = (...a) => { const s = a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "); console.log(s); out.push(s); };
const { browser, page, L, errors } = await boot("high", { width: 960, height: 720 });
await L((w) => window.__gameTest.enter(w), PLAN.w);
await page.waitForFunction((w) => window.__gameTest.get().currentWorld === w, PLAN.w, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(8000);
const door = await L(async ([id, w]) => {
  const ent = performance.getEntriesByType("resource").map((e) => e.name);
  const pz = await import(ent.filter((n) => n.includes("/src/game/world3d/puzzles.ts")).pop());
  return pz.PUZZLES[w].doors.find((d) => d.id === id);
}, [PLAN.door, PLAN.w]);
log(MODE, PLAN.w, "door", door);
const tp = (x, z) => L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = 0; l.speed = 0; }, [x, z]);
const shut = () => L((d) => window.__gameTest.live().dungeonDoors.some((q) => Math.abs(q.z - d.z) < 0.5 && Math.abs(q.x - d.x) < 0.5), door);
const hero = () => L(() => { const l = window.__gameTest.live(); return [+l.x.toFixed(2), +l.z.toFixed(2)]; });
const shot = (n) => page.screenshot({ path: `screenshots/run132/open_${MODE}_${n}.jpg`, quality: 70 });
await tp(door.x, door.z + 6); await page.waitForTimeout(2500);
log("before: shut", await shut(), "hero", await hero()); await shot("1shut");
for (const [x, z, what] of PLAN.steps) {
  await tp(x, z); await page.waitForTimeout(1800);
  log("step", what, "hero", await hero(), "hint", await L(() => window.__gameTest.live().hint || ""));
}
await tp(door.x, door.z + 6); await page.waitForTimeout(3000);
log("after: shut", await shut(), "hero", await hero()); await shot("2open");
await page.keyboard.down("w");
const trace = [];
for (let t = 0; t < +(process.env.WALK_MS || 6000); t += 500) { await page.waitForTimeout(500); trace.push((await hero())[1]); }
await page.keyboard.up("w");
log("walk z trace", trace, "speed", await L(() => +(window.__gameTest.live().speed ?? 0).toFixed(2)));
await page.waitForTimeout(400);
const h = await hero();
log("walk: hero", h, "through", h[1] < door.z - 1); await shot("3through");
log("errors", errors.length, errors.slice(0, 2));
fs.writeFileSync(`screenshots/run132/open_${MODE}.txt`, out.join("\n") + "\n");
await browser.close();
