import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run274";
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
await page.waitForTimeout(2500);

await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.cave = false; l.realmWarp = null;
  l.storyOpen = false; l.cine = null; l.talking = false; l.talkNpc = null;
  l.hint = ""; l.banner = ""; l.quality = "high"; l.speed = 0; l.grounded = true;
  l.x = 24; l.z = 64; l.yaw = 0.35;
});
await page.waitForTimeout(800);
const gy = await page.evaluate(() => window.__gameTest.live().y);
await page.evaluate((y) => {
  const l = window.__gameTest.live();
  const x = 24, z = 64, yaw = 0.35;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  l.y = y;
  l.shotCam = { x: x - fx * 6.2, y: y + 2.6, z: z - fz * 6.2, lx: x, ly: y + 1.05, lz: z };
}, gy);
await page.waitForTimeout(2200);
await page.waitForFunction(() => !document.querySelector("[data-testid='collect-pop']"), null, { timeout: 6000 }).catch(() => {});

const hudBits = await page.evaluate(() => ({
  coins: Boolean(document.querySelector(".oot-coins")),
  pipChip: Boolean(document.querySelector('[data-testid="find-pip-chip"]')),
  hearts: Boolean(document.querySelector(".heart-row, .oot-hearts")),
  pop: Boolean(document.querySelector('[data-testid="collect-pop"]')),
}));
console.log("clean hud bits", JSON.stringify(hudBits));
await page.screenshot({ path: `${out}/hud-clean.png` });

await page.evaluate(() => {
  const g = window.__gameTest.store();
  g.addCoins(7);
});
await page.waitForSelector('[data-testid="collect-card-coins"]', { timeout: 5000 });
await page.waitForTimeout(350);
const coinText = await page.locator('[data-testid="collect-card-coins"]').innerText();
console.log("coin popup", coinText.replaceAll("\n", " | "));
await page.screenshot({ path: `${out}/popup-coin.png` });

await page.waitForTimeout(2300);
await page.evaluate(() => {
  const g = window.__gameTest.store();
  g.grantBow?.();
  g.addArrows(5);
});
await page.waitForSelector('[data-testid="collect-card-arrows"]', { timeout: 5000 });
await page.waitForTimeout(350);
const arrowText = await page.locator('[data-testid="collect-card-arrows"]').innerText();
console.log("arrow popup", arrowText.replaceAll("\n", " | "));
await page.screenshot({ path: `${out}/popup-arrows.png` });

await page.waitForTimeout(2300);
await page.evaluate(() => {
  const g = window.__gameTest.store();
  g.addCoins(3);
  g.addApple?.();
});
await page.waitForTimeout(450);
const both = await page.evaluate(() => ({
  cards: [...document.querySelectorAll("[data-testid^='collect-card-']")].map((el) => ({
    id: el.getAttribute("data-testid"),
    text: el.innerText.replaceAll("\n", " | "),
  })),
}));
console.log("stacked", JSON.stringify(both));
await page.screenshot({ path: `${out}/popup-stack.png` });

const menu = page.getByRole("button", { name: /^Menu$/i }).first();
if (await menu.count()) {
  await menu.click({ force: true });
  await page.waitForTimeout(400);
  const pip = await page.locator('[data-testid="find-pip-chip"]').innerText().catch(() => "");
  console.log("menu pip", pip);
  await page.screenshot({ path: `${out}/menu-pip.png` });
  const packBtn = page.getByRole("button", { name: /Backpack/i }).first();
  if (await packBtn.count()) {
    await packBtn.click({ force: true });
    await page.waitForTimeout(700);
    const rupee = page.getByRole("button", { name: /Rupees/i }).first();
    if (await rupee.count()) await rupee.click({ force: true });
    await page.waitForTimeout(400);
    const packPip = await page.locator('[data-testid="find-pip-pack"]').innerText().catch(() => "");
    const packCount = await page.locator('[data-testid="pack-count"]').first().innerText().catch(() => "");
    console.log("pack pip", packPip, "pack count", packCount.replaceAll("\n", " "));
    await page.screenshot({ path: `${out}/backpack-counts.png` });
  }
}

await browser.close();
console.log("wrote", out);
