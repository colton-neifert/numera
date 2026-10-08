// Visual-overhaul QA: fixed camera shots of Oakstead, the castle, trees, and sky.
// Usage: node scripts/overhaul-shot.mjs [tag] [gfx=low|high]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const tag = process.argv[2] ?? "now";
const gfx = process.argv[3] ?? "low";
const out = "screenshots/overhaul";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on("pageerror", (e) => logs.push("PAGE " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") logs.push("CONSOLE " + m.text().slice(0, 200));
});
const shot = async (name) => {
  await page.screenshot({ path: `${out}/${tag}-${name}.png` });
};
await page.goto(`http://127.0.0.1:8080/?gfx=${gfx}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.addStyleTag({ content: `.panel { opacity: 0 !important; }` });

const views = {
  spawn: { at: [14, -58], cam: { x: 22, y: 9, z: -76, lx: 6, ly: 3, lz: -40 } },
  oakstead: { at: [0, -108], cam: { x: 36, y: 30, z: -168, lx: 0, ly: 2, lz: -108 } },
  village: { at: [6, -120], cam: { x: 14, y: 8, z: -142, lx: -2, ly: 3, lz: -108 } },
  castle: { at: [14, 50], cam: { x: 34, y: 18, z: 48, lx: 0, ly: 8, lz: 96 } },
  castlefar: { at: [14, -58], cam: { x: 70, y: 26, z: 10, lx: 0, ly: 10, lz: 96 } },
  trees: { at: [-80, -150], cam: { x: -70, y: 10, z: -130, lx: -104, ly: 4, lz: -176 } },
  gate: { at: [2, 50], cam: { x: 8, y: 7, z: 46, lx: 0, ly: 7, lz: 96 } },
  keepside: { at: [40, 96], cam: { x: 52, y: 14, z: 120, lx: 0, ly: 8, lz: 90 } },
  square: { at: [6, -122], cam: { x: 16, y: 14, z: -130, lx: 0, ly: 0, lz: -106 } },
  fire: { at: [8, -94], cam: { x: 8, y: 8, z: -90, lx: 0, ly: 4, lz: -101 } },
  sky: { at: [14, -58], cam: { x: 14, y: 6, z: -58, lx: -40, ly: 22, lz: 40 } },
};
const pick = process.argv[4] ? process.argv[4].split(",") : Object.keys(views);
for (const name of pick) {
  const v = views[name];
  await page.evaluate((v) => {
    const live = window.__gameTest.live();
    live.x = v.at[0];
    live.z = v.at[1];
    live.speed = 0;
    live.day = 0.42;
    live.lock = null;
    live.hint = "";
    live.house = null;
    live.warpTo = { x: v.at[0], z: v.at[1] };
    live.shotCam = v.cam;
  }, v);
  await page.waitForTimeout(3500);
  await shot(name);
}
console.log("logs", JSON.stringify(logs.slice(0, 10)));
await browser.close();
