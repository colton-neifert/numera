// Run 256: on iPad, the boss tip bubble must sit below the boss name + health bar (SPOILER shots, dev only).
import { chromium } from "playwright";
const out = "screenshots/run254";
const world = process.argv[2] || "grave";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.evaluate((w) => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook"]) g.setQuest(k, 1); T.set({ hasSword: true, hasShield: true, worldsCleared: ["grove", "cavern", "lake", "marsh", "crater"] }); T.enter(w); }, world);
await page.waitForTimeout(9000);
const z = 16 - 13 * 64;
await page.evaluate((z) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 0, z: z + 26 }; l.yaw = 0; }, z);
const boxes = async () => page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const slot = document.querySelector('[data-testid="whisper-slot"]');
  const title = [...document.querySelectorAll("div.top-\\[4\\.6rem\\]")][0];
  return { whisper: slot && slot.firstElementChild ? r(slot.firstElementChild) : null, title: r(title), boss: window.__gameTest.live().bossTitle };
});
await page.waitForTimeout(3000);
const ft = await page.evaluate(() => { const l = window.__gameTest.live(); return { me: { x: l.x, z: l.z }, ft: Object.entries(l.foeTrack).map(([id, p]) => ({ id, x: +p.x.toFixed(1), z: +p.z.toFixed(1) })) }; });
console.log("track", JSON.stringify(ft));
const w = await page.evaluate(async (wd) => { const F = await import("/src/game/world3d/field.ts"); return F.fieldActors(wd).enemies.find((e) => /warden/.test(e.kind)); }, world);
console.log("warden", JSON.stringify(w));
if (w) await page.evaluate((w) => { const l = window.__gameTest.live(); l.warpTo = { x: w.x, z: w.z + 9 }; }, w);
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(1200);
  const b = await boxes();
  console.log(i, JSON.stringify(b));
  if (b.whisper && b.title) { await page.screenshot({ path: `${out}/SPOILER-bosstip-ipad-${world}-${i}.jpg`, type: "jpeg", quality: 80 }); }
}
await browser.close();
