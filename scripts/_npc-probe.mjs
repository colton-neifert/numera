import { chromium } from "playwright";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 400)));
page.on("console", (m) => { if (m.type() === "error") errors.push("CON " + m.text().slice(0, 300)); });
const url = "http://127.0.0.1:8080/?gfx=high&island=0&t=" + Date.now();
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
const has = await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 }).then(() => true).catch(() => false);
console.log("has __gameTest", has, "title", await page.title());
if (has) {
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
  await page.waitForTimeout(3000);
}
const info = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  const l = window.__gameTest?.live?.();
  let pixels = null;
  if (c) {
    try {
      const ctx = document.createElement("canvas");
      ctx.width = 8; ctx.height = 8;
      const g = ctx.getContext("2d");
      g.drawImage(c, 0, 0, 8, 8);
      pixels = Array.from(g.getImageData(0, 0, 8, 8).data);
    } catch (e) { pixels = "drawfail " + e.message; }
  }
  return {
    url: location.href,
    canvas: c ? [c.width, c.height, c.style.width, c.style.height] : null,
    screen: window.__gameTest?.get?.()?.screen,
    pos: l ? { x: l.x, y: l.y, z: l.z, quality: l.quality } : null,
    pixels,
  };
});
console.log(JSON.stringify(info, null, 2));
console.log("errors", errors);
await page.screenshot({ path: "/tmp/npc-probe.jpg", type: "jpeg", quality: 80 });
await browser.close();
console.log("wrote /tmp/npc-probe.jpg");
