/**
 * Movement / camera / horse probe (Numeria 135, phase A+B). Boots a new game on the dev server and measures:
 *  - wall push: holding forward into a house wall must not move the hero, cycle the legs or play footsteps;
 *  - open walk: footsteps do play and measured ground speed tracks the stick;
 *  - idle: no footsteps while standing;
 *  - riding: no boot footsteps under the hoofbeats, hoofbeats play, live reins reach the rider's left hand;
 *  - camera: sight line from the hero's head to the camera stays above the terrain while circling hills.
 * Usage: node scripts/qa-motion-probe.mjs        (dev server on 127.0.0.1:8080, or NUMERA_URL)
 */
import { chromium } from "playwright";

const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${BASE}?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(400, 250).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest && window.__cam, null, { timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(async () => {
  // After an HMR update the live module is served as audio.ts?t=..., a different instance from the bare URL.
  const url = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /\/src\/game\/audio\.ts/.test(n)).pop() || "/src/game/audio.ts";
  const { sfx } = await import(url);
  const c = { step: 0, hoof: 0 };
  window.__sfxCount = c;
  const st = sfx.step;
  const ho = sfx.hoof;
  sfx.step = (...a) => { c.step++; return st(...a); };
  sfx.hoof = (...a) => { c.hoof++; return ho(...a); };
});
const L = (fn, arg) => page.evaluate(fn, arg);
const resetCount = () => L(() => { window.__sfxCount.step = 0; window.__sfxCount.hoof = 0; });
const warp = async (x, z, yaw) => {
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = yaw; l.speed = 0; }, [x, z, yaw]);
  await page.waitForTimeout(1800);
  await L((yaw) => { window.__gameTest.live().yaw = yaw; }, yaw);
};
const hold = async (key, ms, sampleEvery = 150) => {
  const samples = [];
  await page.keyboard.down(key);
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await page.waitForTimeout(sampleEvery);
    samples.push(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, speed: l.speed, gs: l.groundSpeed, house: l.house }; }));
  }
  await page.keyboard.up(key);
  return samples;
};
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(ok ? "PASS" : "FAIL", name, JSON.stringify(detail)); };

// 1) Open walk.
await warp(2, -118, 0);
await resetCount();
let s = await hold("w", 2500);
let c = await L(() => ({ ...window.__sfxCount }));
const moved = Math.hypot(s.at(-1).x - s[0].x, s.at(-1).z - s[0].z);
const gsMax = Math.max(...s.map((q) => q.gs));
check("open-walk steps + ground speed", c.step > 0 && gsMax > 4 && moved > 3, { steps: c.step, gsMax: +gsMax.toFixed(2), moved: +moved.toFixed(2) });

// 2) Idle.
await page.waitForTimeout(800);
await resetCount();
await page.waitForTimeout(2000);
c = await L(() => ({ ...window.__sfxCount }));
const gsIdle = await L(() => window.__gameTest.live().groundSpeed);
check("idle: no footsteps", c.step === 0 && gsIdle < 0.2, { steps: c.step, gs: +gsIdle.toFixed(3) });

// 3) Wall push: Nana's cabin east wall, facing west into it.
const cab = await L(async () => {
  const m = await import("/src/game/world3d/house.tsx");
  const h = m.HOUSES.find((q) => q.id === "cabin");
  const { w, d } = m.houseSize(h);
  return { x: h.x, z: h.z, w, d };
});
await warp(cab.x + cab.w / 2 + 1.6, cab.z, Math.PI / 2);
await hold("w", 900);
await resetCount();
s = await hold("w", 2500);
c = await L(() => ({ ...window.__sfxCount }));
const tail = s.length > 6 ? s.slice(Math.floor(s.length / 3)) : s;
const drift = Math.hypot(tail.at(-1).x - tail[0].x, tail.at(-1).z - tail[0].z);
const gsWall = Math.max(...tail.map((q) => q.gs));
const intent = Math.max(...tail.map((q) => Math.abs(q.speed)));
check("wall push: no running in place", drift < 0.5 && tail.at(-1).gs < 0.6 && c.step <= 1 && !tail.at(-1).house, {
  drift: +drift.toFixed(3), gsMax: +gsWall.toFixed(3), intentSpeed: +intent.toFixed(2), steps: c.step, house: tail.at(-1).house ?? null,
});

