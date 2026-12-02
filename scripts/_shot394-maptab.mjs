// Run 394c: iPad-sized shots of the full-screen parchment map (default zoom and zoomed in).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run394/maptab";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + "/?quality=low&island=1&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2000);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { window.__gameTest.live().cine = null; });
  await page.waitForTimeout(80);
}
await page.evaluate(() => {
  for (const el of document.querySelectorAll("button, p, label, span")) {
    const txt = (el.textContent || "").trim();
    if (txt === "Cheats" || txt === "Big Daddy") {
      el.style.display = "none";
      if (txt === "Cheats" && el.parentElement) el.parentElement.style.display = "none";
    }
  }
  const q = { ...(window.__gameTest.get().quests || {}), magic: 1, "way:oakstead": 1, "way:ember": 1, "way:ringhold": 1 };
  window.__gameTest.set({ hasShield: true, hasSword: true, quests: q });
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.banner = ""; L.hint = "";
  L.warpTo = { x: 12, z: -90 };
  L.yaw = -Math.PI / 2;
  L.openMap = true;
});
await page.waitForSelector('[data-testid="world-map"]', { timeout: 20000 });
await page.waitForSelector('[data-testid="vale-map"]', { timeout: 15000 });
await page.waitForTimeout(900);
const skip = page.getByRole("button", { name: /^Skip$/i }).first();
if ((await skip.count()) > 0 && await skip.isVisible().catch(() => false)) {
  await skip.click({ force: true }).catch(() => {});
}
await page.evaluate(() => {
  for (const el of document.querySelectorAll("button, p, div")) {
    const txt = (el.textContent || "").trim();
    if (txt.startsWith("Bonus!") || txt === "Cheats" || txt === "Big Daddy") el.style.display = "none";
  }
});
await page.waitForTimeout(400);
const def = `${out}/map-open.png`;
await page.screenshot({ path: def, type: "png", timeout: 90000 });
console.log("SHOT", def);
await page.evaluate(() => {
  const z = window.__valeMapSetZoom;
  if (typeof z === "function") z(3.2);
});
await page.waitForTimeout(500);
const zin = `${out}/map-zoom-in.png`;
await page.screenshot({ path: zin, type: "png", timeout: 90000 });
console.log("SHOT", zin);
await browser.close();
