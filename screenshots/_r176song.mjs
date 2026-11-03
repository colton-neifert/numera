// Run 176 SONG_PLAY: lesson ghost notes + play camera; original song names.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/song"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
await L(() => {
  window.__gameTest.set({ hasOcarina: true, hasSword: true, holding: "none", songs: [], quests: { leftTown: 1 } });
  const l = window.__gameTest.live();
  l.warpTo = { x: 14, z: -58 }; l.yaw = 0;
});
await p.waitForTimeout(3000);
// Start oak lesson via __lesson
await L(() => { window.__lesson?.startLesson("oak", "mira"); });
await p.waitForTimeout(1800);
await p.screenshot({ path: `${OUT}/0-listen-ghost.png` }); // staff with ghost notes mid-teach
await p.waitForTimeout(4500); // into repeat
console.log("phase", await L(() => window.__gameTest.live().lesson?.phase));
await p.screenshot({ path: `${OUT}/1-your-turn.png` });
// Play camera face close while ocarina
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/2-play-cam.png` });
const names = await L(async () => {
  const S = await import("/src/game/songs.ts");
  return S.SONGS.map((s) => s.name);
});
console.log("songs", names);
await L(() => window.__lesson?.cancelLesson());
await b.close();
