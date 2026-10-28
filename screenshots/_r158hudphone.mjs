// Run 158: overworld HUD at phone and iPad sizes (touch device emulated). OUT=dir node _r158hud.mjs tag
import { chromium, devices } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run158/hud13"; fs.mkdirSync(OUT, { recursive: true });
const tag = process.argv[2] || "before";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const sizes = [["phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ["phoneL", { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ["ipad", { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];
for (const [name, opt] of sizes) {
  const ctx = await b.newContext(opt);
  const p = await ctx.newPage();
  p.setDefaultTimeout(150000);
  const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => Boolean(window.__gameTest));
  await p.evaluate(() => window.__gameTest.boot());
  await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
  await p.evaluate(() => { const s = window.__gameTest.store(); s.grantSword?.(); s.grantShield?.(); window.__gameTest.set({ hasShield: true }); });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: `${OUT}/${tag}-${name}.png` });
  const btns = await p.evaluate(() => [...document.querySelectorAll("button")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }).map((e) => { const r = e.getBoundingClientRect(); return `${(e.innerText || e.getAttribute("aria-label") || "?").replace(/\s+/g, " ").slice(0, 18)}@${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
  console.log(name, btns.length, "buttons:", btns.join(" | "), "errs", errs.length);
  await ctx.close();
}
await b.close();
