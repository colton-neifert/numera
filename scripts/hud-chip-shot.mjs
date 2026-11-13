import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "screenshots/run187";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const cfgs = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, phonePortrait: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
for (const [name, cfg] of Object.entries(cfgs)) {
  const ctx = await browser.newContext(cfg);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
  await page.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(1500);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true });
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(() => {
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
    const chip = document.querySelector('[data-testid="find-pip-chip"]');
    const others = [...document.querySelectorAll("button, [data-act], [data-notes], .touch-none")].map((e) => ({ t: (e.getAttribute("aria-label") || e.dataset.act || e.className.toString().slice(0, 30)), r: rect(e) })).filter((o) => o.r && o.r[2] > o.r[0]);
    const c = rect(chip);
    const hits = c ? others.filter((o) => !(o.r[2] <= c[0] || o.r[0] >= c[2] || o.r[3] <= c[1] || o.r[1] >= c[3])) : [];
    return { chip: c, text: chip?.textContent, hits };
  });
  console.log(name, JSON.stringify(r));
  await page.screenshot({ path: `${out}/chip-${name}.png` });
  await ctx.close();
}
await browser.close();
