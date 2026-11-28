// Run 338 AIR_SLOWMO QA: fall / glide with the bow drawn; scale, bar drain, arrow speed; screenshots.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run338/slowmo";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + `/?quality=${q}&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3000);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /^skip/i }).first();
  if (await sk.count()) { await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(800); } else break;
}
await page.waitForTimeout(1500);

const AT = { x: 80, z: 70 };
const key = (type) => page.evaluate((type) => window.dispatchEvent(new KeyboardEvent(type, { code: "KeyV", key: "v", bubbles: true })), type);
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null; L.sit = false; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.yaw = 0; L.warpTo = { x, z };
  window.__gameTest.set({ hasBow: true, arrows: 20, arrowsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
}, AT);
await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo; }, AT, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
const state = () => page.evaluate(() => { const L = window.__gameTest.live(); return { y: +L.y.toFixed(2), g: L.grounded, gl: L.gliding, pull: +L.slingPull.toFixed(2), ts: +L.timeScale.toFixed(3), mp: +L.mp.toFixed(2), u: +L.slowmoU.toFixed(2), n: L.arrows.length, rdt: +L.realDt.toFixed(3) }; });
await key("keydown"); await page.waitForTimeout(600); await key("keyup"); await page.waitForTimeout(600);

async function drop(height, glide) {
  await page.evaluate(({ height, glide }) => {
    const L = window.__gameTest.live();
    if (glide) window.__gameTest.store().grantGlider?.();
    L.cine = null; L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1; L.x = 80; L.z = 70; L.yaw = 0; L.speed = 0;
    L.y = window.__controlsTest.getHeight(80, 70) + height; L.grounded = false;
  }, { height, glide });
}
async function arrowTrace() {
  const tr = [];
  for (let i = 0; i < 14; i++) {
    tr.push(await page.evaluate(() => { const L = window.__gameTest.live(); const a = L.arrows[0]; return { ts: L.timeScale, rdt: L.realDt, a: a ? { x: a.x, y: a.y, z: a.z, vx: a.vx, vz: a.vz } : null }; }));
    await page.waitForTimeout(40);
  }
  return tr;
}
const perFrame = (tr) => { const d = []; for (let i = 1; i < tr.length; i++) { const a = tr[i - 1].a, b = tr[i].a; if (a && b && (a.x !== b.x || a.z !== b.z)) d.push(Math.hypot(b.x - a.x, b.z - a.z)); } return d; };

// Ground shot for reference (normal speed)
await page.evaluate(() => { const L = window.__gameTest.live(); L.itemsAway = false; L.itemLatch = false; L.holding = "bow"; });
await key("keydown"); await page.waitForTimeout(1200);
await key("keyup");
const groundTr = await arrowTrace();
console.log("ground arrow m per sample", perFrame(groundTr).slice(0, 4).map((v) => v.toFixed(2)).join(","), "ts", groundTr.find((t) => t.a)?.ts);
await page.waitForTimeout(1500);

await drop(30, false);
await key("keydown");
await page.waitForTimeout(2500);
console.log("mid-fall", JSON.stringify(await state()));
const follow = () => page.evaluate(() => { const L = window.__gameTest.live(); window.__controlsTest.setShot({ x: L.x + 2.4, y: L.y + 1.5, z: L.z + 4.6, lx: L.x, ly: L.y + 1.0, lz: L.z - 0.5 }); });
for (let i = 0; i < 3; i++) { await follow(); await page.waitForTimeout(250); }
await follow();
await page.screenshot({ path: `${out}/fall-${q}.png` });
await page.evaluate(() => window.__controlsTest.setShot(null));
await key("keyup");
const slowTr = await arrowTrace();
console.log("slow arrow m per sample", perFrame(slowTr).slice(0, 4).map((v) => v.toFixed(2)).join(","), "ts", slowTr.find((t) => t.a)?.ts, "state", JSON.stringify(await state()));
for (let i = 0; i < 12; i++) { await page.waitForTimeout(700); const s = await state(); console.log("after shot", JSON.stringify(s)); if (s.g) break; }
await page.waitForTimeout(500);
console.log("landed:", JSON.stringify(await state()));

await drop(30, true);
await key("keydown");
await page.waitForTimeout(2500);
console.log("glide+aim", JSON.stringify(await state()));
for (let i = 0; i < 3; i++) { await follow(); await page.waitForTimeout(250); }
await follow();
await page.screenshot({ path: `${out}/glide-${q}.png` });
await page.evaluate(() => window.__controlsTest.setShot(null));
await key("keyup");
await page.waitForTimeout(2000);
console.log("after glide release", JSON.stringify(await state()));
await browser.close();
