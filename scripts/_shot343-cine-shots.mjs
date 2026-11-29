// Run 343: watch the dragon intro for the "reading 'count'" page error, then retake the loose
// ground crosshair (hero + bow in frame) and an air red-on-foe shot.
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
await page.waitForTimeout(700);
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });

// 1. Let the dragon intro run (do not skip) and watch for the grass 'count' throw.
console.log("cine wait start");
let cineOn = false;
for (let i = 0; i < 40; i++) {
  const info = await page.evaluate(() => {
    const L = window.__gameTest.live();
    return { cine: L.cine?.kind || null, phase: L.cine?.phase || null, t: L.cine ? +L.cine.t.toFixed(2) : 0, shot: Boolean(L.shotCam) };
  });
  if (info.cine) cineOn = true;
  if (i % 4 === 0) console.log("cine", JSON.stringify(info));
  // Stay in the cine long enough for the rock scan to run (it queues 2.5s after start, then ticks).
  if (cineOn && info.t > 6.5) break;
  if (!info.cine && cineOn && i > 8) break; // finished early
  await page.waitForTimeout(400);
}
const countErrs = errors.filter((m) => /reading 'count'/i.test(m) || /reading \"count\"/i.test(m));
console.log("cine errors", JSON.stringify({ total: errors.length, unique: [...new Set(errors)], countErrs: countErrs.length }));
await page.screenshot({ path: `${out}/cine-intro.png` });

// Skip the rest of the cine and any leftover skip buttons.
for (let i = 0; i < 20; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  const busy = await page.evaluate(() => {
    const L = window.__gameTest.live();
    if (L.cine) { L.cine.skip = true; }
    L.shotCam = null;
    return Boolean(L.cine || L.flyover);
  });
  if (!busy && (await sk.count()) === 0) break;
  await page.waitForTimeout(400);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const xh = () => page.evaluate(() => {
  const r = document.querySelector('[data-testid="bow-crosshair"]');
  if (!r) return null;
  const ammo = r.querySelector("[data-ammo]");
  const cs = getComputedStyle(r);
  return {
    display: cs.display,
    gap: +(parseFloat(cs.getPropertyValue("--xg")) || 0).toFixed(1),
    color: cs.getPropertyValue("--xh").trim(),
    ammo: ammo ? ammo.textContent : "",
    kind: ammo?.dataset.kind || "",
  };
});
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  const cam = window.__controlsTest?.cam?.() || null;
  return {
    x: +L.x.toFixed(2), z: +L.z.toFixed(2), y: +L.y.toFixed(2),
    g: L.grounded, pull: +L.slingPull.toFixed(2), u: +L.aimAirU.toFixed(2),
    hit: L.aimHit?.kind || null, yaw: +L.yaw.toFixed(3), pitch: +L.aimPitch.toFixed(3),
    holding: L.holding, itemsAway: L.itemsAway,
    cam: cam && { x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2) },
    camD: cam ? +Math.hypot(cam.x - L.x, cam.z - L.z).toFixed(2) : null,
  };
});

// 2. Loose lines, hero and bow in frame: bow already in hand, then a light pull, wait for the aim camera.
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.house = null; L.cine = null; L.shotCam = null; L.speed = 0; L.yaw = 0; L.aimPitch = 0;
  L.warpTo = { x: 40, z: 40 };
  window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20, hasSling: true, seeds: 8, seedsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
  L.itemsAway = false;
  L.itemLatch = false;
  window.__controlsTest.resetBow?.();
});
await page.waitForFunction(() => { const L = window.__gameTest.live(); return Math.hypot(L.x - 40, L.z - 40) < 4 && !L.warpTo; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.yaw = 0; L.speed = 0; L.holding = "bow"; L.itemsAway = false; L.itemLatch = false;
  window.__controlsTest.resetBow?.();
});
await kd("KeyV");
await page.waitForFunction(() => window.__gameTest.live().slingPull > 0.02, null, { timeout: 3000 }).catch(() => {});
await page.evaluate(() => {
  window.__holdPull = 0.16;
  const tick = () => {
    if (window.__holdPull == null) return;
    window.__gameTest.live().slingPull = window.__holdPull;
    requestAnimationFrame(tick);
  };
  tick();
});
for (let i = 0; i < 40; i++) {
  const mark = await xh();
  const s = await state();
  const near = s.camD != null && s.camD < 2.2;
  if (mark?.display === "block" && mark.gap >= 15 && near && !s.itemsAway) {
    await page.waitForTimeout(400);
    console.log("ground loose", JSON.stringify({ ...await state(), xh: await xh() }));
    await page.screenshot({ path: `${out}/ground-loose.png` });
    break;
  }
  if (i === 39) {
    console.log("ground loose TIMEOUT", JSON.stringify({ ...s, xh: mark }));
    await page.screenshot({ path: `${out}/ground-loose.png` });
  }
  await page.waitForTimeout(80);
}
await page.evaluate(() => { window.__holdPull = null; });
await ku("KeyV");
await page.waitForTimeout(400);

