// Run 342 CROSSHAIR QA: loose lines + ammo at the start of a draw, tight lines at full draw, air with no gold sight,
// and a red crosshair over a hopper (bow, and slingshot if the hopper is still up).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run342/bow";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const foeOnly = Boolean(process.env.FOE_ONLY);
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
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
let calm = 0;
for (let i = 0; i < 40 && calm < 4; i++) {
  const busy = await page.evaluate(() => { const L = window.__gameTest.live(); return Boolean(L.cine || L.flyover || L.shotCam); });
  const sk = page.getByRole("button", { name: /skip/i }).first();
  const has = (await sk.count()) > 0;
  if (has) await sk.click({ force: true }).catch(() => {});
  calm = busy || has ? 0 : calm + 1;
  await page.waitForTimeout(600);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const xh = () => page.evaluate(() => {
  const r = document.querySelector('[data-testid="bow-crosshair"]');
  if (!r) return null;
  const ammo = r.querySelector("[data-ammo]");
  const cs = getComputedStyle(r);
  const gap = parseFloat(cs.getPropertyValue("--xg")) || 0;
  const color = cs.getPropertyValue("--xh").trim();
  return {
    display: cs.display,
    gap: +gap.toFixed(1),
    color,
    ammo: ammo ? ammo.textContent : "",
    empty: ammo?.dataset.empty || "",
    fire: ammo?.dataset.fire || "",
    kind: ammo?.dataset.kind || "",
  };
});
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  const cam = window.__controlsTest?.cam?.() || null;
  return {
    x: +L.x.toFixed(2), z: +L.z.toFixed(2), y: +L.y.toFixed(2),
    g: L.grounded, gl: L.gliding, pull: +L.slingPull.toFixed(2), nock: L.bowNock,
    u: +L.aimAirU.toFixed(2), arrows: window.__gameTest.get().arrows, seeds: window.__gameTest.get().seeds,
    hit: L.aimHit?.kind || null, n: L.arrows.length, yaw: +L.yaw.toFixed(3), pitch: +L.aimPitch.toFixed(3),
    holding: L.holding, cam: cam && { x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2) },
  };
});

await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.house = null; L.cine = null; L.shotCam = null; L.speed = 0; L.yaw = 0;
  L.warpTo = { x: 80, z: 70 };
  window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20, hasSling: true, seeds: 8, seedsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
  window.__controlsTest.resetBow?.();
  L.itemsAway = true;
});
await page.waitForFunction(() => { const L = window.__gameTest.live(); return Math.hypot(L.x - 80, L.z - 70) < 4 && !L.warpTo; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);

if (!foeOnly) {
  // 1. Loose: hold the string at a light pull so the gap stays wide long enough to photograph.
  await page.evaluate(() => { const L = window.__gameTest.live(); L.itemsAway = true; L.itemLatch = false; window.__controlsTest.resetBow?.(); });
  await kd("KeyV");
  await page.waitForFunction(() => window.__gameTest.live().slingPull > 0.02, null, { timeout: 3000 }).catch(() => {});
  await page.evaluate(() => {
    window.__holdPull = 0.08;
    const tick = () => {
      if (window.__holdPull == null) return;
      window.__gameTest.live().slingPull = window.__holdPull;
      requestAnimationFrame(tick);
    };
    tick();
  });
  for (let i = 0; i < 40; i++) {
    const mark = await xh();
    if (mark?.display === "block" && mark.gap >= 16) {
      // Let the aim camera finish sliding in so the bow is in frame.
      await page.waitForTimeout(500);
      console.log("ground loose", JSON.stringify({ ...await state(), xh: mark }));
      await page.screenshot({ path: `${out}/ground-loose.png` });
      break;
    }
    await page.waitForTimeout(50);
  }
  await page.evaluate(() => { window.__holdPull = null; });

  // 2. Tight: wait for a full draw, still holding.
  for (let i = 0; i < 60; i++) {
    const s = await state();
    if (s.pull > 0.95) {
      await page.waitForTimeout(400);
      console.log("ground tight", JSON.stringify({ ...s, xh: await xh() }));
      await page.screenshot({ path: `${out}/ground-tight.png` });
      break;
    }
    await page.waitForTimeout(40);
  }

  // Fire one arrow, confirm the count drops.
  await ku("KeyV");
  await page.waitForTimeout(200);
  console.log("after fire", JSON.stringify({ ...await state(), xh: await xh() }));
  await page.waitForTimeout(800);

  // 3. Air close-up, no gold sight line.
  await ku("KeyV");
  await page.evaluate(() => {
    const L = window.__gameTest.live();
    window.__controlsTest.resetBow?.();
    L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1;
    L.x = 80; L.z = 70; L.yaw = 0; L.speed = 0;
    L.y = window.__controlsTest.getHeight(80, 70) + 55;
    L.grounded = false;
  });
  await page.waitForTimeout(80);
  await kd("KeyV");
  for (let i = 0; i < 50; i++) {
    const s = await state();
    if (!s.g && s.pull > 0.7 && s.u > 0.85) {
      console.log("air aim", JSON.stringify({ ...s, xh: await xh() }));
      await page.screenshot({ path: `${out}/air-aim.png` });
      break;
    }
    await page.waitForTimeout(80);
  }
  await ku("KeyV");
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(400); if ((await state()).g) break; }
}

