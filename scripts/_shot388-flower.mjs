// Run 388 flower pose (official, HUD + Cheats hidden): mid-crouch-grab from behind, side, and 3/4, plus a check that the reach is in front of him.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run388/flower";
const tag = process.env.TAG || "after";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2000);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { window.__gameTest.live().cine = null; });
  await page.waitForTimeout(80);
}
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite { opacity: 0 !important; } .pointer-events-none.absolute.inset-x-0.top-20 { opacity: 0 !important; }` });

// Oakstead sweet flower near the fire pit (FIRE_PIT is ~0,-100; first clump at +6.5, +6).
// Visual mesh faces +Z (south) at yaw 0. Stand south of the flower, yaw 0 (faces -Z/north) so the stoop goes toward it.
const AT = { x: 6.5, z: -92.8, yaw: 0 };
await page.evaluate((s) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
  window.__gameTest.set({ hasShield: true, hasSword: true });
}, AT);
await page.waitForFunction((s) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - s.x, L.z - s.z) < 6 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(800);
await page.evaluate(() => window.__miniBakeNow?.());

const holdT = +(process.env.GRAB || "0.25"); // mid-pose for the current duration
const views = [
  // behind (south looking north): should see his back, right arm reaching toward the flower ahead
  { n: "behind", back: 3.4, up: 1.35, ahead: 1.6, lookDy: 0.55 },
  // east side: facing should have the body bowing left (north) and the right arm in front, not behind
  { n: "side", back: 0.15, up: 1.2, ahead: 0.2, lookDy: 0.5, side: 3.2 },
  // 3/4 front from the north-east
  { n: "front", back: -3.2, up: 1.25, ahead: -0.4, lookDy: 0.45, side: 1.8 },
];

async function pin(v) {
  await page.evaluate((s) => {
    const fY = (x, z) => window.__fieldLedges?.heightAt?.(x, z) ?? window.__gameTest.live().y;
    const gy = fY(s.x, s.z);
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const side = s.side || 0;
    const cam = {
      x: s.x - fx * s.back + rx * side,
      y: gy + s.up,
      z: s.z - fz * s.back + rz * side,
      lx: s.x + fx * s.ahead,
      ly: gy + s.lookDy,
      lz: s.z + fz * s.ahead,
    };
    const day = (((12.5 - 6) / 24) % 1 + 1) % 1;
    window.__pinState = { cam, hx: s.x, hy: gy, hz: s.z, yaw: s.yaw, day, grab: s.grab };
    window.__pinDay = day;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const hold = () => {
        const L = window.__gameTest.live();
        const p = window.__pinState;
        if (!p) return;
        L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw;
        L.speed = 0; L.cine = null; L.house = null; L.paused = false;
        L.grounded = true; L.gliding = false; L.mounted = false; L.swim = false;
        L.grabT = p.grab;
        L.shotCam = p.cam; L.day = p.day;
        requestAnimationFrame(hold);
      };
      hold();
    }
  }, { ...AT, ...v, grab: holdT });
  await page.waitForTimeout(+(process.env.WAIT || 2800));
  const info = await page.evaluate(() => {
    const L = window.__gameTest.live();
    return { x: +L.x.toFixed(1), z: +L.z.toFixed(1), yaw: +L.yaw.toFixed(2), grabT: +L.grabT.toFixed(2) };
  });
  const f = `${out}/${tag}-${v.n}.png`;
  await page.screenshot({ path: f });
  console.log("wrote", f, JSON.stringify(info));
}

for (const v of views) await pin(v);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