// 3. Air, red on a foe: park a hopper ahead, lift the hero, draw, aim at its chest.
const hop = await page.evaluate(() => {
  const rf = window.__regionFoes;
  if (!rf?.states) return null;
  const i = rf.states.findIndex((s) => s.alive);
  if (i < 0) return null;
  return { i };
});
console.log("hopper", JSON.stringify(hop));
if (hop) {
  const placed = await page.evaluate((h) => {
    const L = window.__gameTest.live();
    const H = window.__controlsTest.getHeight;
    const hx = 40, hz = 40, fx = 40, fz = 52; // 12 m ahead, look +z (yaw PI)
    const hy = H(hx, hz), fy = H(fx, fz);
    const yaw = Math.atan2(-(fx - hx), -(fz - hz));
    const st = window.__regionFoes.states[h.i];
    st.alive = true;
    st.x = fx; st.z = fz; st.tx = fx; st.tz = fz; st.wait = 9999; st.hop = 0; st.tongue = 0;
    window.__freezeHopper = { i: h.i, x: fx, z: fz };
    const tick = () => {
      const fr = window.__freezeHopper;
      if (!fr) return;
      const s = window.__regionFoes.states[fr.i];
      if (s) { s.x = fr.x; s.z = fr.z; s.tx = fr.x; s.tz = fr.z; s.wait = 9999; s.hop = 0; }
      requestAnimationFrame(tick);
    };
    tick();
    window.__controlsTest.resetBow?.();
    L.house = null; L.cine = null; L.shotCam = null;
    L.x = hx; L.z = hz; L.y = hy + 12;
    L.grounded = false; L.gliding = false; L.speed = 0;
    L.yaw = yaw;
    L.aimPitch = Math.atan2((fy + 0.55) - (hy + 12 + 1.8), 12);
    L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1;
    window.__gameTest.set({ hasBow: true, arrows: 17 });
    window.__gameTest.store().holdTool("bow");
    return { hx, hz, fx, fz, hy, fy, yaw, i: h.i };
  }, hop);
  console.log("air hopper placed", JSON.stringify(placed));
  await page.waitForTimeout(200);
  await kd("KeyV");
  for (let i = 0; i < 50; i++) {
    const s = await state();
    if (!s.g && s.pull > 0.7 && s.u > 0.85) break;
    await page.waitForTimeout(80);
  }
  const chest = Math.atan2((placed.fy + 0.55) - (placed.hy + 12 + 1.8), 12);
  await page.evaluate((p) => {
    const L = window.__gameTest.live();
    L.yaw = p.yaw;
    L.aimPitch = p.chest;
    L.grounded = false;
  }, { yaw: placed.yaw, chest });
  await page.waitForTimeout(400);
  for (const d of [0, -0.04, 0.04, -0.08, 0.08, -0.12, -0.16]) {
    const hit = await page.evaluate(() => window.__gameTest.live().aimHit?.kind || "none");
    if (hit === "foe") break;
    await page.evaluate((p) => { window.__gameTest.live().aimPitch = p; }, chest + d);
    await page.waitForTimeout(160);
  }
  for (let i = 0; i < 20; i++) {
    const mark = await xh();
    const s = await state();
    if (mark?.display === "block" && /ff6a4a/i.test(mark.color) && s.hit === "foe" && !s.g && s.u > 0.7) break;
    await page.waitForTimeout(80);
  }
  console.log("air foe", JSON.stringify({ ...await state(), xh: await xh() }));
  await page.screenshot({ path: `${out}/air-foe.png` });
  await ku("KeyV");
}

console.log("unique page errors", [...new Set(errors)]);
console.log("count errors after all", errors.filter((m) => /count/i.test(m)).length);
await browser.close();
