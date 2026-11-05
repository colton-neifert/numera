// Run 177 CLIFFS: village-gate canyon cut (lamp posts) at dusk. node screenshots/_cliffgate177.mjs <prefix>
import { chromium } from "playwright";
const PRE = process.argv[2];
const DAY = Number(process.env.DAY || 0.4);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080/") + "?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 180000 });
await page.waitForTimeout(3000);
const shots = JSON.parse(process.env.SHOTS || "[]");
for (const s of shots) {
  await page.evaluate(([x, z, DAY]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.day = DAY; l.hint = ""; l.god = true; }, [...s.at, DAY]);
  await page.waitForTimeout(2500);
  await page.evaluate(([s, DAY]) => {
    const l0 = window.__gameTest.live();
    const cam = { x: s.cam[0], y: l0.y + s.cam[1], z: s.cam[2], lx: s.look[0], ly: l0.y + s.look[1], lz: s.look[2] };
    clearInterval(window.__cs); window.__cs = setInterval(() => { const l = window.__gameTest.live(); l.shotCam = cam; l.day = DAY; }, 60);
  }, [s, DAY]);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${PRE}-${s.n}.png` });
  console.log(s.n, await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x.toFixed(1), l.y.toFixed(1), l.z.toFixed(1)].join(","); }));
  await page.evaluate(() => { clearInterval(window.__cs); window.__gameTest.live().shotCam = null; });
}
await browser.close();
