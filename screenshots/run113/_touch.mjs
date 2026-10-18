// Run 113: iPad touch UI at 1024x768 and 1180x820 (hasTouch). The page screenshot times out with the WebGL canvas,
// so each view is the canvas (toDataURL) with the DOM layer shot separately (canvas hidden, transparent background)
// and laid over it. Measures every visible button (size, gap to its nearest neighbour, overlap, font size),
// page scroll, user-select/touch-action, and a held-button-remount (stuck touch) test on the context button.
import { chromium } from "playwright";
import fs from "fs";
const VP = JSON.parse(process.argv[2] || '{"width":1024,"height":768}');
const TAG = `${VP.width}x${VP.height}`;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: VP, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage(); const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
await page.goto(`http://127.0.0.1:8080/?gfx=high`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const L = (fn, a) => page.evaluate(fn, a);
await L(async () => { const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop(); window.__inp = await import(pick("/src/game/input.ts")); window.__gameTest.set({ hasSword: true, hasHorse: true }); window.__gameTest.live().god = true; });
const out = { views: {}, errors };
async function view(name) {
  await page.waitForTimeout(900);
  const m = await L(() => {
    const bs = [...document.querySelectorAll("button")].filter((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; });
    const R = bs.map((b) => { const r = b.getBoundingClientRect(); return { t: (b.dataset.act || b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 24), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(getComputedStyle(b).fontSize), op: +getComputedStyle(b).opacity }; });
    for (const a of R) { let g = 1e9, ov = null; for (const b of R) { if (a === b) continue; const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)), dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)); const d = Math.hypot(dx, dy); if (d < g) g = d; if (dx === 0 && dy === 0) ov = b.t; } a.gap = Math.round(g); if (ov) a.overlap = ov; }
    const texts = [...document.querySelectorAll("body *")].filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden").map((e) => ({ t: e.textContent.trim().slice(0, 30), fs: parseFloat(getComputedStyle(e).fontSize) })).filter((e) => e.fs < 12);
    const se = document.scrollingElement; const bcs = getComputedStyle(document.body);
    return { buttons: R, small: texts.slice(0, 20), scroll: [se.scrollWidth - innerWidth, se.scrollHeight - innerHeight, scrollX, scrollY], userSelect: bcs.userSelect || bcs.webkitUserSelect, touchAction: bcs.touchAction, talk: window.__inp.touchState.talkHeld, label: (document.querySelector("[data-act].act-pop") || {}).dataset?.act || null };
  });
  const canvas = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.8); });
  fs.writeFileSync(`screenshots/run113/${TAG}-${name}-gl.jpg`, Buffer.from(canvas.split(",")[1], "base64"));
  await L(() => { document.querySelectorAll("canvas").forEach((c) => (c.style.visibility = "hidden")); });
  try { await page.screenshot({ path: `screenshots/run113/${TAG}-${name}-dom.png`, omitBackground: true, timeout: 60000, animations: "disabled" }); m.dom = true; } catch (e) { m.dom = String(e).slice(0, 80); }
  await L(() => { document.querySelectorAll("canvas").forEach((c) => (c.style.visibility = "")); });
  out.views[name] = m;
}
// 1 open field, nothing near
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -140, z: 50 }; l.hint = ""; }); await page.waitForTimeout(3000); await view("field");
// 2 at the pushable stone
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -87.4, z: 42.75 }; }); await page.waitForTimeout(3000); await L(() => { window.__gameTest.live().yaw = 0; }); await view("stone");
// 3 by a villager
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: 2, z: -112 }; }); await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); const p = l.npcPos.tallow || Object.values(l.npcPos)[0]; l.x = p.x; l.z = p.z + 1.3; l.yaw = 0; l.speed = 0; }); await view("villager");
// 4 stuck-touch: hold the context button, let its label change under the finger (remount), release
const stuck = {};
{ const b = await page.$("[data-act].act-pop") || await page.$('[data-act="Look"]'); const r = await b.boundingBox(); stuck.before = await L(() => (document.querySelector("[data-act].act-pop") || {}).dataset?.act);
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.waitForTimeout(400); stuck.down = await L(() => window.__inp.touchState.talkHeld);
  await L(() => { const l = window.__gameTest.live(); l.x += 30; l.hint = ""; }); await page.waitForTimeout(1500);
  stuck.after = await L(() => [...document.querySelectorAll("[data-act]")].map((e) => e.dataset.act).join(","));
  await page.mouse.up(); await page.waitForTimeout(400); stuck.released = await L(() => window.__inp.touchState.talkHeld); }
out.stuck = stuck;
// 5 backpack button (opens the pack quiz) and close
const packBtn = await page.$("button:has-text('Pack'), button:has-text('Backpack'), button:has-text('Bag')");
out.packBtn = Boolean(packBtn);
if (packBtn) { const r = await packBtn.boundingBox(); out.packRect = r; await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(1200); await view("pack");
  out.packState = await L(() => ({ quiz: Boolean(window.__gameTest.get().doorQuiz), paused: window.__gameTest.live().paused })); }
fs.writeFileSync(`screenshots/run113/${TAG}-touch.json`, JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out.views)) { console.log(k, "dom", v.dom, "scroll", v.scroll, "select", v.userSelect, "touch", v.touchAction, "label", v.label);
  for (const b of v.buttons) console.log("  ", JSON.stringify(b)); console.log("  small text:", JSON.stringify(v.small)); }
console.log("stuck", JSON.stringify(stuck), "pack", out.packBtn, JSON.stringify(out.packState || null), "errors", JSON.stringify(errors.slice(0, 3)));
await browser.close();
