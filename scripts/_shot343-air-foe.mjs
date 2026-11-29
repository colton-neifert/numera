// Run 343: air red-on-foe only. Pins the hero in the air so the fall cannot eat the shot.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run343/bow";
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
await page.waitForTimeout(500);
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
await page.waitForTimeout(500);
for (let i = 0; i < 20; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  const busy = await page.evaluate(() => {
    const L = window.__gameTest.live();
    L.cine = null; L.shotCam = null;
    return Boolean(L.flyover);
  });
  if (!busy && (await sk.count()) === 0) break;
  await page.waitForTimeout(350);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const xh = () => page.evaluate(() => {
  const r = document.querySelector('[data-testid="bow-crosshair"]');
  if (!r) return null;
  const ammo = r.querySelector("[data-ammo]");
  const cs = getComputedStyle(r);
  return { display: cs.display, gap: +(parseFloat(cs.getPropertyValue("--xg")) || 0).toFixed(1), color: cs.getPropertyValue("--xh").trim(), ammo: ammo ? ammo.textContent : "" };
});
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  const cam = window.__controlsTest?.cam?.() || null;
  return {
    x: +L.x.toFixed(2), z: +L.z.toFixed(2), y: +L.y.toFixed(2), g: L.grounded, pull: +L.slingPull.toFixed(2),
    u: +L.aimAirU.toFixed(2), hit: L.aimHit?.kind || null, pitch: +L.aimPitch.toFixed(3),
    cam: cam && { x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2) },
  };
});

const hop = await page.evaluate(() => {
  const rf = window.__regionFoes;
  if (!rf?.states) return null;
  const i = rf.states.findIndex((s) => true);
  return i >= 0 ? { i } : null;
});
console.log("hopper", JSON.stringify(hop));
if (!hop) { console.log("no hopper"); await browser.close(); process.exit(1); }

const placed = await page.evaluate((h) => {
  const L = window.__gameTest.live();
  const H = window.__controlsTest.getHeight;
  // 5 m up, 14 m ahead. The air camera sits 1.08 m to the hero's right, and the
  // aim ray starts at the camera, so the hopper is parked on that ray (not on the
  // hero's chest line, which would miss the 0.9 m foe box by a metre).
  const hx = 40, hz = 40, air = 5, back = 0.98, right = 1.08, up = 1.8, dist = 14;
  const yaw = Math.PI; // look +z
  const fx = hx + (-Math.sin(yaw)) * dist + Math.cos(yaw) * right;
  const fz = hz + (-Math.cos(yaw)) * dist + (-Math.sin(yaw)) * right;
  const hy = H(hx, hz), fy = H(fx, fz);
  const pitch = Math.atan2((fy + 0.7) - (hy + air + up), dist + back);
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
  L.house = null; L.cine = null; L.shotCam = null;
  L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1;
  window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  return { hx, hz, fx, fz, hy, fy, yaw, pitch, air, i: h.i };
}, hop);
console.log("placed", JSON.stringify(placed));
await page.waitForTimeout(300);
console.log("before draw", JSON.stringify(await state()));
await kd("KeyV");
for (let i = 0; i < 50; i++) {
  const s = await state();
  if (i % 10 === 0) console.log("draw wait", JSON.stringify(s));
  if (!s.g && s.pull > 0.85 && s.u > 0.85) break;
  await page.waitForTimeout(60);
}
// Let the air camera finish sliding in, then try slightly shallow pitches so the
// settled ray clears the grass and stays on the hopper for more than one frame.
await page.waitForTimeout(500);
let locked = false;
for (const d of [0.1, 0.08, 0.06, 0.04, 0.02, 0, 0.12, 0.14]) {
  await page.evaluate((p) => {
    if (window.__holdAir) window.__holdAir.pitch = p;
    window.__gameTest.live().aimPitch = p;
  }, placed.pitch + d);
  await page.waitForTimeout(220);
  const a = await page.evaluate(() => window.__gameTest.live().aimHit?.kind || "none");
  await page.waitForTimeout(180);
  const b = await page.evaluate(() => window.__gameTest.live().aimHit?.kind || "none");
  console.log("aim try", d, "hit", a, b, "pitch", +(placed.pitch + d).toFixed(3));
  if (a === "foe" && b === "foe") { locked = true; break; }
}
console.log("locked", locked);
for (let i = 0; i < 20; i++) {
  const mark = await xh();
  const s = await state();
  if (mark?.display === "block" && /ff6a4a/i.test(mark.color) && s.hit === "foe" && !s.g && s.u > 0.7) break;
  await page.waitForTimeout(80);
}
const dbg = await page.evaluate((i) => {
  const L = window.__gameTest.live();
  const st = window.__regionFoes?.states?.[i];
  return {
    aimHit: L.aimHit,
    hop: st && { alive: st.alive, x: st.x, z: st.z },
    track: L.foeTrack[`hopper-${i}`] || null,
    hp: L.foeHp[`hopper-${i}`] ?? null,
    tracks: Object.keys(L.foeTrack).filter((k) => k.startsWith("hopper-")),
  };
}, hop.i);
console.log("debug", JSON.stringify(dbg));
const final = { ...await state(), xh: await xh() };
console.log("air foe", JSON.stringify(final));
await page.screenshot({ path: `${out}/air-foe.png` });
await ku("KeyV");
await page.evaluate(() => { window.__holdAir = null; window.__freezeHopper = null; });
console.log("unique page errors", [...new Set(errors)]);
await browser.close();
if (!(final.xh && /ff6a4a/i.test(final.xh.color) && final.hit === "foe" && !final.g)) process.exit(2);
