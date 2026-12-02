// Run 380 HUD + minimap QA. TAG=before|after. SIZES=ipad1180,ipad1024,desk (default all).
// Full HUD visible (nothing hidden). Touch contexts use hasTouch so the iPad HUD/TouchPad render.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const tag = process.env.TAG || "before";
const out = process.env.OUT || "screenshots/run380/hud";
mkdirSync(out, { recursive: true });
const SIZES = {
  ipad1180: { w: 1180, h: 820, touch: true },
  ipad1024: { w: 1024, h: 768, touch: true },
  desk: { w: 1440, h: 810, touch: false },
};
const pickS = (process.env.SIZES || "ipad1180,ipad1024,desk").split(",");
const AT = { x: Number(process.env.AX ?? 40), z: Number(process.env.AZ ?? 40) };
const YAWS = (process.env.YAWS || "0").split(",").map(Number);
const CROP = process.env.CROP === "1"; // also write a map close-up per yaw
const HOUSE = process.env.HOUSE; // optional: a house id to enter for the interior shot

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
const hourToDay = (hr) => (((hr - 6) / 24) % 1 + 1) % 1;

for (const sn of pickS) {
  const S = SIZES[sn];
  const ctx = await browser.newContext({ viewport: { width: S.w, height: S.h }, hasTouch: S.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERR", e.message));
  await page.goto(base + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(700);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
  await page.waitForTimeout(2500);
  for (let i = 0; i < 8; i++) {
    const sk = page.getByRole("button", { name: /skip/i }).first();
    if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
    await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; });
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => {
    window.__gameTest.store().grantGlider?.();
    window.__gameTest.set({ hasShield: true, hasSword: true, hasGlider: true });
  });
  await page.evaluate(({ x, z, day }) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null; L.speed = 0;
    L.warpTo = { x, z };
    window.__pinDay = day;
    const tick = () => { if (window.__pinDay != null) window.__gameTest.live().day = window.__pinDay; requestAnimationFrame(tick); };
    tick();
  }, { ...AT, day: hourToDay(12.5) });
  await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 6 && !L.warpTo; }, AT, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__miniBakeNow?.()); // finish the map tiles around him now (they bake a few rows per slice in play)
  await page.waitForTimeout(1500);
  for (const yaw of YAWS) {
    await page.evaluate((yaw) => {
      window.__pinYaw = yaw;
      if (!window.__yawTick) { window.__yawTick = true; const t = () => { const L = window.__gameTest.live(); if (window.__pinYaw != null) { L.yaw = window.__pinYaw; L.speed = 0; } requestAnimationFrame(t); }; t(); }
    }, yaw);
    await page.waitForTimeout(900);
    const name = `${tag}-${sn}-field${YAWS.length > 1 ? "-yaw" + Math.round((yaw * 180) / Math.PI) : ""}`;
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log("wrote", `${out}/${name}.png`);
    if (CROP) {
      const mm = page.locator('[data-testid="minimap"]');
      if (await mm.count()) {
        const bb = await mm.boundingBox();
        const pad = 14;
        await page.screenshot({ path: `${out}/${tag}-${sn}-map-yaw${Math.round((yaw * 180) / Math.PI)}.png`, clip: { x: Math.max(0, bb.x - pad), y: Math.max(0, bb.y - pad), width: bb.width + pad * 2, height: bb.height + pad * 2 } });
        console.log("map box", sn, JSON.stringify(bb));
      }
    }
  }
  // geometry report for overlaps
  const geo = await page.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right), b: Math.round(b.bottom) }; };
    const o = { vw: innerWidth, vh: innerHeight };
    const q = (s) => document.querySelector(s);
    const mm = q('[data-testid="minimap"]'); if (mm) o.minimap = r(mm);
    const hh = q(".oot-hearts"); if (hh) o.hearts = r(hh);
    const mg = q('[data-testid="magic-meter"]'); if (mg) o.magic = r(mg);
    o.acts = [...document.querySelectorAll("[data-act]")].map((e) => ({ a: e.getAttribute("data-act"), ...r(e) }));
    return o;
  });
  console.log(sn, JSON.stringify(geo));
  if (HOUSE) {
    // enter a house interior for the in-house shot
    await page.evaluate((id) => { const L = window.__gameTest.live(); L.house = id; }, HOUSE);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${tag}-${sn}-house.png` });
    console.log("wrote house", sn);
  }
  await ctx.close();
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
