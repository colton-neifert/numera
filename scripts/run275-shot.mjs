import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run275";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });

await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.cave = false; l.shotCam = null; l.cine = null;
  l.storyOpen = false; l.talking = false; l.hint = ""; l.banner = ""; l.quality = "high";
  l.x = 18; l.z = 52; l.yaw = 0.15; l.speed = 0;
  l.day = (12 - 6) / 24;
  window.__controlsTest?.warp?.(18, 52);
});

for (let i = 0; i < 18; i++) {
  await page.waitForTimeout(1000);
  const w = await page.evaluate(() => {
    const l = window.__gameTest.live();
    l.x = 18; l.z = 52; l.speed = 0;
    const c = window.__controlsTest?.cam?.();
    return c ? Math.hypot(c.x - l.x, c.z - l.z) : 999;
  });
  console.log("cam d", Number(w).toFixed(2));
  if (w > 2.5 && w < 10) break;
}
await page.waitForTimeout(1500);
await page.waitForFunction(() => !document.querySelector("[data-testid='collect-pop']"), null, { timeout: 5000 }).catch(() => {});
await page.screenshot({ path: `${out}/hud-clean.png` });
console.log("wrote hud-clean");

async function snap(label, fn) {
  await page.evaluate(() => { window.__collectHold = false; });
  await page.waitForFunction(() => !document.querySelector("[data-testid='collect-pop']"), null, { timeout: 6000 }).catch(() => {});
  await page.evaluate(fn);
  await page.waitForSelector("[data-testid='collect-pop'] .collect-card", { timeout: 5000, state: "attached" });
  await page.waitForTimeout(90);
  await page.evaluate(() => { window.__collectHold = true; });
  await page.waitForTimeout(50);
  const info = await page.evaluate(() => {
    const card = document.querySelector(".collect-card");
    const pop = document.querySelector("[data-testid='collect-pop']");
    const r = pop?.getBoundingClientRect();
    const have = card?.querySelector(".collect-have");
    return {
      text: pop?.innerText?.replaceAll("\n", " | "),
      cls: card?.className,
      color: have && getComputedStyle(have).color,
      box: r && { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
    };
  });
  console.log(label, JSON.stringify(info));
  await page.screenshot({ path: `${out}/${label}.png` });
  await page.evaluate(() => { window.__collectHold = false; });
}

await snap("popup-coin-bright", () => window.__gameTest.store().addCoins(40));
await page.waitForTimeout(2000);
await snap("popup-arrows-bright", () => {
  const g = window.__gameTest;
  g.store().grantBow?.();
  g.set({ arrows: 3, arrowsMax: 20 });
  g.store().addArrows(16);
});
await page.waitForTimeout(2000);
await snap("popup-spend-bright", () => {
  const g = window.__gameTest;
  g.set({ coins: Math.max(0, g.store().coins - 20) });
});
await page.waitForTimeout(2000);
await page.evaluate(() => { window.__gameTest.live().day = (23 - 6) / 24; });
await page.waitForTimeout(1000);
await snap("popup-coin-dark", () => window.__gameTest.store().addCoins(20));
await page.waitForTimeout(2000);
await snap("popup-arrows-dark", () => {
  const g = window.__gameTest;
  g.set({ arrows: 6, arrowsMax: 20 });
  g.store().addArrows(8);
});
await page.waitForTimeout(2800);
await page.waitForFunction(() => !document.querySelector("[data-testid='collect-pop']"), null, { timeout: 6000 }).catch(() => {});
await page.screenshot({ path: `${out}/hud-clean-dark.png` });
console.log("wrote hud-clean-dark");
await browser.close();
console.log("wrote", out);
