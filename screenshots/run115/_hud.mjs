// Run 115: HUD legibility at iPad sizes. Rendered size of the compass letters (SVG font size x the SVG's scale) and
// of the quiz subtitle; element shots of the top-right HUD panel and the quiz header (canvas hidden: page shots
// with the WebGL canvas time out on the box).
import { chromium } from "playwright";
import fs from "fs";
const TAG = process.argv[2] || "before";
const VP = JSON.parse(process.argv[3] || '{"width":1024,"height":768}');
const V = `${VP.width}x${VP.height}`;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: VP, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage(); const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const L = (fn, a) => page.evaluate(fn, a);
const hide = (on) => L((on) => document.querySelectorAll("canvas").forEach((c) => (c.style.visibility = on ? "hidden" : "")), on);
const out = { errors };
out.compass = await L(() => { const svg = document.querySelector('[aria-label^="Compass"] svg'); const r = svg.getBoundingClientRect(); const k = r.width / 72;
  const letters = [...svg.querySelectorAll("text")].map((t) => ({ t: t.textContent.trim(), px: +(parseFloat(t.getAttribute("font-size")) * k).toFixed(1) }));
  const lab = svg.parentElement.querySelector("span"); let p = svg.parentElement; for (let i = 0; i < 3 && p.parentElement; i++) p = p.parentElement; const pr = p.getBoundingClientRect();
  return { svgPx: Math.round(r.width), letters, label: parseFloat(getComputedStyle(lab).fontSize), panel: [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)] }; });
await hide(true);
const [x, y, w, h] = out.compass.panel;
await page.screenshot({ path: `screenshots/run115/${TAG}-${V}-hud.png`, clip: { x: x - 8, y: Math.max(0, y - 8), width: w + 16, height: h + 16 }, timeout: 90000, animations: "disabled" });
await hide(false);
const packBtn = await page.$("button:has-text('Backpack')"); const r = await packBtn.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(1500);
out.quiz = await L(() => { const p = document.querySelector(".scratch-veil > p"); if (!p) return null; const r = p.getBoundingClientRect(); const nxt = p.nextElementSibling?.getBoundingClientRect();
  return { text: p.textContent.trim(), px: parseFloat(getComputedStyle(p).fontSize), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], next: nxt ? Math.round(nxt.top) : null,
    hints: [...document.querySelectorAll(".scratch-veil *")].filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().top < 140).map((e) => [e.textContent.trim().slice(0, 40), parseFloat(getComputedStyle(e).fontSize), Math.round(e.getBoundingClientRect().top), Math.round(e.getBoundingClientRect().bottom)]) }; });
await hide(true);
await page.screenshot({ path: `screenshots/run115/${TAG}-${V}-quiz.png`, clip: { x: 0, y: 0, width: VP.width, height: 200 }, timeout: 90000, animations: "disabled" });
fs.writeFileSync(`screenshots/run115/${TAG}-${V}-hud.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
await browser.close();