// 4) Camera sight line over hills while circling.
await warp(2, -118, 0);
let worst = Infinity;
let bad = 0;
let n = 0;
for (const spot of [[2, -118], [60, -40], [-80, 20], [120, 140], [-140, -60]]) {
  await warp(spot[0], spot[1], 0);
  for (let k = 0; k < 6; k++) {
    await L((y) => { window.__gameTest.live().yaw = y; }, k * 1.05);
    await page.waitForTimeout(900);
    const r = await L(async () => {
      const f = await import("/src/game/world3d/field.ts");
      const l = window.__gameTest.live();
      const cam = window.__cam.position;
      let min = Infinity;
      for (let i = 2; i <= 10; i++) {
        const t = i / 10;
        const x = l.x + (cam.x - l.x) * t;
        const z = l.z + (cam.z - l.z) * t;
        const y = l.y + 1.3 + (cam.y - l.y - 1.3) * t;
        min = Math.min(min, y - f.heightAt(x, z));
      }
      return min;
    });
    n++;
    worst = Math.min(worst, r);
    if (r < 0) bad++;
  }
}
check("camera sight line above terrain", bad === 0, { samples: n, below: bad, worstClearance: +worst.toFixed(2) });

// 5) Riding: mount, ride, check sounds and reins.
await L(() => { window.__gameTest.set({ hasHorse: true }); });
const hp = await L(() => { const l = window.__gameTest.live(); return { x: l.horseX ?? 28, z: l.horseZ ?? -84 }; });
await warp(hp.x + 1.3, hp.z + 1.3, 0);
let mounted = false;
// One press: the mount ramp (1.55 s game time) runs ~15 s at headless frame rates, and a second press
// would go to whoever is nearest to talk to instead.
await page.keyboard.press("e");
mounted = await page.waitForFunction(() => window.__gameTest.live().mounted, null, { timeout: 90000 }).then(() => true).catch(() => false);
const why = await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, hx: l.horseX, hz: l.horseZ, near: l.nearHorse, flee: l.horseFlee, cool: l.mountCool, mountT: l.mountT, speed: l.speed, house: l.house, npc: l.nearNpc, pet: l.nearPet, nh: l.nearHouse, zip: l.nearZip, chest: l.nearChest, talking: l.talking, dm: l.doorMath, paused: l.paused, quiz: JSON.stringify(window.__gameTest.state?.()?.doorQuiz ?? null)?.slice(0, 80), carry: l.carry }; });
if (!mounted) check("riding: mounted", false, why);
else {
  await page.waitForTimeout(800);
  await resetCount();
  s = await hold("w", 3500);
  c = await L(() => ({ ...window.__sfxCount }));
  await page.keyboard.down("w");
  await page.waitForTimeout(600);
  const rein = await L(() => {
    const l = window.__gameTest.live();
    let hand = null;
    const segs = [];
    window.__scene.traverse((o) => {
      if (o.name === "heroHandL") hand = o;
      if (/^liveRein\d$/.test(o.name)) segs.push(o);
    });
    segs.sort((a, b) => a.name.localeCompare(b.name));
    const out = { reinOk: l.reinOk, visible: segs.map((q) => q.visible), gallopW: +(l.horseGallopW ?? 0).toFixed(2) };
    if (hand && segs[1]) {
      const T = hand.matrixWorld.elements;
      const hp = { x: T[12], y: T[13], z: T[14] };
      const e = segs[1].matrixWorld;
      // Segment box is 1 long along local z: its far end is local (0,0,0.5).
      const v = new (window.__cam.position.constructor)(0, 0, 0.5).applyMatrix4(e);
      out.endToHand = +Math.hypot(v.x - hp.x, v.y - hp.y, v.z - hp.z).toFixed(3);
    }
    return out;
  });
  await page.keyboard.up("w");
  const rideMoved = Math.hypot(s.at(-1).x - s[0].x, s.at(-1).z - s[0].z);
  check("riding: hoofbeats, no boot steps", c.step === 0 && c.hoof > 0 && rideMoved > 3, { steps: c.step, hoof: c.hoof, moved: +rideMoved.toFixed(1) });
  check("riding: reins reach the left hand", rein.reinOk && rein.visible.every(Boolean) && rein.endToHand < 0.12, rein);
  await page.screenshot({ path: "/workspace/screenshots/n135-ride.png" }).catch(() => {});
  // Dismount: she stops, you step down beside her (not inside her, not inside a wall).
  await page.waitForTimeout(1500);
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__gameTest.live().mounted, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(4000);
  const off = await L(() => { const l = window.__gameTest.live(); return { mounted: l.mounted, d: +Math.hypot(l.x - l.horseX, l.z - l.horseZ).toFixed(2), house: l.house }; });
  check("dismount steps clear of the horse", !off.mounted && off.d > 0.9 && off.d < 2 && !off.house, off);
}

console.log("pageErrors", errors.length, errors.slice(0, 3).join(" | "));
const failed = results.filter((r) => !r.ok).length;
console.log(`SUMMARY ${results.length - failed}/${results.length} pass`);
await browser.close();
process.exit(failed ? 1 : 0);
