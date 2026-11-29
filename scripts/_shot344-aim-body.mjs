// Run 344: air red mark centered on a hopper (aim hit at body height), then fire and confirm the hit.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run344/bow";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERR", e.message); });
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + `/?quality=${q}&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(400);
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__gameTest.get();
  window.__gameTest.set({ quests: { ...(g.quests || {}), onyxFieldSwoop: 1 } });
  const L = window.__gameTest.live();
  L.cine = null; L.shotCam = null; L.banner = "";
});
await page.waitForTimeout(2000);
for (let i = 0; i < 16; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
  await page.waitForTimeout(300);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const xh = () => page.evaluate(() => {
  const r = document.querySelector('[data-testid="bow-crosshair"]');
  if (!r) return null;
  const ammo = r.querySelector("[data-ammo]");
  const cs = getComputedStyle(r);
  return { display: cs.display, color: cs.getPropertyValue("--xh").trim(), ammo: ammo ? ammo.textContent : "" };
});
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  return {
    y: +L.y.toFixed(2), g: L.grounded, pull: +L.slingPull.toFixed(2), u: +L.aimAirU.toFixed(2),
    hit: L.aimHit?.kind || null, hitY: L.aimHit ? +L.aimHit.y.toFixed(2) : null,
    hitZ: L.aimHit ? +L.aimHit.z.toFixed(2) : null, pitch: +L.aimPitch.toFixed(3),
  };
});

const hopReady = await page.waitForFunction(() => window.__regionFoes?.states?.length > 0, null, { timeout: 40000 }).then(() => true).catch(() => false);
const dbg = await page.evaluate(() => ({
  ready: Boolean(window.__regionFoes?.states?.length),
  n: window.__regionFoes?.states?.length ?? 0,
  controls: Boolean(window.__controlsTest),
  screen: window.__gameTest?.get?.()?.screen,
  realm: window.__gameTest?.live?.()?.realm ?? null,
}));
console.log("hoppers", hopReady, JSON.stringify(dbg));
if (!hopReady) { await browser.close(); process.exit(1); }
const hop = { i: 0 };
if (!hop) { console.log("no hopper"); await browser.close(); process.exit(1); }

const placed = await page.evaluate((h) => {
  const L = window.__gameTest.live();
  const H = window.__controlsTest.getHeight;
  const hx = 40, hz = 40, air = 5, back = 0.98, right = 1.08, up = 1.8, dist = 12, body = 0.7;
  const yaw = Math.PI;
  const fx = hx + (-Math.sin(yaw)) * dist + Math.cos(yaw) * right;
  const fz = hz + (-Math.cos(yaw)) * dist + (-Math.sin(yaw)) * right;
  const hy = H(hx, hz), fy = H(fx, fz);
  const pitch = Math.atan2((fy + body) - (hy + air + up), dist + back);
  const st = window.__regionFoes.states[h.i];
  st.alive = true;
  st.x = fx; st.z = fz; st.tx = fx; st.tz = fz; st.wait = 9999; st.hop = 0; st.tongue = 0;
  window.__freezeHopper = { i: h.i, x: fx, z: fz };
  window.__holdAir = { x: hx, z: hz, y: hy + air, yaw, pitch };
  const tick = () => {
    const fr = window.__freezeHopper;
    if (fr) {
      const s = window.__regionFoes.states[fr.i];
      if (s) { s.x = fr.x; s.z = fr.z; s.tx = fr.x; s.tz = fr.z; s.wait = 9999; s.hop = 0; }
    }
    const a = window.__holdAir;
    if (a) {
      L.x = a.x; L.z = a.z; L.y = a.y;
      L.grounded = false; L.gliding = false; L.airVy = 0; L.speed = 0;
      L.yaw = a.yaw; L.aimPitch = a.pitch;
      L.cine = null; L.shotCam = null;
      if (fr) {
        L.foeTrack[`hopper-${fr.i}`] = { x: fr.x, z: fr.z };
        L.foeHp[`hopper-${fr.i}`] = 1;
      }
    }
    if (fr || a) requestAnimationFrame(tick);
  };
  tick();
  window.__controlsTest.resetBow?.();
  L.house = null;
  L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1;
  window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  return { hx, hz, fx, fz, hy, fy, yaw, pitch, body, i: h.i };
}, hop);
console.log("placed", JSON.stringify(placed));

await page.waitForTimeout(300);
await kd("KeyV");
for (let i = 0; i < 50; i++) {
  const s = await state();
  if (!s.g && s.pull > 0.85 && s.u > 0.85) break;
  await page.waitForTimeout(60);
}
await page.waitForTimeout(500);
// Tiny pitch search around the body aim; screenshot the instant the mark is red on the body.
let locked = false;
let mark = null;
for (const d of [0, 0.03, -0.03, 0.06, -0.06, 0.09]) {
  await page.evaluate((p) => {
    if (window.__holdAir) window.__holdAir.pitch = p;
    window.__gameTest.live().aimPitch = p;
  }, placed.pitch + d);
  await page.waitForTimeout(220);
  for (let i = 0; i < 8; i++) {
    const s = await state();
    mark = await xh();
    const near = s.hit === "foe" && s.hitY != null && Math.abs(s.hitY - (placed.fy + placed.body)) < 0.4;
    const red = mark && /ff6a4a/i.test(mark.color) && mark.display === "block";
    if (near && red && !s.g && s.u > 0.7) {
      locked = true;
      await page.screenshot({ path: `${out}/air-foe-center.png` });
      console.log("locked", JSON.stringify({ d, i, s, mark }));
      break;
    }
    await page.waitForTimeout(50);
  }
  if (locked) break;
}
console.log("locked", locked, JSON.stringify({ ...await state(), xh: mark }));
if (!locked) await page.screenshot({ path: `${out}/air-foe-center.png` });

await ku("KeyV");
let after = null;
for (let i = 0; i < 16; i++) {
  after = await page.evaluate((i) => {
    const st = window.__regionFoes.states[i];
    const L = window.__gameTest.live();
    return {
      alive: st.alive, shots: L.arrows.length,
      fly: L.arrows.map((a) => ({ x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2), age: +a.age.toFixed(2) })),
      hitT: L.foeHitT[`hopper-${i}`] ?? null,
    };
  }, placed.i);
  console.log("fly", JSON.stringify(after));
  if (!after.alive) {
    await page.screenshot({ path: `${out}/air-foe-hit.png` });
    break;
  }
  await page.waitForTimeout(80);
}
console.log("after", JSON.stringify(after));
console.log("unique page errors", [...new Set(errors)]);
await page.evaluate(() => { window.__holdAir = null; window.__freezeHopper = null; });
await browser.close();
const red = mark && /ff6a4a/i.test(mark.color);
if (!locked || !red || after?.alive !== false) process.exit(2);
