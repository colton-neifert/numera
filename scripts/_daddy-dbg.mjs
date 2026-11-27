import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on("pageerror", (e) => { errs.push(e.message); console.log("PAGE", e.message.slice(0, 300)); });
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 240)); });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForTimeout(4000);
const info = await page.evaluate(() => {
  const g = window.__gameTest;
  const s = g?.get?.();
  const l = g?.live?.();
  return {
    screen: s?.screen,
    pack: s?.pack,
    story: l?.story,
    storybook: l?.storybook,
    paused: l?.paused,
    house: l?.house,
    menu: Boolean(document.querySelector('[data-act="Menu"]')),
    menus: [...document.querySelectorAll("button")].slice(0, 20).map((b) => ({ act: b.getAttribute("data-act"), aria: b.getAttribute("aria-label"), text: (b.textContent || "").trim().slice(0, 40), hidden: !b.offsetParent })),
    errs: 0,
  };
});
console.log(JSON.stringify(info, null, 2));
console.log("pageerrors", errs.slice(0, 8));
await page.screenshot({ path: "/tmp/daddy-dbg.png", type: "png" });
await browser.close();
