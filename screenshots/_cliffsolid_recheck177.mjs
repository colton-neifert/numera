import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run177/cliffs/solid";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 140)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 120000 });
await page.waitForTimeout(3500);

const shots = [
  { name: "after2-spawn-east", at: [40, -50], look: [110, -25], day: 0.42 },
  { name: "after2-stone-road-close", at: [228, -10], look: [250, 0], day: 0.45 },
  { name: "after2-stone-road-arch", at: [200, -20], look: [245, -5], day: 0.45 },
  { name: "after2-east-field", at: [125, -30], look: [195, -5], day: 0.42 },
  { name: "after2-field-ridge", at: [30, 30], look: [160, 50], day: 0.42 },
  { name: "after2-north-pass", at: [0, 145], look: [0, 175], day: 0.45 },
  { name: "after2-oak-canyon", at: [10, 50], look: [90, 100], day: 0.42 },
  { name: "after2-dusk-east", at: [50, -40], look: [120, -20], day: 0.72 },
];
for (const s of shots) {
  await page.evaluate(([x, z, day]) => {
    const l = window.__gameTest.live();
    l.warpTo = { x, z }; l.day = day; l.hint = "";
  }, [s.at[0], s.at[1], s.day]);
  await page.waitForTimeout(3000);
  await page.evaluate(([lx, lz, day]) => {
    const live = window.__gameTest.live();
    const y = live.y;
    const dx = lx - live.x, dz = lz - live.z;
    const d = Math.hypot(dx, dz) || 1;
    const cam = { x: live.x - dx / d * 18, y: y + 6.0, z: live.z - dz / d * 18, lx, ly: y + 7.5, lz };
    window.__cs && clearInterval(window.__cs);
    window.__cs = setInterval(() => { const l = window.__gameTest.live(); l.shotCam = cam; l.day = day; l.hint = ""; }, 80);
  }, [s.look[0], s.look[1], s.day]);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  await page.evaluate(() => { clearInterval(window.__cs); window.__gameTest.live().shotCam = null; });
  console.log(s.name);
}
await browser.close();
console.log("done");
