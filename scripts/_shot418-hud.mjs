// Run 418 REAL_ICONS_418: iPad-size touch HUD screenshot showing the drawn button icons.
import { chromium } from "playwright";
import { mkdirSync } from "fs";
const out = "/workspace/numera-shots-418";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
await page.waitForFunction(() => window.__gameTest.live().playT > 1.5, null, { timeout: 600000, polling: 1000 });
log("playing");
await page.evaluate(() => {
  const g = window.__gameTest;
  const q = { ...(g.get().quests ?? {}) };
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) q[k] = 1;
  q.magic = 1;
  for (const k of ["skill_spark", "skill_dash", "skill_grow", "skill_light"]) q[k] = 1;
  q.c0 = 15; q.c1 = 14; q.c2 = 12; q.c3 = 13; // 3 lightning, 4 wind, 5 sprout, 6 sparkles
  g.set({ quests: q, hasSword: true, hasShield: true });
  const l = g.live();
  l.hasSword = true;
  l.house = null; l.cine = null; l.storyOpen = false;
  l.day = ((10.5 - 6) / 24 + 1) % 1;
  l.x = -20; l.z = -60;
});
await page.waitForTimeout(8000);
await page.screenshot({ path: `${out}/touch-hud.png`, timeout: 150000 });
// crop of the top-right button cluster and bottom-right thumb buttons
await page.screenshot({ path: `${out}/touch-hud-topright.png`, clip: { x: 1180 - 420, y: 0, width: 420, height: 260 }, timeout: 150000 });
await page.screenshot({ path: `${out}/touch-hud-bottomright.png`, clip: { x: 1180 - 420, y: 820 - 330, width: 420, height: 330 }, timeout: 150000 });
log("RESULT shots", "errors", errs.length, errs.slice(0, 2).join(" | "));
await browser.close();
