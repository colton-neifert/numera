import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run209";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));

await page.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);

// Hub: fresh save, opening goal in the Find Pip panel
await page.evaluate(() => window.__gameTest.store().goHub());
await page.waitForSelector('[aria-label="Find Pip"]', { timeout: 15000 });
await page.waitForTimeout(600);
const startText = await page.locator('[aria-label="Find Pip"]').innerText();
console.log("HUB_START", JSON.stringify(startText));
await page.screenshot({ path: `${out}/hub-start.png` });
const pip = page.locator('[aria-label="Find Pip"]');
await pip.screenshot({ path: `${out}/hub-findpip.png` });

// Hub mid-quest: a few clues found (scarf, drawing, sun key)
await page.evaluate(() => {
  window.__gameTest.set({
    worldsCleared: ["crater", "marsh", "cavern"],
    quests: { ...window.__gameTest.get().quests, rp_crater: 1, rp_marsh: 1, rp_cavern: 1 },
  });
});
await page.waitForTimeout(400);
const midText = await page.locator('[aria-label="Find Pip"]').innerText();
console.log("HUB_MID", JSON.stringify(midText));
await page.screenshot({ path: `${out}/hub-mid.png` });
await pip.screenshot({ path: `${out}/hub-findpip-mid.png` });

// Opening story card: Pip beat
await page.evaluate(() => window.__gameTest.set({ screen: "title" }));
await page.waitForTimeout(800);
const hooked = await page.evaluate(() => {
  const w = window;
  if (typeof w.__titlePhase !== "function" || typeof w.__titleBeat !== "function") {
    return { ok: false, keys: Object.keys(w).filter((k) => k.startsWith("__")) };
  }
  w.__titlePhase("story");
  w.__titleBeat(6);
  return { ok: true };
});
console.log("TITLE", JSON.stringify(hooked));
if (hooked.ok) {
  await page.waitForTimeout(1600); // fade-in
  const body = await page.locator("body").innerText();
  console.log("OPENING", JSON.stringify(body.slice(0, 500)));
  await page.screenshot({ path: `${out}/opening-pip.png` });
}

await browser.close();
console.log("done", out);
