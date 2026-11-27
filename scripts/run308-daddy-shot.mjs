// Run 308 BIG_DADDY: menu button, front pose, 3/4 pose, flying in-game.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] || "screenshots/run308/daddy";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  const ready = Promise.resolve();
  Object.defineProperty(document, "fonts", {
    configurable: true,
    get: () => ({ ready, status: "loaded", check: () => true, addEventListener() {}, removeEventListener() {} }),
  });
});
const errs = [];
page.on("pageerror", (e) => errs.push(e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(
  () => window.__gameTest?.get?.()?.screen === "overworld" && window.__gameTest?.live?.() && document.querySelector("canvas"),
  null,
  { timeout: 60000 },
);
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.day = 0.45;
  l.noBlink = true;
  l.paused = false;
});
await page.waitForSelector('[data-act="Menu"]', { timeout: 30000, state: "visible" });
await page.waitForTimeout(800);

// Button in the ☰ menu
await page.evaluate(() => document.querySelector('[data-act="Menu"]')?.click());
await page.waitForTimeout(400);
const menuInfo = await page.evaluate(() => ({
  pad: Boolean(document.querySelector('[data-testid="pad-menu"]')),
  daddy: Boolean(document.querySelector('[data-testid="menu-big-daddy"]')),
  text: document.querySelector('[data-testid="pad-menu"]')?.innerText?.slice(0, 300) ?? "",
}));
console.log("menuInfo", JSON.stringify(menuInfo));
if (!menuInfo.daddy) {
  // one more try via Playwright click
  await page.locator('[data-act="Menu"]').click({ force: true });
  await page.waitForTimeout(400);
}
const cdp = await page.context().newCDPSession(page);
const shotPage = async (name) => {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
  writeFileSync(`${out}/${name}`, Buffer.from(data, "base64"));
  console.log(name);
};
await shotPage("button-menu.png");

await page.evaluate(() => document.querySelector('[data-testid="menu-big-daddy"]')?.click());
await page.waitForTimeout(800);
const on = await page.evaluate(() => window.__gameTest.live().bigDaddy);
console.log("bigDaddy after click", on);

// Open meadow, facing -z, close cameras
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 6;
  l.z = 22;
  l.yaw = 0;
  l.speed = 0;
  l.day = 0.42;
  l.noBlink = true;
  l.paused = false;
  if (!l.bigDaddy) {
    l.house = null;
    l.mounted = false;
    l.bigDaddy = true;
  }
});
await page.waitForTimeout(700);

const placeCam = async (kind, ox, oy, oz) => {
  await page.evaluate(({ ox, oy, oz }) => {
    const l = window.__gameTest.live();
    const y = l.y;
    l.shotCam = { x: l.x + ox, y: y + oy, z: l.z + oz, lx: l.x, ly: y + 0.55, lz: l.z };
    l.speed = 0;
  }, { ox, oy, oz });
  await page.waitForTimeout(500);
  const data = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/jpeg", 0.92));
  writeFileSync(`${out}/${kind}.jpg`, Buffer.from(data.split(",")[1], "base64"));
  console.log(kind + ".jpg");
};

await placeCam("pose-front", 0, 0.9, -3.3);
await placeCam("pose-q34", 2.5, 1.05, -2.5);

// Flying in-game with the chase camera
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.shotCam = null;
  l.x = 6;
  l.z = 22;
  l.yaw = 0;
  l.speed = 40;
});
await page.keyboard.down("w");
await page.waitForTimeout(1400);
const fly = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/jpeg", 0.92));
writeFileSync(`${out}/flying.jpg`, Buffer.from(fly.split(",")[1], "base64"));
console.log("flying.jpg");
await page.keyboard.up("w");

// Also a full-frame in-game shot with HUD (after landing? keep floating)
await shotPage("flying-hud.png");

const probe = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { bigDaddy: l.bigDaddy, x: l.x, y: l.y, z: l.z, speed: l.speed, hint: l.hint };
});
writeFileSync(`${out}/probe.json`, JSON.stringify({ probe, errs: errs.slice(0, 8) }, null, 2));
console.log("probe", JSON.stringify(probe));
console.log("errors", JSON.stringify(errs.slice(0, 5)));
await browser.close();
