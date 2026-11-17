import { chromium } from "playwright";
import { mkdirSync } from "fs";
const out = process.argv[2] || "screenshots/run245";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.evaluate((w) => window.__gameTest.enter(w), process.argv[3] || "grove");
await page.waitForTimeout(7000);
const boss = await page.evaluate(async (w) => { const F = await import("/src/game/world3d/field.ts"); return F.fieldActors(w).enemies.find((e) => /warden/.test(e.kind)); }, process.argv[3] || "grove");
console.log("boss", JSON.stringify(boss));
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x, z }; }, [boss.x, boss.z + 7]);
await page.waitForTimeout(2500);
await page.evaluate((v) => { window.__ly = v; }, parseFloat(process.env.LY || "0.7"));
for (let i = 0; i < 6; i++) {
  const s = await page.evaluate((id) => {
    const l = window.__gameTest.live(); const p = l.foeTrack[id]; if (!p) return null;
    const dx = p.x - l.x, dz = p.z - l.z; const d = Math.hypot(dx, dz) || 1;
    // camera 5.5 m off to the side and a little behind the hero, looking at the beetle
    const sx = dz / d, sz = -dx / d;
    l.shotCam = { x: p.x - dx / d * 8.5 + sx * 3.0, y: 3.2, z: p.z - dz / d * 8.5 + sz * 3.0, lx: p.x, ly: window.__ly, lz: p.z };
    l.yaw = Math.atan2(-dx, -dz);
    return { p, hp: l.foeHp[id], title: l.bossTitle };
  }, boss.id);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/beetle-${String(i).padStart(2, "0")}.jpg`, type: "jpeg", quality: 85 });
  console.log(i, JSON.stringify(s));
}
await browser.close();
