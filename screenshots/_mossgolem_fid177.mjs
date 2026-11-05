import { chromium } from "playwright";
import { mkdirSync, copyFileSync } from "fs";
const OUT = "screenshots/run177/mossgolem-fid";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 180)));
await page.goto("http://127.0.0.1:8131/?t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.ready && window.shot, null, { timeout: 60000 });
await page.evaluate(() => window.shot({ sp: "mossgolem", yaw: 0.35, dist: 1.35, w: 640, hgt: 720, camY: 0.2 }));
await page.waitForTimeout(250);
await page.screenshot({ path: `${OUT}/model.png` });
await page.evaluate(() => window.shot({ sp: "mossgolem", yaw: -0.85, dist: 1.45, w: 640, hgt: 720, camY: 0.22 }));
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/model-3q.png` });
await page.evaluate(async () => {
  await new Promise((res) => {
    window.shot({ sp: "mossgolem", yaw: 0.35, dist: 1.55, w: 900, hgt: 700, camY: 0.2, refUrl: "/refs/mossgolem-concept.png", refX: 1.85, refScale: 2.5 });
    setTimeout(() => {
      window.shot({ sp: "mossgolem", yaw: 0.35, dist: 1.55, w: 900, hgt: 700, camY: 0.2, refUrl: "/refs/mossgolem-concept.png", refX: 1.85, refScale: 2.5 });
      res(true);
    }, 700);
  });
});
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/with-concept-plane.png` });
copyFileSync("screenshots/foelab/refs/mossgolem-concept.png", `${OUT}/concept.png`);
await browser.close();
console.log("shots ok");
