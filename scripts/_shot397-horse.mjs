// Run 397 HORSE_TROT_IN: whistle -> Bramble trots in on a short cinematic (dust, hoof sounds by ground), and stops
// at deep water instead of swimming. SwiftShader Low. Backpack Use tapped like a touch. HUD hidden for shots.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run397";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errs = [];
page.on("pageerror", (e) => { errs.push(e.message); console.log("PAGEERR", e.message); });
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 90000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { window.__gameTest.live().cine = null; });
  await page.waitForTimeout(100);
}
const st = () => page.evaluate(() => {
  const l = window.__gameTest.live();
  let dust = -1;
  window.__scene?.traverse((o) => { if (o.isInstancedMesh && o.instanceMatrix.count === 18 && o.geometry?.type === "IcosahedronGeometry") dust = o.visible ? o.count : 0; });
  const c = window.__sfxCount || {};
  return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), hx: +(l.horseX ?? 0).toFixed(1), hz: +(l.horseZ ?? 0).toFixed(1), d: +Math.hypot(l.x - l.horseX, l.z - l.horseZ).toFixed(1), call: l.horseCall, cine: l.cine?.kind ?? null, ph: l.cine?.phase ?? null, dust, hoof: { g: c.hoof_grass ?? 0, d: c.hoof_dirt ?? 0, s: c.hoof_stone ?? 0, w: c.hoof_water ?? 0 }, hint: l.hint, t: +l.playT.toFixed(2) };
});
async function hideHud(on) {
  await page.evaluate((on) => {
    let s = document.getElementById("__hud397");
    if (on && !s) { s = document.createElement("style"); s.id = "__hud397"; s.textContent = `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }`; document.head.appendChild(s); }
    if (!on && s) s.remove();
    for (const el of document.querySelectorAll("button, p, label, span")) if ((el.textContent || "").trim() === "Cheats") { const t = el.parentElement || el; t.style.display = on ? "none" : ""; }
  }, on);
}
async function snap(name, cam) {
  if (cam) await page.evaluate((c) => { window.__gameTest.live().shotCam = c; }, cam);
  await hideHud(true);
  if (cam) await page.waitForTimeout(700);
  const p = `${out}/${name}.jpg`;
  await page.screenshot({ path: p, type: "jpeg", quality: 88 });
  console.log("SHOT", p);
  await hideHud(false);
  if (cam) await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}
async function warp(x, z, yaw = 0) {
  await page.evaluate(([x, z, yaw]) => { const l = window.__gameTest.live(); l.house = null; l.paused = false; l.cine = null; l.mounted = false; l.speed = 0; l.yaw = yaw; l.warpTo = { x, z }; }, [x, z, yaw]);
  await page.waitForFunction(([x, z]) => { const l = window.__gameTest.live(); return !l.warpTo && Math.hypot(l.x - x, l.z - z) < 6; }, [x, z], { timeout: 20000 }).catch(() => console.log("warp slow"));
  await page.waitForTimeout(1200);
}
async function blow() {
  await page.evaluate(() => window.__gameTest.pause());
  await page.waitForTimeout(1500);
  const b = page.getByRole("button", { name: "Firefly Whistle" }).first();
  await b.dispatchEvent("pointerdown");
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /^Use$/ }).first().dispatchEvent("pointerdown");
  await page.waitForTimeout(150);
}
await page.evaluate(() => {
  const T = window.__gameTest;
  T.set({ hasSword: true, hasShield: true, horseName: "Bramble", hasHorse: true, quests: { ...(T.get().quests || {}), whistle: 1, mossFireflies: 1 } });
  T.live().day = 0.32;
});

// ---- A: trot-in from far away (she is in her paddock ~110 m off) ----
await warp(-60, -128, Math.PI * 0.75);
await blow();
let s = await st();
console.log("A start", JSON.stringify(s));
const seen = { cine: false, maxDust: 0 };
let shots = 0;
for (let k = 0; k < 80; k++) {
  s = await st();
  if (s.cine === "horse") seen.cine = true;
  seen.maxDust = Math.max(seen.maxDust, s.dust);
  if (k % 4 === 0) console.log("A", JSON.stringify(s));
  if (s.cine === "horse" && shots === 0 && s.d < 24) { await snap("trot-in-coming"); shots++; }
  else if (s.cine === "horse" && shots === 1 && s.d < 10) { await snap("trot-in-close"); shots++; }
  if (!s.call && !s.cine) break;
  await page.waitForTimeout(200);
}
s = await st();
console.log("A end", JSON.stringify(s), "seenCine", seen.cine, "maxDust", seen.maxDust);
await snap("trot-in-arrived", { x: s.x + 3.4, y: (await page.evaluate(() => window.__gameTest.live().y)) + 2.0, z: s.z + 3.4, lx: (s.x + s.hx) / 2, ly: (await page.evaluate(() => window.__gameTest.live().y)) + 1.0, lz: (s.z + s.hz) / 2 });

// ---- B: deep water: she's across the main pond and will not swim it ----
await page.evaluate(() => { const l = window.__gameTest.live(); l.horseX = -104; l.horseZ = -197; l.horseLeft = { x: -104, z: -197 }; l.horseCall = false; });
await warp(-104, -161, 0);
await page.evaluate(() => { const l = window.__gameTest.live(); l.horseX = -104; l.horseZ = -197; l.horseLeft = { x: -104, z: -197 }; l.horseCall = false; });
await blow();
for (let k = 0; k < 80; k++) {
  s = await st();
  if (k % 4 === 0) console.log("B", JSON.stringify(s));
  if (!s.call && !s.cine) break;
  await page.waitForTimeout(200);
}
s = await st();
console.log("B end", JSON.stringify(s), "STOPPED_AT_BANK", !s.call && s.d > 6);
{
  const y = await page.evaluate(() => window.__gameTest.live().y);
  const hy = await page.evaluate(() => window.__gameTest.live().horseY ?? null);
  console.log("deep cam y", y, hy);
  await snap("deep-water-waits", { x: s.hx + 5, y: y + 3.2, z: s.hz - 6, lx: s.hx, ly: y + 0.6, lz: s.hz + 2 });
}
await browser.close();
console.log("errors", errs.length);