// 4. Hopper on flat ground in front of the hero, so the crosshair can go red and we can photograph it.
const hop = await page.evaluate(() => {
  const rf = window.__regionFoes;
  if (!rf?.states) return null;
  const i = rf.states.findIndex((s) => s.alive);
  if (i < 0) return null;
  const st = rf.states[i];
  return { i, homeX: st.x, homeZ: st.z, alive: st.alive };
});
console.log("hopper", JSON.stringify(hop));
if (hop) {
  const placed = await page.evaluate((h) => {
    const L = window.__gameTest.live();
    const H = window.__controlsTest.getHeight;
    // Pick a flat pad in front of the hero at (80, 70): smallest height difference, both walkable.
    const pads = [
      { hx: 80, hz: 70, fx: 80, fz: 76 }, // look +z, 6 m (flat, hopper fills the mark)
      { hx: 80, hz: 70, fx: 80, fz: 64 }, // look -z
      { hx: 80, hz: 70, fx: 86, fz: 70 }, // look +x
      { hx: 80, hz: 70, fx: 74, fz: 70 }, // look -x
      { hx: 90, hz: 40, fx: 90, fz: 34 },
      { hx: 40, hz: 40, fx: 40, fz: 34 },
    ];
    let best = pads[0], bestD = Infinity;
    for (const p of pads) {
      const hy = H(p.hx, p.hz), fy = H(p.fx, p.fz);
      const d = Math.abs(hy - fy);
      if (d < bestD && Number.isFinite(hy) && Number.isFinite(fy)) { best = { ...p, hy, fy }; bestD = d; }
    }
    const yaw = Math.atan2(-(best.fx - best.hx), -(best.fz - best.hz));
    const st = window.__regionFoes.states[h.i];
    st.alive = true;
    st.x = best.fx; st.z = best.fz; st.tx = best.fx; st.tz = best.fz; st.wait = 9999; st.hop = 0; st.tongue = 0;
    window.__freezeHopper = { i: h.i, x: best.fx, z: best.fz };
    const tick = () => {
      const fr = window.__freezeHopper;
      if (!fr) return;
      const s = window.__regionFoes.states[fr.i];
      if (s) { s.x = fr.x; s.z = fr.z; s.tx = fr.x; s.tz = fr.z; s.wait = 9999; s.hop = 0; }
      requestAnimationFrame(tick);
    };
    tick();
    window.__controlsTest.resetBow?.();
    L.house = null; L.cine = null; L.shotCam = null; L.realm = null;
    L.warpTo = { x: best.hx, z: best.hz };
    L.yaw = yaw;
    L.aimPitch = Math.atan2((best.fy + 0.55) - (best.hy + 1.62), 6);
    L.speed = 0;
    L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1;
    window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20, hasSling: true, seeds: 8 });
    window.__gameTest.store().holdTool("bow");
    return { ...best, yaw, dH: bestD, i: h.i };
  }, hop);
  console.log("hopper placed", JSON.stringify(placed));
  await page.waitForFunction((p) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - p.hx, L.z - p.hz) < 4 && !L.warpTo;
  }, placed, { timeout: 20000 }).catch(() => {});
  // Hold yaw/pitch — warp and movement can nudge them.
  await page.evaluate((p) => {
    const L = window.__gameTest.live();
    L.yaw = p.yaw; L.aimPitch = Math.atan2((p.fy + 0.55) - (p.hy + 1.62), 6); L.speed = 0; L.grounded = true;
    L.holding = "bow"; L.itemsAway = false;
  }, placed);
  await page.waitForTimeout(700);
  await kd("KeyV");
  for (let i = 0; i < 50; i++) {
    const s = await state();
    if (s.pull > 0.95) break;
    await page.waitForTimeout(50);
  }
  // Aim at the hopper's chest first (the tall foe box would also go red above it).
  const chest = Math.atan2((placed.fy + 0.55) - (placed.hy + 1.62), 6);
  await page.evaluate((p) => { window.__gameTest.live().aimPitch = p; }, chest);
  await page.waitForTimeout(300);
  for (const pitch of [chest - 0.04, chest + 0.04, chest - 0.08, chest + 0.08, chest - 0.12, chest - 0.16, chest - 0.2]) {
    const hit = await page.evaluate(() => window.__gameTest.live().aimHit?.kind || "none");
    if (hit === "foe") break;
    await page.evaluate((p) => { window.__gameTest.live().aimPitch = p; }, pitch);
    await page.waitForTimeout(180);
  }
  // Wait until the HUD actually paints red, and the camera has settled by the hero.
  for (let i = 0; i < 25; i++) {
    const mark = await xh();
    const s = await state();
    const near = s.cam && Math.hypot(s.cam.x - s.x, s.cam.z - s.z) < 5;
    if (mark?.display === "block" && /ff6a4a/i.test(mark.color) && s.hit === "foe" && near) break;
    await page.waitForTimeout(80);
  }
  const aimed = {
    ...await state(),
    xh: await xh(),
    hop: await page.evaluate((i) => {
      const st = window.__regionFoes.states[i];
      const L = window.__gameTest.live();
      const ids = Object.keys(L.foeTrack).filter((k) => k.startsWith("hopper-"));
      return st && {
        alive: st.alive, x: +st.x.toFixed(1), z: +st.z.toFixed(1),
        track: L.foeTrack[`hopper-${i}`] || null,
        tracks: ids,
        hit: L.aimHit,
        hy: window.__controlsTest.getHeight(st.x, st.z),
      };
    }, placed.i),
  };
  console.log("hopper aimed", JSON.stringify(aimed));
  await page.screenshot({ path: `${out}/foe-aim.png` });

  // Fire and see if the hopper goes down.
  await ku("KeyV");
  let after = null;
  for (let i = 0; i < 16; i++) {
    after = await page.evaluate((i) => {
      const st = window.__regionFoes.states[i];
      const L = window.__gameTest.live();
      return {
        alive: st.alive, arrows: window.__gameTest.get().arrows, shots: L.arrows.length,
        fly: L.arrows.map((a) => ({ x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2), age: +a.age.toFixed(2) })),
        hitT: L.foeHitT[`hopper-${i}`] ?? null, playT: +L.playT.toFixed(2),
      };
    }, placed.i);
    console.log("hopper fly", JSON.stringify(after));
    if (!after.alive) break;
    await page.waitForTimeout(120);
  }
  console.log("hopper after shot", JSON.stringify(after));
  await page.screenshot({ path: `${out}/foe-shot.png` });

  // 5. Slingshot: same red mark, if we still have a hopper (respawn or a second one).
  const slingHop = await page.evaluate((used) => {
    const rf = window.__regionFoes;
    const i = rf.states.findIndex((s, n) => s.alive && n !== used);
    if (i < 0) return null;
    return { i, x: rf.states[i].x, z: rf.states[i].z };
  }, placed.i);
  if (slingHop) {
    await page.evaluate((p) => {
      const L = window.__gameTest.live();
      const st = window.__regionFoes.states[p.sling.i];
      st.alive = true;
      st.x = p.fx; st.z = p.fz; st.tx = p.fx; st.tz = p.fz; st.wait = 9999; st.hop = 0;
      window.__freezeHopper = { i: p.sling.i, x: p.fx, z: p.fz };
      window.__controlsTest.resetBow?.();
      L.yaw = p.yaw; L.aimPitch = Math.atan2((p.fy + 0.55) - (p.hy + 1.62), 6); L.speed = 0;
      L.holding = "sling"; L.itemsAway = false; L.itemLatch = false;
      window.__gameTest.set({ hasSling: true, seeds: 8 });
      window.__gameTest.store().holdTool("sling");
    }, { ...placed, sling: slingHop });
    await page.waitForTimeout(400);
    await kd("KeyV");
    for (let i = 0; i < 40; i++) {
      if ((await state()).pull > 0.9) break;
      await page.waitForTimeout(50);
    }
    const chestS = Math.atan2((placed.fy + 0.55) - (placed.hy + 1.62), 6);
    await page.evaluate((p) => { window.__gameTest.live().aimPitch = p; }, chestS);
    await page.waitForTimeout(300);
    for (const pitch of [chestS - 0.04, chestS + 0.04, chestS - 0.08, chestS - 0.12, chestS - 0.16]) {
      const hit = await page.evaluate(() => window.__gameTest.live().aimHit?.kind || "none");
      if (hit === "foe") break;
      await page.evaluate((p) => { window.__gameTest.live().aimPitch = p; }, pitch);
      await page.waitForTimeout(160);
    }
    await page.waitForTimeout(300);
    console.log("sling aimed", JSON.stringify({ ...await state(), xh: await xh() }));
    await page.screenshot({ path: `${out}/foe-sling.png` });
    await ku("KeyV");
  }
}

console.log("unique page errors", [...new Set(errors)]);
await browser.close();
